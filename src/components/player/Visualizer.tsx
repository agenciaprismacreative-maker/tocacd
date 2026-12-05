import { useEffect, useRef } from 'react';
import { engine } from '@/audio/AudioEngine';
import { prefersReducedMotion } from '@/lib/platform';
import { useSettings } from '@/store/settings';

const COR = {
  ciano: '#00A0D8',
  brilho: '#18B8F2',
  apagado: '#0E2A36',
  pico: '#FF3B4A',
};

/**
 * Fonte de níveis: real (AnalyserNode) quando a faixa está roteada pelo Web Audio,
 * ou simulada (procedural, suave, com decaimento natural). A troca é invisível.
 */
export function criarFonteNiveis(barras: number) {
  const alvo = new Float32Array(barras);
  const atual = new Float32Array(barras);
  const fase = Float32Array.from({ length: barras }, () => Math.random() * Math.PI * 2);
  let freq: Uint8Array | null = null;
  let tempo = 0;
  let vuL = 0;
  let vuR = 0;

  return function ler(dt: number, tocando: boolean): { bandas: Float32Array; l: number; r: number } {
    const an = tocando ? engine.getAnalyser() : null;
    tempo += dt;
    if (an) {
      if (!freq || freq.length !== an.frequencyBinCount) freq = new Uint8Array(an.frequencyBinCount);
      an.getByteFrequencyData(freq);
      // agrupamento logarítmico das frequências em `barras` bandas
      const n = freq.length;
      for (let i = 0; i < barras; i++) {
        const a = Math.floor(Math.pow(n, i / barras));
        const b = Math.max(a + 1, Math.floor(Math.pow(n, (i + 1) / barras)));
        let s = 0;
        for (let k = a; k < b && k < n; k++) s += freq[k];
        // curva para dar dinâmica: só os picos fortes chegam ao branco/vermelho
        alvo[i] = Math.pow(s / (b - a) / 255, 1.6) * 0.98;
      }
    } else if (tocando) {
      // batida simulada ~120 bpm, graves mais fortes, variação pseudoaleatória suave
      const batida = Math.pow(Math.max(0, Math.sin(tempo * Math.PI * 2)), 8);
      for (let i = 0; i < barras; i++) {
        const x = i / barras;
        const corpo = 0.55 - x * 0.35;
        const onda = 0.18 * Math.sin(tempo * (1.3 + x * 2.7) + fase[i]) + 0.12 * Math.sin(tempo * (3.1 + i * 0.37) + fase[i] * 2);
        const soco = batida * (1 - x) * 0.45;
        alvo[i] = Math.max(0.04, Math.min(1, corpo + onda + soco + (Math.random() - 0.5) * 0.08));
      }
    } else {
      alvo.fill(0);
    }
    // o espectro acompanha o volume: em 0 apaga, no máximo usa a escala toda
    const vol = useSettings.getState().volume;
    const fv = an && engine.analiseIncluiVolume ? 1 : Math.pow(vol, 0.75);
    for (let i = 0; i < barras; i++) alvo[i] *= fv;
    let soma = 0;
    for (let i = 0; i < barras; i++) {
      const subir = alvo[i] > atual[i];
      atual[i] += (alvo[i] - atual[i]) * Math.min(1, dt * (subir ? 22 : 6));
      soma += atual[i];
    }
    const media = soma / barras;
    const desv = an ? 0.04 : 0.08 * Math.sin(tempo * 5.3);
    vuL += (Math.min(1, media * 1.45 + desv) - vuL) * Math.min(1, dt * 14);
    vuR += (Math.min(1, media * 1.45 - desv) - vuR) * Math.min(1, dt * 14);
    return { bandas: atual, l: vuL, r: vuR };
  };
}

interface Props {
  ativo: boolean; // pausa a animação quando o player está fechado
  tocando: boolean;
  modo: 'espectro' | 'vu' | 'ambos';
  barras?: number;
  className?: string;
}

