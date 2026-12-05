import { create } from 'zustand';
import { db, kvGet, kvSet, type Playlist } from '@/db/db';
import type { Track } from '@/sources';

const MAX_HIST = 50;

interface LibraryState {
  pronto: boolean;
  favIds: Set<string>;
  favoritos: Track[];
  playlists: Playlist[];
  historico: Track[];
  /** Faixas marcadas com "não curti": puladas nas filas e fora das sugestões. */
  dislikes: Map<string, Track>;
  /** Quantas vezes cada faixa foi tocada (base das sugestões). */
  plays: Map<string, { t: Track; n: number }>;
  toggleDislike: (t: Track) => boolean;
  carregar: () => Promise<void>;
  toggleFavorito: (t: Track) => void;
  registrarTocada: (t: Track) => void;
  criarPlaylist: (nome: string, tracks?: Track[], descricao?: string) => string;
  editarPlaylist: (id: string, dados: { nome: string; descricao?: string }) => void;
  renomearPlaylist: (id: string, nome: string) => void;
  excluirPlaylist: (id: string) => void;
  adicionarNaPlaylist: (id: string, tracks: Track[]) => void;
  removerDaPlaylist: (id: string, index: number) => void;
  reordenarPlaylist: (id: string, de: number, para: number) => void;
  definirFaixas: (id: string, tracks: Track[]) => void;
  exportar: () => string;
  importar: (json: string) => Promise<{ favoritos: number; playlists: number }>;
}

const silencioso = (p: Promise<unknown>) => p.catch(() => undefined);
const novoId = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export function mover<T>(arr: T[], de: number, para: number): T[] {
  const c = arr.slice();
  const [x] = c.splice(de, 1);
  c.splice(para, 0, x);
  return c;
}

