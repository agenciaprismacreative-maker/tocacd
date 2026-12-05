import { create } from 'zustand';
import { config } from './config';

/**
 * Mídia dos renders 3D (JR Design): capas (webp) e loops de vídeo de fundo.
 * Ficam no R2 em /render/ com um índice render.json gerado pelo script de upload.
 */
export interface FundoVideo {
  id: string;
  nome: string;
  video: string;
  poster: string;
}

interface RenderState {
  capas: string[];
  fundos: FundoVideo[];
  carregado: boolean;
  carregar: () => Promise<void>;
}

export const RENDER_BASE = config.r2ManifestUrl ? new URL('/render/', config.r2ManifestUrl).href : '';

export const useRender = create<RenderState>()((set, get) => ({
  capas: [],
  fundos: [],
  carregado: false,
  carregar: async () => {
    if (get().carregado || !RENDER_BASE) return;
    try {
      const r = await fetch(RENDER_BASE + 'render.json', { cache: 'no-cache' });
      if (!r.ok) throw new Error(String(r.status));
      const j = (await r.json()) as { capas: string[]; fundos: { id: string; nome: string }[] };
      set({
        carregado: true,
        capas: j.capas.map((c) => RENDER_BASE + 'capas/' + c),
        fundos: j.fundos.map((f) => ({ ...f, video: RENDER_BASE + 'fundos/' + f.id + '.mp4', poster: RENDER_BASE + 'fundos/' + f.id + '.jpg' })),
      });
    } catch {
      set({ carregado: true });
    }
  },
}));

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Render escolhido de forma fixa para um nome (mesma pasta, mesma imagem). */
export function capaRender(nome: string, capas: string[]): string | undefined {
  return capas.length ? capas[hash(nome || 'JR') % capas.length] : undefined;
}
