import { useNavigate, useParams } from 'react-router-dom';
import { SeloTocando, useTocandoPasta } from '@/features/library/tocando';
import { useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, ChevronLeft, ChevronRight, FolderTree, Play, Shuffle } from 'lucide-react';
import { useBreadcrumb, useFolder, useFolderMeta, usePrefetchFolder, useRootId } from '@/features/library/hooks';
import { useSettings, type Ordenacao } from '@/store/settings';
import { usePlayer } from '@/store/player';
import { TrackList } from '@/components/library/TrackList';
import { Breadcrumb } from '@/components/library/Breadcrumb';
import { useGavetaPastas } from '@/components/library/PainelPastas';
import { Cover } from '@/components/ui/Cover';
import { ErrorState, EmptyState } from '@/components/ui/EmptyState';
import { Skeleton, SkeletonLinhas } from '@/components/ui/Skeleton';
import { useScrollEl } from '@/app/scroll';
import { useCor } from '@/lib/useCor';
import { nomePasta } from '@/lib/names';
import { plural } from '@/lib/format';
import type { Folder, Track } from '@/sources';

const ROTULO: Record<Ordenacao, string> = { original: 'Ordem original', titulo: 'Nome da música', artista: 'Artista' };

function ordenar(tracks: Track[], o: Ordenacao): Track[] {
  if (o === 'original') return tracks;
  const k = o === 'titulo' ? 'title' : 'artist';
  return tracks.slice().sort((a, b) => a[k].localeCompare(b[k], 'pt-BR', { sensitivity: 'base', numeric: true }));
}

