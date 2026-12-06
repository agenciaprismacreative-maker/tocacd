import { useNavigate, useParams } from 'react-router-dom';
import { SeloTocando, useTocandoPasta } from '@/features/library/tocando';
import { useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, CheckCircle2, ChevronLeft, ChevronRight, Download, FolderTree, Play, Shuffle } from 'lucide-react';
import { contarSalvas, useOffline } from '@/features/offline/offline';
import { config } from '@/lib/config';
import { useConta } from '@/features/conta/conta';
import { pedirAssinatura } from '@/features/conta/bloqueio';
import { toast } from '@/components/ui/Toast';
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
import { useCatalogo } from '@/features/search/catalogo';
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
function LinhaPasta({ f, herdada, onIr, num }: { f: Folder; herdada?: string; onIr: (id: string) => void; num: number }) {
  const prefetch = usePrefetchFolder();
  const { relacao, tocando } = useTocandoPasta(f.id);
  return (
    <button
      onClick={() => onIr(f.id)}
      aria-current={relacao === 'aqui' ? 'true' : undefined}
      onPointerEnter={() => prefetch(f.id)}
      onTouchStart={() => prefetch(f.id)}
      className={`group relative flex h-16 w-full items-center gap-3 border-b border-white/[0.05] px-2 text-left transition-colors hover:bg-white/[0.05] active:bg-white/[0.08] md:px-3 ${relacao ? 'bg-ciano/[0.07]' : ''}`}
    >
      <span className={`absolute inset-y-2 left-0 w-[3px] ${relacao ? 'bg-ciano' : 'bg-transparent group-hover:bg-grafite'}`} aria-hidden />
      <span className={`rotulo w-7 shrink-0 text-center !tracking-normal ${relacao ? 'text-ciano-brilho' : 'text-texto-2'}`}>{String(num + 1).padStart(2, '0')}</span>
      <Cover fileId={f.coverFileId ?? herdada} nome={f.name} className="chanfro-sm h-12 w-12 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[16px] font-medium ${relacao ? 'text-ciano-brilho' : ''}`}>{nomePasta(f.name)}</span>
        {relacao && <SeloTocando relacao={relacao} tocando={tocando} />}
      </span>
      <ChevronRight size={20} className="shrink-0 text-texto-2 group-hover:text-texto" />
    </button>
  );
}