export const useLibrary = create<LibraryState>()((set, get) => {
  const salvarPlaylist = (p: Playlist) => silencioso(db.playlists.put(p));
  const atualizarPlaylist = (id: string, fn: (p: Playlist) => Playlist) => {
    let alterada: Playlist | undefined;
    set((s) => ({
      playlists: s.playlists.map((p) => (p.id === id ? (alterada = { ...fn(p), updatedAt: Date.now() }) : p)),
    }));
    if (alterada) salvarPlaylist(alterada);
  };

  return {
    pronto: false,
    favIds: new Set(),
    favoritos: [],
    playlists: [],
    historico: [],
    dislikes: new Map(),
    plays: new Map(),

    carregar: async () => {
      try {
        const [favs, pls, hist] = await Promise.all([
          db.favoritos.orderBy('addedAt').reverse().toArray(),
          db.playlists.orderBy('updatedAt').reverse().toArray(),
          db.historico.orderBy('playedAt').reverse().toArray(),
        ]);
        const dl = (await kvGet<Track[]>('dislikes')) ?? [];
        const plays = new Map<string, { t: Track; n: number }>();
        for (const h of hist) {
          const p = plays.get(h.trackId);
          if (p) p.n++;
          else plays.set(h.trackId, { t: h.track, n: 1 });
        }
        const vistos = new Set<string>();
        const historico: Track[] = [];
        for (const h of hist) {
          if (vistos.has(h.trackId)) continue;
          vistos.add(h.trackId);
          historico.push(h.track);
          if (historico.length >= MAX_HIST) break;
        }
        set({
          pronto: true,
          favIds: new Set(favs.map((f) => f.trackId)),
          favoritos: favs.map((f) => f.track),
          playlists: pls,
          historico,
          plays,
          dislikes: new Map(dl.map((t) => [t.id, t])),
        });
      } catch {
        set({ pronto: true });
      }
    },

    toggleDislike: (t) => {
      const m = new Map(get().dislikes);
      const agora = !m.has(t.id);
      if (agora) m.set(t.id, t);
      else m.delete(t.id);
      set({ dislikes: m });
      // não curtir tira das curtidas
      if (agora && get().favIds.has(t.id)) get().toggleFavorito(t);
      kvSet('dislikes', [...m.values()]);
      return agora;
    },

    toggleFavorito: (t) => {
      const { favIds, favoritos } = get();
      const ids = new Set(favIds);
      if (ids.has(t.id)) {
        ids.delete(t.id);
        set({ favIds: ids, favoritos: favoritos.filter((f) => f.id !== t.id) });
        silencioso(db.favoritos.delete(t.id));
      } else {
        ids.add(t.id);
        set({ favIds: ids, favoritos: [t, ...favoritos] });
        if (get().dislikes.has(t.id)) {
          const m = new Map(get().dislikes);
          m.delete(t.id);
          set({ dislikes: m });
          kvSet('dislikes', [...m.values()]);
        }
        silencioso(db.favoritos.put({ trackId: t.id, track: t, addedAt: Date.now() }));
      }
    },

    registrarTocada: (t) => {
      set((s) => {
        const plays = new Map(s.plays);
        const p = plays.get(t.id);
        plays.set(t.id, { t, n: (p?.n ?? 0) + 1 });
        return { historico: [t, ...s.historico.filter((h) => h.id !== t.id)].slice(0, MAX_HIST), plays };
      });
      silencioso(
        (async () => {
          await db.historico.add({ trackId: t.id, track: t, playedAt: Date.now() });
          const total = await db.historico.count();
          if (total > 5000) {
            const antigos = await db.historico.orderBy('playedAt').limit(total - 4000).primaryKeys();
            await db.historico.bulkDelete(antigos);
          }
        })(),
      );
    },

    criarPlaylist: (nome, tracks = [], descricao) => {
      const d = descricao?.trim();
      const p: Playlist = { id: novoId(), name: nome.trim() || 'Nova playlist', ...(d ? { descricao: d } : {}), tracks, createdAt: Date.now(), updatedAt: Date.now() };
      set((s) => ({ playlists: [p, ...s.playlists] }));
      salvarPlaylist(p);
      return p.id;
    },
    editarPlaylist: (id, { nome, descricao }) =>
      atualizarPlaylist(id, (p) => ({ ...p, name: nome.trim() || p.name, descricao: descricao?.trim() || undefined })),
    renomearPlaylist: (id, nome) => atualizarPlaylist(id, (p) => ({ ...p, name: nome.trim() || p.name })),
    excluirPlaylist: (id) => {
      set((s) => ({ playlists: s.playlists.filter((p) => p.id !== id) }));
      silencioso(db.playlists.delete(id));
    },
    adicionarNaPlaylist: (id, tracks) =>
      atualizarPlaylist(id, (p) => {
        const existentes = new Set(p.tracks.map((t) => t.id));
        return { ...p, tracks: [...p.tracks, ...tracks.filter((t) => !existentes.has(t.id))] };
      }),
    removerDaPlaylist: (id, index) =>
      atualizarPlaylist(id, (p) => ({ ...p, tracks: p.tracks.filter((_, i) => i !== index) })),
    reordenarPlaylist: (id, de, para) => atualizarPlaylist(id, (p) => ({ ...p, tracks: mover(p.tracks, de, para) })),

    definirFaixas: (id, tracks) => atualizarPlaylist(id, (p) => ({ ...p, tracks })),

    exportar: () => {
      const { favoritos, playlists } = get();
      return JSON.stringify({ app: 'jr-player', versao: 1, exportadoEm: new Date().toISOString(), favoritos, playlists }, null, 2);
    },
    importar: async (json) => {
      const data = JSON.parse(json) as { app?: string; favoritos?: Track[]; playlists?: Playlist[] };
      if (data.app !== 'jr-player') throw new Error('Arquivo não é um backup do JR Player.');
      const favs = Array.isArray(data.favoritos) ? data.favoritos.filter((t) => t && t.id) : [];
      const pls = Array.isArray(data.playlists) ? data.playlists.filter((p) => p && p.id && Array.isArray(p.tracks)) : [];
      const agora = Date.now();
      await db.transaction('rw', db.favoritos, db.playlists, async () => {
        await db.favoritos.bulkPut(favs.map((t, i) => ({ trackId: t.id, track: t, addedAt: agora - i })));
        await db.playlists.bulkPut(pls);
      });
      await get().carregar();
      return { favoritos: favs.length, playlists: pls.length };
    },
  };
});
