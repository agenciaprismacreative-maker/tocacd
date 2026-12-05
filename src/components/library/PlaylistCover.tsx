import { memo } from 'react';
import { ListMusic } from 'lucide-react';
import type { Track } from '@/sources';
import { Cover } from '@/components/ui/Cover';

/** Mosaico com as 4 primeiras capas distintas. */
export const PlaylistCover = memo(function PlaylistCover({ tracks, className = '' }: { tracks: Track[]; className?: string }) {
  const vistas = new Set<string>();
  const capas: { fileId?: string; nome: string }[] = [];
  for (const t of tracks) {
    const chave = t.coverFileId ?? t.folderPath[t.folderPath.length - 1] ?? t.id;
    if (vistas.has(chave)) continue;
    vistas.add(chave);
    capas.push({ fileId: t.coverFileId, nome: t.folderPath[t.folderPath.length - 1] ?? t.title });
    if (capas.length === 4) break;
  }
  if (capas.length === 0) {
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br from-ciano/40 to-carbono-2 ${className}`}>
        <ListMusic className="text-texto" size={32} />
      </div>
    );
  }
  if (capas.length < 4) return <Cover fileId={capas[0].fileId} nome={capas[0].nome} className={className} />;
  return (
    <div className={`grid grid-cols-2 grid-rows-2 overflow-hidden ${className}`}>
      {capas.map((c, i) => (
        <Cover key={i} fileId={c.fileId} nome={c.nome} className="h-full w-full" />
      ))}
    </div>
  );
});