/** Baixar a pasta para ouvir sem internet (fica salva no aparelho). */
function BotaoBaixar({ chave, tracks }: { chave: string; tracks: Track[] }) {
  const salvas = useOffline((s) => s.salvas);
  const prog = useOffline((s) => s.baixando[chave]);
  const baixar = useOffline((s) => s.baixar);
  const prontas = useMemo(() => contarSalvas(salvas, tracks), [salvas, tracks]);
  if (!tracks.length || typeof caches === 'undefined') return null;
  const tudo = prontas >= tracks.length;
  if (prog) {
    const pct = Math.round((prog.feitas / Math.max(1, prog.total)) * 100);
    return (
      <span className="btn-sec relative flex-1 overflow-hidden md:flex-none" role="status" aria-live="polite">
        <span className="absolute inset-y-0 left-0 bg-ciano/25 transition-[width] duration-300" style={{ width: `${pct}%` }} aria-hidden />
        <Download size={18} className="relative animate-pulse" />
        <span className="relative">
          Baixando {prog.feitas}/{prog.total}
        </span>
      </span>
    );
  }
  return (
    <button
      onClick={async () => {
        // teste grátis: download é só para assinantes
        if (config.contas && useConta.getState().plano === 'teste') return pedirAssinatura();
        const r = await baixar(chave, tracks);
        const p = contarSalvas(useOffline.getState().salvas, tracks);
        if (r.semEspaco) toast('Sem espaço no aparelho para baixar esta pasta. Libere espaço no celular e tente de novo.');
        else toast(p >= tracks.length ? 'Pasta salva no aparelho: toca sem internet' : `Salvas ${p} de ${tracks.length}. Toque em Baixar de novo para tentar o resto.`);
      }}
      disabled={tudo}
      aria-label={tudo ? 'Pasta salva no aparelho' : 'Baixar para ouvir sem internet'}
      className="btn-sec flex-1 md:flex-none"
    >
      {tudo ? <CheckCircle2 size={18} className="text-ciano-brilho" /> : <Download size={18} />}
      {tudo ? 'No aparelho' : prontas > 0 ? `Baixar (${prontas}/${tracks.length})` : 'Baixar'}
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

  // pasta só com subpastas (ex.: um gênero): "Tocar pasta" toca tudo que tem dentro, na ordem do pendrive
  const entradas = useCatalogo((s) => s.entradas);
  const tudoDentro = useMemo(
    () => (tracks.length ? tracks : entradas.filter((e) => e.t.folderId.startsWith(id + '/')).map((e) => e.t)),
    [tracks, entradas, id],
  );
  const proxima = (o: Ordenacao): Ordenacao => (o === 'original' ? 'titulo' : o === 'titulo' ? 'artista' : 'original');
  const vazio = tracks.length === 0;

  return (
    <div className="relative pb-6">
      {/* topo fixo: voltar para a pasta anterior + pastas */}
      <div
        className="sticky top-0 z-20 flex h-14 items-center gap-2 px-2 transition-colors duration-200 md:h-16 md:px-4"
        style={{ backgroundColor: rolou ? 'rgba(11,14,17,0.94)' : 'transparent', borderBottom: rolou ? '1px solid var(--grafite)' : '1px solid transparent' }}
      >
        <button
          onClick={voltar}
          aria-label={nomePai ? `Voltar para ${nomePai}` : 'Voltar'}
          className="chanfro-sm flex h-11 shrink-0 items-center gap-1 bg-black/60 pl-2 pr-4 text-[14px] font-semibold uppercase tracking-wide backdrop-blur transition-colors hover:bg-black/80 active:translate-y-[1px]"
        >
          <ChevronLeft size={24} />
          <span className="max-w-[40vw] truncate">{nomePai || 'Voltar'}</span>
        </button>
        <p className={`min-w-0 flex-1 truncate text-lg font-bold transition-opacity ${rolou ? 'opacity-100' : 'opacity-0'}`}>{nome ? nomePasta(nome) : ''}</p>
        {rolou && !vazio && (
          <button
            onClick={() => tocarLista(tracks, 0)}
            aria-label="Tocar pasta"
            className="chanfro-sm flex h-11 w-11 shrink-0 items-center justify-center bg-ciano text-preto"
          >
            <Play size={20} fill="currentColor" className="translate-x-[1px]" />
          </button>
        )}
        <button
          onClick={abrirPastas}
          aria-label="Abrir pastas"
          className="chanfro-sm flex h-11 w-11 shrink-0 items-center justify-center bg-black/60 backdrop-blur hover:bg-black/80 lg:hidden"
        >
          <FolderTree size={20} />
        </button>
      </div>

      <header className="carbono-trama chanfro relative mx-3 -mt-1 overflow-hidden border-t-2 border-ciano md:mx-6">
        <div className="pointer-events-none absolute inset-0 opacity-35 transition-[background] duration-700" style={{ background: `radial-gradient(80% 140% at 0% 0%, ${cor}, transparent 70%)` }} aria-hidden />
        <div className="relative flex flex-col gap-4 p-3 md:flex-row md:items-end md:gap-6 md:p-5">
          {isLoading && !data ? (
            <Skeleton className="h-[clamp(140px,40vw,216px)] w-[clamp(140px,40vw,216px)] self-center md:self-auto" />
          ) : (
            <Cover fileId={data?.coverFileId} nome={nome || id} className="chanfro h-[clamp(140px,40vw,216px)] w-[clamp(140px,40vw,216px)] shrink-0 self-center md:self-auto" />
          )}
          <div className="w-full min-w-0">
            <p className="rotulo text-ciano-brilho">USB ▸ {nomePai && nomePai !== 'Início' ? nomePai : 'Pasta'}</p>
            <h1 className="mt-1 font-display text-[clamp(30px,8vw,60px)] uppercase leading-[0.95]">{nome ? nomePasta(nome) : ' '}</h1>
            <p className="rotulo mt-2 text-texto-2">
              {data
                ? [data.folders.length && plural(data.folders.length, 'pasta', 'pastas'), data.tracks.length && plural(data.tracks.length, 'faixa', 'faixas')].filter(Boolean).join(' · ')
                : ' '}
            </p>
            {/* ações */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button disabled={!tudoDentro.length} onClick={() => tocarLista(tudoDentro, 0, { shuffle: false })} className="btn-acao flex-1 md:flex-none">
                <Play size={18} fill="currentColor" /> {vazio && tudoDentro.length ? 'Tocar tudo' : 'Tocar pasta'}
              </button>
              <button disabled={!tudoDentro.length} onClick={() => tocarLista(tudoDentro, 0, { shuffle: true })} className="btn-sec flex-1 md:flex-none">
                <Shuffle size={18} /> Aleatório
              </button>
              <BotaoBaixar chave={id} tracks={tudoDentro} />
            </div>
          </div>
        </div>
      </header>

      <div className="relative mt-3 flex min-h-[44px] items-center gap-3 px-4 md:px-6">
        <div className="min-w-0 flex-1">{trilha && <Breadcrumb trilha={trilha} rootId={rootId} />}</div>
        {tracks.length > 1 && (
          <button
            onClick={() => setOrdenacao(proxima(ordenacao))}
            className="rotulo inline-flex min-h-[44px] shrink-0 items-center gap-2 text-texto-2 hover:text-texto"
            aria-label={`Ordenação: ${ROTULO[ordenacao]}. Tocar para mudar.`}
          >
            <ArrowDownUp size={14} /> {ROTULO[ordenacao]}
          </button>
        )}
      </div>

      {isError && !data ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (
        <div className="relative">
          {data && data.folders.length > 0 && (
            <section className="mb-4 px-2 md:px-3">
              <h2 className="mb-1 flex items-center gap-2 px-2 font-display text-xl uppercase tracking-wide md:px-3">
                <span className="h-4 w-1 bg-ciano" aria-hidden /> Pastas
              </h2>
              {data.folders.map((f, i) => (
                <LinhaPasta key={f.id} f={f} num={i} herdada={data.coverFileId} onIr={ir} />
              ))}
            </section>
          )}
          {isLoading && !data ? (
            <SkeletonLinhas />
          ) : tracks.length > 0 ? (
            <section>
              {data && data.folders.length > 0 && (
                <h2 className="mb-1 flex items-center gap-2 px-4 font-display text-xl uppercase tracking-wide md:px-6">
                  <span className="h-4 w-1 bg-ciano" aria-hidden /> Faixas
                </h2>
              )}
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
