import { create } from 'zustand';
import { streamUrl, type Track } from '@/sources';
import { config } from '@/lib/config';
import { chaveLicenca, cifrar, decifrar } from './cifra';

/** Cache onde ficam as músicas baixadas (lidas direto pelo app). */
export const CACHE_OFFLINE = 'musicas-offline';
const SIMULTANEOS = 3;

/**
 * Chave de cada música no aparelho: pelo id da música (não pelo endereço da internet),
 * para os downloads continuarem valendo se o endereço das músicas mudar (domínio próprio).
 */
const chaveLocal = (id: string) => `https://offline.jrplayer/${encodeURIComponent(id)}`;
const idDaChave = (url: string) => (url.startsWith('https://offline.jrplayer/') ? decodeURIComponent(url.slice(25)) : null);

interface Progresso {
  feitas: number;
  total: number;
  erros: number;
}

interface OfflineState {
  /** Ids das músicas já salvas no aparelho. */
  salvas: Set<string>;
  pronto: boolean;
  /** Downloads em andamento, por chave (id da pasta). */
  baixando: Record<string, Progresso>;
  iniciar: () => Promise<void>;
  /** Baixa as músicas; devolve o resultado (ou um aviso de falta de espaço). */
  baixar: (chave: string, tracks: Track[]) => Promise<{ salvas: number; erros: number; semEspaco?: boolean }>;
}

const disponivel = () => typeof caches !== 'undefined';
let iniciando: Promise<void> | null = null;

export const useOffline = create<OfflineState>()((set, get) => ({
  salvas: new Set(),
  pronto: false,
  baixando: {},

  iniciar: () => {
    if (!disponivel() || get().pronto) return Promise.resolve();
    iniciando ??= (async () => {
      try {
        const c = await caches.open(CACHE_OFFLINE);
        const ids = new Set<string>();
        for (const req of await c.keys()) {
          const id = idDaChave(req.url);
          if (id) {
            ids.add(id);
            continue;
          }
          // versão anterior guardava pelo endereço do R2: migra para a chave pelo id
          const idAntigo = idPeloEndereco(req.url);
          const res = idAntigo ? await c.match(req) : undefined;
          if (idAntigo && res) {
            await c.put(chaveLocal(idAntigo), res);
            await c.delete(req);
            ids.add(idAntigo);
          }
        }
        set({ salvas: ids, pronto: true });
      } catch {
        set({ pronto: true });
      }
    })();
    return iniciando;
  },

  baixar: async (chave, tracks) => {
    if (!disponivel() || get().baixando[chave]) return { salvas: 0, erros: 0 };
    await get().iniciar();
    // pede para o navegador não apagar os downloads quando faltar espaço
    navigator.storage?.persist?.().catch(() => undefined);
    const faltam = [...new Map(tracks.map((t) => [t.id, t])).values()].filter((t) => !get().salvas.has(t.id));
    // confere o espaço livre antes de começar (tamanho real quando o acervo informa; senão ~8 MB por música)
    const precisa = faltam.reduce((n, t) => n + (t.sizeBytes ?? 8e6), 0);
    try {
      const est = await navigator.storage?.estimate?.();
      if (est?.quota && est.usage !== undefined && est.quota - est.usage < precisa * 1.05) {
        return { salvas: tracks.length - faltam.length, erros: 0, semEspaco: true };
      }
    } catch {
      /* sem estimativa: tenta mesmo assim */
    }
    if (config.contas) {
      // pede os links em lote antes (uma ida ao servidor a cada 60 músicas)
      const { garantirLinks } = await import('@/features/conta/links');
      await garantirLinks(faltam).catch(() => undefined);
    }
    const c = await caches.open(CACHE_OFFLINE);
    const prog: Progresso = { feitas: tracks.length - faltam.length, total: tracks.length, erros: 0 };
    const publicar = () => set((s) => ({ baixando: { ...s.baixando, [chave]: { ...prog } } }));
    publicar();
    let i = 0;
    let semEspaco = false;
    const trabalhador = async () => {
      while (i < faltam.length) {
        const t = faltam[i++];
        // tenta de novo uma vez se a conexão oscilar
        for (let tentativa = 0; tentativa < 2; tentativa++) {
          try {
            const res = await fetch(await urlRede(t), { mode: 'cors' });
            if (!res.ok) throw new Error(String(res.status));
            await c.put(chaveLocal(t.id), await paraGuardar(res));
            set((s) => ({ salvas: new Set(s.salvas).add(t.id) }));
            prog.feitas++;
            break;
          } catch (e) {
            if ((e as DOMException)?.name === 'QuotaExceededError') {
              semEspaco = true;
              i = faltam.length;
              break;
            }
            if (tentativa === 1) prog.erros++;
          }
        }
        publicar();
      }
    };
    await Promise.all(Array.from({ length: SIMULTANEOS }, trabalhador));
    set((s) => {
      const b = { ...s.baixando };
      delete b[chave];
      return { baixando: b };
    });
    return { salvas: prog.feitas, erros: prog.erros, semEspaco };
  },
}));

