import { create } from 'zustand';
import type { Track } from '@/sources';

interface UiState {
  menuTrack: Track | null;
  menuExtra: { removerDaPlaylist?: { playlistId: string; index: number } } | null;
  playlistPara: Track[] | null;
  abrirMenu: (t: Track, extra?: UiState['menuExtra']) => void;
  fecharMenu: () => void;
  escolherPlaylist: (tracks: Track[]) => void;
  fecharPlaylist: () => void;
}

export const useUi = create<UiState>()((set) => ({
  menuTrack: null,
  menuExtra: null,
  playlistPara: null,
  abrirMenu: (menuTrack, menuExtra = null) => set({ menuTrack, menuExtra }),
  fecharMenu: () => set({ menuTrack: null, menuExtra: null }),
  escolherPlaylist: (playlistPara) => set({ playlistPara, menuTrack: null }),
  fecharPlaylist: () => set({ playlistPara: null }),
}));
