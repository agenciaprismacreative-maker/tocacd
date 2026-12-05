import { motion } from 'framer-motion';
import { ListMusic, Maximize2, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, ThumbsDown } from 'lucide-react';
import { useRef } from 'react';
import { usePlayer } from '@/store/player';
import { useLibrary } from '@/store/library';
import { Cover } from '@/components/ui/Cover';
import { FavButton } from '@/components/library/FavButton';
import { formatarTempo } from '@/lib/format';
import { PlayButton } from './Controls';
import { ProgressBar } from './ProgressBar';
import { Volume } from './Volume';
import { Visualizer } from './Visualizer';
import { useEngineTime } from './useEngineTime';

function Tempo({ total = false }: { total?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEngineTime((t, d) => {
    if (ref.current) ref.current.textContent = formatarTempo(total ? d : t);
  });
  return <span ref={ref} className={`w-11 shrink-0 font-mono text-[13px] tabular-nums ${total ? 'text-left text-texto-2' : 'text-right text-ciano-brilho'}`}>0:00</span>;
}

/** Barra do player fixa na base (iPad paisagem e desktop). */
export function PlayerBar({ onFila, filaAberta }: { onFila?: () => void; filaAberta?: boolean }) {
  const t = usePlayer((s) => s.queue[s.index]);
  const expanded = usePlayer((s) => s.expanded);
  const playing = usePlayer((s) => s.playing);
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  const rejeitada = useLibrary((s) => (t ? s.dislikes.has(t.id) : false));
  const { setExpanded, toggleShuffle, cycleRepeat, proxima, anterior, naoCurtir } = usePlayer.getState();
  if (!t) return <div className="h-[76px]" />;
  const pasta = t.folderPath[t.folderPath.length - 1] ?? t.title;
  const sec = 'inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors';
  return (
    <div className="grid h-[76px] grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1fr)] items-center gap-4 border-t border-grafite bg-[#07090b] px-3">
      <div className="flex min-w-0 items-center gap-3">
        <button onClick={() => setExpanded(true)} aria-label="Abrir player expandido" className="shrink-0">
          {!expanded ? (
            <motion.div layoutId="capa-player" className="chanfro-sm h-14 w-14 overflow-hidden">
              <Cover fileId={t.coverFileId} nome={pasta} className="h-full w-full" />
            </motion.div>
          ) : (
            <div className="h-14 w-14" />
          )}
        </button>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{t.title}</p>
          <p className="rotulo truncate !text-[11px] !tracking-[0.08em] text-texto-2">{t.artist}</p>
        </div>
        <FavButton track={t} size={18} />
        <button
          aria-label={rejeitada ? 'Desfazer não curti' : 'Não curti'}
          aria-pressed={rejeitada}
          onClick={() => naoCurtir(t)}
          className={`alvo inline-flex items-center justify-center ${rejeitada ? 'text-ciano-brilho' : 'text-texto-2 hover:text-texto'}`}
        >
          <ThumbsDown size={16} fill={rejeitada ? 'currentColor' : 'none'} />
        </button>
      </div>

      {/* "display" central: controles + tempo */}
      <div className="chanfro flex flex-col items-center gap-0.5 bg-black/70 px-4 py-1 shadow-afundado">
        <div className="flex items-center gap-4">
          <button onClick={toggleShuffle} aria-label={shuffle ? 'Desligar aleatório' : 'Ligar aleatório'} aria-pressed={shuffle} className={`${sec} ${shuffle ? 'text-ciano-brilho' : 'text-texto-2 hover:text-texto'}`}>
            <Shuffle size={16} />
          </button>
          <button onClick={anterior} aria-label="Faixa anterior" className={`${sec} text-texto-2 hover:text-texto`}>
            <SkipBack size={18} fill="currentColor" />
          </button>
          <PlayButton tamanho={34} variante="branco" />
          <button onClick={() => proxima()} aria-label="Próxima faixa" className={`${sec} text-texto-2 hover:text-texto`}>
            <SkipForward size={18} fill="currentColor" />
          </button>
          <button
            onClick={cycleRepeat}
            aria-label={repeat === 'off' ? 'Repetir fila' : repeat === 'all' ? 'Repetir faixa' : 'Desligar repetir'}
            aria-pressed={repeat !== 'off'}
            className={`${sec} ${repeat !== 'off' ? 'text-ciano-brilho' : 'text-texto-2 hover:text-texto'}`}
          >
            {repeat === 'one' ? <Repeat1 size={16} /> : <Repeat size={16} />}
          </button>
        </div>
        <div className="flex w-full max-w-[640px] items-center gap-2">
          <Tempo />
          <ProgressBar mostrarTempos={false} className="flex-1" />
          <Tempo total />
        </div>
      </div>

      <div className="flex items-center justify-end gap-1">
        {/* VU de LEDs: o toque de som automotivo */}
        <div className="mr-2 hidden h-6 w-20 xl:block" aria-hidden>
          <Visualizer ativo={!expanded} tocando={playing} modo="espectro" barras={14} />
        </div>
        {onFila && (
          <button aria-label={filaAberta ? 'Fechar fila' : 'Mostrar fila'} aria-pressed={filaAberta} onClick={onFila} className={`alvo inline-flex items-center justify-center ${filaAberta ? 'text-ciano-brilho' : 'text-texto-2 hover:text-texto'}`}>
            <ListMusic size={18} />
          </button>
        )}
        <Volume />
        <button aria-label="Abrir player expandido" onClick={() => setExpanded(true)} className="alvo inline-flex items-center justify-center text-texto-2 hover:text-texto">
          <Maximize2 size={16} />
        </button>
      </div>
    </div>
  );
}
