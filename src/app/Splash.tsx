import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { prefersReducedMotion } from '@/lib/platform';
import '@/styles/logo-anim.css';

const DURACAO = 2500;

/** Animação da logo JR Design (camadas recortadas do PNG; CSS em styles/logo-anim.css). */
export function LogoAnimada({ className = '' }: { className?: string }) {
  return (
    <div className={`jr-logo ${className}`} aria-hidden>
      <div className="camada moldura" />
      <div className="camada j" />
      <div className="camada r" />
      <span className="onda o1" />
      <span className="onda o2" />
      <span className="onda o3" />
      <div className="camada falante" />
      <div className="camada caneta" />
      <div className="camada design" />
      <div className="brilho" />
    </div>
  );
}

/** Abertura: logo animada e depois abre o app. */
export function Splash({ onFim }: { onFim: () => void }) {
  const [visivel, setVisivel] = useState(true);
  const reduzido = prefersReducedMotion();

  useEffect(() => {
    const t = setTimeout(() => setVisivel(false), reduzido ? 500 : DURACAO);
    return () => clearTimeout(t);
  }, [reduzido]);

  return (
    <AnimatePresence onExitComplete={onFim}>
      {visivel && (
        <motion.div
          key="splash"
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-preto"
          exit={{ opacity: 0 }}
          transition={{ duration: reduzido ? 0 : 0.4, ease: 'easeOut' }}
          role="img"
          aria-label="JR Design"
          onClick={() => setVisivel(false)}
        >
          <motion.div
            className="pointer-events-none absolute h-[460px] w-[460px] rounded-full bg-ciano/20 blur-[110px]"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: [0, 0.9, 0.55], scale: [0.6, 1.1, 1] }}
            transition={{ duration: reduzido ? 0 : 1.4, delay: reduzido ? 0 : 0.1 }}
          />
          <LogoAnimada className="relative" />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
