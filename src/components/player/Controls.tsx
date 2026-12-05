import { Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Loader2 } from 'lucide-react';
import { useRef } from 'react';
import { usePlayer } from '@/store/player';
import { useEngineTime } from './useEngineTime';

type Variante = 'ciano' | 'branco' | 'limpo';

export function PlayButton({ tamanho = 56, anel = false, className = '', variante = 'ciano' }: { tamanho?: number; anel?: boolean; className?: string; variante?: Variante }) {
  const playing = usePlayer((s) => s.playing);
  const buffering = usePlayer((s) => s.buffering);
  const alternar = usePlayer((s) => s.alternar);
  const circ = useRef<SVGCircleElement>(null);
  const r = tamanho / 2 + 3;
  useEngineTime((t, d) => {
    if (anel && circ.current) circ.current.style.strokeDashoffset = String(1 - (d > 0 ? Math.min(1, t / d) : 0));
  });
  const icone = variante === 'limpo' ? Math.round(tamanho * 0.56) : Math.round(tamanho * 0.42);
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        alternar();
      }}
      aria-label={playing ? 'Pausar' : 'Tocar'}
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full transition-transform hover:scale-[1.04] active:scale-95 ${variante === 'ciano' ? 'bg-ciano text-preto' : variante === 'branco' ? 'bg-texto text-preto' : 'text-white'} ${anel ? 'shadow-glow' : ''} ${className}`}
      style={{ width: tamanho, height: tamanho }}
    >
      {anel && (
        <svg className="pointer-events-none absolute -inset-[6px]" width={tamanho + 12} height={tamanho + 12} aria-hidden>
          <circle cx={(tamanho + 12) / 2} cy={(tamanho + 12) / 2} r={r} fill="none" stroke="var(--grafite)" strokeWidth="3" />
          <circle
            ref={circ}
            cx={(tamanho + 12) / 2}
            cy={(tamanho + 12) / 2}
            r={r}
            fill="none"
            stroke="var(--ciano-brilho)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={1}
            style={{ strokeDashoffset: 1, transform: 'rotate(-90deg)', transformOrigin: 'center' }}
            pathLength={1}
          />
        </svg>
      )}
      {buffering && playing ? (
        <Loader2 size={icone} className="animate-spin" />
      ) : playing ? (
        <Pause size={icone} fill="currentColor" />
      ) : (
        <Play size={icone} fill="currentColor" className="translate-x-[2px]" />
      )}
    </button>
  );
}

export function Controls({ tamanho = 64, fisico = false, compacto = false }: { tamanho?: number; fisico?: boolean; compacto?: boolean }) {
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  const { toggleShuffle, cycleRepeat, proxima, anterior } = usePlayer.getState();
  const sec = fisico ? 'botao-fisico h-12 w-12' : 'h-11 w-11';
  const ic = compacto ? 20 : 24;
  return (
    <div className="flex items-center justify-center gap-3 md:gap-5">
      <button
        onClick={toggleShuffle}
        aria-label={shuffle ? 'Desligar aleatório' : 'Ligar aleatório'}
        aria-pressed={shuffle}
        className={`relative inline-flex items-center justify-center rounded-full ${sec} ${shuffle ? 'text-ciano-brilho' : 'text-texto-2'}`}
      >
        <Shuffle size={ic - 4} />
        {shuffle && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-ciano-brilho" />}
      </button>
      <button onClick={anterior} aria-label="Faixa anterior" className={`inline-flex items-center justify-center rounded-full text-texto ${sec}`}>
        <SkipBack size={ic} fill="currentColor" />
      </button>
      <PlayButton tamanho={tamanho} anel={fisico} />
      <button onClick={() => proxima()} aria-label="Próxima faixa" className={`inline-flex items-center justify-center rounded-full text-texto ${sec}`}>
        <SkipForward size={ic} fill="currentColor" />
      </button>
      <button
        onClick={cycleRepeat}
        aria-label={repeat === 'off' ? 'Repetir fila' : repeat === 'all' ? 'Repetir faixa' : 'Desligar repetir'}
        aria-pressed={repeat !== 'off'}
        className={`relative inline-flex items-center justify-center rounded-full ${sec} ${repeat !== 'off' ? 'text-ciano-brilho' : 'text-texto-2'}`}
      >
        {repeat === 'one' ? <Repeat1 size={ic - 4} /> : <Repeat size={ic - 4} />}
        {repeat !== 'off' && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-ciano-brilho" />}
      </button>
    </div>
  );
}
