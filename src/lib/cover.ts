import { nomePasta } from './names';

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Paleta de blocos de gênero: cores profundas que funcionam sobre o preto. */
const PALETA = ['#0A7AA8', '#8C2F6B', '#B23A2B', '#B86414', '#1E7A4C', '#2B4C9E', '#6A3FB0', '#0E7470', '#9E2349', '#5E6E12', '#7A4A2A', '#3D5A80'];

/** Cor determinística de uma pasta (mesmo nome, mesma cor). */
export function corDe(nome: string): string {
  return PALETA[hash(nomePasta(nome || 'JR').toUpperCase()) % PALETA.length];
}

function quebrarLinhas(texto: string, max = 11, linhas = 3): string[] {
  const palavras = texto.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let atual = '';
  for (const p of palavras) {
    if ((atual + ' ' + p).trim().length > max && atual) {
      out.push(atual);
      atual = p;
    } else atual = (atual + ' ' + p).trim();
  }
  if (atual) out.push(atual);
  if (out.length > linhas) {
    const cortadas = out.slice(0, linhas);
    cortadas[linhas - 1] = cortadas[linhas - 1].replace(/.{0,1}$/, '…');
    return cortadas;
  }
  return out;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const cache = new Map<string, string>();

/**
 * Capa gerada para pastas sem capa: cor sólida, nome do gênero em negrito e o
 * cone de um alto-falante cortado no canto. Determinística pelo nome.
 */
export function capaGerada(nome: string): string {
  const hit = cache.get(nome);
  if (hit) return hit;
  const cor = corDe(nome);
  const h = hash(nome);
  const rot = (h % 30) - 15;
  const linhas = quebrarLinhas(nomePasta(nome).toUpperCase());
  const tam = linhas.length >= 3 ? 34 : linhas.some((l) => l.length > 8) ? 38 : 44;
  const texto = linhas
    .map((l, i) => `<text x="22" y="${48 + i * (tam + 2)}" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="${tam}" letter-spacing="-1" fill="#fff">${esc(l)}</text>`)
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">
<rect width="300" height="300" fill="${cor}"/>
<rect width="300" height="300" fill="url(#s)"/>
<defs><linearGradient id="s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".10"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
<radialGradient id="c" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#0b0e11"/><stop offset=".62" stop-color="#1b2228"/><stop offset="1" stop-color="#05070a"/></radialGradient></defs>
<g transform="translate(232 238) rotate(${rot})">
<circle r="112" fill="#05070a" opacity=".55"/>
<circle r="98" fill="url(#c)"/>
<circle r="98" fill="none" stroke="#fff" stroke-opacity=".10" stroke-width="10"/>
<circle r="62" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width="3"/>
<circle r="34" fill="#11161b" stroke="#fff" stroke-opacity=".12" stroke-width="2"/>
<ellipse cx="-10" cy="-12" rx="12" ry="7" fill="#fff" opacity=".10"/>
</g>
${texto}
</svg>`;
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  cache.set(nome, url);
  return url;
}

const cacheTexto = new Map<string, string>();

/**
 * Camada de texto para pôr sobre uma foto (render): faixa na cor do gênero no
 * topo, escurecendo para baixo, com o nome da pasta. Fundo transparente.
 */
export function capaTexto(nome: string): string {
  const hit = cacheTexto.get(nome);
  if (hit) return hit;
  const cor = corDe(nome);
  const linhas = quebrarLinhas(nomePasta(nome).toUpperCase());
  const tam = linhas.length >= 3 ? 34 : linhas.some((l) => l.length > 8) ? 38 : 44;
  const texto = linhas
    .map((l, i) => `<text x="22" y="${48 + i * (tam + 2)}" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="${tam}" letter-spacing="-1" fill="#fff" filter="url(#sh)">${esc(l)}</text>`)
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cor}" stop-opacity=".92"/><stop offset=".45" stop-color="${cor}" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
<filter id="sh"><feDropShadow dx="0" dy="1" stdDeviation="2" flood-opacity=".5"/></filter></defs>
<rect width="300" height="300" fill="url(#g)"/>
${texto}
</svg>`;
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  cacheTexto.set(nome, url);
  return url;
}
