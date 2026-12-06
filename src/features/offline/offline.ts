import { create } from 'zustand';
import { streamUrl, type Track } from '@/sources';
import { config } from '@/lib/config';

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
            const res = await fetch(streamUrl(t), { mode: 'cors' });
            if (!res.ok) throw new Error(String(res.status));
            await c.put(chaveLocal(t.id), res);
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

/**
 * Lê a música baixada do aparelho e devolve um endereço local (blob), sem passar por service worker.
 * Não baixada: o endereço normal da internet.
 */
export async function urlTocavel(t: Track): Promise<string> {
  const url = streamUrl(t);
  const pronto = locais.get(t.id);
  if (pronto) return pronto;
  if (!useOffline.getState().salvas.has(t.id)) return url;
  try {
    const res = await (await caches.open(CACHE_OFFLINE)).match(chaveLocal(t.id));
    if (!res) return url;
    const local = URL.createObjectURL(await res.blob());
    locais.set(t.id, local);
    return local;
  } catch {
    return url;
  }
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
