import Dexie, { type Table } from 'dexie';
import type { Track } from '@/sources';

export interface KV {
  key: string;
  value: unknown;
}
export interface Favorito {
  trackId: string;
  track: Track;
  addedAt: number;
}
export interface Playlist {
  id: string;
  name: string;
  /** Texto livre opcional (ex.: "Pra tocar no paredão"). */
  descricao?: string;
  tracks: Track[];
  createdAt: number;
  updatedAt: number;
}
export interface Historico {
  id?: number;
  trackId: string;
  track: Track;
  playedAt: number;
}
export interface Catalogo {
  rootId: string;
  tracks: Track[];
  builtAt: number;
}

class JrDB extends Dexie {
  kv!: Table<KV, string>;
  favoritos!: Table<Favorito, string>;
  playlists!: Table<Playlist, string>;
  historico!: Table<Historico, number>;
  catalogo!: Table<Catalogo, string>;

  constructor() {
    super('jr-player');
    this.version(1).stores({
      kv: 'key',
      favoritos: 'trackId, addedAt',
      playlists: 'id, updatedAt',
      historico: '++id, trackId, playedAt',
      catalogo: 'rootId',
    });
  }
}

export const db = new JrDB();

export async function kvGet<T>(key: string): Promise<T | undefined> {
  try {
    return (await db.kv.get(key))?.value as T | undefined;
  } catch {
    return undefined;
  }
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  try {
    await db.kv.put({ key, value });
  } catch {
    /* armazenamento indisponível (aba privada): o app segue sem persistir */
  }
}

export async function kvDel(key: string): Promise<void> {
  try {
    await db.kv.delete(key);
  } catch {
    /* ignore */
  }
}
