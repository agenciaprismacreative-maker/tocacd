import { Link } from 'react-router-dom';
import { Heart, Play, Settings, Shuffle } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { useFolder, usePrefetchFolder, useRootId } from '@/features/library/hooks';
import { useAtualizacaoAtiva, useSettings } from '@/store/settings';
import { useLibrary } from '@/store/library';
import { usePlayer } from '@/store/player';
import { useCatalogo } from '@/features/search/catalogo';
import { useSugestoes } from '@/features/suggest/sugestoes';
import { GenreGrid } from '@/components/library/GenreTile';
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

function saudacao() {
  const h = new Date().getHours();
  return h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

function Prateleira({ titulo, sub, acao, children }: { titulo: string; sub?: string; acao?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-8">
      <div className="mb-2 flex items-end justify-between gap-4 px-4 md:px-6">
        <div className="min-w-0">
          {sub && <p className="text-xs text-texto-2">{sub}</p>}
          <h2 className="truncate text-[22px] font-bold tracking-tight">{titulo}</h2>
        </div>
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
    <button onClick={onPlay} className="group w-[clamp(140px,38vw,184px)] shrink-0 snap-start rounded-lg p-2.5 text-left transition-colors hover:bg-white/[0.06] md:p-3">
      <div className="relative">
        <Cover fileId={t.coverFileId} nome={pasta} className="aspect-square w-full rounded-md shadow-[0_8px_24px_rgba(0,0,0,0.5)]" />
        <span className="absolute bottom-2 right-2 hidden h-11 w-11 translate-y-2 items-center justify-center rounded-full bg-ciano text-preto opacity-0 shadow-lg transition-all group-hover:translate-y-0 group-hover:opacity-100 md:flex">
          <Play size={20} fill="currentColor" className="translate-x-[1px]" />
        </span>
      </div>
      <p className="mt-2 truncate text-[15px] font-semibold">{t.title}</p>
      <p className="truncate text-sm text-texto-2">{t.artist}</p>
    </button>
  );
}

/** Atalho compacto (grade 2 colunas do topo). */
function Atalho({ to, capa, titulo, onPrefetch }: { to: string; capa: ReactNode; titulo: string; onPrefetch?: () => void }) {
  return (
    <Link
      to={to}
      onPointerEnter={onPrefetch}
      className="flex h-14 items-center gap-3 overflow-hidden rounded bg-white/[0.08] pr-2 text-[13px] font-bold leading-tight transition-colors hover:bg-white/[0.16] active:bg-white/[0.2] md:h-16 md:text-[15px]"
    >
      <span className="h-14 w-14 shrink-0 md:h-16 md:w-16">{capa}</span>
      <span className="line-clamp-2">{titulo}</span>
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
    return ordenados.slice(0, 7);
  }, [data, historico]);

  return (
    <div className="relative pb-6">
      {/* gradiente de topo com a cor da atualização */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[320px] transition-colors duration-700"
        style={{ background: `linear-gradient(180deg, ${cor}aa 0%, ${cor}33 45%, transparent 100%)` }}
        aria-hidden
      />

      <header className="relative flex items-center justify-between px-4 pb-4 pt-4 md:px-6 md:pt-6">
        <div className="flex items-center gap-3">
          <img src="/brand/logo-jr-escuro.webp" alt="JR Design" className="h-9 w-9 object-contain md:hidden" />
          <h1 className="text-[26px] font-bold tracking-tight md:text-[32px]">{saudacao()}</h1>
        </div>
        <Link to="/config" aria-label="Configurações" className="alvo inline-flex items-center justify-center rounded-full text-texto md:hidden">
          <Settings size={22} />
        </Link>
      </header>

      {/* atalhos rápidos */}
      <div className="relative grid grid-cols-2 gap-2 px-4 md:grid-cols-3 md:px-6 xl:grid-cols-4">
        <Atalho
          to="/biblioteca?aba=curtidas"
          titulo="Músicas curtidas"
          capa={
            <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0A4F7A] to-ciano">
              <Heart size={20} fill="currentColor" />
            </span>
          }
        />
        {isLoading
          ? Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-14 rounded md:h-16" />)
          : atalhos.map((g) => (
              <Atalho
                key={g.id}
                to={`/pasta/${encodeURIComponent(g.id)}`}
                titulo={nomePasta(g.name)}
                onPrefetch={() => prefetch(g.id)}
                capa={<Cover fileId={g.coverFileId} nome={g.name} className="h-full w-full" />}
              />
            ))}
      </div>

      {/* destaque da atualização */}
      <section className="relative mx-4 mt-8 flex items-center gap-4 overflow-hidden rounded-lg bg-white/[0.06] p-3 md:mx-6 md:gap-6 md:p-5">
        <Cover fileId={data?.coverFileId} nome={nome} className="h-[clamp(88px,22vw,152px)] w-[clamp(88px,22vw,152px)] shrink-0 rounded-md shadow-[0_8px_30px_rgba(0,0,0,0.6)]" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-texto-2">Atualização para pendrive</p>
          <h2 className="mt-1 font-display text-[clamp(24px,5.5vw,40px)] uppercase leading-[0.95]">{nome}</h2>
          <p className="mt-2 text-sm text-texto-2">
            {data ? plural(data.folders.length, 'gênero', 'gêneros') : ' '}
            {entradas.length ? ` · ${plural(entradas.length, 'música', 'músicas')}` : ''}
          </p>
          {acesso && acesso.atualizacoes.length > 1 && (
            <select value={ativa} onChange={(e) => setAtiva(Number(e.target.value))} aria-label="Trocar atualização" className="mt-2 min-h-[40px] max-w-full rounded-md border border-grafite bg-carbono-2 px-2 text-base">
              {acesso.atualizacoes.map((a, i) => (
                <option key={a.pastaId} value={i}>
                  {a.nome}
                </option>
              ))}
            </select>
          )}
        </div>
        <button
          onClick={tocarTudo}
          aria-label="Tocar tudo no aleatório"
          title="Tocar tudo no aleatório"
          className="flex h-14 w-14 shrink-0 items-center justify-center self-end rounded-full bg-ciano text-preto shadow-[0_8px_20px_rgba(0,0,0,0.5)] transition-transform hover:scale-105 active:scale-95"
        >
          <Shuffle size={24} strokeWidth={2.5} />
        </button>
      </section>

      {paraVoce.length > 0 && (
        <Prateleira titulo="Feito pra você" sub="Pelo que você curte e mais escuta">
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

      <Prateleira titulo="Navegar por gênero">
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
        <Prateleira titulo="Artistas" acao={<Link to="/buscar?filtro=artistas" className="text-sm font-bold text-texto-2 hover:text-texto hover:underline">Mostrar tudo</Link>}>
          <Fileira>
            {artistas.map(([a, n]) => (
              <Link key={a} to={`/artista/${encodeURIComponent(a)}`} className="w-[clamp(128px,34vw,170px)] shrink-0 snap-start rounded-lg p-2.5 transition-colors hover:bg-white/[0.06] md:p-3">
                <span
                  className="flex aspect-square w-full items-center justify-center rounded-full text-[clamp(32px,9vw,48px)] font-extrabold shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
                  style={{ backgroundColor: corDe(a) }}
                >
                  {a.trim()[0]?.toUpperCase()}
                </span>
                <p className="mt-2 truncate text-[15px] font-semibold">{a}</p>
                <p className="text-sm text-texto-2">Artista · {n}</p>
              </Link>
            ))}
          </Fileira>
        </Prateleira>
      )}

      {favoritos.length === 0 && historico.length === 0 && (
        <p className="mx-4 mt-8 rounded-lg bg-white/[0.04] p-4 text-sm text-texto-2 md:mx-6">
          Dica: toque no <Heart size={14} className="inline" /> das músicas que você curte. O app aprende e monta o “Feito pra você”.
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
