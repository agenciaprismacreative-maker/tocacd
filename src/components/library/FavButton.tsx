import { Heart } from 'lucide-react';
import { motion } from 'framer-motion';
import { useLibrary } from '@/store/library';
import type { Track } from '@/sources';

export function FavButton({ track, size = 20, className = '' }: { track: Track; size?: number; className?: string }) {
  const fav = useLibrary((s) => s.favIds.has(track.id));
  const toggle = useLibrary((s) => s.toggleFavorito);
  return (
    <button
      aria-label={fav ? 'Remover das favoritas' : 'Adicionar às favoritas'}
      aria-pressed={fav}
      onClick={(e) => {
        e.stopPropagation();
        toggle(track);
      }}
      className={`alvo inline-flex items-center justify-center rounded-full ${fav ? 'text-ciano-brilho' : 'text-texto-2 hover:text-texto'} ${className}`}
    >
      <motion.span key={String(fav)} initial={{ scale: fav ? 0.6 : 1 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 15 }}>
        <Heart size={size} fill={fav ? 'currentColor' : 'none'} />
      </motion.span>
    </button>
  );
}
