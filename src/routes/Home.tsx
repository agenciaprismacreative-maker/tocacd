import { Link } from 'react-router-dom';
import { FolderOpen, Heart, Play, Settings, Shuffle } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { useFolder, usePrefetchFolder, useRootId } from '@/features/library/hooks';
import { useAtualizacaoAtiva, useSettings } from '@/store/settings';
import { useLibrary } from '@/store/library';
import { usePlayer } from '@/store/player';
import { useCatalogo } from '@/features/search/catalogo';
import { useSugestoes } from '@/features/suggest/sugestoes';
import { GenreGrid, fNum } from '@/components/library/GenreTile';
import { Cover } from '@/components/ui/Cover';
import { ErrorState, EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { TrackList } from '@/components/library/TrackList';
import { nomePasta, VARIOS } from '@/lib/names';
import { corDe } from '@/lib/cover';
import { useCor } from '@/lib/useCor';
import { plural } from '@/lib/format';
import { toast } from '@/components/ui/Toast';
import type { Folder, Track } from '@/sources';

/** Cabeçalho de seção: rótulo de display com um filete até a borda. */
function Prateleira({ titulo, sub, acao, children }: { titulo: string; sub?: string; acao?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-9">
      <div className="mb-3 flex items-center gap-3 px-4 md:px-6">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 truncate pt-1 font-display text-[22px] uppercase leading-[1.15] tracking-wide">
            <span className="h-4 w-1 shrink-0 bg-ciano" aria-hidden />
            {titulo}
          </h2>
          {sub && <p className="rotulo mt-1 text-texto-2">{sub}</p>}
        </div>
        <span className="h-px flex-1 bg-gradient-to-r from-grafite to-transparent" aria-hidden />
        {acao}
      </div>
      {children}
    </section>
  );
}

function Fileira({ children }: { children: ReactNode }) {
  return <div className="sem-barra flex snap-x gap-1 overflow-x-auto px-2 md:px-3">{children}</div>;
}

/** Card de música (prateleiras). Toca a lista a partir dela. */
function CardFaixa({ t, onPlay }: { t: Track; onPlay: () => void }) {
  const pasta = t.folderPath[t.folderPath.length - 1] ?? t.title;
  return (
    <button onClick={onPlay} className="group w-[clamp(140px,38vw,184px)] shrink-0 snap-start p-2 text-left md:p-2.5">
      <div className="chanfro relative">
        <Cover fileId={t.coverFileId} nome={pasta} className="aspect-square w-full transition-transform duration-300 group-hover:scale-[1.04]" />
        <span className="absolute inset-x-0 bottom-0 h-1 bg-ciano opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
        <span className="chanfro-sm absolute bottom-2 right-2 hidden h-10 w-10 items-center justify-center bg-ciano text-preto opacity-0 transition-opacity group-hover:opacity-100 [@media(hover:hover)]:flex">
          <Play size={20} fill="currentColor" className="translate-x-[1px]" />
        </span>
      </div>
      <p className="mt-2 truncate text-[15px] font-semibold">{t.title}</p>
      <p className="truncate text-sm text-texto-2">{t.artist}</p>
    </button>
  );
}

/** Atalho compacto (grade 2 colunas do topo). */
function Atalho({ to, capa, titulo, num, onPrefetch }: { to: string; capa: ReactNode; titulo: string; num?: string; onPrefetch?: () => void }) {
  return (
    <Link
      to={to}
      onPointerEnter={onPrefetch}
      className="chanfro-sm group relative flex h-14 items-center gap-3 overflow-hidden border-l-2 border-ciano bg-white/[0.05] pr-2 text-[13px] font-semibold leading-tight transition-colors hover:bg-white/[0.1] active:bg-white/[0.14] md:h-16 md:text-[15px]"
    >
      <span className="h-14 w-14 shrink-0 md:h-16 md:w-16">{capa}</span>
      <span className="min-w-0 flex-1">
        {num && <span className="rotulo block !text-[11px] !leading-3 text-ciano-brilho">{num}</span>}
        <span className="line-clamp-2">{titulo}</span>
      </span>
    </Link>
  );
}

export default function Home() {
  const rootId = useRootId();
  const atualizacao = useAtualizacaoAtiva();
  const acesso = useSettings((s) => s.acesso);
  const setAtiva = useSettings((s) => s.setAtiva);
  const ativa = useSettings((s) => s.ativa);
  const { data, isLoading, isError, refetch } = useFolder(rootId ?? undefined);
  const historico = useLibrary((s) => s.historico);
  const favoritos = useLibrary((s) => s.favoritos);
  const tocarLista = usePlayer((s) => s.tocarLista);
  const entradas = useCatalogo((s) => s.entradas);
  const statusIndice = useCatalogo((s) => s.status);
  const { paraVoce, maisTocadas } = useSugestoes();
  const prefetch = usePrefetchFolder();
  const nome = atualizacao?.nome ?? data?.folders[0]?.name ?? 'Atualização';
  const cor = useCor(data?.coverFileId, nome);

  const artistas = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of entradas) m.set(e.t.artist, (m.get(e.t.artist) ?? 0) + 1);
    // artistas com mais faixas, ignorando nomes que são de pasta (sem separador no arquivo)
    return [...m.entries()].filter(([a, n]) => n >= 3 && a !== VARIOS).sort((a, b) => b[1] - a[1]).slice(0, 16);
  }, [entradas]);

  const tocarTudo = () => {
    if (entradas.length) tocarLista(entradas.map((e) => e.t), 0, { shuffle: true });
    else if (data?.tracks.length) tocarLista(data.tracks, 0, { shuffle: true });
    else toast(statusIndice === 'indexando' ? 'Carregando o catálogo, um instante…' : 'Nenhuma música encontrada');
  };

  // atalhos: curtidas + gêneros tocados recentemente + primeiros gêneros
  const atalhos = useMemo(() => {
    const generos: Folder[] = data?.folders ?? [];
    const recentes = new Set(historico.map((t) => t.folderPath[1]).filter(Boolean));
    const ordenados = [...generos.filter((g) => recentes.has(g.name)), ...generos.filter((g) => !recentes.has(g.name))];
    return ordenados.slice(0, 7).map((g) => ({ g, n: generos.indexOf(g) }));
  }, [data, historico]);

  return (
    <div className="relative pb-6">
      <header className="relative flex items-center justify-between px-4 pb-3 pt-4 md:hidden">
        <div className="flex items-center gap-2">
          <img src="/brand/logo-jr-escuro.webp" alt="JR Design" className="h-9 w-9 object-contain" />
          <span className="rotulo text-texto-2">JR Player</span>
        </div>
        <Link to="/config" aria-label="Configurações" className="alvo inline-flex items-center justify-center text-texto">
          <Settings size={22} />
        </Link>
      </header>

      {/* painel do pendrive (atualização ativa) */}
      <section className="carbono-trama chanfro relative mx-3 overflow-hidden border-t-2 border-ciano md:mx-6 md:mt-6">
        <div className="pointer-events-none absolute inset-0 opacity-30 transition-colors duration-700" style={{ background: `radial-gradient(90% 120% at 0% 0%, ${cor}, transparent 70%)` }} aria-hidden />
        <div className="relative flex items-center gap-4 p-3 md:gap-6 md:p-5">
          <Cover fileId={data?.coverFileId} nome={nome} className="chanfro h-[clamp(96px,24vw,168px)] w-[clamp(96px,24vw,168px)] shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="rotulo text-ciano-brilho">USB ▸ Atualização</p>
            <h1 className="mt-1 font-display text-[clamp(24px,5.5vw,44px)] uppercase leading-[0.95]">{nome}</h1>
            <p className="rotulo mt-2 text-texto-2">
              {data ? plural(data.folders.length, 'pasta', 'pastas') : ' '}
              {entradas.length ? ` · ${plural(entradas.length, 'faixa', 'faixas')}` : ''}
            </p>
            {acesso && acesso.atualizacoes.length > 1 && (
              <select value={ativa} onChange={(e) => setAtiva(Number(e.target.value))} aria-label="Trocar atualização" className="mt-2 min-h-[40px] max-w-full border border-grafite bg-carbono-2 px-2 text-base">
                {acesso.atualizacoes.map((a, i) => (
                  <option key={a.pastaId} value={i}>
                    {a.nome}
                  </option>
                ))}
              </select>
            )}
            <div className="mt-3 hidden gap-2 md:flex">
              <button onClick={tocarTudo} className="btn-acao">
                <Shuffle size={18} strokeWidth={2.5} /> Tocar tudo
              </button>
              <Link to="/biblioteca" className="btn-sec">
                <FolderOpen size={18} /> Pastas
              </Link>
            </div>
          </div>
        </div>
        <div className="relative flex gap-2 px-3 pb-3 md:hidden">
          <button onClick={tocarTudo} className="btn-acao flex-1">
            <Shuffle size={18} strokeWidth={2.5} /> Tocar tudo
          </button>
          <Link to="/biblioteca" className="btn-sec flex-1">
            <FolderOpen size={18} /> Pastas
          </Link>
        </div>
      </section>

      {/* acesso rápido */}
      <Prateleira titulo="Acesso rápido">
        <div className="relative grid grid-cols-2 gap-2 px-4 md:grid-cols-3 md:px-6 xl:grid-cols-4">
          <Atalho
            to="/biblioteca?aba=curtidas"
            titulo="Músicas curtidas"
            num="FAV"
            capa={
              <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0A4F7A] to-ciano">
                <Heart size={20} fill="currentColor" />
              </span>
            }
          />
          {isLoading
            ? Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-14 md:h-16" />)
            : atalhos.map(({ g, n }) => (
                <Atalho
                  key={g.id}
                  num={fNum(n)}
                  to={`/pasta/${encodeURIComponent(g.id)}`}
                  titulo={nomePasta(g.name)}
                  onPrefetch={() => prefetch(g.id)}
                  capa={<Cover fileId={g.coverFileId} nome={g.name} className="h-full w-full" />}
                />
              ))}
        </div>
      </Prateleira>

      {paraVoce.length > 0 && (
        <Prateleira titulo="Na sua pegada" sub="Pelo que você curte e mais escuta">
          <Fileira>
            {paraVoce.map((t, i) => (
              <CardFaixa key={t.id} t={t} onPlay={() => tocarLista(paraVoce, i)} />
            ))}
          </Fileira>
        </Prateleira>
      )}

      {historico.length > 0 && (
        <Prateleira titulo="Tocadas recentemente">
          <Fileira>
            {historico.slice(0, 20).map((t, i) => (
              <CardFaixa key={t.id} t={t} onPlay={() => tocarLista(historico, i)} />
            ))}
          </Fileira>
        </Prateleira>
      )}

      <Prateleira titulo="Pastas do pendrive" sub="Toque para abrir">
        {isLoading ? (
          <div className="grid grid-cols-2 gap-3 px-4 md:grid-cols-3 md:px-6 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="aspect-[16/10] rounded-lg" />
            ))}
          </div>
        ) : isError ? (
          <ErrorState onRetry={() => refetch()} />
        ) : data && data.folders.length ? (
          <GenreGrid folders={data.folders} />
        ) : data && data.tracks.length ? null : (
          <EmptyState titulo="Nenhuma pasta encontrada" texto="A atualização ainda não tem pastas." />
        )}
      </Prateleira>

      {maisTocadas.length >= 3 && (
        <Prateleira titulo="Suas mais tocadas">
          <Fileira>
            {maisTocadas.map((t, i) => (
              <CardFaixa key={t.id} t={t} onPlay={() => tocarLista(maisTocadas, i)} />
            ))}
          </Fileira>
        </Prateleira>
      )}

      {artistas.length > 0 && (
        <Prateleira titulo="Artistas" acao={<Link to="/buscar?filtro=artistas" className="rotulo inline-flex min-h-[44px] items-center text-texto-2 hover:text-ciano-brilho">Ver todos</Link>}>
          <Fileira>
            {artistas.map(([a, n]) => (
              <Link key={a} to={`/artista/${encodeURIComponent(a)}`} className="group w-[clamp(128px,34vw,170px)] shrink-0 snap-start p-2 md:p-2.5">
                <span
                  className="chanfro relative flex aspect-square w-full items-center justify-center font-display text-[clamp(40px,11vw,64px)] uppercase"
                  style={{ background: `linear-gradient(160deg, ${corDe(a)}, #0b0e11 85%)` }}
                >
                  <span className="absolute inset-x-0 bottom-0 h-1 bg-ciano opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
                  {a.trim()[0]?.toUpperCase()}
                </span>
                <p className="mt-2 truncate text-[15px] font-semibold">{a}</p>
                <p className="rotulo !text-[11px] text-texto-2">Artista · {n} faixas</p>
              </Link>
            ))}
          </Fileira>
        </Prateleira>
      )}

      {favoritos.length === 0 && historico.length === 0 && (
        <p className="chanfro-sm mx-4 mt-8 border-l-2 border-ciano bg-white/[0.04] p-4 text-sm text-texto-2 md:mx-6">
          Dica: toque no <Heart size={14} className="inline" /> das músicas que você curte. O app aprende e monta o “Na sua pegada”.
        </p>
      )}

      {data && data.tracks.length > 0 && (
        <Prateleira titulo="Músicas soltas">
          <TrackList tracks={data.tracks} onPlay={(i) => tocarLista(data.tracks, i)} />
        </Prateleira>
      )}
    </div>
  );
}
