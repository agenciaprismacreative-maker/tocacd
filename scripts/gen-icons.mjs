#!/usr/bin/env node
/**
 * Gera os ícones do PWA e as telas de abertura do iOS.
 * Ícone: "JR" da logo JR Design sobre um alto-falante com anéis de luz e uma coroa de espectro.
 */
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const LOGO = fileURLToPath(new URL('../public/brand/logo-jr-escuro.png', import.meta.url));
const PUB = fileURLToPath(new URL('../public/', import.meta.url));
const FUNDO = '#07090B';
mkdirSync(PUB + 'icons', { recursive: true });
mkdirSync(PUB + 'splash', { recursive: true });

/** Só as letras azuis "JR" da logo (sem moldura, caneta e "DESIGN"). */
async function letrasJR() {
  const { data, info } = await sharp(LOGO).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const out = Buffer.alloc(W * H * 4);
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H * 0.74; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const [r, , b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
      if (a > 40 && b > 110 && b > r + 50) {
        data.copy(out, i, i, i + 4);
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
    }
  }
  return sharp(out, { raw: { width: W, height: H, channels: 4 } })
    .extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 })
    .png()
    .toBuffer();
}

/** Alturas da coroa de espectro: graves fortes embaixo, agudos mais curtos, com variação "de música". */
function alturas(n) {
  const h = [];
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2;
    const base = 0.45 + 0.35 * Math.pow(Math.sin(ang / 2), 2); // mais alto na metade de baixo
    const ruido = 0.5 + 0.5 * Math.sin(i * 2.7) * Math.cos(i * 1.3);
    h.push(Math.max(0.18, Math.min(1, base * (0.55 + 0.75 * ruido))));
  }
  return h;
}

