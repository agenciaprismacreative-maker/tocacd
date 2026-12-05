import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, type ReactNode } from 'react';

/** Painel inferior no celular, caixa centralizada em telas largas. */
export function Sheet({ aberto, onFechar, titulo, children }: { aberto: boolean; onFechar: () => void; titulo?: string; children: ReactNode }) {
  useEffect(() => {
    if (!aberto) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onFechar();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [aberto, onFechar]);

  return (
    <AnimatePresence>
      {aberto && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={titulo}>
          <motion.div
            className="absolute inset-0 bg-black/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onFechar}
          />
          <motion.div
            className="relative max-h-[80dvh] w-full overflow-hidden rounded-t-2xl border border-grafite bg-carbono-2 pb-safe md:w-[420px] md:rounded-2xl md:pb-0"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, i) => (i.offset.y > 80 || i.velocity.y > 500) && onFechar()}
          >
            <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-grafite md:hidden" />
            {titulo && <p className="px-5 pb-2 pt-3 text-base font-semibold">{titulo}</p>}
            <div className="rolagem max-h-[70dvh] pb-3">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function SheetItem({ icone, children, onClick, perigo }: { icone: ReactNode; children: ReactNode; onClick: () => void; perigo?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`flex min-h-[48px] w-full items-center gap-4 px-5 text-left text-sm hover:bg-white/5 ${perigo ? 'text-pico' : ''}`}
    >
      <span className="text-texto-2">{icone}</span>
      {children}
    </button>
  );
}
