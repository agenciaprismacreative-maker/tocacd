import { create } from 'zustand';
import { streamUrl, type Track } from '@/sources';

/** Cache onde ficam as músicas baixadas (o service worker entrega daqui quando não há sinal). */
export const CACHE_OFFLINE = 'musicas-offline';
const SIMULTANEOS = 3;

interface Progresso {
  feitas: number;
  total: number;
  erros: number;
}

interface OfflineState {
  /** URLs de áudio já salvas no aparelho. */
  salvas: Set<string>;
  pronto: boolean;
  /** Downloads em andamento, por chave (id da pasta). */
  baixando: Record<string, Progresso>;
  iniciar: () => Promise<void>;
  baixar: (chave: string, tracks: Track[]) => Promise<void>;
}

const disponivel = () => typeof caches !== 'undefined' && 'serviceWorker' in navigator;

export const useOffline = create<OfflineState>()((set, get) => ({
  salvas: new Set(),
  pronto: false,
  baixando: {},

  iniciar: async () => {
    if (!disponivel() || get().pronto) return;
    try {
      const c = await caches.open(CACHE_OFFLINE);
      const chaves = await c.keys();
      set({ salvas: new Set(chaves.map((r) => r.url)), pronto: true });
    } catch {
      set({ pronto: true });
    }
  },

  baixar: async (chave, tracks) => {
    if (!disponivel() || get().baixando[chave]) return;
    // pede para o navegador não apagar os downloads quando faltar espaço
    navigator.storage?.persist?.().catch(() => undefined);
    const c = await caches.open(CACHE_OFFLINE);
    const urls = [...new Set(tracks.map((t) => streamUrl(t)))].filter((u) => !get().salvas.has(u));
    const prog: Progresso = { feitas: tracks.length - urls.length, total: tracks.length, erros: 0 };
    const publicar = () => set((s) => ({ baixando: { ...s.baixando, [chave]: { ...prog } } }));
    publicar();
    let i = 0;
    const trabalhador = async () => {
      while (i < urls.length) {
        const url = urls[i++];
        try {
          const res = await fetch(url, { mode: 'cors' });
          if (!res.ok) throw new Error(String(res.status));
          await c.put(url, res);
          set((s) => ({ salvas: new Set(s.salvas).add(url) }));
          prog.feitas++;
        } catch (e) {
          prog.erros++;
          // sem espaço: para tudo
          if ((e as DOMException)?.name === 'QuotaExceededError') i = urls.length;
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
    return void prog;
  },
}));

/** Quantas destas músicas já estão no aparelho. */
export function contarSalvas(salvas: Set<string>, tracks: Track[]): number {
  let n = 0;
  for (const t of tracks) if (salvas.has(streamUrl(t))) n++;
  return n;
}
