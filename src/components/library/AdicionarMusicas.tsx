import { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { useCatalogo } from '@/features/search/catalogo';
import { useLibrary } from '@/store/library';
import { useSugestoes } from '@/features/suggest/sugestoes';
import { Cover } from '@/components/ui/Cover';
import type { Track } from '@/sources';

function useDebounce<T>(v: T, ms: number): T {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

/** Busca no acervo inteiro e adiciona faixa por faixa à playlist, sem sair da tela. */
export function AdicionarMusicas({ playlistId, onFechar }: { playlistId: string; onFechar: () => void }) {
  const [q, setQ] = useState('');
  const termo = useDebounce(q, 150);
  const buscar = useCatalogo((s) => s.buscar);
  const entradas = useCatalogo((s) => s.entradas);
  const status = useCatalogo((s) => s.status);
  const p = useLibrary((s) => s.playlists.find((x) => x.id === playlistId));
  const { paraVoce } = useSugestoes();
  const naLista = useMemo(() => new Set(p?.tracks.map((t) => t.id)), [p]);

  const resultados: Track[] = useMemo(() => (termo ? buscar(termo).musicas.slice(0, 60) : []), [buscar, termo, entradas]);
  const lista = termo ? resultados : paraVoce.slice(0, 20);

  const alternar = (t: Track) => {
    const lib = useLibrary.getState();
    if (naLista.has(t.id)) {
      const i = p?.tracks.findIndex((x) => x.id === t.id) ?? -1;
      if (i >= 0) lib.removerDaPlaylist(playlistId, i);
    } else lib.adicionarNaPlaylist(playlistId, [t]);
  };

  return (
    <section aria-label="Adicionar músicas" className="mx-2 mt-6 rounded-xl border border-grafite bg-carbono/70 md:mx-4">
      <div className="flex items-center justify-between px-4 pt-4">
        <div>
          <h2 className="text-lg font-bold">Adicionar músicas</h2>
          <p className="text-sm text-texto-2">{termo ? 'Resultados no acervo' : 'Busque por música, artista ou pasta'}</p>
        </div>
        <button aria-label="Fechar adicionar músicas" onClick={onFechar} className="alvo inline-flex items-center justify-center rounded-full text-texto-2 hover:bg-white/10">
          <X size={20} />
        </button>
      </div>
      <div className="px-4 py-3">
        <div className="flex h-12 items-center gap-3 rounded-lg border border-grafite bg-preto px-3 focus-within:border-ciano">
          <Search size={18} className="shrink-0 text-texto-2" />
          <input
            autoFocus
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ex.: Safadão, piseiro, Vai Toma…"
            aria-label="Buscar músicas para adicionar"
            className="h-full min-w-0 flex-1 bg-transparent text-base outline-none"
          />
        </div>
        {status === 'indexando' && <p className="mt-2 text-xs text-texto-2">Carregando o acervo…</p>}
      </div>

      {!termo && lista.length > 0 && <p className="px-4 pb-1 text-xs font-semibold uppercase tracking-wider text-texto-2">Sugestões pra você</p>}
      <ul className="max-h-[420px] overflow-y-auto pb-2">
        {lista.map((t) => {
          const dentro = naLista.has(t.id);
          return (
            <li key={t.id} className="flex h-16 items-center gap-3 px-4 hover:bg-white/[0.04]">
              <Cover fileId={t.coverFileId} nome={t.folderPath[t.folderPath.length - 1] ?? t.title} className="h-11 w-11 shrink-0 rounded" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{t.title}</span>
                <span className="block truncate text-xs text-texto-2">{t.artist}</span>
              </span>
              <button
                onClick={() => alternar(t)}
                aria-label={dentro ? `Tirar ${t.title} da playlist` : `Adicionar ${t.title}`}
                aria-pressed={dentro}
                className={`inline-flex h-10 min-w-[44px] items-center justify-center gap-1 rounded-full border px-3 text-sm font-semibold transition-colors ${
                  dentro ? 'border-ciano bg-ciano/15 text-ciano-brilho' : 'border-grafite hover:border-texto'
                }`}
              >
                {dentro ? <Check size={16} /> : <Plus size={16} />}
                <span className="hidden md:inline">{dentro ? 'Adicionada' : 'Adicionar'}</span>
              </button>
            </li>
          );
        })}
        {termo && !lista.length && status === 'pronto' && <li className="px-4 py-6 text-center text-sm text-texto-2">Nada encontrado para “{termo}”.</li>}
      </ul>
    </section>
  );
}
