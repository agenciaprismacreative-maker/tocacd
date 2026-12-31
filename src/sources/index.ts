import type { MusicSource, Track } from './MusicSource';
import { GoogleDriveSource } from './GoogleDriveSource';
import { DemoSource } from './DemoSource';
import { R2Source, R2_ROOT } from './R2Source';
import { DEMO_ROOT, config } from '@/lib/config';

export type { MusicSource, Folder, Track, FolderListing } from './MusicSource';

const cache = new Map<string, MusicSource>();

function criar(rootId: string, rootName?: string): MusicSource {
  if (rootId === DEMO_ROOT || rootId.startsWith('demo:')) return new DemoSource();
  if (rootId.startsWith(R2_ROOT)) return new R2Source(config.r2ManifestUrl, config.contas);
  return new GoogleDriveSource(config.driveApiKey, rootId, rootName);
}

/** Fábrica de fontes: único ponto que conhece as implementações concretas. */
export function getSource(rootId: string, rootName?: string): MusicSource {
  // R2 e demonstração são fontes únicas (o manifest descreve toda a árvore)
  const chave = rootId.startsWith(R2_ROOT) ? R2_ROOT : rootId.startsWith('demo:') ? DEMO_ROOT : rootId;
  const hit = cache.get(chave);
  if (hit) return hit;
  const src = criar(rootId, rootName);
  cache.set(chave, src);
  return src;
}

/** Fonte responsável por uma faixa (faixas de playlists podem vir de outras atualizações). */
export function sourceForTrack(track: { id: string }): MusicSource {
  if (track.id.startsWith('demo:')) return getSource(DEMO_ROOT);
  if (track.id.startsWith('r2:')) return getSource(R2_ROOT);
  return getSource('__drive__');
}

export function streamUrl(track: Track): string {
  return sourceForTrack(track).getStreamUrl(track);
}

export function coverUrl(fileId: string | undefined): string | undefined {
  if (!fileId) return undefined;
  if (fileId.startsWith('data:')) return fileId;
  return sourceForTrack({ id: fileId }).getCoverUrl(fileId) || undefined;
}

/** Esquece a fonte do acervo (nova atualização publicada): a próxima leitura carrega a nova. */
export function reiniciarAcervo() {
  cache.delete(R2_ROOT);
}

/** A música saiu do repertório? (só responde com a lista atual já carregada) */
export function foraDoAcervo(id: string): boolean {
  if (!id.startsWith('r2:')) return false;
  const p = (cache.get(R2_ROOT) as { posicoes?: Map<string, number> } | undefined)?.posicoes;
  return !!p?.size && !p.has(id);
}

/** Lugar da música dentro da pasta (para o teste grátis). */
export function posicaoNaPasta(id: string): number | undefined {
  const r = cache.get(R2_ROOT) as { posicoes?: Map<string, number> } | undefined;
  return r?.posicoes?.get(id);
}
