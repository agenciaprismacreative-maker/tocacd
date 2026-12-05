import { create } from 'zustand';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface InstallState {
  evento: BeforeInstallPromptEvent | null;
  instalar: () => Promise<boolean>;
}

export const useInstall = create<InstallState>()((set, get) => ({
  evento: null,
  instalar: async () => {
    const e = get().evento;
    if (!e) return false;
    await e.prompt();
    const r = await e.userChoice;
    set({ evento: null });
    return r.outcome === 'accepted';
  },
}));

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    useInstall.setState({ evento: e as BeforeInstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => useInstall.setState({ evento: null }));
}
