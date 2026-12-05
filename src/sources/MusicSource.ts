export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  coverFileId?: string;
}

export interface Track {
  id: string;
  fileName: string;
  title: string;
  artist: string;
  folderId: string;
  folderPath: string[]; // breadcrumb: ["Atualização Dez 2026", "01 PISEIRO"]
  mimeType: string;
  sizeBytes?: number;
  coverFileId?: string; // herdado da pasta quando não houver capa própria
}

export interface FolderListing {
  folders: Folder[];
  tracks: Track[];
  coverFileId?: string;
}

/**
 * Única porta de entrada do app para os dados de música.
 * Trocar o Google Drive por R2, Bunny ou Supabase Storage exige apenas
 * uma nova implementação desta interface.
 */
export interface MusicSource {
  readonly rootId: string;
  listFolder(folderId: string): Promise<FolderListing>;
  /** Metadados de uma pasta (nome e pasta mãe), usados no breadcrumb e em links diretos. */
  getFolder(folderId: string): Promise<Folder>;
  getStreamUrl(track: Track): string;
  getCoverUrl(fileId: string): string;
  buildIndex(rootId: string, onProgress?: (done: number, total: number) => void): Promise<Track[]>;
}
