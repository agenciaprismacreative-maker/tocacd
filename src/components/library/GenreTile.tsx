import { memo } from 'react';
import { SeloTocando, useTocandoPasta } from '@/features/library/tocando';
import { Link } from 'react-router-dom';
import type { Folder } from '@/sources';
import { Cover } from '@/components/ui/Cover';
import { nomePasta } from '@/lib/names';
import { corDe } from '@/lib/cover';
import { usePrefetchFolder } from '@/features/library/hooks';

/** Número de pasta no estilo do pendrive: F01, F02... */
export const fNum = (i: number) => `F${String(i + 1).padStart(2, '0')}`;

/** Bloco de pasta do pendrive: capa ao fundo, placa numerada e nome em letra de painel. */
export const GenreTile = memo(function GenreTile({ folder, capa, num }: { folder: Folder; capa?: string; num?: number }) {
  const prefetch = usePrefetchFolder();
  const nome = nomePasta(folder.name);
  const { relacao, tocando } = useTocandoPasta(folder.id);
  return (
    <Link
      to={`/pasta/${encodeURIComponent(folder.id)}`}
      onPointerEnter={() => prefetch(folder.id)}
      className={`chanfro group relative block aspect-[16/10] overflow-hidden bg-carbono active:scale-[0.98] ${relacao ? 'outline outline-2 -outline-offset-2 outline-ciano' : ''}`}
      aria-label={`Pasta ${nome}`}
    >
      <Cover fileId={capa ?? folder.coverFileId} nome={folder.name} className="absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-105" />
      <span className="absolute inset-0 bg-gradient-to-t from-black via-black/55 to-black/10" aria-hidden />
      <span className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: corDe(folder.name) }} aria-hidden />
      {num !== undefined && <span className="placa absolute left-3 top-2.5">{fNum(num)}</span>}
      {relacao && (
        <span className="absolute right-2 top-2 z-10 bg-black/70 px-2 py-1">
          <SeloTocando relacao={relacao} tocando={tocando} compacto />
        </span>
      )}
      <span className="absolute inset-x-3 bottom-2.5 block font-display text-[clamp(17px,4.4vw,24px)] uppercase leading-[1.02] tracking-wide [text-shadow:0_2px_8px_rgba(0,0,0,0.8)]">
        {nome}
      </span>
      <span className="absolute bottom-0 left-0 h-[3px] w-0 bg-ciano transition-all duration-300 group-hover:w-full" aria-hidden />
    </Link>
  );
});

export function GenreGrid({ folders }: { folders: Folder[] }) {
  return (
    <div className="grid grid-cols-2 gap-2 px-4 md:grid-cols-3 md:gap-3 md:px-6 lg:grid-cols-4 xl:grid-cols-5">
      {folders.map((f, i) => (
        <GenreTile key={f.id} folder={f} num={i} />
      ))}
    </div>
  );
}
