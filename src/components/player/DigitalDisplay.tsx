import { useLayoutEffect, useRef, useState } from 'react';
import { formatarTempo } from '@/lib/format';
import { useEngineTime } from './useEngineTime';

export function Letreiro({ texto, className = '' }: { texto: string; className?: string }) {
  const caixa = useRef<HTMLDivElement>(null);
  const conteudo = useRef<HTMLSpanElement>(null);
  const [desloc, setDesloc] = useState(0);
  useLayoutEffect(() => {
    const medir = () => {
      const c = caixa.current;
      const t = conteudo.current;
      if (!c || !t) return;
      const d = t.scrollWidth - c.clientWidth;
      setDesloc(d > 4 ? d + 16 : 0);
    };
    medir();
    const ro = new ResizeObserver(medir);
    if (caixa.current) ro.observe(caixa.current);
    return () => ro.disconnect();
  }, [texto]);
  return (
    <div ref={caixa} className={`overflow-hidden whitespace-nowrap ${className}`}>
      <span
        ref={conteudo}
        className={`inline-block ${desloc ? 'letreiro' : ''}`}
        style={desloc ? ({ '--desloc': `-${desloc}px`, '--dur': `${Math.max(5, desloc / 25)}s` } as React.CSSProperties) : undefined}
      >
        {texto}
      </span>
    </div>
  );
}

/** Display digital do som automotivo: letreiro, artista e tempo em Share Tech Mono. */
export function DigitalDisplay({ titulo, artista, pasta }: { titulo: string; artista: string; pasta?: string }) {
  const tempo = useRef<HTMLSpanElement>(null);
  const total = useRef<HTMLSpanElement>(null);
  useEngineTime((t, d) => {
    if (tempo.current) tempo.current.textContent = formatarTempo(t);
    if (total.current) total.current.textContent = formatarTempo(d);
  });
  return (
    <div
      className="relative rounded-xl border border-grafite bg-[#05080a] px-4 py-3"
      style={{ boxShadow: 'inset 0 0 24px rgba(24,184,242,0.12), inset 0 1px 0 rgba(255,255,255,0.04)' }}
    >
      <div className="flex items-center justify-between gap-3 font-mono text-xs uppercase tracking-widest text-ciano/80">
        <span className="truncate">{pasta ?? 'JR PLAYER'}</span>
        <span className="shrink-0 tabular-nums">
          <span ref={tempo}>0:00</span> / <span ref={total}>0:00</span>
        </span>
      </div>
      <Letreiro
        texto={titulo}
        className="mt-1 font-mono text-[clamp(20px,5vw,28px)] uppercase leading-tight text-ciano-brilho [text-shadow:0_0_12px_var(--ciano-glow)]"
      />
      <p className="truncate text-sm text-texto-2">{artista}</p>
    </div>
  );
}
