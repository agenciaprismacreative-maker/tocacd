#!/usr/bin/env node
/** Gera ícones do PWA e telas de abertura do iOS a partir da logo JR Design (fundo escuro). */
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const LOGO = fileURLToPath(new URL('../public/brand/logo-jr-escuro.png', import.meta.url));
const PUB = fileURLToPath(new URL('../public/', import.meta.url));
const FUNDO = '#07090B';
mkdirSync(PUB + 'icons', { recursive: true });
mkdirSync(PUB + 'splash', { recursive: true });

/** Logo centralizada ocupando `escala` do lado menor, sobre o fundo escuro. */
async function gerar(arquivo, w, h, escala) {
  const lado = Math.round(Math.min(w, h) * escala);
  const logo = await sharp(LOGO).resize(lado, lado, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  await sharp({ create: { width: w, height: h, channels: 4, background: FUNDO } })
    .composite([{ input: logo, gravity: 'center' }])
    .png({ compressionLevel: 9 })
    .toFile(PUB + arquivo);
}

await gerar('icons/icon-192.png', 192, 192, 0.9);
await gerar('icons/icon-512.png', 512, 512, 0.9);
await gerar('icons/maskable-192.png', 192, 192, 0.66); // zona segura do ícone adaptável
await gerar('icons/maskable-512.png', 512, 512, 0.66);
await gerar('icons/apple-touch-icon.png', 180, 180, 0.86);

const SPLASH = [
  [1290, 2796], [1179, 2556], [1170, 2532], [1284, 2778], [1125, 2436],
  [828, 1792], [750, 1334], [1488, 2266], [1640, 2360], [1668, 2388], [2048, 2732],
];
for (const [w, h] of SPLASH) await gerar(`splash/splash-${w}x${h}.png`, w, h, 0.5);
console.log(`ok: 5 ícones e ${SPLASH.length} telas de abertura`);
