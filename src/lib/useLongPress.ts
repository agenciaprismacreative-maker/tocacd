import { useRef } from 'react';

/** Toque longo (500 ms) para abrir o menu de contexto em telas de toque. */
export function useLongPress(fn: () => void, ms = 500) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const disparou = useRef(false);
  const inicio = useRef<{ x: number; y: number } | null>(null);
  const cancelar = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      disparou.current = false;
      inicio.current = { x: e.clientX, y: e.clientY };
      cancelar();
      timer.current = setTimeout(() => {
        disparou.current = true;
        navigator.vibrate?.(10);
        fn();
      }, ms);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (inicio.current && Math.hypot(e.clientX - inicio.current.x, e.clientY - inicio.current.y) > 10) cancelar();
    },
    onPointerUp: cancelar,
    onPointerCancel: cancelar,
    onClickCapture: (e: React.MouseEvent) => {
      if (disparou.current) {
        e.stopPropagation();
        e.preventDefault();
        disparou.current = false;
      }
    },
  };
}
