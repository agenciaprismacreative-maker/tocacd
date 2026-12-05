import { AnimatePresence, motion } from 'framer-motion';
import { SeloTocando, useTocandoPasta } from '@/features/library/tocando';
import { ChevronRight, Folder, FolderOpen, Search, X } from 'lucide-react';
import { memo, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { create } from 'zustand';
import { useFolder, usePrefetchFolder, useRootId } from '@/features/library/hooks';
import { useCatalogo } from '@/features/search/catalogo';
import { Cover } from '@/components/ui/Cover';
import { nomePasta } from '@/lib/names';
import { normalizar } from '@/lib/normalize';
import type { Folder as Pasta } from '@/sources';

/** Gaveta de pastas (celular/tablet). No desktop o painel fica fixo na barra lateral. */
export const useGavetaPastas = create<{ aberta: boolean; abrir: () => void; fechar: () => void }>()((set) => ({
  aberta: false,
  abrir: () => set({ aberta: true }),
  fechar: () => set({ aberta: false }),
}));

function pastaAtual(pathname: string): string | null {
  const m = pathname.match(/^\/pasta\/([^/]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

/** Uma pasta da árvore. Abre as subpastas sob demanda. */
const NoPasta = memo(function NoPasta({ pasta, nivel, atual, onIr }: { pasta: Pasta; nivel: number; atual: string | null; onIr: (id: string) => void }) {
  const contemAtual = !!atual && atual !== pasta.id && atual.startsWith(pasta.id + '/');
  const [aberto, setAberto] = useState(contemAtual);
  const prefetch = usePrefetchFolder();
  const { data, isLoading } = useFolder(aberto ? pasta.id : undefined);
  const ativo = atual === pasta.id;
  const { relacao, tocando } = useTocandoPasta(pasta.id);
  const semFilhos = aberto && data && data.folders.length === 0;

  useEffect(() => {
    if (contemAtual) setAberto(true);
  }, [contemAtual]);

  return (
    <li>
      <div
        className={`group flex h-12 items-center rounded-md pr-2 transition-colors ${ativo ? 'bg-white/[0.1]' : 'hover:bg-white/[0.06]'}`}
        style={{ paddingLeft: 4 + nivel * 16 }}
      >
        <button
          aria-label={aberto ? `Recolher ${nomePasta(pasta.name)}` : `Expandir ${nomePasta(pasta.name)}`}
          aria-expanded={aberto}
          onClick={() => setAberto((a) => !a)}
          className={`flex h-12 w-10 shrink-0 items-center justify-center text-texto-2 hover:text-texto ${semFilhos ? 'invisible' : ''}`}
        >
          <ChevronRight size={18} className={`transition-transform ${aberto ? 'rotate-90' : ''}`} />
        </button>
        <button
          onClick={() => onIr(pasta.id)}
          onPointerEnter={() => prefetch(pasta.id)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          {nivel === 0 ? (
            <Cover fileId={pasta.coverFileId} nome={pasta.name} className="h-9 w-9 shrink-0 rounded" />
          ) : aberto || ativo ? (
            <FolderOpen size={18} className="shrink-0 text-ciano" />
          ) : (
            <Folder size={18} className="shrink-0 text-texto-2" />
          )}
          <span className={`truncate text-[15px] ${ativo ? 'font-semibold text-ciano-brilho' : nivel === 0 ? 'font-medium' : 'text-texto/90'}`}>
            {nomePasta(pasta.name)}
          </span>
          {relacao ? (
            <span className="ml-auto pl-2">
              <SeloTocando relacao={relacao} tocando={tocando} compacto />
            </span>
          ) : (
            aberto && data && data.tracks.length > 0 && <span className="ml-auto shrink-0 text-xs tabular-nums text-texto-2">{data.tracks.length}</span>
          )}
        </button>
      </div>
      <AnimatePresence initial={false}>
        {aberto && (
          <motion.ul
            key="filhos"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
            className="overflow-hidden"
          >
            {isLoading && <li className="h-10 animate-pulse rounded-md bg-white/[0.04]" style={{ marginLeft: 20 + nivel * 16 }} />}
            {data?.folders.map((f) => <NoPasta key={f.id} pasta={f} nivel={nivel + 1} atual={atual} onIr={onIr} />)}
          </motion.ul>
        )}
      </AnimatePresence>
    </li>
  );
});

/** Árvore de pastas com filtro. Usado na barra lateral (desktop) e na gaveta (celular). */
/** `fluxo`: a lista cresce junto com a página (sem rolagem interna), para telas cheias como a Biblioteca. */
export function ArvorePastas({ onNavegar, fluxo }: { onNavegar?: () => void; fluxo?: boolean }) {
  const rootId = useRootId();
  const { data, isLoading } = useFolder(rootId ?? undefined);
  const entradas = useCatalogo((s) => s.entradas);
  const navigate = useNavigate();
  const loc = useLocation();
  const atual = pastaAtual(loc.pathname);
  const [filtro, setFiltro] = useState('');

  const ir = (id: string) => {
    navigate(`/pasta/${encodeURIComponent(id)}`);
    onNavegar?.();
  };

  // todas as pastas que têm músicas, com caminho, para o filtro
  const todas = useMemo(() => {
    const m = new Map<string, { id: string; nome: string; caminho: string[]; total: number; capa?: string; busca: string }>();
    for (const e of entradas) {
      const t = e.t;
      const p = m.get(t.folderId);
      if (p) p.total++;
      else {
        const caminho = t.folderPath.slice(1).map(nomePasta);
        m.set(t.folderId, { id: t.folderId, nome: caminho[caminho.length - 1] ?? '', caminho, total: 1, capa: t.coverFileId, busca: normalizar(caminho.join(' ')) });
      }
    }
    return [...m.values()];
  }, [entradas]);

  const termos = normalizar(filtro).split(' ').filter(Boolean);
  const filtradas = termos.length ? todas.filter((p) => termos.every((t) => p.busca.includes(t))).slice(0, 150) : [];

  return (
    <div className={fluxo ? 'flex flex-col' : 'flex min-h-0 flex-1 flex-col'}>
      <div className={fluxo ? 'sticky top-14 z-[5] bg-preto/95 px-3 py-2 backdrop-blur md:bg-carbono/95' : 'px-3 pb-2'}>
        <label className="flex h-11 items-center gap-2 rounded-full bg-white/[0.08] px-3 focus-within:bg-white/[0.12] focus-within:ring-2 focus-within:ring-white/40">
          <Search size={18} className="shrink-0 text-texto-2" />
          <input
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            placeholder="Filtrar pastas"
            aria-label="Filtrar pastas"
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-texto-2"
          />
          {filtro && (
            <button aria-label="Limpar filtro" onClick={() => setFiltro('')} className="text-texto-2 hover:text-texto">
              <X size={16} />
            </button>
          )}
        </label>
      </div>

      <div className={fluxo ? 'px-2 pb-3' : 'rolagem flex-1 px-2 pb-3'}>
        {termos.length ? (
          <>
            {filtradas.length === 0 && <p className="px-3 py-6 text-center text-sm text-texto-2">Nenhuma pasta com “{filtro}”.</p>}
            <ul>
              {filtradas.map((p) => (
                <li key={p.id}>
                  <button onClick={() => ir(p.id)} className={`flex h-14 w-full items-center gap-3 rounded-md px-2 text-left hover:bg-white/[0.06] ${atual === p.id ? 'bg-white/[0.1]' : ''}`}>
                    <Cover fileId={p.capa} nome={p.caminho[0] ?? p.nome} className="h-10 w-10 shrink-0 rounded" />
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-medium">{p.nome}</span>
                      <span className="block truncate text-xs text-texto-2">
                        {p.caminho.length > 1 ? p.caminho.slice(0, -1).join(' › ') + ' · ' : ''}
                        {p.total} músicas
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <button
              onClick={() => {
                navigate(`/buscar?q=${encodeURIComponent(filtro)}`);
                onNavegar?.();
              }}
              className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-full border border-white/20 text-sm font-semibold hover:border-white/50"
            >
              <Search size={16} /> Buscar “{filtro}” em músicas e artistas
            </button>
          </>
        ) : isLoading ? (
          Array.from({ length: 10 }, (_, i) => <div key={i} className="mb-1 h-12 animate-pulse rounded-md bg-white/[0.04]" />)
        ) : (
          <ul>{data?.folders.map((f) => <NoPasta key={f.id} pasta={f} nivel={0} atual={atual} onIr={ir} />)}</ul>
        )}
      </div>
    </div>
  );
}

/** Gaveta lateral (celular e tablet). */
export function GavetaPastas() {
  const aberta = useGavetaPastas((s) => s.aberta);
  const fechar = useGavetaPastas((s) => s.fechar);
  useEffect(() => {
    if (!aberta) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && fechar();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [aberta, fechar]);

  return (
    <AnimatePresence>
      {aberta && (
        <div className="fixed inset-0 z-[55] lg:hidden" role="dialog" aria-modal="true" aria-label="Pastas">
          <motion.div className="absolute inset-0 bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={fechar} />
          <motion.aside
            className="absolute inset-y-0 left-0 flex w-[min(86vw,360px)] flex-col bg-carbono pt-safe shadow-[8px_0_40px_rgba(0,0,0,0.6)]"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={{ left: 0.6, right: 0 }}
            onDragEnd={(_, i) => (i.offset.x < -80 || i.velocity.x < -500) && fechar()}
          >
            <div className="flex h-14 items-center justify-between px-4">
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <FolderOpen size={20} className="text-ciano" /> Pastas
              </h2>
              <button aria-label="Fechar pastas" onClick={fechar} className="alvo inline-flex items-center justify-center rounded-full text-texto-2 hover:text-texto">
                <X size={22} />
              </button>
            </div>
            <ArvorePastas onNavegar={fechar} />
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

