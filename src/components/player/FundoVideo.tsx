import { AnimatePresence, motion } from 'framer-motion';
import { useMemo } from 'react';
import { useRender } from '@/lib/render';
import { useSettings } from '@/store/settings';
import { prefersReducedMotion } from '@/lib/platform';

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Vídeo de fundo do player (renders 3D da JR Design), bem opaco para não
 * competir com os controles. "auto" troca de vídeo conforme a pasta.
 */
export function FundoVideo({ chave }: { chave: string }) {
  const fundos = useRender((s) => s.fundos);
  const escolha = useSettings((s) => s.fundo);
  const f = useMemo(() => {
    if (!fundos.length) return null;
    return fundos.find((x) => x.id === escolha) ?? fundos[hash(chave) % fundos.length];
  }, [fundos, escolha, chave]);
  if (!f) return null;
  const parado = prefersReducedMotion();
  return (
    <AnimatePresence initial={false}>
      <motion.div
        key={f.id}
        className="pointer-events-none absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.8 }}
        aria-hidden
      >
        {parado ? (
          <img src={f.poster} alt="" className="h-full w-full object-cover opacity-[0.18]" />
        ) : (
          <video
            src={f.video}
            poster={f.poster}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            disablePictureInPicture
            className="h-full w-full scale-105 object-cover opacity-[0.18] saturate-[1.1]"
          />
        )}
      </motion.div>
    </AnimatePresence>
  );
}
