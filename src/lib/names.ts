const AUDIO_EXT = ['mp3', 'm4a', 'aac', 'wav', 'flac'] as const;
const AUDIO_MIME = /^audio\/(mpeg|mp3|mp4|x-m4a|m4a|aac|x-aac|wav|x-wav|wave|vnd\.wave|flac|x-flac)$/i;
const IGNORADOS = new Set(['desktop.ini', 'thumbs.db', '.ds_store']);
export const COVER_NAMES = ['capa.jpg', 'capa.png', 'cover.jpg', 'cover.png', 'folder.jpg'];

export function extensao(nome: string): string {
  const i = nome.lastIndexOf('.');
  return i > 0 ? nome.slice(i + 1).toLowerCase() : '';
}

export function semExtensao(nome: string): string {
  const i = nome.lastIndexOf('.');
  return i > 0 ? nome.slice(0, i) : nome;
}

/** Ignora zip, txt, ini, desktop.ini, Thumbs.db e arquivos ocultos. */
export function deveIgnorar(nome: string): boolean {
  const n = nome.trim().toLowerCase();
  if (!n || n.startsWith('.') || n.startsWith('._')) return true;
  if (IGNORADOS.has(n)) return true;
  return ['zip', 'rar', '7z', 'txt', 'ini', 'db', 'nfo', 'm3u', 'pdf'].includes(extensao(n));
}

export function ehAudio(nome: string, mimeType?: string): boolean {
  if (deveIgnorar(nome)) return false;
  const ext = extensao(nome);
  if ((AUDIO_EXT as readonly string[]).includes(ext)) return true;
  return !!mimeType && AUDIO_MIME.test(mimeType) && ext !== '';
}

/** Retorna a prioridade da capa (0 é a melhor) ou -1 quando não é capa. */
export function prioridadeCapa(nome: string): number {
  return COVER_NAMES.indexOf(nome.trim().toLowerCase());
}

function normalizarEspacos(s: string): string {
  return s.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Remove assinaturas de divulgação ("@VITUSINCERO", "@VSATUALIZACOES") apenas na exibição. */
function removerAssinaturas(s: string): string {
  const limpo = s.replace(/\s*@[\w.]+/g, '').replace(/\s*[-\u2013]\s*$/, '');
  return limpo.trim() ? limpo : s;
}

/** Remove numeração inicial: "01 ", "01 - ", "01. ", "1-", "001_". */
export function removerNumeracao(s: string): string {
  const limpo = s.replace(/^\s*\d{1,4}(?:\.\d{1,3})?\s*(?:[-\u2013.)_]\s*|\s+)/, '');
  return limpo.trim() ? limpo : s;
}

/** Nome da pasta para exibição (a ordem original é mantida pelo índice). */
export function nomePasta(nome: string): string {
  return normalizarEspacos(removerNumeracao(removerAssinaturas(normalizarEspacos(nome))));
}

export const VARIOS = 'Vários artistas';

/** Sufixos que fazem parte do título, nunca são o artista ("Música - Ao Vivo"). */
const SUFIXO_TITULO = /^(ao vivo|ac[uú]stic[oa]|remix|vers[aã]o|live|cover|part\.?|feat\.?|ft\.?|participa[cç][aã]o|pancad[aã]o|estilo|montagem)(?=\s|$)/i;

/** Nome de gênero no lugar do artista ("Música - FUNK"): não é artista. */
const SO_GENERO = /^(funk|piseiro|forr[oó]|arrocha|brega(deira)?|pagode|pagod[aã]o|sertanejo|reggae|eletro(funk)?|trap|rap|ax[eé]|swingueira|seresta|vaquejada|pisadinha|pancad[aã]o|tecnobrega|lambada)$/i;

export type OrdemNome = 'artista-musica' | 'musica-artista';

export interface OpcoesNome {
  /** Ordem dos lados quando o arquivo tem " - ". Padrão da seção 4.3: artista-musica. */
  ordem?: OrdemNome;
  /** A pasta representa um artista? Se não (pasta de gênero), o artista fica "Vários artistas". */
  pastaEhArtista?: boolean;
}

/** Extrai título e artista do nome do arquivo (seção 4.3, com ordem configurável). */
export function parseNomeArquivo(
  fileName: string,
  nomeDaPasta: string,
  { ordem = 'artista-musica', pastaEhArtista = true }: OpcoesNome = {},
): { title: string; artist: string } {
  let semExt = fileName;
  while (ehAudio(semExt)) semExt = semExtensao(semExt); // "x.mp3.mp3"
  let base = normalizarEspacos(removerAssinaturas(semExt));
  base = normalizarEspacos(removerNumeracao(base));
  const artistaPasta = pastaEhArtista ? nomePasta(nomeDaPasta) || VARIOS : VARIOS;
  let partes = base.split(' - ').map((p) => p.trim()).filter(Boolean);
  if (partes.length >= 2) {
    if (ordem === 'musica-artista') {
      // "Música - Artista - Álbum": o álbum no fim sai quando a pasta tem o nome dele
      const pasta = simples(nomeDaPasta);
      if (partes.length > 2 && pasta.includes(simples(partes[partes.length - 1]))) partes = partes.slice(0, -1);
      const ultimo = partes[partes.length - 1];
      const titulo = partes.slice(0, -1).join(' - ');
      // "Música - Ao Vivo" é tudo título; "Música - FUNK" é gênero, não artista
      if (SUFIXO_TITULO.test(ultimo)) return { title: partes.join(' - '), artist: artistaPasta };
      if (SO_GENERO.test(ultimo)) return { title: titulo, artist: artistaPasta };
      return { title: titulo, artist: ultimo };
    }
    return { title: partes.slice(1).join(' - '), artist: partes[0] };
  }
  return { title: base, artist: artistaPasta };
}

function simples(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}
