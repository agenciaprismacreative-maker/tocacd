import { useRef, useState } from 'react';
import { engine } from '@/audio/AudioEngine';
import { formatarTempo } from '@/lib/format';
import { useEngineTime } from './useEngineTime';

/** Barra de progresso arrastável. Atualiza via rAF direto no DOM. */
export function ProgressBar({ mostrarTempos = true, mono = false, className = '' }: { mostrarTempos?: boolean; mono?: boolean; className?: string }) {
  const trilho = useRef<HTMLDivElement>(null);
  const preench = useRef<HTMLDivElement>(null);
  const bolinha = useRef<HTMLDivElement>(null);
  const tAtual = useRef<HTMLSpanElement>(null);
  const tTotal = useRef<HTMLSpanElement>(null);
  const arrastando = useRef<number | null>(null);
  const [valor, setValor] = useState({ t: 0, d: 0 });
  const ultimoSeg = useRef(-1);

  const pintar = (t: number, d: number) => {
    const p = d > 0 ? Math.min(1, t / d) : 0;
    if (preench.current) preench.current.style.transform = `scaleX(${p})`;
    if (bolinha.current) bolinha.current.style.left = `${p * 100}%`;
    if (tAtual.current) tAtual.current.textContent = formatarTempo(t);
    if (tTotal.current) tTotal.current.textContent = formatarTempo(d);
    const s = Math.floor(t);
    if (s !== ultimoSeg.current) {
      ultimoSeg.current = s;
      setValor({ t: s, d: Math.floor(d) }); // só para leitores de tela (1x por segundo)
    }
  };

  useEngineTime((t, d) => {
    if (arrastando.current == null) pintar(t, d);
  });

  const posicao = (clientX: number) => {
    const r = trilho.current!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * engine.duration;
  };

  return (
    <div className={className}>
      <div
        ref={trilho}
        role="slider"
        tabIndex={0}
        aria-label="Posição da música"
        aria-valuemin={0}
        aria-valuemax={valor.d}
        aria-valuenow={valor.t}
        aria-valuetext={`${formatarTempo(valor.t)} de ${formatarTempo(valor.d)}`}
        className="group relative flex h-6 cursor-pointer touch-none items-center"
        onPointerDown={(e) => {
          if (!engine.duration) return;
          (e.target as Element).setPointerCapture?.(e.pointerId);
          arrastando.current = posicao(e.clientX);
          pintar(arrastando.current, engine.duration);
        }}
        onPointerMove={(e) => {
          if (arrastando.current == null) return;
          arrastando.current = posicao(e.clientX);
          pintar(arrastando.current, engine.duration);
        }}
        onPointerUp={() => {
          if (arrastando.current != null) engine.seek(arrastando.current);
          arrastando.current = null;
        }}
        onPointerCancel={() => (arrastando.current = null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') engine.seek(engine.currentTime + 5);
          else if (e.key === 'ArrowLeft') engine.seek(engine.currentTime - 5);
          else return;
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <div className="relative h-1 w-full overflow-hidden rounded-full bg-white/20">
          <div ref={preench} className="absolute inset-0 origin-left scale-x-0 rounded-full bg-texto group-hover:bg-ciano-brilho" />
        </div>
        <div
          ref={bolinha}
          className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-texto opacity-100 shadow md:opacity-0 md:group-hover:opacity-100"
          style={{ left: 0 }}
        />
      </div>
      {mostrarTempos && (
        <div className={`mt-1 flex justify-between text-xs tabular-nums text-texto-2 ${mono ? 'font-mono text-sm' : ''}`}>
          <span ref={tAtual}>0:00</span>
          <span ref={tTotal}>0:00</span>
        </div>
      )}
    </div>
  );
}

/** Barra fina (mini player), sem interação. */
export function ProgressFina() {
  const ref = useRef<HTMLDivElement>(null);
  useEngineTime((t, d) => {
    if (ref.current) ref.current.style.transform = `scaleX(${d > 0 ? Math.min(1, t / d) : 0})`;
  });
  return (
    <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/25" aria-hidden>
      <div ref={ref} className="h-full w-full origin-left scale-x-0 bg-white" />
    </div>
  );
}
