// Repertório montado a partir dos arquivos que existem no R2.
// O manifest.json publicado só dá o nome da atualização e a ordem das pastas: quem manda são os arquivos.
import { assinarLista, type R2Cred } from './presign.ts';

export interface Arquivo {
  k: string; // caminho sem o prefixo
  s: number; // tamanho
}
export interface Pasta {
  id: string;
  nome: string;
  pai: string | null;
  capa?: string;
}
export interface Manifest {
  versao: 1;
  nome: string;
  geradoEm: string;
  pastas: Pasta[];
  faixas: { k: string; p: string; s?: number }[];
}

const AUDIO = new Set(['mp3', 'm4a', 'aac', 'wav', 'flac']);
const CAPAS = ['capa.jpg', 'capa.png', 'cover.jpg', 'cover.png', 'folder.jpg'];
const ext = (n: string) => n.slice(n.lastIndexOf('.') + 1).toLowerCase();
const nomeDe = (k: string) => k.slice(k.lastIndexOf('/') + 1);
const paiDe = (k: string) => (k.includes('/') ? k.slice(0, k.lastIndexOf('/')) : '');
const ordem = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

const xml = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');
const campo = (bloco: string, nome: string) => bloco.match(new RegExp(`<${nome}>([^<]*)</${nome}>`))?.[1] ?? '';

/** Lê uma página da listagem do R2 (nomes vêm codificados como endereço). */
export function lerPagina(texto: string, prefixo: string): { arquivos: Arquivo[]; continuar: string } {
  const arquivos: Arquivo[] = [];
  for (const [, bloco] of texto.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
    const chave = decodeURIComponent(xml(campo(bloco, 'Key')).replace(/\+/g, '%20'));
    if (chave.startsWith(prefixo)) arquivos.push({ k: chave.slice(prefixo.length), s: Number(campo(bloco, 'Size')) });
  }
  return { arquivos, continuar: campo(texto, 'IsTruncated') === 'true' ? xml(campo(texto, 'NextContinuationToken')) : '' };
}

/** Ordem usada pelo R2 (bytes UTF-8, igual à ordem dos códigos dos caracteres). */
export function antes(a: string, b: string): number {
  const x = [...a];
  const y = [...b];
  for (let i = 0; i < x.length && i < y.length; i++) if (x[i] !== y[i]) return x[i].codePointAt(0)! - y[i].codePointAt(0)!;
  return x.length - y.length;
}

/** Lista os arquivos depois de `inicio` até `fim` (inclusive). Sem limites, lista tudo. */
async function listarTrecho(c: R2Cred, prefixo: string, inicio: string, fim: string): Promise<Arquivo[]> {
  const todos: Arquivo[] = [];
  let continuar = '';
  for (let i = 0; i < 100; i++) {
    const res = await fetch(await assinarLista(c, prefixo, continuar, inicio && prefixo + inicio), { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`R2 ${res.status}`);
    const p = lerPagina(await res.text(), prefixo);
    todos.push(...p.arquivos);
    const ultimo = p.arquivos.at(-1)?.k ?? '';
    if (!p.continuar || (fim && antes(ultimo, fim) >= 0)) return fim ? todos.filter((a) => antes(a.k, fim) <= 0) : todos;
    continuar = p.continuar;
  }
  throw new Error('listagem longa demais');
}

/**
 * Lista tudo. As músicas já conhecidas servem só de marco para dividir a listagem em trechos
 * simultâneos (cada um continua até o próximo marco, então arquivo novo nunca fica de fora).
 */
export async function listarArquivos(c: R2Cred, prefixo: string, conhecidas: string[] = []): Promise<Arquivo[]> {
  const ordenadas = [...conhecidas].sort(antes);
  const marcos = ordenadas.filter((_, i) => i > 0 && i % 800 === 0);
  const trechos = await Promise.all(['', ...marcos].map((m, i) => listarTrecho(c, prefixo, m, marcos[i] ?? '')));
  return trechos.flat();
}

/** Junta a lista publicada (nome e ordem das pastas) com os arquivos que existem de verdade. */
export function conciliar(publicado: Manifest | null, arquivos: Arquivo[]): Manifest {
  const faixasDe = new Map<string, Arquivo[]>();
  const capaDe = new Map<string, string>();
  for (const a of arquivos) {
    const nome = nomeDe(a.k);
    if (!nome || nome.startsWith('.') || !a.s) continue;
    const pasta = paiDe(a.k);
    if (AUDIO.has(ext(nome))) {
      const l = faixasDe.get(pasta);
      if (l) l.push(a);
      else faixasDe.set(pasta, [a]);
    } else {
      const novo = CAPAS.indexOf(nome.toLowerCase());
      const atual = capaDe.get(pasta);
      if (novo >= 0 && (atual === undefined || novo < CAPAS.indexOf(nomeDe(atual).toLowerCase()))) capaDe.set(pasta, a.k);
    }
  }

  // pastas com música e todas as pastas acima delas
  const vivas = new Set<string>(['']);
  for (const p of faixasDe.keys()) for (let id = p; id; id = paiDe(id)) vivas.add(id);

  const nomePublicado = new Map((publicado?.pastas ?? []).map((p) => [p.id, p.nome]));
  const filhas = new Map<string, string[]>();
  const incluir = (id: string) => {
    const l = filhas.get(paiDe(id)) ?? [];
    l.push(id);
    filhas.set(paiDe(id), l);
  };
  // as que já existiam mantêm a ordem; as novas entram no lugar pelo nome
  const conhecidas = (publicado?.pastas ?? []).map((p) => p.id).filter((id) => id && vivas.has(id));
  conhecidas.forEach(incluir);
  const jaTem = new Set(conhecidas);
  for (const id of [...vivas].filter((v) => v && !jaTem.has(v)).sort(ordem.compare)) {
    const l = filhas.get(paiDe(id)) ?? [];
    const i = l.findIndex((x) => ordem.compare(nomeDe(x), nomeDe(id)) > 0);
    l.splice(i < 0 ? l.length : i, 0, id);
    filhas.set(paiDe(id), l);
  }

  const raiz = publicado?.nome || 'Atualização';
  const pastas: Pasta[] = [];
  const faixas: Manifest['faixas'] = [];
  const visitar = (id: string) => {
    const capa = capaDe.get(id);
    pastas.push({ id, nome: id ? (nomePublicado.get(id) ?? nomeDe(id)) : raiz, pai: id ? paiDe(id) : null, ...(capa ? { capa } : {}) });
    const lista = (faixasDe.get(id) ?? []).sort((a, b) => ordem.compare(nomeDe(a.k), nomeDe(b.k)));
    for (const a of lista) faixas.push({ k: a.k, p: id, s: a.s });
    (filhas.get(id) ?? []).forEach(visitar);
  };
  visitar('');
  return { versao: 1, nome: raiz, geradoEm: publicado?.geradoEm ?? '', pastas, faixas };
}

/** Muda sempre que entra, sai ou troca alguma música, pasta ou capa. */
export async function versaoDe(m: Manifest): Promise<string> {
  const texto = JSON.stringify([m.nome, m.pastas, m.faixas]);
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)));
  return [...h.slice(0, 10)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
