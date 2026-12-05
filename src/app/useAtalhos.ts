import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { engine } from '@/audio/AudioEngine';
import { usePlayer } from '@/store/player';

/** Teclado físico: espaço, setas (±10 s), Shift+setas (faixa), "/" (busca). */
export function useAtalhos() {
  const navigate = useNavigate();
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      if (alvo.closest('input, textarea, select, [contenteditable="true"], [role="slider"]')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const p = usePlayer.getState();
      if (e.key === ' ' && !alvo.closest('button, [role="button"], a')) {
        e.preventDefault();
        p.alternar();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.shiftKey ? p.proxima() : engine.seek(engine.currentTime + 10);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.shiftKey ? p.anterior() : engine.seek(engine.currentTime - 10);
      } else if (e.key === '/') {
        e.preventDefault();
        navigate('/buscar');
        setTimeout(() => document.getElementById('campo-busca')?.focus(), 50);
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [navigate]);
}
