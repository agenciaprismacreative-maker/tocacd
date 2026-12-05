import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Acesso, Atualizacao } from '@/features/access/accessService';

export type Ordenacao = 'original' | 'titulo' | 'artista';
export type VistaPlayer = 'capa' | 'painel';
/** "normal": player atual. "paredao": player retrô de som automotivo (display em pontos). */
export type ModoPlayer = 'normal' | 'paredao';
export type Iluminacao = 'ambar' | 'verde' | 'vermelho' | 'azul' | 'rgb';

interface SettingsState {
  acesso: Acesso | null;
  ativa: number;
  ordenacao: Ordenacao;
  vista: VistaPlayer;
  bannerInstalarDispensado: boolean;
  volume: number;
  /** Fundo do player: "auto" (gira entre os renders), "off" ou o id de um vídeo. */
  fundo: string;
  setFundo: (f: string) => void;
  modo: ModoPlayer;
  setModo: (m: ModoPlayer) => void;
  iluminacao: Iluminacao;
  setIluminacao: (i: Iluminacao) => void;
  /** Reforço de volume: 1 (normal), 1.5 ou 2 (com limitador). */
  reforco: number;
  setReforco: (r: number) => void;
  /** iPhone/iPad: volume controlado pelo app (som passa pelo Web Audio). */
  volumeApp: boolean;
  setVolumeApp: (v: boolean) => void;
  entrar: (a: Acesso) => void;
  sair: () => void;
  setAtiva: (i: number) => void;
  setOrdenacao: (o: Ordenacao) => void;
  setVista: (v: VistaPlayer) => void;
  dispensarBanner: () => void;
  setVolume: (v: number) => void;
}

const armazenamentoSeguro = createJSONStorage(() => {
  try {
    const k = '__jr_teste__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return localStorage;
  } catch {
    const mem = new Map<string, string>();
    return {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    };
  }
});

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      acesso: null,
      ativa: 0,
      ordenacao: 'original',
      vista: 'capa',
      bannerInstalarDispensado: false,
      volume: 1,
      fundo: 'auto',
      setFundo: (fundo) => set({ fundo }),
      modo: 'normal',
      setModo: (modo) => set({ modo }),
      iluminacao: 'ambar',
      setIluminacao: (iluminacao) => set({ iluminacao }),
      reforco: 1,
      setReforco: (reforco) => set({ reforco }),
      volumeApp: false,
      setVolumeApp: (volumeApp) => set({ volumeApp }),
      entrar: (acesso) => set({ acesso, ativa: 0 }),
      sair: () => set({ acesso: null, ativa: 0 }),
      setAtiva: (ativa) => set({ ativa }),
      setOrdenacao: (ordenacao) => set({ ordenacao }),
      setVista: (vista) => set({ vista }),
      dispensarBanner: () => set({ bannerInstalarDispensado: true }),
      setVolume: (volume) => set({ volume }),
    }),
    { name: 'jr-settings', storage: armazenamentoSeguro, version: 1 },
  ),
);

export function useAtualizacaoAtiva(): Atualizacao | null {
  return useSettings((s) => s.acesso?.atualizacoes[Math.min(s.ativa, s.acesso.atualizacoes.length - 1)] ?? null);
}
