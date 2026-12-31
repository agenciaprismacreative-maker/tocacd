import { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FolderTree, Home, Library, Search, Settings, Heart, Plus, ListMusic, X } from 'lucide-react';
import { ArvorePastas, GavetaPastas, useGavetaPastas } from '@/components/library/PainelPastas';
import { EditorPlaylist, useEditorPlaylist } from '@/components/library/EditorPlaylist';
import { ScrollContext } from './scroll';
import { MiniPlayer } from '@/components/player/MiniPlayer';
import { PlayerBar } from '@/components/player/PlayerBar';
import { ExpandedPlayer } from '@/components/player/ExpandedPlayer';
import { QueueList } from '@/components/player/QueueList';
import { TrackMenu, AddToPlaylistSheet } from '@/components/library/TrackMenu';
import { PlaylistCover } from '@/components/library/PlaylistCover';
import { ToastHost } from '@/components/ui/Toast';
import { SkeletonGrade } from '@/components/ui/Skeleton';
import { Banners } from './Banners';
import { TarjaConta } from '@/features/conta/TarjaConta';
import { usePlayer } from '@/store/player';
import { useLibrary } from '@/store/library';
import { NovidadePopup } from '@/features/novidade/NovidadePopup';
import { useAtalhos } from './useAtalhos';

const NAV = [
  { to: '/', label: 'Início', icone: Home, end: true },
  { to: '/buscar', label: 'Buscar', icone: Search },
  { to: '/biblioteca', label: 'Biblioteca', icone: Library },
];

