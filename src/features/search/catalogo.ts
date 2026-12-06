import { create } from 'zustand';
import { db } from '@/db/db';
import { getSource, type Track } from '@/sources';
import { normalizar } from '@/lib/normalize';
import { nomePasta } from '@/lib/names';

interface Entrada {
  t: Track;
  titulo: string;
  artista: string;
  pasta: string;
}

/** Mude quando o parser de nomes mudar, para reconstruir o índice salvo. */
const VERSAO_INDICE = 3;

export interface ResultadoArtista {
  nome: string;
  tracks: Track[];
}
export interface ResultadoPasta {
  id: string;
  nome: string;
  caminho: string[];
  total: number;
  coverFileId?: string;
}
export interface Resultados {
  musicas: Track[];
  artistas: ResultadoArtista[];
  pastas: ResultadoPasta[];
}

interface CatalogoState {
  rootId: string | null;
  status: 'idle' | 'indexando' | 'pronto' | 'erro';
  feitas: number;
  total: number;
  entradas: Entrada[];
  iniciar: (rootId: string, forcar?: boolean) => Promise<void>;
  buscar: (q: string) => Resultados;
}

let geracao = 0;

function preparar(tracks: Track[]): Entrada[] {
  return tracks.map((t) => ({
    t,
    titulo: normalizar(t.title),
    artista: normalizar(t.artist),
    pasta: normalizar(nomePasta(t.folderPath[t.folderPath.length - 1] ?? '')),
  }));
}

export const useCatalogo = create<CatalogoState>()((set, get) => ({
  rootId: null,
  status: 'idle',
  feitas: 0,
  total: 0,
  entradas: [],

  iniciar: async (rootId, forcar = false) => {
    if (!forcar && get().rootId === rootId && get().status !== 'erro') return;
    const minha = ++geracao;
    set({ rootId, status: 'indexando', feitas: 0, total: 0, entradas: [] });
    try {
      if (!forcar) {
        const salvo = await db.catalogo.get(rootId).catch(() => undefined);
        // R2 lê um manifest só (rápido e sempre atual); cache vale para o Drive e com a mesma versão do parser
        if (salvo?.tracks?.length && (salvo as { v?: number }).v === VERSAO_INDICE && !rootId.startsWith('r2d:')) {
          if (minha === geracao) set({ status: 'pronto', entradas: preparar(salvo.tracks) });
          return;
        }
      }
      const tracks = await getSource(rootId).buildIndex(rootId, (feitas, total) => {
        if (minha === geracao) set({ feitas, total });
      });
      if (minha !== geracao) return;
      set({ status: 'pronto', entradas: preparar(tracks) });
      db.catalogo.put({ rootId, tracks, builtAt: Date.now(), v: VERSAO_INDICE } as never).catch(() => undefined);
    } catch {
      // sem internet: usa a última cópia salva do catálogo (qualquer fonte)
      const salvo = await db.catalogo.get(rootId).catch(() => undefined);
      if (minha !== geracao) return;
      if (salvo?.tracks?.length) set({ status: 'pronto', entradas: preparar(salvo.tracks) });
      else set({ status: 'erro' });
    }
  },

  buscar: (q) => {
    const termos = normalizar(q).split(' ').filter(Boolean);
    const vazio: Resultados = { musicas: [], artistas: [], pastas: [] };
    if (!termos.length) return vazio;
    const bate = (s: string) => termos.every((t) => s.includes(t));
    const musicas: Track[] = [];
    const artistas = new Map<string, ResultadoArtista>();
    const pastas = new Map<string, ResultadoPasta>();
    for (const e of get().entradas) {
      if (bate(`${e.titulo} ${e.artista} ${e.pasta}`) && musicas.length < 300) musicas.push(e.t);
      if (bate(e.artista)) {
        const k = e.artista;
        const a = artistas.get(k) ?? { nome: e.t.artist, tracks: [] };
        a.tracks.push(e.t);
        artistas.set(k, a);
      }
      if (bate(e.pasta)) {
        const p = pastas.get(e.t.folderId) ?? {
          id: e.t.folderId,
          nome: e.t.folderPath[e.t.folderPath.length - 1] ?? '',
          caminho: e.t.folderPath,
          total: 0,
          coverFileId: e.t.coverFileId,
        };
        p.total++;
        pastas.set(e.t.folderId, p);
      }
    }
    return {
      musicas,
      artistas: [...artistas.values()].sort((a, b) => b.tracks.length - a.tracks.length).slice(0, 50),
      pastas: [...pastas.values()].slice(0, 50),
    };
  },
}));
