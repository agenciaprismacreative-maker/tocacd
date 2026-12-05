import { useEffect, useRef } from 'react';
import { glifo, paraDisplay } from './fonte5x7';
import { criarFonteNiveis } from '@/components/player/Visualizer';
import { prefersReducedMotion } from '@/lib/platform';

/** Caracteres por linha do display (como os aparelhos de 16 dígitos). */
export const CARACTERES = 16;
const COLS_TXT = CARACTERES * 6 - 1;

interface Props {
  linha1: string;
  linha2: string;
  cor: string;
  tocando: boolean;
  /** Mostra o analisador de espectro (some no modo lista). */
  espectro: boolean;
  className?: string;
}

/** Display de matriz de pontos: pontos apagados visíveis ao fundo, texto rolando e espectro em segmentos. */
export function DisplayMatriz({ linha1, linha2, cor, tocando, espectro, className = '' }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const estado = useRef({ linha1, linha2, cor, tocando, espectro, trocaL1: 0, trocaL2: 0 });
  // reinicia a rolagem quando o texto muda
  if (estado.current.linha1 !== linha1) estado.current.trocaL1 = performance.now();
  if (estado.current.linha2 !== linha2) estado.current.trocaL2 = performance.now();
  Object.assign(estado.current, { linha1, linha2, cor, tocando, espectro });

  useEffect(() => {
    const cv = canvas.current!;
    const ctx = cv.getContext('2d')!;
    const reduzido = prefersReducedMotion();
    let bandasN = 0;
    let ler = criarFonteNiveis(10);
    let picos = new Float32Array(10);
    let raf = 0;
    let ultimo = performance.now();
    // celular: 30 quadros por segundo e resolução menor bastam para um display de pontos
    const leve = matchMedia('(pointer: coarse)').matches;
    const intervalo = leve ? 1000 / 30 - 2 : 0;

    const frame = (agora: number) => {
      raf = requestAnimationFrame(frame);
      if (agora - ultimo < intervalo) return;
      const dt = Math.min(0.1, (agora - ultimo) / 1000);
      ultimo = agora;
      const e = estado.current;
      const w = cv.clientWidth;
      const h = cv.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(leve ? 1.5 : 2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }

      // disposição: larga (espectro ao lado do texto) ou empilhada (espectro embaixo)
      const largo = w / h > 4;
      const nb = largo ? 10 : 16;
      if (nb !== bandasN) {
        bandasN = nb;
        ler = criarFonteNiveis(nb);
        picos = new Float32Array(nb);
      }
      const colsEsp = largo ? nb * 3 - 1 : COLS_TXT;
      const cols = largo ? COLS_TXT + 4 + colsEsp : COLS_TXT;
      const linhasEsp = largo ? 17 : 10;
      const rows = largo ? 17 : 7 + 3 + 7 + 3 + linhasEsp;
      const passo = Math.min((w * dpr) / cols, (h * dpr) / rows);
      const ox = (w * dpr - passo * cols) / 2;
      const oy = (h * dpr - passo * rows) / 2;

      const grade = new Uint8Array(cols * rows); // 0 apagado, 1 texto, 2 espectro, 3 pico
      const escrever = (txt: string, linha0: number, desde: number) => {
        const t = paraDisplay(txt);
        const larguraTxt = t.length * 6;
        let desloc = 0;
        if (t.length > CARACTERES && !reduzido) {
          // rola continuamente com pausa no começo (10 pontos por segundo)
          const ciclo = larguraTxt + 6 * 3;
          const s = Math.max(0, (agora - desde) / 1000 - 1.4);
          desloc = Math.floor(s * 12) % ciclo;
        }
        for (let col = 0; col < COLS_TXT; col++) {
          let pos = col + desloc;
          if (t.length > CARACTERES) pos %= larguraTxt + 18;
          const ci = Math.floor(pos / 6);
          const cx = pos % 6;
          if (cx === 5 || ci >= t.length) continue;
          const g = glifo(t[ci]);
          for (let y = 0; y < 7; y++) if (g[y * 5 + cx]) grade[(linha0 + y) * cols + col] = 1;
        }
      };
      escrever(e.linha1, 0, e.trocaL1);
      escrever(e.linha2, largo ? 10 : 10, e.trocaL2);

      if (e.espectro) {
        const { bandas } = ler(dt, e.tocando);
        const c0 = largo ? COLS_TXT + 4 : 0;
        const r0 = largo ? 0 : 20;
        const larguraBanda = largo ? 2 : Math.floor((COLS_TXT + 1) / nb) - 1;
        for (let b = 0; b < nb; b++) {
          const v = Math.min(1, bandas[b] * 1.15);
          picos[b] = Math.max(v, picos[b] - dt * 0.6);
          const acesos = Math.round(v * linhasEsp);
          const pico = Math.min(linhasEsp - 1, Math.round(picos[b] * linhasEsp));
          const x0 = c0 + b * (larguraBanda + 1);
          for (let s = 0; s < linhasEsp; s++) {
            const lit = s < acesos ? 2 : s === pico && pico > 0 ? 3 : 0;
            if (!lit) continue;
            const y = r0 + linhasEsp - 1 - s;
            for (let x = x0; x < x0 + larguraBanda && x < cols; x++) grade[y * cols + x] = lit;
          }
        }
      }

      ctx.clearRect(0, 0, cv.width, cv.height);
      // "rgb": a iluminação percorre o círculo de cores (mesmo ritmo do painel)
      const corAgora = e.cor === 'rgb' ? `hsl(${((agora / 25) % 360).toFixed(1)} 100% 58%)` : e.cor;
      const tam = passo * 0.78;
      // pontos apagados (o "fantasma" do LCD)
      ctx.fillStyle = corAgora;
      ctx.globalAlpha = 0.07;
      ctx.beginPath();
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (!grade[y * cols + x]) ctx.rect(ox + x * passo, oy + y * passo, tam, tam);
      ctx.fill();
      // brilho em volta dos acesos
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      const halo = passo * 0.25;
      for (let i = 0; i < grade.length; i++) {
        if (!grade[i]) continue;
        const x = i % cols, y = (i / cols) | 0;
        ctx.rect(ox + x * passo - halo / 2, oy + y * passo - halo / 2, tam + halo, tam + halo);
      }
      ctx.fill();
      // pontos acesos
      ctx.globalAlpha = 1;
      const rgb = e.cor === 'rgb';
      ctx.beginPath();
      for (let i = 0; i < grade.length; i++) {
        // no RGB o espectro ganha arco-íris por coluna (desenhado abaixo)
        if (grade[i] !== 1 && (grade[i] !== 2 || rgb)) continue;
        const x = i % cols, y = (i / cols) | 0;
        ctx.rect(ox + x * passo, oy + y * passo, tam, tam);
      }
      ctx.fill();
      if (rgb) {
        const base = (agora / 25) % 360;
        for (let x = 0; x < cols; x++) {
          let tem = false;
          for (let y = 0; y < rows; y++) if (grade[y * cols + x] === 2) (tem = true), y = rows;
          if (!tem) continue;
          ctx.fillStyle = `hsl(${((base + x * 4) % 360).toFixed(1)} 100% 58%)`;
          ctx.beginPath();
          for (let y = 0; y < rows; y++) if (grade[y * cols + x] === 2) ctx.rect(ox + x * passo, oy + y * passo, tam, tam);
          ctx.fill();
        }
      }
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      for (let i = 0; i < grade.length; i++) {
        if (grade[i] !== 3) continue;
        const x = i % cols, y = (i / cols) | 0;
        ctx.rect(ox + x * passo, oy + y * passo, tam, tam);
      }
      ctx.fill();
      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(frame);
    const vis = () => {
      cancelAnimationFrame(raf);
      if (document.visibilityState === 'visible') raf = requestAnimationFrame(frame);
    };
    document.addEventListener('visibilitychange', vis);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);

  return <canvas ref={canvas} className={`block h-full w-full ${className}`} role="img" aria-label={`${linha1}. ${linha2}`} />;
}