function Sidebar() {
  const playlists = useLibrary((s) => s.playlists);
  const favoritos = useLibrary((s) => s.favoritos);
  const criar = useEditorPlaylist((s) => s.abrirCriar);
  const abrirPastas = useGavetaPastas((s) => s.abrir);
  const [aba, setAba] = useState<'pastas' | 'playlists'>('pastas');
  const link = ({ isActive }: { isActive: boolean }) =>
    `flex h-11 items-center gap-4 px-3 text-[14px] font-semibold uppercase tracking-wide transition-colors ${
      isActive ? 'bg-white/[0.06] text-texto shadow-[inset_3px_0_0_var(--ciano)]' : 'text-texto-2 hover:bg-white/[0.04] hover:text-texto'
    }`;
  return (
    <aside className="hidden w-[76px] shrink-0 flex-col gap-2 md:flex lg:w-[280px]">
      <nav aria-label="Navegação principal" className="chanfro carbono-trama border-t-2 border-ciano px-2 py-3 lg:px-3">
        <div className="mb-2 flex h-11 items-center px-1.5 lg:px-2">
          <img src="/brand/logo-jr-escuro.webp" alt="JR Design" className="h-10 w-10 object-contain lg:h-11 lg:w-11" />
          <span className="ml-2 hidden lg:inline">
            <span className="block font-display text-lg uppercase leading-none tracking-wide">JR Player</span>
            <span className="rotulo block !text-[10px] text-texto-2">USB · MP3</span>
          </span>
        </div>
        {NAV.slice(0, 2).map(({ to, label, icone: I, end }) => (
          <NavLink key={to} to={to} end={end} className={link} aria-label={label} title={label}>
            <I size={24} className="shrink-0" />
            <span className="hidden lg:inline">{label}</span>
          </NavLink>
        ))}
      </nav>
      <section className="chanfro carbono-trama flex min-h-0 flex-1 flex-col py-2" aria-label="Biblioteca">
        <div className="flex items-center justify-between px-2 lg:px-3">
          <NavLink to="/biblioteca" className={link} aria-label="Biblioteca" title="Biblioteca">
            <Library size={24} className="shrink-0" />
            <span className="hidden lg:inline">Biblioteca</span>
          </NavLink>
          <button
            aria-label="Criar playlist"
            title="Criar playlist"
            onClick={() => criar()}
            className="alvo chanfro-sm hidden items-center justify-center text-texto-2 hover:bg-white/10 hover:text-texto lg:inline-flex"
          >
            <Plus size={20} />
          </button>
        </div>

        {/* tablet (barra estreita): botão que abre a gaveta de pastas */}
        <button
          onClick={abrirPastas}
          aria-label="Pastas"
          title="Pastas"
          className="mx-2 mt-1 flex h-12 items-center justify-center text-texto-2 hover:bg-white/[0.06] hover:text-texto lg:hidden"
        >
          <FolderTree size={24} />
        </button>

        {/* desktop: abas Pastas | Playlists */}
        <div className="mt-2 hidden gap-2 px-3 lg:flex" role="tablist" aria-label="Mostrar na biblioteca">
          {(['pastas', 'playlists'] as const).map((a) => (
            <button
              key={a}
              role="tab"
              aria-selected={aba === a}
              onClick={() => setAba(a)}
              className={`chanfro-sm rotulo h-11 flex-1 px-3 transition-colors ${aba === a ? 'bg-ciano text-preto' : 'bg-white/[0.06] text-texto-2 hover:text-texto'}`}
            >
              {a === 'pastas' ? 'Pastas' : 'Playlists'}
            </button>
          ))}
        </div>

        {aba === 'pastas' && (
          <div className="mt-3 hidden min-h-0 flex-1 flex-col lg:flex">
            <ArvorePastas />
          </div>
        )}
        <div className={`rolagem mt-1 flex-1 px-2 ${aba === 'pastas' ? 'lg:hidden' : ''}`}>
          <NavLink to="/biblioteca?aba=curtidas" className="flex h-16 items-center gap-3 px-2 hover:bg-white/[0.06]" title="Músicas curtidas">
            <span className="chanfro-sm flex h-12 w-12 shrink-0 items-center justify-center bg-gradient-to-br from-[#0A4F7A] to-ciano">
              <Heart size={20} fill="currentColor" />
            </span>
            <span className="hidden min-w-0 lg:block">
              <span className="block truncate text-[15px] font-medium">Músicas curtidas</span>
              <span className="block truncate text-sm text-texto-2">{favoritos.length} favoritas</span>
            </span>
          </NavLink>
          {playlists.map((p) => (
            <NavLink key={p.id} to={`/playlist/${p.id}`} className="flex h-16 items-center gap-3 px-2 hover:bg-white/[0.06]" title={p.name}>
              <PlaylistCover tracks={p.tracks} className="chanfro-sm h-12 w-12 shrink-0" />
              <span className="hidden min-w-0 lg:block">
                <span className="block truncate text-[15px] font-medium">{p.name}</span>
                <span className="block truncate text-sm text-texto-2">Playlist · {p.tracks.length} músicas</span>
              </span>
            </NavLink>
          ))}
        </div>
        <NavLink to="/config" className={(a) => `${link(a)} mx-2 lg:mx-3`} aria-label="Configurações" title="Configurações">
          <Settings size={22} className="shrink-0" />
          <span className="hidden lg:inline">Configurações</span>
        </NavLink>
      </section>
    </aside>
  );
}

