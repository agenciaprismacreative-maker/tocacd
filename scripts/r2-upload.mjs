#!/usr/bin/env node
/**
 * Sobe uma atualização descompactada para o Cloudflare R2 e gera o manifest.json.
 *
 * Uso:
 *   node scripts/r2-upload.mjs "<pasta local>" <prefixo> "<Nome da atualização>" [--so-manifest]
 *   ex.: node scripts/r2-upload.mjs "H:/Meu Drive/RENDER LJ/atualizacao vitu dez26" dez26 "Atualização Dezembro 2026"
 *
 * Credenciais em .r2.env (R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PUBLIC_URL).
 * É retomável: arquivos já enviados com o mesmo tamanho são pulados.
 */
import { readFileSync, readdirSync, statSync, createReadStream, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { S3Client, PutObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';

const [, , origem, prefixoArg, nomeArg, ...flags] = process.argv;
if (!origem || !prefixoArg) {
  console.error('Uso: node scripts/r2-upload.mjs "<pasta>" <prefixo> "<nome>"');
  process.exit(1);
}
const soManifest = flags.includes('--so-manifest');
const prefixo = prefixoArg.replace(/^\/+|\/+$/g, '') + '/';
const nome = nomeArg || prefixoArg;

const env = Object.fromEntries(
  readFileSync(new URL('../.r2.env', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith('#') && l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
);
for (const k of ['R2_ACCOUNT_ID', 'R2_BUCKET', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY']) {
  if (!env[k]) {
    console.error(`Falta ${k} em .r2.env`);
    process.exit(1);
  }
}

const AUDIO = new Set(['mp3', 'm4a', 'aac', 'wav', 'flac']);
const CAPAS = ['capa.jpg', 'capa.png', 'cover.jpg', 'cover.png', 'folder.jpg'];
const MIME = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', flac: 'audio/flac', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
const ext = (n) => n.slice(n.lastIndexOf('.') + 1).toLowerCase();
const natural = (a, b) => a.localeCompare(b, 'pt-BR', { numeric: true, sensitivity: 'base' });
const ignorar = (n) => n.startsWith('.') || ['desktop.ini', 'thumbs.db'].includes(n.toLowerCase());

// ---------- varredura ----------
const pastas = [];
const faixas = [];
const arquivos = []; // { chave, caminho, tamanho }

function varrer(dir, pai) {
  const rel = relative(origem, dir).split(sep).join('/');
  const id = rel; // raiz = ''
  const entradas = readdirSync(dir, { withFileTypes: true }).filter((e) => !ignorar(e.name)).sort((a, b) => natural(a.name, b.name));
  const pasta = { id, nome: rel ? rel.slice(rel.lastIndexOf('/') + 1) : nome, pai };
  pastas.push(pasta);
  const capa = entradas
    .filter((e) => e.isFile() && CAPAS.includes(e.name.toLowerCase()))
    .sort((a, b) => CAPAS.indexOf(a.name.toLowerCase()) - CAPAS.indexOf(b.name.toLowerCase()))[0];
  if (capa) {
    const chave = (rel ? `${rel}/` : '') + capa.name;
    pasta.capa = chave;
    arquivos.push({ chave, caminho: join(dir, capa.name), tamanho: statSync(join(dir, capa.name)).size });
  }
  for (const e of entradas) {
    const caminho = join(dir, e.name);
    if (e.isDirectory()) varrer(caminho, id);
    else if (e.isFile() && AUDIO.has(ext(e.name))) {
      const tamanho = statSync(caminho).size;
      const chave = (rel ? `${rel}/` : '') + e.name;
      faixas.push({ k: chave, p: id, s: tamanho });
      arquivos.push({ chave, caminho, tamanho });
    }
  }
}

console.log(`Lendo ${origem}…`);
varrer(origem, null);
const total = arquivos.reduce((s, a) => s + a.tamanho, 0);
console.log(`${pastas.length} pastas, ${faixas.length} faixas, ${(total / 1e9).toFixed(2)} GB`);

const manifest = { versao: 1, nome, geradoEm: new Date().toISOString(), pastas, faixas };
writeFileSync(new URL('../manifest.json', import.meta.url), JSON.stringify(manifest));

// ---------- envio ----------
const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY },
});

async function existentes() {
  const m = new Map();
  let token;
  do {
    const r = await s3.send(new ListObjectsV2Command({ Bucket: env.R2_BUCKET, Prefix: prefixo, ContinuationToken: token }));
    for (const o of r.Contents ?? []) m.set(o.Key, o.Size);
    token = r.IsTruncated ? r.NextContinuationToken : undefined;
  } while (token);
  return m;
}

async function enviar(chave, corpo, tipo, tamanho, cache) {
  for (let t = 0; ; t++) {
    try {
      await s3.send(
        new PutObjectCommand({ Bucket: env.R2_BUCKET, Key: chave, Body: typeof corpo === 'function' ? corpo() : corpo, ContentType: tipo, ContentLength: tamanho, CacheControl: cache }),
      );
      return;
    } catch (e) {
      if (t >= 4) throw e;
      await new Promise((r) => setTimeout(r, 1000 * 2 ** t));
    }
  }
}

if (!soManifest) {
  const ja = await existentes();
  const pendentes = arquivos.filter((a) => ja.get(prefixo + a.chave) !== a.tamanho);
  const bytesPend = pendentes.reduce((s, a) => s + a.tamanho, 0);
  console.log(`Já no R2: ${arquivos.length - pendentes.length}. A enviar: ${pendentes.length} (${(bytesPend / 1e9).toFixed(2)} GB)`);
  let feitos = 0;
  let bytes = 0;
  let falhas = 0;
  const inicio = Date.now();
  let i = 0;
  const trabalhador = async () => {
    while (i < pendentes.length) {
      const a = pendentes[i++];
      try {
        await enviar(prefixo + a.chave, () => createReadStream(a.caminho), MIME[ext(a.chave)] ?? 'application/octet-stream', a.tamanho, 'public, max-age=31536000, immutable');
        bytes += a.tamanho;
      } catch (e) {
        falhas++;
        console.error(`FALHA ${a.chave}: ${e.message}`);
      }
      feitos++;
      if (feitos % 25 === 0 || feitos === pendentes.length) {
        const s = (Date.now() - inicio) / 1000;
        const mbps = bytes / 1e6 / s;
        const resta = mbps > 0 ? (bytesPend - bytes) / 1e6 / mbps / 60 : 0;
        console.log(`[${feitos}/${pendentes.length}] ${(bytes / 1e9).toFixed(2)} GB · ${mbps.toFixed(1)} MB/s · ~${resta.toFixed(0)} min restantes · falhas ${falhas}`);
      }
    }
  };
  await Promise.all(Array.from({ length: 8 }, trabalhador));
  if (falhas) console.log(`${falhas} arquivos falharam. Rode de novo para tentar só os que faltam.`);
}

// trava de segurança: se o manifest publicado tem mais músicas que este, não sobrescreve
// (pastas adicionadas com r2-adicionar.mjs que não estão na pasta local sumiriam do app)
if (!process.argv.includes('--forcar') && env.R2_PUBLIC_URL) {
  try {
    const r = await fetch(`${env.R2_PUBLIC_URL}/${prefixo}manifest.json`, { cache: 'no-store' });
    if (r.ok) {
      const publicado = await r.json();
      const antes = publicado?.faixas?.length ?? 0;
      if (antes > manifest.faixas.length) {
        console.error(`PARADO: o manifest publicado tem ${antes} faixas e este tem ${manifest.faixas.length}.`);
        console.error('Publicar agora tiraria músicas do app. Use r2-adicionar.mjs para incluir pastas, ou rode com --forcar se tiver certeza.');
        process.exit(1);
      }
    }
  } catch {
    /* sem manifest publicado ainda: segue */
  }
}

const corpo = JSON.stringify(manifest);
await enviar(prefixo + 'manifest.json', corpo, 'application/json', Buffer.byteLength(corpo), 'no-cache');
console.log(`Manifest publicado: ${env.R2_PUBLIC_URL ?? ''}/${prefixo}manifest.json`);
