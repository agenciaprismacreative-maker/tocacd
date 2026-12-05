import type { Folder, FolderListing, MusicSource, Track } from './MusicSource';
import { ehAudio, parseNomeArquivo, prioridadeCapa } from '@/lib/names';
import { HttpError, comRetry, criarFila } from '@/lib/pool';

const API = 'https://www.googleapis.com/drive/v3/files';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  parents?: string[];
}

/**
 * Fonte Google Drive (piloto). A pasta raiz deve estar compartilhada como
 * "Qualquer pessoa com o link: Leitor" e a API Key restrita por referenciador.
 */
export class GoogleDriveSource implements MusicSource {
  private meta = new Map<string, Folder>();
  private fila = criarFila(4);

  constructor(
    private apiKey: string,
    readonly rootId: string,
    rootName?: string,
  ) {
    if (rootName) this.meta.set(rootId, { id: rootId, name: rootName, parentId: null });
  }

  private async getJson<T>(url: string): Promise<T> {
    return this.fila(() =>
      comRetry(async () => {
        const res = await fetch(url);
        if (!res.ok) {
          let msg = res.statusText;
          try {
            const body = await res.json();
            msg = body?.error?.message ?? msg;
          } catch {
            /* corpo vazio */
          }
          throw new HttpError(res.status, msg);
        }
        return (await res.json()) as T;
      }),
    );
  }

  private async listarTudo(folderId: string): Promise<DriveFile[]> {
    const arquivos: DriveFile[] = [];
    let pageToken: string | undefined;
    do {
      const p = new URLSearchParams({
        q: `'${folderId}' in parents and trashed=false`,
        fields: 'nextPageToken,files(id,name,mimeType,size,modifiedTime)',
        pageSize: '1000',
        orderBy: 'folder,name_natural',
        supportsAllDrives: 'true',
        includeItemsFromAllDrives: 'true',
        key: this.apiKey,
      });
      if (pageToken) p.set('pageToken', pageToken);
      const data = await this.getJson<{ files: DriveFile[]; nextPageToken?: string }>(`${API}?${p}`);
      arquivos.push(...(data.files ?? []));
      pageToken = data.nextPageToken;
    } while (pageToken);
    return arquivos;
  }

  async getFolder(folderId: string): Promise<Folder> {
    const hit = this.meta.get(folderId);
    if (hit) return hit;
    const p = new URLSearchParams({ fields: 'id,name,parents', supportsAllDrives: 'true', key: this.apiKey });
    const f = await this.getJson<DriveFile>(`${API}/${encodeURIComponent(folderId)}?${p}`);
    const folder: Folder = {
      id: f.id,
      name: f.name,
      parentId: folderId === this.rootId ? null : (f.parents?.[0] ?? null),
    };
    this.meta.set(folderId, folder);
    return folder;
  }

  /** Caminho de nomes da raiz até a pasta. Para na raiz configurada. */
  private async caminho(folderId: string): Promise<string[]> {
    const nomes: string[] = [];
    let atual: string | null = folderId;
    for (let i = 0; atual && i < 20; i++) {
      const f = await this.getFolder(atual);
      nomes.unshift(f.name);
      if (atual === this.rootId) break;
      atual = f.parentId;
    }
    return nomes;
  }

  private capaHerdada(folderId: string): string | undefined {
    let atual: string | null = folderId;
    for (let i = 0; atual && i < 20; i++) {
      const f = this.meta.get(atual);
      if (!f) return undefined;
      if (f.coverFileId) return f.coverFileId;
      if (atual === this.rootId) return undefined;
      atual = f.parentId;
    }
    return undefined;
  }

  async listFolder(folderId: string): Promise<FolderListing> {
    const [arquivos, pasta] = await Promise.all([this.listarTudo(folderId), this.getFolder(folderId)]);

    let capa: { id: string; prio: number } | undefined;
    for (const a of arquivos) {
      if (a.mimeType.startsWith('image/')) {
        const prio = prioridadeCapa(a.name);
        if (prio >= 0 && (!capa || prio < capa.prio)) capa = { id: a.id, prio };
      }
    }
    if (capa) {
      pasta.coverFileId = capa.id;
      this.meta.set(folderId, pasta);
    }
    const coverFileId = capa?.id ?? this.capaHerdada(pasta.parentId ?? '') ?? undefined;
    const folderPath = await this.caminho(folderId);

    const folders: Folder[] = [];
    const tracks: Track[] = [];
    for (const a of arquivos) {
      if (a.mimeType === FOLDER_MIME) {
        const existente = this.meta.get(a.id);
        const f: Folder = { id: a.id, name: a.name, parentId: folderId, coverFileId: existente?.coverFileId };
        this.meta.set(a.id, f);
        folders.push(f);
      } else if (ehAudio(a.name, a.mimeType)) {
        const { title, artist } = parseNomeArquivo(a.name, pasta.name);
        tracks.push({
          id: a.id,
          fileName: a.name,
          title,
          artist,
          folderId,
          folderPath,
          mimeType: a.mimeType,
          sizeBytes: a.size ? Number(a.size) : undefined,
          coverFileId,
        });
      }
    }
    return { folders, tracks, coverFileId };
  }

  getStreamUrl(track: Track): string {
    return `${API}/${encodeURIComponent(track.id)}?alt=media&key=${encodeURIComponent(this.apiKey)}`;
  }

  getCoverUrl(fileId: string): string {
    return `${API}/${encodeURIComponent(fileId)}?alt=media&key=${encodeURIComponent(this.apiKey)}`;
  }

  async buildIndex(rootId: string, onProgress?: (done: number, total: number) => void): Promise<Track[]> {
    const todas: Track[] = [];
    let total = 1;
    let feitas = 0;
    const visitar = async (id: string): Promise<void> => {
      const { folders, tracks } = await this.listFolder(id);
      todas.push(...tracks);
      total += folders.length;
      feitas++;
      onProgress?.(feitas, total);
      await Promise.all(folders.map((f) => visitar(f.id)));
    };
    await visitar(rootId);
    return todas;
  }
}
