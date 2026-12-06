import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, X, Loader2 } from 'lucide-react';
import { useCatalogo } from '@/features/search/catalogo';
import { useFolder, useRootId } from '@/features/library/hooks';
import { usePlayer } from '@/store/player';
import { TrackList } from '@/components/library/TrackList';
import { FolderGrid } from '@/components/library/FolderGrid';
import { Cover } from '@/components/ui/Cover';
import { EmptyState } from '@/components/ui/EmptyState';
import { nomePasta } from '@/lib/names';
import { normalizar } from '@/lib/normalize';

type Filtro = 'tudo' | 'musicas' | 'artistas' | 'pastas';
const CHIPS: { id: Filtro; rotulo: string }[] = [
  { id: 'tudo', rotulo: 'Tudo' },
  { id: 'musicas', rotulo: 'Músicas' },
  { id: 'artistas', rotulo: 'Artistas' },
  { id: 'pastas', rotulo: 'Pastas' },
];

function useDebounce<T>(v: T, ms: number) {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

export default function Buscar() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const filtro = (params.get('filtro') as Filtro) || 'tudo';
  const termo = useDebounce(q, 150);
  const buscar = useCatalogo((s) => s.buscar);
  const entradas = useCatalogo((s) => s.entradas);
  const status = useCatalogo((s) => s.status);
  const feitas = useCatalogo((s) => s.feitas);
  const total = useCatalogo((s) => s.total);
  const tocarLista = usePlayer((s) => s.tocarLista);
  const rootId = useRootId();
  const { data: raiz } = useFolder(rootId ?? undefined);

  const res = useMemo(() => buscar(termo), [buscar, termo, entradas]);

  // lista completa de artistas quando o filtro "Artistas" é aberto sem termo
  const todosArtistas = useMemo(() => {
    if (termo || filtro !== 'artistas') return [];
    const m = new Map<string, number>();
    for (const e of entradas) m.set(e.t.artist, (m.get(e.t.artist) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'));
  }, [entradas, termo, filtro]);

  const setFiltro = (f: Filtro) => {
    const p = new URLSearchParams(params);
    if (f === 'tudo') p.delete('filtro');
    else p.set('filtro', f);
    setParams(p, { replace: true });
  };

  useEffect(() => {
    const p = new URLSearchParams(params);
    if (termo) p.set('q', termo);
    else p.delete('q');
    setParams(p, { replace: true });
  }, [termo]);

  const mostra = (f: Filtro) => filtro === 'tudo' || filtro === f;
  const nada = termo && !res.musicas.length && !res.artistas.length && !res.pastas.length;

  return (
    <div className="pb-6">
      <div className="sticky top-0 z-10 bg-preto/95 px-4 pb-2 pt-3 backdrop-blur md:px-6">
        <div className="flex h-12 items-center gap-3 chanfro-sm border border-grafite bg-carbono px-4 focus-within:border-ciano">
          <Search size={20} className="shrink-0 text-texto-2" />
          <input
            id="campo-busca"
            type="search"
            inputMode="search"
            autoComplete="off"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Música, artista ou gênero"
            aria-label="Buscar"
            className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-texto-2"
          />
          {q && (
            <button aria-label="Limpar busca" onClick={() => setQ('')} className="alvo -mr-3 inline-flex items-center justify-center text-texto-2">
              <X size={18} />
            </button>
          )}
        </div>
        <div className="sem-barra mt-3 flex gap-2 overflow-x-auto" role="tablist" aria-label="Filtrar resultados">
          {CHIPS.map((c) => (
            <button
              key={c.id}
              role="tab"
              aria-selected={filtro === c.id}
              onClick={() => setFiltro(c.id)}
              className={`chanfro-sm rotulo h-11 shrink-0 px-4 transition-colors ${filtro === c.id ? 'bg-ciano text-preto' : 'bg-carbono-2 text-texto-2'}`}
            >
              {c.rotulo}
            </button>
          ))}
        </div>
        {status === 'indexando' && (
          <p className="mt-2 flex items-center gap-2 text-xs text-texto-2">
            <Loader2 size={12} className="animate-spin" /> Preparando a busca… {total > 1 ? `${feitas} de ${total} pastas` : ''}
          </p>
        )}
      </div>

      {!termo && filtro !== 'artistas' && (
        <section className="mt-4">
          <h2 className="mb-3 px-4 font-display text-xl uppercase tracking-wide md:px-6">Pastas do pendrive</h2>
          {raiz?.folders.length ? <FolderGrid folders={raiz.folders} herdada={raiz.coverFileId} /> : null}
        </section>
      )}

      {!termo && filtro === 'artistas' && (
        <ul className="mt-2 px-2 md:px-4">
          {todosArtistas.map(([a, n]) => (
            <li key={a} className="[contain-intrinsic-size:auto_56px] [content-visibility:auto]">
              <Link to={`/artista/${encodeURIComponent(a)}`} className="flex h-14 items-center gap-3 rounded-lg px-2 hover:bg-white/5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center chanfro-sm bg-carbono-2 font-display text-lg text-ciano-brilho">{a.trim()[0]?.toUpperCase()}</span>
                <span className="min-w-0 flex-1 truncate">{a}</span>
                <span className="text-sm text-texto-2">{n}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {nada && (
        <EmptyState
          titulo={`Nada encontrado para "${termo}"`}
          texto={status === 'indexando' ? 'A busca ainda está carregando todas as pastas. Tente de novo em instantes.' : 'Confira a grafia ou procure pelo nome do artista.'}
        />
      )}

      {termo && mostra('artistas') && res.artistas.length > 0 && (
        <section className="mt-4">
          <h2 className="mb-2 px-4 text-sm font-semibold uppercase tracking-wider text-texto-2 md:px-6">Artistas</h2>
          <div className="sem-barra flex gap-3 overflow-x-auto px-4 md:px-6">
            {res.artistas.slice(0, filtro === 'artistas' ? 50 : 12).map((a) => (
              <Link key={a.nome} to={`/artista/${encodeURIComponent(a.nome)}`} className="chanfro-sm flex h-14 shrink-0 items-center gap-3 bg-carbono-2 pl-1.5 pr-4">
                <span className="flex h-11 w-11 items-center justify-center chanfro-sm bg-grafite font-display text-lg text-ciano-brilho">{a.nome.trim()[0]?.toUpperCase()}</span>
                <span className="text-sm font-medium">{a.nome}</span>
                <span className="text-xs text-texto-2">{a.tracks.length}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {termo && mostra('pastas') && res.pastas.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 px-4 text-sm font-semibold uppercase tracking-wider text-texto-2 md:px-6">Pastas</h2>
          <div className="grid gap-1 px-2 md:grid-cols-2 md:px-4">
            {res.pastas.slice(0, filtro === 'pastas' ? 50 : 6).map((p) => (
              <Link key={p.id} to={`/pasta/${encodeURIComponent(p.id)}`} className="flex h-16 items-center gap-3 rounded-lg px-2 hover:bg-white/5">
                <Cover fileId={p.coverFileId} nome={p.nome} className="h-12 w-12 shrink-0 rounded-md" />
                <span className="min-w-0">
                  <span className="block truncate font-display text-lg uppercase">{nomePasta(p.nome)}</span>
                  <span className="block truncate text-xs text-texto-2">{p.caminho.slice(1, -1).map(nomePasta).join(' › ') || `${p.total} faixas`}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {termo && mostra('musicas') && res.musicas.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-1 px-4 text-sm font-semibold uppercase tracking-wider text-texto-2 md:px-6">
            Músicas {res.musicas.length >= 300 ? '(300 primeiras)' : `(${res.musicas.length})`}
          </h2>
          <TrackList tracks={filtro === 'tudo' ? res.musicas.slice(0, 50) : res.musicas} onPlay={(i) => tocarLista(res.musicas, i)} />
        </section>
      )}
      <span className="sr-only" aria-live="polite">
        {termo ? `${res.musicas.length} músicas encontradas para ${normalizar(termo)}` : ''}
      </span>
    </div>
  );
}
