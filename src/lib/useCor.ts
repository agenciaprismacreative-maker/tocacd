import { useEffect, useState } from 'react';
import { corDe } from './cover';
import { coverUrl } from '@/sources';

const cache = new Map<string, string>();

function escurecer(r: number, g: number, b: number) {
  // mantém saturação e limita o brilho para o texto branco continuar legível
  const max = Math.max(r, g, b) || 1;
  const k = Math.min(1, 150 / max);
  const hx = (v: number) => Math.round(v * k).toString(16).padStart(2, '0');
  return `#${hx(r)}${hx(g)}${hx(b)}`;
}

async function extrair(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 16;
        const ctx = c.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(img, 0, 0, 16, 16);
        const d = ctx.getImageData(0, 0, 16, 16).data;
        // média ponderada pela saturação: evita cinzas e pretos dominarem
        let r = 0, g = 0, b = 0, peso = 0;
        for (let i = 0; i < d.length; i += 4) {
          const mx = Math.max(d[i], d[i + 1], d[i + 2]);
          const mn = Math.min(d[i], d[i + 1], d[i + 2]);
          const w = (mx - mn) / 255 + 0.05;
          r += d[i] * w;
          g += d[i + 1] * w;
          b += d[i + 2] * w;
          peso += w;
        }
        resolve(escurecer(r / peso, g / peso, b / peso));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** Cor dominante da capa (sempre em #rrggbb, para compor transparências) (cabeçalhos com gradiente e mini player tingido). */
export function useCor(fileId: string | undefined, nome: string): string {
  const reserva = corDe(nome);
  const url = coverUrl(fileId);
  const [cor, setCor] = useState(() => (url && cache.get(url)) || reserva);
  useEffect(() => {
    if (!url) {
      setCor(reserva);
      return;
    }
    const hit = cache.get(url);
    if (hit) {
      setCor(hit);
      return;
    }
    let vivo = true;
    extrair(url).then((c) => {
      const final = c ?? reserva;
      cache.set(url, final);
      if (vivo) setCor(final);
    });
    return () => {
      vivo = false;
    };
  }, [url, reserva]);
  return cor;
}
