import { create } from 'zustand';
import { AnimatePresence, motion } from 'framer-motion';

interface ToastState {
  msg: string | null;
  mostrar: (m: string) => void;
}
let timer: ReturnType<typeof setTimeout> | null = null;
export const useToast = create<ToastState>()((set) => ({
  msg: null,
  mostrar: (msg) => {
    if (timer) clearTimeout(timer);
    set({ msg });
    timer = setTimeout(() => set({ msg: null }), 2400);
  },
}));
export const toast = (m: string) => useToast.getState().mostrar(m);

export function ToastHost({ extra }: { extra?: string | null }) {
  const msg = useToast((s) => s.msg);
  const texto = extra ?? msg;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--safe-bottom)+140px)] z-[70] flex justify-center px-4 lg:bottom-28" aria-live="polite">
      <AnimatePresence>
        {texto && (
          <motion.div
            key={texto}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-full border border-grafite bg-carbono-2 px-4 py-2.5 text-sm shadow-lg"
          >
            {texto}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
