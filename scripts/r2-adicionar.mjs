#!/usr/bin/env node
/**
 * Adiciona uma pasta local a uma atualização que já está no R2, sem refazer o upload todo.
 * Envia os áudios (e a capa, se houver), acrescenta a pasta e as faixas ao manifest.json
 * publicado e republica o manifest. Nada é apagado.
 *
 * Uso: node scripts/r2-adicionar.mjs "<pasta local>" <prefixo> "<pasta destino no R2>"
 * Ex.: node scripts/r2-adicionar.mjs "C:/.../Viva WS" dez26 "01 Forro Novo/00 Wesley Safadão - Viva WS"
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';

const [origem, prefixoArg, destino] = process.argv.slice(2);
if (!origem || !prefixoArg || !destino) {
  console.error('Uso: node scripts/r2-adicionar.mjs "<pasta local>" <prefixo> "<pasta destino>"');
  process.exit(1);
}
const prefixo = prefixoArg.replace(/^\/+|\/+$/g, '') + '/';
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
const enviar = (chave, corpo, tipo, cache = 'public, max-age=31536000, immutable') =>
  s3.send(new PutObjectCommand({ Bucket: env.R2_BUCKET, Key: prefixo + chave, Body: corpo, ContentType: tipo, CacheControl: cache }));

const AUDIO = { '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.wav': 'audio/wav', '.flac': 'audio/flac' };
const IMG = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' };

// manifest atual (o publicado é a fonte da verdade)
const publicado = await s3.send(new GetObjectCommand({ Bucket: env.R2_BUCKET, Key: `${prefixo}manifest.json` }));
const manifest = JSON.parse(await publicado.Body.transformToString());
const pai = destino.includes('/') ? destino.slice(0, destino.lastIndexOf('/')) : '';
if (pai && !manifest.pastas.some((p) => p.id === pai)) {
  console.error(`Pasta mãe "${pai}" não existe no manifest.`);
  process.exit(1);
}
if (manifest.pastas.some((p) => p.id === destino)) console.log('Pasta já existe no manifest: só completando o que faltar.');

const arquivos = readdirSync(origem).filter((f) => !f.startsWith('.') && statSync(join(origem, f)).isFile());
const audios = arquivos.filter((f) => AUDIO[extname(f).toLowerCase()]).sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
const imagem = arquivos.find((f) => IMG[extname(f).toLowerCase()]);

let n = 0;
for (const f of audios) {
  const corpo = readFileSync(join(origem, f));
  await enviar(`${destino}/${f}`, corpo, AUDIO[extname(f).toLowerCase()]);
  if (!manifest.faixas.some((t) => t.k === `${destino}/${f}`)) manifest.faixas.push({ k: `${destino}/${f}`, p: destino, s: corpo.length });
  console.log(`[${++n}/${audios.length}] ${f}`);
}
let capa;
if (imagem) {
  const ext = extname(imagem).toLowerCase() === '.png' ? '.png' : '.jpg';
  capa = `${destino}/capa${ext}`;
  await enviar(`capa${ext}`.replace(/^/, `${destino}/`), readFileSync(join(origem, imagem)), IMG[ext]);
  console.log(`capa: ${imagem} -> capa${ext}`);
}
if (!manifest.pastas.some((p) => p.id === destino)) {
  const nome = destino.slice(destino.lastIndexOf('/') + 1);
  // entra logo depois da pasta mãe, para aparecer no topo do gênero
  const i = manifest.pastas.findIndex((p) => p.id === pai);
  manifest.pastas.splice(i + 1, 0, { id: destino, nome, pai, ...(capa ? { capa } : {}) });
}
manifest.geradoEm = new Date().toISOString();
const json = JSON.stringify(manifest);
writeFileSync(new URL('../manifest.json', import.meta.url), json);
await enviar('manifest.json', json, 'application/json', 'no-cache');
console.log(`ok: ${audios.length} faixas em "${destino}". Manifest: ${manifest.faixas.length} faixas, ${manifest.pastas.length} pastas.`);