export function Visualizer({ ativo, tocando, modo, barras = 28, className = '' }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tocandoRef = useRef(tocando);
  tocandoRef.current = tocando;

  useEffect(() => {
    const cv = canvas.current;
    if (!cv || !ativo) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const reduzido = prefersReducedMotion();
    const ler = criarFonteNiveis(barras);
    const picos = new Float32Array(barras);
    const picoVel = new Float32Array(barras);
    let raf = 0;
    let ultimo = performance.now();
    let w = 0;
    let h = 0;

    const ajustar = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const r = cv.getBoundingClientRect();
      w = r.width;
      h = r.height;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    ajustar();
    const ro = new ResizeObserver(ajustar);
    ro.observe(cv);

    const desenharEspectro = (bandas: Float32Array, x0: number, y0: number, larg: number, alt: number) => {
      const gap = Math.max(2, Math.min(6, larg / barras / 4));
      const bw = (larg - gap * (barras - 1)) / barras;
      const segs = Math.max(8, Math.min(22, Math.floor(alt / 7)));
      const sgap = 2;
      const sh = (alt - sgap * (segs - 1)) / segs;
      for (let i = 0; i < barras; i++) {
        const v = reduzido ? 0.12 : bandas[i];
        const acesos = Math.round(v * segs);
        const x = x0 + i * (bw + gap);
        if (v >= picos[i]) {
          picos[i] = v;
          picoVel[i] = 0;
        } else {
          picoVel[i] += 0.0007;
          picos[i] = Math.max(0, picos[i] - picoVel[i]);
        }
        const pico = Math.min(segs - 1, Math.round(picos[i] * segs));
        for (let k = 0; k < segs; k++) {
          const y = y0 + alt - (k + 1) * sh - k * sgap;
          const frac = k / (segs - 1);
          const cor = frac > 0.86 ? COR.pico : frac > 0.68 ? '#E9F1F6' : k % 2 ? COR.brilho : COR.ciano;
          if (k < acesos) {
            ctx.fillStyle = cor;
            ctx.globalAlpha = 1;
          } else if (k === pico && pico > 0) {
            ctx.fillStyle = cor;
            ctx.globalAlpha = 0.85;
          } else {
            ctx.fillStyle = COR.apagado;
            ctx.globalAlpha = 0.55;
          }
          ctx.fillRect(x, y, bw, sh);
        }
        ctx.globalAlpha = 1;
      }
    };

    const desenharVu = (l: number, r: number, x0: number, y0: number, larg: number, alt: number) => {
      const leds = 24;
      const gap = 3;
      const lw = (larg - 18 - gap * (leds - 1)) / leds;
      const lh = (alt - 6) / 2;
      ctx.font = '11px "Share Tech Mono", monospace';
      ctx.textBaseline = 'middle';
      [l, r].forEach((nivel, canal) => {
        const y = y0 + canal * (lh + 6);
        ctx.fillStyle = '#8B98A5';
        ctx.fillText(canal ? 'R' : 'L', x0, y + lh / 2);
        const acesos = Math.round((reduzido ? 0.15 : nivel) * leds);
        for (let i = 0; i < leds; i++) {
          const ultimoLed = i === leds - 1;
          const aceso = i < acesos;
          ctx.fillStyle = aceso ? (ultimoLed ? COR.pico : COR.brilho) : ultimoLed ? '#3a1116' : COR.apagado;
          if (aceso) {
            ctx.shadowColor = ultimoLed ? COR.pico : COR.brilho;
            ctx.shadowBlur = 6;
          }
          ctx.fillRect(x0 + 18 + i * (lw + gap), y, lw, lh);
          ctx.shadowBlur = 0;
        }
      });
    };

    const quadro = (agora: number) => {
      const dt = Math.min(0.05, (agora - ultimo) / 1000);
      ultimo = agora;
      const { bandas, l, r } = ler(dt, tocandoRef.current);
      ctx.clearRect(0, 0, w, h);
      if (modo === 'espectro') desenharEspectro(bandas, 0, 0, w, h);
      else if (modo === 'vu') desenharVu(l, r, 0, 0, w, h);
      else {
        const vuAlt = Math.min(34, h * 0.22);
        desenharEspectro(bandas, 0, 0, w, h - vuAlt - 12);
        desenharVu(l, r, 0, h - vuAlt, w, vuAlt);
      }
      raf = reduzido ? 0 : requestAnimationFrame(quadro);
    };

    const iniciar = () => {
      cancelAnimationFrame(raf);
      if (document.visibilityState === 'visible') {
        ultimo = performance.now();
        raf = requestAnimationFrame(quadro);
      }
    };
    iniciar();
    document.addEventListener('visibilitychange', iniciar);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', iniciar);
    };
  }, [ativo, modo, barras]);

  return <canvas ref={canvas} className={`block h-full w-full ${className}`} aria-hidden />;
}
