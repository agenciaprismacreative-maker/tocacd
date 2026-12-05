import { useEffect, useRef } from 'react';
import { engine } from '@/audio/AudioEngine';

/**
 * Chama `cb(tempo, duração)` a cada quadro enquanto toca (requestAnimationFrame),
 * e uma vez em pausa, busca e troca de faixa. Não gera rerender no React.
 */
export function useEngineTime(cb: (t: number, d: number) => void) {
  const ref = useRef(cb);
  ref.current = cb;
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      ref.current(engine.currentTime, engine.duration);
      if (!engine.paused && document.visibilityState === 'visible') raf = requestAnimationFrame(tick);
      else raf = 0;
    };
    const start = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const offs = (['play', 'playing', 'pause', 'seeked', 'durationchange'] as const).map((e) => engine.on(e, start));
    document.addEventListener('visibilitychange', start);
    start();
    return () => {
      cancelAnimationFrame(raf);
      offs.forEach((o) => o());
      document.removeEventListener('visibilitychange', start);
    };
  }, []);
}