/** Id da música a partir do endereço antigo do R2 (base do manifest + chave). */
function idPeloEndereco(url: string): string | null {
  const base = config.r2ManifestUrl.slice(0, config.r2ManifestUrl.lastIndexOf('/') + 1);
  if (!base || !url.startsWith(base)) return null;
  try {
    return 'r2:' + url.slice(base.length).split('/').map(decodeURIComponent).join('/');
  } catch {
    return null;
  }
}

/** Quantas destas músicas já estão no aparelho. */
export function contarSalvas(salvas: Set<string>, tracks: Track[]): number {
  let n = 0;
  for (const t of tracks) if (salvas.has(t.id)) n++;
  return n;
}

// ---------- tocar do aparelho ----------
/** Endereços locais (blob) já lidos do aparelho, por id da música. */
const locais = new Map<string, string>();

/** Esta música está salva no aparelho? */
export function estaSalva(t: Track): boolean {
  return useOffline.getState().salvas.has(t.id);
}

/** Endereço local já pronto (sem esperar), se a música foi preparada antes. */
export function localPronto(t: Track): string | null {
  return locais.get(t.id) ?? null;
}

/** Endereço da música na internet (link assinado quando há contas). */
export async function urlRede(t: Track): Promise<string> {
  if (!config.contas) return streamUrl(t);
  const { linkDe } = await import('@/features/conta/links');
  return (await linkDe(t)) ?? streamUrl(t);
}

/** Endereço que dá para tocar já, sem esperar nada (ou null se precisa ler/pedir antes). */
export function urlSincrona(t: Track, linkPronto: (t: Track) => string | null): string | null {
  const local = locais.get(t.id);
  if (local) return local;
  if (useOffline.getState().salvas.has(t.id)) return null;
  return config.contas ? linkPronto(t) : streamUrl(t);
}

/** Com contas, o arquivo é guardado cifrado (só toca neste app). */
async function paraGuardar(res: Response): Promise<Response> {
  if (!config.contas) return res;
  const tipo = res.headers.get('Content-Type') ?? 'audio/mpeg';
  const cifrado = await cifrar(await res.arrayBuffer());
  if (!cifrado) throw new Error('sem licença');
  return new Response(cifrado, { headers: { 'Content-Type': 'application/octet-stream', 'x-jr-cifra': '1', 'x-jr-tipo': tipo } });
}

/** Áudio pronto para tocar a partir do que está guardado (decifra se preciso). */
async function lerGuardado(res: Response): Promise<Blob | null> {
  if (res.headers.get('x-jr-cifra') !== '1') return res.blob(); // baixado antes das contas
  if (!licencaOk()) return null;
  const claro = await decifrar(await res.arrayBuffer());
  return claro ? new Blob([claro], { type: res.headers.get('x-jr-tipo') ?? 'audio/mpeg' }) : null;
}

let licencaOk: () => boolean = () => true;
/** O módulo de conta informa se a licença offline ainda vale. */
export function definirLicenca(f: () => boolean) {
  licencaOk = f;
}

/** Cifra os downloads feitos antes das contas (roda uma vez depois do login). */
export async function cifrarAntigos() {
  if (!config.contas || !(await chaveLicenca())) return;
  try {
    const c = await caches.open(CACHE_OFFLINE);
    for (const req of await c.keys()) {
      const res = await c.match(req);
      if (!res || res.headers.get('x-jr-cifra') === '1') continue;
      await c.put(req, await paraGuardar(res));
    }
  } catch {
    /* tenta de novo na próxima abertura */
  }
}

/**
 * Lê a música baixada do aparelho e devolve um endereço local (blob), sem passar por service worker.
 * Não baixada (ou licença offline vencida): o endereço da internet.
 */
export async function urlTocavel(t: Track): Promise<string> {
  const pronto = locais.get(t.id);
  if (pronto) return pronto;
  if (useOffline.getState().salvas.has(t.id)) {
    try {
      const res = await (await caches.open(CACHE_OFFLINE)).match(chaveLocal(t.id));
      const blob = res ? await lerGuardado(res) : null;
      if (blob) {
        const local = URL.createObjectURL(blob);
        locais.set(t.id, local);
        return local;
      }
    } catch {
      /* cai para a internet */
    }
  }
  return urlRede(t);
}

/**
 * Libera da memória os endereços locais que não são mais usados.
 * Mantém só as músicas indicadas (a atual e a próxima já preparada).
 */
export function manterLocais(ids: (string | undefined)[]) {
  const manter = new Set(ids.filter(Boolean));
  for (const [id, u] of locais) {
    if (!manter.has(id)) {
      URL.revokeObjectURL(u);
      locais.delete(id);
    }
  }
}
