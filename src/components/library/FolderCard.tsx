import { memo } from 'react';
import { SeloTocando, useTocandoPasta } from '@/features/library/tocando';
import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';
import type { Folder } from '@/sources';
import { Cover } from '@/components/ui/Cover';
import { nomePasta } from '@/lib/names';
import { useFolder, usePrefetchFolder } from '@/features/library/hooks';
import { usePlayer } from '@/store/player';
import { plural } from '@/lib/format';

function legenda(total: number | null, pastas: number) {
  if (total === null) return '';
  if (total > 0) return plural(total, 'música', 'músicas');
  if (pastas > 0) return plural(pastas, 'pasta', 'pastas');
  return 'Vazia';
}

/** Card de pasta no estilo de álbum: capa, nome e contagem; play aparece no hover. */
export const FolderCard = memo(function FolderCard({ folder, herdada }: { folder: Folder; herdada?: string }) {
  const { data } = useFolder(folder.id);
  const prefetch = usePrefetchFolder();
  const tocarLista = usePlayer((s) => s.tocarLista);
  const capa = data?.coverFileId ?? folder.coverFileId ?? herdada;
  const nome = nomePasta(folder.name);
  const { relacao, tocando } = useTocandoPasta(folder.id);
  return (
    <Link
      to={`/pasta/${encodeURIComponent(folder.id)}`}
      onPointerEnter={() => prefetch(folder.id)}
      onFocus={() => prefetch(folder.id)}
      className="group block p-2 md:p-2.5"
      aria-label={`Pasta ${nome}`}
    >
      <div className={`chanfro relative overflow-hidden ${relacao ? 'outline outline-2 -outline-offset-2 outline-ciano' : ''}`}>
        <Cover fileId={capa} nome={folder.name} className="aspect-square w-full transition-transform duration-300 group-hover:scale-[1.04]" />
        <span className="absolute bottom-0 left-0 h-[3px] w-0 bg-ciano transition-all duration-300 group-hover:w-full" aria-hidden />
        {data && data.tracks.length > 0 && (
          <button
            aria-label={`Tocar ${nome}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              tocarLista(data.tracks, 0);
            }}
            className="chanfro-sm absolute bottom-2 right-2 hidden h-11 w-11 items-center justify-center bg-ciano text-preto opacity-0 transition-opacity duration-200 group-hover:opacity-100 md:flex"
          >
            <Play size={22} fill="currentColor" className="translate-x-[1px]" />
          </button>
        )}
      </div>
      <p className={`mt-2.5 truncate text-[15px] font-semibold ${relacao ? 'text-ciano-brilho' : ''}`}>{nome}</p>
      <p className="mt-0.5 h-5 truncate text-sm text-texto-2">
        {relacao ? <SeloTocando relacao={relacao} tocando={tocando} /> : legenda(data ? data.tracks.length : null, data?.folders.length ?? 0)}
      </p>
    </Link>
  );
});

export function FolderGrid({ folders, herdada }: { folders: Folder[]; herdada?: string }) {
  return (
    <div className="grade-pastas px-2 md:px-3">
      {folders.map((f) => (
        <FolderCard key={f.id} folder={f} herdada={herdada} />
      ))}
    </div>
  );
}

/** Prateleira horizontal (como as linhas da página inicial do Spotify). */
export function FolderShelf({ folders, herdada }: { folders: Folder[]; herdada?: string }) {
  return (
    <div className="sem-barra flex snap-x gap-0 overflow-x-auto px-2 md:px-3">
      {folders.map((f) => (
        <div key={f.id} className="w-[clamp(150px,40vw,200px)] shrink-0 snap-start">
          <FolderCard folder={f} herdada={herdada} />
        </div>
      ))}
    </div>
  );
}
