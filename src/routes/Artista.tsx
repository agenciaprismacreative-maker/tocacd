import { useParams } from 'react-router-dom';
import { useMemo } from 'react';
import { Loader2 } from 'lucide-react';
import { useCatalogo } from '@/features/search/catalogo';
import { usePlayer } from '@/store/player';
import { TrackList } from '@/components/library/TrackList';
import { EmptyState } from '@/components/ui/EmptyState';
import { BotoesTocar } from './comum';
import { plural } from '@/lib/format';
import { normalizar } from '@/lib/normalize';
import { nomePasta } from '@/lib/names';

/** Todas as músicas de um artista, de todas as pastas da atualização. */
export default function Artista() {
  const { nome = '' } = useParams();
  const entradas = useCatalogo((s) => s.entradas);
  const status = useCatalogo((s) => s.status);
  const tocarLista = usePlayer((s) => s.tocarLista);
  const alvo = normalizar(nome);
  const tracks = useMemo(() => entradas.filter((e) => e.artista === alvo).map((e) => e.t), [entradas, alvo]);
  const generos = useMemo(() => [...new Set(tracks.map((t) => nomePasta(t.folderPath[t.folderPath.length - 1] ?? '')))].filter(Boolean), [tracks]);

  return (
    <div className="pb-6">
      <header className="relative overflow-hidden px-4 pb-6 pt-8 md:px-6">
        <div className="pointer-events-none absolute -left-10 -top-24 h-72 w-72 rounded-full bg-ciano/15 blur-3xl" />
        <div className="relative flex items-center gap-5">
          <span className="flex h-[clamp(96px,26vw,160px)] w-[clamp(96px,26vw,160px)] shrink-0 items-center justify-center rounded-full border border-grafite bg-carbono-2 font-display text-[clamp(40px,10vw,64px)] text-ciano-brilho shadow-glow">
            {nome.trim()[0]?.toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-widest text-texto-2">Artista</p>
            <h1 className="font-display text-[clamp(28px,7vw,40px)] uppercase leading-none">{nome}</h1>
            <p className="mt-2 truncate text-sm text-texto-2">
              {plural(tracks.length, 'faixa', 'faixas')}
              {generos.length ? ` · ${generos.slice(0, 3).join(', ')}` : ''}
            </p>
          </div>
        </div>
        <div className="relative mt-5">
          <BotoesTocar tracks={tracks} />
        </div>
      </header>
      {tracks.length ? (
        <TrackList tracks={tracks} onPlay={(i) => tocarLista(tracks, i)} />
      ) : status === 'indexando' ? (
        <div className="flex justify-center py-12 text-texto-2">
          <Loader2 className="animate-spin" />
        </div>
      ) : (
        <EmptyState titulo="Nenhuma música deste artista" />
      )}
    </div>
  );
}
