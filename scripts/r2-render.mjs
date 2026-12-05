#!/usr/bin/env node
/**
 * Envia a mídia dos renders (capas webp e loops mp4) para o R2 em /render/
 * e publica render.json. Uso: node scripts/r2-render.mjs "<pasta midia-render>"
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

const base = process.argv[2];
if (!base) {
  console.error('Uso: node scripts/r2-render.mjs "<pasta midia-render>"');
  process.exit(1);
}
const env = Object.fromEntries(
  readFileSync(new URL('../.r2.env', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith('#') && l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
);
const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY },
});
const TIPO = { webp: 'image/webp', mp4: 'video/mp4', jpg: 'image/jpeg', json: 'application/json' };
const enviar = (chave, corpo, tipo, cache = 'public, max-age=31536000, immutable') =>
  s3.send(new PutObjectCommand({ Bucket: env.R2_BUCKET, Key: chave, Body: corpo, ContentType: tipo, CacheControl: cache }));

const capas = readdirSync(join(base, 'capas')).filter((f) => f.endsWith('.webp')).sort();
const arqFundos = readdirSync(join(base, 'fundos')).filter((f) => /\.(mp4|jpg)$/.test(f)).sort();
for (const f of capas) await enviar('render/capas/' + f, readFileSync(join(base, 'capas', f)), TIPO.webp);
for (const f of arqFundos) await enviar('render/fundos/' + f, readFileSync(join(base, 'fundos', f)), TIPO[f.split('.').pop()]);
const nomeBonito = (id) => id.replace(/-\d+$/, '').replace(/ok$/, '').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).trim();
const fundos = arqFundos.filter((f) => f.endsWith('.mp4')).map((f) => {
  const id = f.replace(/\.mp4$/, '');
  return { id, nome: nomeBonito(id) };
});
await enviar('render/render.json', JSON.stringify({ capas, fundos }), TIPO.json, 'no-cache');
console.log(`ok: ${capas.length} capas, ${fundos.length} vídeos`);
