import { memo } from 'react';
import { Link } from 'react-router-dom';
import type { Folder } from '@/sources';
import { Cover } from '@/components/ui/Cover';
import { nomePasta } from '@/lib/names';
import { corDe } from '@/lib/cover';
import { usePrefetchFolder } from '@/features/library/hooks';

/** Bloco de gênero (estilo "Navegar por todas as seções"): cor, nome e capa inclinada. */
export const GenreTile = memo(function GenreTile({ folder, capa }: { folder: Folder; capa?: string }) {
  const prefetch = usePrefetchFolder();
  const nome = nomePasta(folder.name);
  return (
    <Link
      to={`/pasta/${encodeURIComponent(folder.id)}`}
      onPointerEnter={() => prefetch(folder.id)}
      className="relative block aspect-[16/10] overflow-hidden rounded-lg p-3 transition-transform active:scale-[0.98] md:p-4"
      style={{ backgroundColor: corDe(folder.name) }}
      aria-label={`Gênero ${nome}`}
    >
      <span className="relative z-10 block max-w-[75%] text-[clamp(16px,4vw,22px)] font-extrabold leading-tight tracking-tight">{nome}</span>
      <Cover
        fileId={capa ?? folder.coverFileId}
        nome={folder.name}
        className="absolute -bottom-2 -right-4 h-[58%] w-auto rotate-[25deg] rounded shadow-[0_4px_16px_rgba(0,0,0,0.45)] [aspect-ratio:1]"
      />
    </Link>
  );
});

export function GenreGrid({ folders }: { folders: Folder[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 px-4 md:grid-cols-3 md:gap-4 md:px-6 lg:grid-cols-4 xl:grid-cols-5">
      {folders.map((f) => (
        <GenreTile key={f.id} folder={f} />
      ))}
    </div>
  );
}