/** Subpasta em linha: navegação rápida, alvo grande para usar no carro. */
function LinhaPasta({ f, herdada, onIr }: { f: Folder; herdada?: string; onIr: (id: string) => void }) {
  const prefetch = usePrefetchFolder();
  const { relacao, tocando } = useTocandoPasta(f.id);
  return (
    <button
      onClick={() => onIr(f.id)}
      aria-current={relacao === 'aqui' ? 'true' : undefined}
      onPointerEnter={() => prefetch(f.id)}
      onTouchStart={() => prefetch(f.id)}
      className={`group flex h-16 w-full items-center gap-3 rounded-md px-2 text-left transition-colors hover:bg-white/[0.07] active:bg-white/[0.1] md:px-3 ${relacao ? 'bg-ciano/[0.07]' : ''}`}
    >
      <Cover fileId={f.coverFileId ?? herdada} nome={f.name} className={`h-12 w-12 shrink-0 rounded ${relacao ? 'ring-2 ring-ciano' : ''}`} />
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[16px] font-medium ${relacao ? 'text-ciano-brilho' : ''}`}>{nomePasta(f.name)}</span>
        {relacao && <SeloTocando relacao={relacao} tocando={tocando} />}
      </span>
      <ChevronRight size={20} className="shrink-0 text-texto-2 group-hover:text-texto" />
    </button>
  );
}

export default function Pasta() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const rootId = useRootId() ?? '';
  const { data, isLoading, isError, refetch } = useFolder(id);
  const { data: meta } = useFolderMeta(id);
  const { data: trilha } = useBreadcrumb(id);
  const ordenacao = useSettings((s) => s.ordenacao);
  const setOrdenacao = useSettings((s) => s.setOrdenacao);
  const tocarLista = usePlayer((s) => s.tocarLista);
  const abrirPastas = useGavetaPastas((s) => s.abrir);
  const prefetch = usePrefetchFolder();
  const scrollEl = useScrollEl();
  const tracks = useMemo(() => ordenar(data?.tracks ?? [], ordenacao), [data, ordenacao]);
  const nome = meta?.name ?? '';
  const cor = useCor(data?.coverFileId, nome || id);
  const [rolou, setRolou] = useState(false);

  const pai = meta?.parentId ?? null;
  const paiEhRaiz = !pai || pai === rootId;
  const nomePai = trilha && trilha.length > 1 ? (paiEhRaiz ? 'Início' : nomePasta(trilha[trilha.length - 2].name)) : '';

  const ir = (fid: string) => navigate(`/pasta/${encodeURIComponent(fid)}`);
  // "voltar" marca a navegação para a tela anterior reabrir na mesma altura
  const voltar = () =>
    navigate(paiEhRaiz ? '/' : `/pasta/${encodeURIComponent(pai!)}`, { state: { voltar: true } });

  // deixa a pasta anterior pronta para o "voltar" ser instantâneo
  useEffect(() => {
    if (pai && !paiEhRaiz) prefetch(pai);
  }, [pai, paiEhRaiz, prefetch]);

  // barra do topo ganha fundo ao rolar
  useEffect(() => {
    const el = scrollEl?.current;
    if (!el) return;
    const f = () => setRolou(el.scrollTop > 180);
    f();
    el.addEventListener('scroll', f, { passive: true });
    return () => el.removeEventListener('scroll', f);
  }, [scrollEl, id]);

  const proxima = (o: Ordenacao): Ordenacao => (o === 'original' ? 'titulo' : o === 'titulo' ? 'artista' : 'original');
  const vazio = tracks.length === 0;

  return (
    <div className="relative pb-6">
      {/* topo fixo: voltar para a pasta anterior + pastas */}
      <div
        className="sticky top-0 z-20 flex h-14 items-center gap-2 px-2 transition-colors duration-200 md:h-16 md:px-4"
        style={{ backgroundColor: rolou ? cor : 'transparent' }}
      >
        <button
          onClick={voltar}
          aria-label={nomePai ? `Voltar para ${nomePai}` : 'Voltar'}
          className="flex h-11 shrink-0 items-center gap-1 rounded-full bg-black/45 pl-2 pr-4 text-[15px] font-semibold backdrop-blur transition-colors hover:bg-black/70 active:scale-[0.97]"
        >
          <ChevronLeft size={24} />
          <span className="max-w-[40vw] truncate">{nomePai || 'Voltar'}</span>
        </button>
        <p className={`min-w-0 flex-1 truncate text-lg font-bold transition-opacity ${rolou ? 'opacity-100' : 'opacity-0'}`}>{nome ? nomePasta(nome) : ''}</p>
        {rolou && !vazio && (
          <button
            onClick={() => tocarLista(tracks, 0)}
            aria-label="Tocar pasta"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ciano text-preto"
          >
            <Play size={20} fill="currentColor" className="translate-x-[1px]" />
          </button>
        )}
        <button
          onClick={abrirPastas}
          aria-label="Abrir pastas"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-black/45 backdrop-blur hover:bg-black/70 lg:hidden"
        >
          <FolderTree size={20} />
        </button>
      </div>

      {/* gradiente com a cor da capa */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] transition-[background-color] duration-700 ease-out"
        style={{
          backgroundColor: cor,
          maskImage: 'linear-gradient(180deg, #000 0%, rgba(0,0,0,0.6) 40%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(180deg, #000 0%, rgba(0,0,0,0.6) 40%, transparent 100%)',
        }}
        aria-hidden
      />

      <header className="relative -mt-2 flex flex-col items-center gap-4 px-4 md:flex-row md:items-end md:gap-6 md:px-6">
        {isLoading && !data ? (
          <Skeleton className="h-[clamp(150px,44vw,232px)] w-[clamp(150px,44vw,232px)] rounded-md" />
        ) : (
          <Cover fileId={data?.coverFileId} nome={nome || id} className="h-[clamp(150px,44vw,232px)] w-[clamp(150px,44vw,232px)] shrink-0 rounded-md shadow-[0_8px_40px_rgba(0,0,0,0.6)]" />
        )}
        <div className="w-full min-w-0">
          <p className="hidden text-xs font-bold uppercase tracking-widest md:block">Pasta</p>
          <h1 className="mt-1 font-display text-[clamp(30px,8vw,64px)] uppercase leading-[0.95]">{nome ? nomePasta(nome) : ' '}</h1>
          <p className="mt-2 text-sm text-white/75">
            {data
              ? [data.tracks.length && plural(data.tracks.length, 'música', 'músicas'), data.folders.length && plural(data.folders.length, 'pasta', 'pastas')].filter(Boolean).join(' · ')
              : ' '}
          </p>
        </div>
      </header>

      <div className="relative mt-4 px-4 md:px-6">{trilha && <Breadcrumb trilha={trilha} rootId={rootId} />}</div>

      {/* ações */}
      <div className="relative flex items-center gap-4 px-4 py-3 md:px-6">
        <button
          disabled={vazio}
          onClick={() => tocarLista(tracks, 0, { shuffle: false })}
          aria-label="Tocar"
          className="flex h-14 w-14 items-center justify-center rounded-full bg-ciano text-preto shadow-[0_8px_20px_rgba(0,0,0,0.4)] transition-transform hover:scale-105 active:scale-95 disabled:opacity-40"
        >
          <Play size={26} fill="currentColor" className="translate-x-[2px]" />
        </button>
        <button
          disabled={vazio}
          onClick={() => tocarLista(tracks, 0, { shuffle: true })}
          aria-label="Tocar no aleatório"
          className="alvo inline-flex items-center justify-center text-texto-2 hover:text-texto disabled:opacity-40"
        >
          <Shuffle size={26} />
        </button>
        {tracks.length > 1 && (
          <button
            onClick={() => setOrdenacao(proxima(ordenacao))}
            className="ml-auto inline-flex min-h-[44px] items-center gap-2 text-sm text-texto-2 hover:text-texto"
            aria-label={`Ordenação: ${ROTULO[ordenacao]}. Tocar para mudar.`}
          >
            <ArrowDownUp size={16} /> {ROTULO[ordenacao]}
          </button>
        )}
      </div>

      {isError && !data ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (
        <div className="relative">
          {data && data.folders.length > 0 && (
            <section className="mb-4 px-2 md:px-3">
              <h2 className="mb-1 px-2 text-xl font-bold md:px-3">Pastas</h2>
              {data.folders.map((f) => (
                <LinhaPasta key={f.id} f={f} herdada={data.coverFileId} onIr={ir} />
              ))}
            </section>
          )}
          {isLoading && !data ? (
            <SkeletonLinhas />
          ) : tracks.length > 0 ? (
            <section>
              {data && data.folders.length > 0 && <h2 className="mb-1 px-4 text-xl font-bold md:px-6">Músicas</h2>}
              <TrackList tracks={tracks} onPlay={(i) => tocarLista(tracks, i)} mostrarPasta={false} cabecalho />
            </section>
          ) : (
            data && data.folders.length === 0 && <EmptyState titulo="Pasta vazia" texto="Ainda não há músicas aqui." />
          )}
        </div>
      )}
    </div>
  );
}
