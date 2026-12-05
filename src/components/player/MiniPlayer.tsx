import { motion } from 'framer-motion';
import { usePlayer } from '@/store/player';
import { Cover } from '@/components/ui/Cover';
import { FavButton } from '@/components/library/FavButton';
import { useCor } from '@/lib/useCor';
import { PlayButton } from './Controls';
import { ProgressFina } from './ProgressBar';

/** Mini player tingido com a cor da capa (celular e tablet). Toque ou arraste para cima para expandir. */
export function MiniPlayer() {
  const t = usePlayer((s) => s.queue[s.index]);
  const expanded = usePlayer((s) => s.expanded);
  const setExpanded = usePlayer((s) => s.setExpanded);
  const pasta = t ? (t.folderPath[t.folderPath.length - 1] ?? t.title) : '';
  const cor = useCor(t?.coverFileId, pasta);
  if (!t) return null;
  return (
    <motion.div
      drag="y"
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={0.2}
      onDragEnd={(_, i) => i.offset.y < -30 && setExpanded(true)}
      className="chanfro relative mx-2 overflow-hidden bg-[#0b0e11] shadow-[0_4px_20px_rgba(0,0,0,0.6)]"
    >
      {/* cor da capa só como brilho lateral + filete */}
      <div className="absolute inset-0 opacity-45 transition-colors duration-500" style={{ background: `linear-gradient(90deg, ${cor}, transparent 75%)` }} aria-hidden />
      <div className="absolute inset-y-0 left-0 w-[3px] bg-ciano" aria-hidden />
      <div
        role="button"
        tabIndex={0}
        aria-label={`Abrir player: ${t.title}, ${t.artist}`}
        onClick={() => setExpanded(true)}
        onKeyDown={(e) => e.key === 'Enter' && setExpanded(true)}
        className="relative flex h-[58px] cursor-pointer items-center gap-2.5 pl-2 pr-1"
      >
        {!expanded ? (
          <motion.div layoutId="capa-player" className="chanfro-sm h-10 w-10 shrink-0 overflow-hidden" transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}>
            <Cover fileId={t.coverFileId} nome={pasta} className="h-full w-full" />
          </motion.div>
        ) : (
          <div className="h-10 w-10 shrink-0" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{t.title}</p>
          <p className="rotulo truncate !text-[11px] !tracking-[0.08em] text-white/70">{t.artist}</p>
        </div>
        <FavButton track={t} size={22} className="text-white" />
        <PlayButton tamanho={44} variante="limpo" />
      </div>
      <div className="relative px-2">
        <ProgressFina />
      </div>
    </motion.div>
  );
}
