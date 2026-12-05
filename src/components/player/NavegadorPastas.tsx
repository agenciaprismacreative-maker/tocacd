import { AnimatePresence, motion } from 'framer-motion';
import { SeloTocando, useTocandoPasta } from '@/features/library/tocando';
import { ChevronLeft, ChevronRight, ExternalLink, Home, Play, Search, Shuffle, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFolder, useFolderMeta, usePrefetchFolder, useRootId } from '@/features/library/hooks';
import type { Folder } from '@/sources';
import { useCatalogo } from '@/features/search/catalogo';
import { usePlayer } from '@/store/player';
import { Cover } from '@/components/ui/Cover';
import { EqMini } from '@/components/library/EqMini';
import { nomePasta } from '@/lib/names';
import { normalizar } from '@/lib/normalize';
import { plural } from '@/lib/format';

/**
 * Navegador de pastas dentro do player: abre na pasta da música que está
 * tocando e permite andar por outras pastas sem fechar o player.
 */
export function NavegadorPastas({ aberto, onFechar }: { aberto: boolean; onFechar: () => void }) {
  const t = usePlayer((s) => s.queue[s.index]);
  const rootId = useRootId();
  const [pastaId, setPastaId] = useState<string | null>(null);
  const [filtro, setFiltro] = useState('');

  // ao abrir, começa na pasta da música atual
  useEffect(() => {
    if (aberto) {
      setPastaId(t?.folderId ?? rootId);
      setFiltro('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onFechar();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [aberto, onFechar]);

  return (
    <AnimatePresence>
      {aberto && pastaId && (
        <motion.div
          className="absolute inset-0 z-30 flex flex-col bg-carbono pt-safe"
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ duration: 0.26, ease: [0.2, 0.8, 0.2, 1] }}
          role="dialog"
          aria-label="Navegar pelas pastas"
        >
          <Conteudo pastaId={pastaId} setPastaId={setPastaId} filtro={filtro} setFiltro={setFiltro} onFechar={onFechar} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Linha de subpasta; destaca a pasta da música que está tocando (ou a que a contém). */
function LinhaSubpasta({ f, capa, onIr, onPrefetch }: { f: Folder; capa?: string; onIr: (id: string) => void; onPrefetch: (id: string) => void }) {
  const { relacao, tocando } = useTocandoPasta(f.id);
  return (
    <button
      onClick={() => onIr(f.id)}
      onPointerEnter={() => onPrefetch(f.id)}
      onTouchStart={() => onPrefetch(f.id)}
      className={`flex h-14 w-full items-center gap-3 rounded-md px-2 text-left hover:bg-white/[0.06] active:bg-white/[0.1] ${relacao ? 'bg-ciano/[0.08]' : ''}`}
    >
      <Cover fileId={capa} nome={f.name} className={`h-11 w-11 shrink-0 rounded ${relacao ? 'ring-2 ring-ciano' : ''}`} />
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[16px] font-medium ${relacao ? 'text-ciano-brilho' : ''}`}>{nomePasta(f.name)}</span>
        {relacao && <SeloTocando relacao={relacao} tocando={tocando} />}
      </span>
      <ChevronRight size={20} className="shrink-0 text-texto-2" />
    </button>
  );
}

function Conteudo({
  pastaId,
  setPastaId,
  filtro,
  setFiltro,
  onFechar,
}: {
  pastaId: string;
  setPastaId: (id: string) => void;
  filtro: string;
  setFiltro: (s: string) => void;
  onFechar: () => void;
}) {
  const rootId = useRootId();
  const { data, isLoading } = useFolder(pastaId);
  const { data: meta } = useFolderMeta(pastaId);
  const atualId = usePlayer((s) => s.queue[s.index]?.id);
  const playing = usePlayer((s) => s.playing);
  const tocarLista = usePlayer((s) => s.tocarLista);
  const setExpanded = usePlayer((s) => s.setExpanded);
  const prefetch = usePrefetchFolder();
  const navigate = useNavigate();
  const entradas = useCatalogo((s) => s.entradas);

  const ehRaiz = pastaId === rootId;
  const pai = meta?.parentId ?? null;
  const tracks = data?.tracks ?? [];

  useEffect(() => {
    if (pai) prefetch(pai);
  }, [pai, prefetch]);

  // filtro de pastas (todas as pastas com músicas)
  const todas = useMemo(() => {
    const m = new Map<string, { id: string; caminho: string[]; total: number; capa?: string; busca: string }>();
    for (const e of entradas) {
      const p = m.get(e.t.folderId);
      if (p) p.total++;
      else {
        const caminho = e.t.folderPath.slice(1).map(nomePasta);
        m.set(e.t.folderId, { id: e.t.folderId, caminho, total: 1, capa: e.t.coverFileId, busca: normalizar(caminho.join(' ')) });
      }
    }
    return [...m.values()];
  }, [entradas]);
  const termos = normalizar(filtro).split(' ').filter(Boolean);
  const filtradas = termos.length ? todas.filter((p) => termos.every((x) => p.busca.includes(x))).slice(0, 100) : [];

  const ir = (id: string) => {
    setFiltro('');
    setPastaId(id);
  };

  return (
    <>
      <header className="flex h-14 shrink-0 items-center gap-2 px-2">
        {!ehRaiz ? (
          <button
            onClick={() => pai && ir(pai)}
            aria-label="Voltar para a pasta anterior"
            className="flex h-11 shrink-0 items-center gap-1 rounded-full bg-white/[0.08] pl-2 pr-3 text-sm font-semibold hover:bg-white/[0.14] active:scale-[0.97]"
          >
            <ChevronLeft size={22} /> Voltar
          </button>
        ) : (
          <span className="flex h-11 items-center gap-2 pl-2 text-sm font-semibold text-texto-2">
            <Home size={18} /> Início
          </span>
        )}
        <p className="min-w-0 flex-1 truncate text-center text-base font-bold">{ehRaiz ? 'Todas as pastas' : nomePasta(meta?.name ?? '')}</p>
        <button aria-label="Fechar pastas" onClick={onFechar} className="alvo inline-flex shrink-0 items-center justify-center rounded-full text-texto-2 hover:text-texto">
          <X size={24} />
        </button>
      </header>

      <div className="shrink-0 px-3 pb-2">
        <label className="flex h-11 items-center gap-2 rounded-full bg-white/[0.08] px-3 focus-within:ring-2 focus-within:ring-white/40">
          <Search size={18} className="shrink-0 text-texto-2" />
          <input
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            placeholder="Procurar pasta"
            aria-label="Procurar pasta"
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-texto-2"
          />
          {filtro && (
            <button aria-label="Limpar" onClick={() => setFiltro('')} className="text-texto-2">
              <X size={16} />
            </button>
          )}
        </label>
      </div>

      <div className="rolagem min-h-0 flex-1 px-2 pb-safe">
        {termos.length ? (
          <ul className="pb-4">
            {filtradas.length === 0 && <li className="px-3 py-8 text-center text-sm text-texto-2">Nenhuma pasta com “{filtro}”.</li>}
            {filtradas.map((p) => (
              <li key={p.id}>
                <button onClick={() => ir(p.id)} className="flex h-14 w-full items-center gap-3 rounded-md px-2 text-left hover:bg-white/[0.06] active:bg-white/[0.1]">
                  <Cover fileId={p.capa} nome={p.caminho[0] ?? ''} className="h-10 w-10 shrink-0 rounded" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{p.caminho[p.caminho.length - 1]}</span>
                    <span className="block truncate text-xs text-texto-2">
                      {p.caminho.length > 1 ? p.caminho.slice(0, -1).join(' › ') + ' · ' : ''}
                      {p.total} músicas
                    </span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-texto-2" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <>
            {!ehRaiz && tracks.length > 0 && (
              <div className="flex items-center gap-3 px-2 py-2">
                <button
                  onClick={() => tocarLista(tracks, 0)}
                  className="flex h-11 items-center gap-2 rounded-full bg-ciano px-5 text-sm font-bold text-preto active:scale-[0.97]"
                >
                  <Play size={18} fill="currentColor" /> Tocar pasta
                </button>
                <button
                  onClick={() => tocarLista(tracks, 0, { shuffle: true })}
                  aria-label="Tocar pasta no aleatório"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.08] hover:bg-white/[0.14]"
                >
                  <Shuffle size={18} />
                </button>
                <span className="text-xs text-texto-2">{plural(tracks.length, 'música', 'músicas')}</span>
                <button
                  onClick={() => {
                    onFechar();
                    setExpanded(false);
                    navigate(`/pasta/${encodeURIComponent(pastaId)}`);
                  }}
                  aria-label="Abrir esta pasta na tela"
                  title="Abrir esta pasta na tela"
                  className="ml-auto flex h-11 w-11 items-center justify-center rounded-full text-texto-2 hover:text-texto"
                >
                  <ExternalLink size={18} />
                </button>
              </div>
            )}

            {isLoading && !data && Array.from({ length: 8 }, (_, i) => <div key={i} className="mb-1 h-14 animate-pulse rounded-md bg-white/[0.04]" />)}

            {data && data.folders.length > 0 && (
              <ul className="pb-2">
                {data.folders.map((f) => (
                  <li key={f.id}>
                    <LinhaSubpasta f={f} capa={f.coverFileId ?? data.coverFileId} onIr={ir} onPrefetch={prefetch} />
                  </li>
                ))}
              </ul>
            )}
            {tracks.length > 0 && (
              <ul className="pb-4">
                {tracks.map((m, i) => {
                  const ativa = m.id === atualId;
                  return (
                    <li key={m.id}>
                      <button
                        onClick={() => tocarLista(tracks, i)}
                        className={`flex h-14 w-full items-center gap-3 rounded-md px-2 text-left hover:bg-white/[0.06] active:bg-white/[0.1] ${ativa ? 'bg-white/[0.06]' : ''}`}
                      >
                        <span className="flex w-6 shrink-0 justify-end text-sm tabular-nums text-texto-2">{ativa ? <EqMini tocando={playing} /> : i + 1}</span>
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-[15px] ${ativa ? 'font-semibold text-ciano-brilho' : ''}`}>{m.title}</span>
                          <span className="block truncate text-[13px] text-texto-2">{m.artist}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>
    </>
  );
}