/** Fundo (1024×1024): degradê, alto-falante, anéis e espectro. `e` encolhe a arte (ícone adaptável). */
function fundoSvg(e = 1) {
  const c = 512;
  const R = (v) => (v * e).toFixed(1);
  const n = 72;
  const hs = alturas(n);
  const raioBarra = 318, compMax = 96, larg = (2 * Math.PI * raioBarra) / n * 0.52;
  const barras = hs
    .map((h, i) => {
      const ang = (i / n) * 360;
      const comp = 14 + h * compMax;
      return `<rect x="${R(-larg / 2)}" y="${R(-(raioBarra + comp))}" width="${R(larg)}" height="${R(comp)}" rx="${R(larg / 2)}" fill="url(#barra)" opacity="${(0.55 + h * 0.45).toFixed(2)}" transform="translate(${c} ${c}) rotate(${ang})"/>`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <radialGradient id="ceu" cx="50%" cy="40%" r="75%">
      <stop offset="0" stop-color="#0f3d55"/><stop offset="0.45" stop-color="#071a25"/><stop offset="1" stop-color="#020407"/>
    </radialGradient>
    <radialGradient id="cone" cx="50%" cy="45%" r="55%">
      <stop offset="0" stop-color="#16303d"/><stop offset="0.7" stop-color="#081218"/><stop offset="1" stop-color="#03070a"/>
    </radialGradient>
    <linearGradient id="barra" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stop-color="#0077b6"/><stop offset="0.6" stop-color="#00c2ff"/><stop offset="1" stop-color="#d9f6ff"/>
    </linearGradient>
    <linearGradient id="brilho" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.10"/><stop offset="0.5" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
    <filter id="neon" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${R(10)}"/></filter>
    <filter id="halo" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${R(60)}"/></filter>
  </defs>
  <rect width="1024" height="1024" fill="url(#ceu)"/>
  <circle cx="${c}" cy="${c}" r="${R(300)}" fill="#00b4ff" opacity="0.22" filter="url(#halo)"/>
  <!-- espectro com brilho -->
  <g filter="url(#neon)" opacity="0.8">${barras}</g>
  <g>${barras}</g>
  <!-- alto-falante: suspensão, cone e anéis de luz -->
  <circle cx="${c}" cy="${c}" r="${R(296)}" fill="#04090c"/>
  <circle cx="${c}" cy="${c}" r="${R(282)}" fill="none" stroke="#1d3a48" stroke-width="${R(22)}"/>
  <circle cx="${c}" cy="${c}" r="${R(262)}" fill="url(#cone)"/>
  <circle cx="${c}" cy="${c}" r="${R(292)}" fill="none" stroke="#00c8ff" stroke-width="${R(4)}" opacity="0.95"/>
  <circle cx="${c}" cy="${c}" r="${R(292)}" fill="none" stroke="#00c8ff" stroke-width="${R(10)}" opacity="0.6" filter="url(#neon)"/>
  <circle cx="${c}" cy="${c}" r="${R(220)}" fill="none" stroke="#00a8e8" stroke-width="${R(2)}" opacity="0.35"/>
  <circle cx="${c}" cy="${c}" r="${R(170)}" fill="none" stroke="#00a8e8" stroke-width="${R(2)}" opacity="0.25"/>
  <circle cx="${c}" cy="${c}" r="${R(262)}" fill="url(#brilho)"/>
</svg>`;
}

/** Monta o ícone em 1024 e reduz para `lado`. */
async function icone(arquivo, lado, e, jr) {
  const largLetras = Math.round(500 * e);
  const pad = 80; // margem transparente para o brilho e a sombra não serem cortados em retângulo
  const transp = { r: 0, g: 0, b: 0, alpha: 0 };
  const letras = await sharp(jr)
    .resize({ width: largLetras })
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: transp })
    .png()
    .toBuffer();
  const { width: wL, height: hL } = await sharp(letras).metadata();
  const sombra = await sharp(letras).linear([0, 0, 0, 0.8], [0, 0, 0, 0]).blur(14 * e).png().toBuffer();
  const brilho = await sharp(letras).linear([1.3, 1.3, 1.3, 0.55], [30, 60, 80, 0]).blur(26 * e).png().toBuffer();
  const left = Math.round(512 - wL / 2 - 8 * e);
  const top = Math.round(512 - hL / 2);
  const arte = await sharp(Buffer.from(fundoSvg(e)))
    .composite([
      { input: brilho, left, top },
      { input: sombra, left: left + Math.round(6 * e), top: top + Math.round(10 * e) },
      { input: letras, left, top },
    ])
    .png()
    .toBuffer();
  // o sharp redimensiona antes de compor: reduz numa segunda etapa
  await sharp(arte)
    .resize(lado, lado)
    .png({ compressionLevel: 9 })
    .toFile(PUB + arquivo);
}

const jr = await letrasJR();
await icone('icons/icon-512.png', 512, 1, jr);
await icone('icons/icon-192.png', 192, 1, jr);
await icone('icons/apple-touch-icon.png', 180, 1, jr);
await icone('icons/maskable-512.png', 512, 0.78, jr); // zona segura do ícone adaptável (Android)
await icone('icons/maskable-192.png', 192, 0.78, jr);
await icone('brand/icone-app.png', 1024, 1, jr);

/** Telas de abertura do iOS: a logo completa centralizada sobre o fundo escuro. */
async function splash(arquivo, w, h, escala) {
  const lado = Math.round(Math.min(w, h) * escala);
  const logo = await sharp(LOGO).resize(lado, lado, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  await sharp({ create: { width: w, height: h, channels: 4, background: FUNDO } })
    .composite([{ input: logo, gravity: 'center' }])
    .png({ compressionLevel: 9 })
    .toFile(PUB + arquivo);
}
const SPLASH = [
  [1290, 2796], [1179, 2556], [1170, 2532], [1284, 2778], [1125, 2436],
  [828, 1792], [750, 1334], [1488, 2266], [1640, 2360], [1668, 2388], [2048, 2732],
];
for (const [w, h] of SPLASH) await splash(`splash/splash-${w}x${h}.png`, w, h, 0.5);
console.log(`ok: ícones e ${SPLASH.length} telas de abertura`);
