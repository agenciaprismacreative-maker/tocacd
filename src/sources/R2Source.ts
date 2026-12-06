import { config } from '@/lib/config';
import type { Folder, FolderListing, MusicSource, Track } from './MusicSource';
import { parseNomeArquivo } from '@/lib/names';

/**
 * Fonte Cloudflare R2 (ou qualquer CDN estática): um manifest.json gerado por
 * scripts/build-manifest.mjs descreve toda a árvore. Uma única requisição
 * carrega o catálogo inteiro, e o áudio sai direto do CDN com suporte a Range.
 */
export interface Manifest {
  versao: 1;
  nome: string;
  geradoEm: string;
  base?: string; // URL base dos arquivos (padrão: pasta do manifest)
  pastas: { id: string; nome: string; pai: string | null; capa?: string }[];
  faixas: { k: string; p: string; s?: number }[]; // chave do arquivo, pasta, tamanho
}

export const R2_ROOT = 'r2d:';
const TRACK_PREFIX = 'r2:';

function mime(k: string): string {
  const e = k.slice(k.lastIndexOf('.') + 1).toLowerCase();
  return e === 'mp3' ? 'audio/mpeg' : e === 'm4a' || e === 'aac' ? 'audio/mp4' : e === 'wav' ? 'audio/wav' : e === 'flac' ? 'audio/flac' : 'audio/mpeg';
}

function codificar(chave: string): string {
  return chave.split('/').map(encodeURIComponent).join('/');
}

export class R2Source implements MusicSource {
  readonly rootId = R2_ROOT;
  private carregando: Promise<void> | null = null;
  private base = '';
  private pastas = new Map<string, Folder>();
  private filhos = new Map<string, Folder[]>();
  private faixas = new Map<string, Track[]>();
  private capaPropria = new Map<string, string>();
  /** Lugar de cada música dentro da pasta (0, 1, 2...), na ordem do manifest. */
  readonly posicoes = new Map<string, number>();

  /** Links assinados das capas (modo contas). */
  private capasAssinadas = new Map<string, string>();
  /** Versão do acervo carregada (modo contas): "prefixo|geradoEm". */
  versao = '';

  constructor(
    private manifestUrl: string,
    private modoConta = false,
  ) {
    this.base = manifestUrl.slice(0, manifestUrl.lastIndexOf('/') + 1);
  }

  private carregar(): Promise<void> {
    if (!this.carregando) {
      this.carregando = (async () => {
        if (this.modoConta) {
          const { carregarAcervo } = await import('@/features/conta/acervo');
          const a = await carregarAcervo();
          this.versao = a.versao;
          this.capasAssinadas = new Map(Object.entries(a.capas));
          this.montar(a.manifest as Manifest);
          return;
        }
        const res = await fetch(this.manifestUrl, { cache: 'no-cache' });
        if (!res.ok) throw new Error(`Manifest indisponível (${res.status})`);
        this.montar((await res.json()) as Manifest);
      })().catch((e) => {
        this.carregando = null;
        throw e;
      });
    }
    return this.carregando;
  }

  private montar(m: Manifest) {
    if (m.base) this.base = m.base.endsWith('/') ? m.base : `${m.base}/`;
    for (const p of m.pastas) {
      const id = R2_ROOT + p.id;
      const pai = p.pai === null ? null : R2_ROOT + p.pai;
      const f: Folder = { id, name: p.pai === null ? m.nome || p.nome : p.nome, parentId: pai };
      if (p.capa) this.capaPropria.set(id, TRACK_PREFIX + p.capa);
      this.pastas.set(id, f);
      if (pai) {
        const l = this.filhos.get(pai) ?? [];
        l.push(f);
        this.filhos.set(pai, l);
      }
    }
    // capa: própria ou herdada da pasta mãe
    const capaDe = (id: string): string | undefined => {
      for (let atual: string | null = id, i = 0; atual && i < 30; i++) {
        const c = this.capaPropria.get(atual);
        if (c) return c;
        atual = this.pastas.get(atual)?.parentId ?? null;
      }
      return undefined;
    };
    for (const f of this.pastas.values()) f.coverFileId = capaDe(f.id);

    const caminho = (id: string) => {
      const nomes: string[] = [];
      for (let atual: string | null = id, i = 0; atual && i < 30; i++) {
        const f = this.pastas.get(atual);
        if (!f) break;
        nomes.unshift(f.name);
        atual = f.parentId;
      }
      return nomes;
    };
    const caminhos = new Map<string, string[]>();
    for (const t of m.faixas) {
      const pasta = R2_ROOT + t.p;
      let path = caminhos.get(pasta);
      if (!path) caminhos.set(pasta, (path = caminho(pasta)));
      const fileName = t.k.slice(t.k.lastIndexOf('/') + 1);
      // pasta de 1º nível é gênero; subpastas costumam ser artista/CD
      const pastaInfo = this.pastas.get(pasta);
      const { title, artist } = parseNomeArquivo(fileName, pastaInfo?.name ?? '', {
        ordem: config.ordemNome,
        pastaEhArtista: pasta !== R2_ROOT && pastaInfo?.parentId !== R2_ROOT,
      });
      const track: Track = {
        id: TRACK_PREFIX + t.k,
        fileName,
        title,
        artist,
        folderId: pasta,
        folderPath: path,
        mimeType: mime(t.k),
        sizeBytes: t.s,
        coverFileId: this.pastas.get(pasta)?.coverFileId,
      };
      const l = this.faixas.get(pasta) ?? [];
      this.posicoes.set(track.id, l.length);
      l.push(track);
      this.faixas.set(pasta, l);
    }
  }

  async listFolder(folderId: string): Promise<FolderListing> {
    await this.carregar();
    const f = this.pastas.get(folderId);
    if (!f) throw new Error('Pasta não encontrada');
    return { folders: this.filhos.get(folderId) ?? [], tracks: this.faixas.get(folderId) ?? [], coverFileId: f.coverFileId };
  }

  async getFolder(folderId: string): Promise<Folder> {
    await this.carregar();
    const f = this.pastas.get(folderId);
    if (!f) throw new Error('Pasta não encontrada');
    return f;
  }

  getStreamUrl(track: Track): string {
    // modo contas: o link vem assinado do servidor (ver features/conta/links); sem link, nada
    if (this.modoConta) return '';
    return this.base + codificar(track.id.slice(TRACK_PREFIX.length));
  }

  getCoverUrl(fileId: string): string {
    if (this.modoConta) return this.capasAssinadas.get(fileId.slice(TRACK_PREFIX.length)) ?? '';
    return this.base + codificar(fileId.slice(TRACK_PREFIX.length));
  }

  async buildIndex(_rootId: string, onProgress?: (done: number, total: number) => void): Promise<Track[]> {
    await this.carregar();
    const todas: Track[] = [];
    // ordem da árvore (pastas na ordem do manifest)
    for (const id of this.pastas.keys()) todas.push(...(this.faixas.get(id) ?? []));
    onProgress?.(1, 1);
    return todas;
  }

  /** O R2 com CORS liberado permite o visualizador real. */
  readonly suportaCors = true;
}