function BottomNav() {
  return (
    <nav
      aria-label="Navegação principal"
      className="flex h-[var(--nav-h)] items-stretch border-t border-grafite bg-[#07090b] md:hidden"
    >
      {NAV.map(({ to, label, icone: I, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) => `relative flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold uppercase tracking-wider ${isActive ? 'text-ciano-brilho' : 'text-texto-2'}`}
        >
          {({ isActive }) => (
            <>
              <span className={`absolute left-1/2 top-0 h-[3px] w-10 -translate-x-1/2 transition-colors ${isActive ? 'bg-ciano' : 'bg-transparent'}`} aria-hidden />
              <I size={22} strokeWidth={isActive ? 2.4 : 2} />
              {label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function PainelFila({ onFechar }: { onFechar: () => void }) {
  return (
    <aside className="chanfro carbono-trama hidden w-[320px] shrink-0 flex-col lg:flex xl:w-[360px]" aria-label="Fila">
      <div className="flex h-14 items-center justify-between px-4">
        <h2 className="flex items-center gap-2 font-bold">
          <ListMusic size={18} className="text-ciano" /> Fila
        </h2>
        <button aria-label="Fechar fila" onClick={onFechar} className="alvo inline-flex items-center justify-center rounded-full text-texto-2 hover:text-texto">
          <X size={18} />
        </button>
      </div>
      <div className="rolagem flex-1 px-3 pb-4">
        <QueueList />
      </div>
    </aside>
  );
}

/** Altura de rolagem de cada tela (por caminho), para restaurar ao voltar. */
const posicoesRolagem = new Map<string, number>();

/** lg (>= 1024px): barra do player fixa embaixo, sem mini player. */
function useTelaLarga() {
  const [larga, setLarga] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(min-width: 1024px)').matches);
  useEffect(() => {
    const m = matchMedia('(min-width: 1024px)');
    const f = () => setLarga(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return larga;
}

export function Shell() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const loc = useLocation();
  const temFaixa = usePlayer((s) => s.queue.length > 0);
  const [painel, setPainel] = useState(false);
  const telaLarga = useTelaLarga();
  useAtalhos();

  // Rolagem: abrir uma pasta/tela começa do topo; voltar (botão "voltar" ou o do navegador)
  // devolve a altura em que a tela estava, para não ter que procurar a pasta de novo.
  const tipoNav = useNavigationType();
  // abas e filtros (?aba=, ?filtro=) guardam a própria altura
  const chave = loc.pathname + loc.search;
  const chaveRef = useRef(chave);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const salvar = () => posicoesRolagem.set(chaveRef.current, el.scrollTop);
    el.addEventListener('scroll', salvar, { passive: true });
    return () => el.removeEventListener('scroll', salvar);
  }, []);
  useLayoutEffect(() => {
    chaveRef.current = chave;
    const el = scrollRef.current;
    if (!el) return;
    const voltando = tipoNav === 'POP' || (loc.state as { voltar?: boolean } | null)?.voltar === true;
    const alvo = voltando ? posicoesRolagem.get(chave) ?? 0 : 0;
    el.scrollTo({ top: alvo });
    if (!alvo) return;
    // o conteúdo (lista virtualizada, dados do cache) pode levar alguns quadros para ganhar altura
    let quadros = 0;
    let raf = 0;
    const tentar = () => {
      el.scrollTo({ top: alvo });
      if (Math.abs(el.scrollTop - alvo) > 2 && ++quadros < 60) raf = requestAnimationFrame(tentar);
    };
    raf = requestAnimationFrame(tentar);
    const parar = () => cancelAnimationFrame(raf);
    el.addEventListener('wheel', parar, { once: true, passive: true });
    el.addEventListener('touchstart', parar, { once: true, passive: true });
    return () => {
      parar();
      el.removeEventListener('wheel', parar);
      el.removeEventListener('touchstart', parar);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.key]);

  return (
    <ScrollContext.Provider value={scrollRef}>
      <div className="flex h-full flex-col overflow-hidden bg-black pt-safe">
        <TarjaConta />
        <Banners />
        <div className="flex min-h-0 flex-1 gap-2 px-safe md:p-2 md:pb-0">
          <Sidebar />
          <main
            ref={scrollRef}
            id="conteudo"
            className="rolagem relative min-w-0 flex-1 bg-preto md:bg-[#0c0f12]"
            style={{ paddingBottom: temFaixa && !telaLarga ? 'calc(var(--mini-h) + 24px)' : 24 }}
          >
            <Suspense fallback={<div className="pt-20"><SkeletonGrade /></div>}>
              <motion.div
                key={loc.pathname}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
              >
                <Outlet />
              </motion.div>
            </Suspense>
          </main>
          {temFaixa && painel && <PainelFila onFechar={() => setPainel(false)} />}
        </div>
        <div className="relative lg:hidden">
          {temFaixa && (
            <div className="absolute inset-x-0 bottom-full z-20 mb-1 md:left-[84px] md:mb-2">
              <MiniPlayer />
            </div>
          )}
        </div>
        <div className="hidden pb-safe lg:block">
          <PlayerBar filaAberta={painel} onFila={() => setPainel((p) => !p)} />
        </div>
        <div className="pb-safe md:h-2 md:pb-0">
          <BottomNav />
        </div>
        <ExpandedPlayer />
        <GavetaPastas />
        <TrackMenu />
        <AddToPlaylistSheet />
        <EditorPlaylist />
        <NovidadePopup />
        <PlayerToast />
      </div>
    </ScrollContext.Provider>
  );
}

function PlayerToast() {
  const aviso = usePlayer((s) => s.aviso);
  return <ToastHost extra={aviso} />;
}
