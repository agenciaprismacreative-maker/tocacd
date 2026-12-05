import { Volume1, Volume2, VolumeX } from 'lucide-react';
import { useRef } from 'react';
import { useSettings } from '@/store/settings';
import { isIOS } from '@/lib/platform';

/** Controle de volume (Android e desktop). No iOS o volume é físico: não renderiza. */
export function Volume({ className = '', largura = 'w-24', mostrarValor = false }: { className?: string; largura?: string; mostrarValor?: boolean }) {
  const volume = useSettings((s) => s.volume);
  const setVolume = useSettings((s) => s.setVolume);
  const trilho = useRef<HTMLDivElement>(null);
  const anterior = useRef(1);
  if (isIOS) return null;
  const definir = (x: number) => {
    const r = trilho.current!.getBoundingClientRect();
    setVolume(Math.max(0, Math.min(1, (x - r.left) / r.width)));
  };
  const Icone = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <button
        aria-label={volume === 0 ? 'Ativar som' : 'Silenciar'}
        className="alvo inline-flex items-center justify-center text-texto-2 hover:text-texto"
        onClick={() => {
          if (volume > 0) {
            anterior.current = volume;
            setVolume(0);
          } else setVolume(anterior.current || 1);
        }}
      >
        <Icone size={20} />
      </button>
      <div
        ref={trilho}
        role="slider"
        tabIndex={0}
        aria-label="Volume"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(volume * 100)}
        aria-valuetext={`${Math.round(volume * 100)}%`}
        className={`relative flex h-11 cursor-pointer touch-none items-center ${largura}`}
        onPointerDown={(e) => {
          (e.target as Element).setPointerCapture?.(e.pointerId);
          definir(e.clientX);
        }}
        onPointerMove={(e) => e.buttons && definir(e.clientX)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') setVolume(Math.min(1, volume + 0.05));
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') setVolume(Math.max(0, volume - 0.05));
          else return;
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
          <div className="h-full rounded-full bg-ciano" style={{ width: `${volume * 100}%` }} />
        </div>
        <div className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-texto shadow" style={{ left: `${volume * 100}%` }} />
      </div>
      {mostrarValor && <span className="w-9 shrink-0 text-right font-mono text-xs tabular-nums text-texto-2">{Math.round(volume * 100)}</span>}
    </div>
  );
}
