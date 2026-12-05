import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Reorder, useDragControls } from 'framer-motion';
import { GripVertical, MoreHorizontal, Pencil, Trash2, ListPlus } from 'lucide-react';
import { useEditorPlaylist } from '@/components/library/EditorPlaylist';
import { AdicionarMusicas } from '@/components/library/AdicionarMusicas';
import { useLibrary } from '@/store/library';
import { usePlayer } from '@/store/player';
import { useUi } from '@/store/ui';
import { PlaylistCover } from '@/components/library/PlaylistCover';
import { TrackList } from '@/components/library/TrackList';
import { Cover } from '@/components/ui/Cover';
import { EmptyState } from '@/components/ui/EmptyState';
import { BotoesTocar } from './comum';
import { plural } from '@/lib/format';
import type { Track } from '@/sources';

interface Item {
  key: string;
  t: Track;
}

function LinhaEditavel({ item, onSoltar, onMenu }: { item: Item; onSoltar: () => void; onMenu: () => void }) {
  const c = useDragControls();
  return (
    <Reorder.Item value={item} dragListener={false} dragControls={c} onDragEnd={onSoltar} className="flex h-16 items-center gap-2 rounded-lg bg-preto px-1">
      <button aria-label={`Arrastar ${item.t.title}`} onPointerDown={(e) => c.start(e)} className="alvo inline-flex cursor-grab touch-none items-center justify-center text-texto-2">
        <GripVertical size={18} />
      </button>
      <Cover fileId={item.t.coverFileId} nome={item.t.folderPath[item.t.folderPath.length - 1] ?? item.t.title} className="h-11 w-11 shrink-0 rounded" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{item.t.title}</span>
        <span className="block truncate text-xs text-texto-2">{item.t.artist}</span>
      </span>
      <button aria-label="Mais opções" onClick={onMenu} className="alvo inline-flex items-center justify-center text-texto-2">
        <MoreHorizontal size={18} />
      </button>
    </Reorder.Item>
  );
}

export default function PlaylistTela() {
  const { id = '' } = useParams();
  const p = useLibrary((s) => s.playlists.find((x) => x.id === id));
  const { excluirPlaylist } = useLibrary.getState();
  const abrirEditar = useEditorPlaylist((s) => s.abrirEditar);
  const [params, setParams] = useSearchParams();
  const adicionando = params.get('adicionar') === '1';
  const setAdicionando = (v: boolean) => setParams(v ? { adicionar: '1' } : {}, { replace: true });
  const [confirmarExcluir, setConfirmarExcluir] = useState(false);
  useEffect(() => {
    if (!confirmarExcluir) return;
    const t = setTimeout(() => setConfirmarExcluir(false), 4000);
    return () => clearTimeout(t);
  }, [confirmarExcluir]);
  const tocarLista = usePlayer((s) => s.tocarLista);
  const abrirMenu = useUi((s) => s.abrirMenu);
  const navigate = useNavigate();
  const [ordenando, setOrdenando] = useState(false);
  const [ordem, setOrdem] = useState<Item[]>([]);

  if (!p) return <EmptyState titulo="Playlist não encontrada" />;

  const iniciarOrdenar = () => {
    setOrdem(p.tracks.map((t, i) => ({ key: `${t.id}-${i}`, t })));
    setOrdenando(true);
  };
  const aoSoltar = () => useLibrary.getState().definirFaixas(p.id, ordem.map((it) => it.t));

  return (
    <div className="pb-6">
      <header className="flex flex-col gap-4 px-4 pt-6 md:flex-row md:items-end md:px-6">
        <PlaylistCover tracks={p.tracks} className="h-[clamp(140px,40vw,220px)] w-[clamp(140px,40vw,220px)] shrink-0 rounded-2xl shadow-2xl" />
        <div className="min-w-0 flex-1">
          <p className="text-xs uppercase tracking-widest text-texto-2">Playlist</p>
          <h1 className="mt-1 break-words font-display text-[clamp(28px,7vw,40px)] uppercase leading-none">{p.name}</h1>
          {p.descricao && <p className="mt-2 line-clamp-2 text-sm text-texto-2">{p.descricao}</p>}
          <p className="mt-2 text-sm text-texto-2">{plural(p.tracks.length, 'faixa', 'faixas')}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <BotoesTocar tracks={p.tracks} />
            <button onClick={() => setAdicionando(!adicionando)} aria-pressed={adicionando} className="botao-fisico inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold">
              <ListPlus size={18} /> Adicionar músicas
            </button>
            <button aria-label="Editar nome e descrição" title="Editar nome e descrição" onClick={() => abrirEditar(p.id)} className="botao-fisico alvo inline-flex items-center justify-center rounded-full">
              <Pencil size={18} />
            </button>
            {confirmarExcluir ? (
              <button
                onClick={() => {
                  excluirPlaylist(p.id);
                  navigate('/biblioteca?aba=playlists', { replace: true });
                }}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-pico px-4 text-sm font-bold text-white"
              >
                <Trash2 size={16} /> Confirmar: excluir playlist
              </button>
            ) : (
              <button aria-label="Excluir playlist" title="Excluir playlist (as músicas continuam no acervo)" onClick={() => setConfirmarExcluir(true)} className="botao-fisico alvo inline-flex items-center justify-center rounded-full text-texto-2 hover:text-pico">
                <Trash2 size={18} />
              </button>
            )}
          </div>
        </div>
      </header>

      {p.tracks.length > 0 && (
        <div className="mt-6 flex justify-end px-4 md:px-6">
          <button onClick={() => (ordenando ? setOrdenando(false) : iniciarOrdenar())} className="min-h-[44px] text-sm font-medium text-ciano-brilho">
            {ordenando ? 'Concluir' : 'Reordenar'}
          </button>
        </div>
      )}

      {adicionando && <AdicionarMusicas playlistId={p.id} onFechar={() => setAdicionando(false)} />}

      {p.tracks.length === 0 ? (
        !adicionando && (
          <div className="flex flex-col items-center">
            <EmptyState titulo="Playlist vazia" texto="Busque no acervo e adicione as músicas que quiser." />
            <button onClick={() => setAdicionando(true)} className="-mt-2 inline-flex h-12 items-center gap-2 rounded-full bg-ciano px-6 font-bold text-preto">
              <ListPlus size={18} /> Adicionar músicas
            </button>
          </div>
        )
      ) : ordenando ? (
        <Reorder.Group axis="y" values={ordem} onReorder={setOrdem} className="space-y-1 px-2 md:px-4">
          {ordem.map((it, i) => (
            <LinhaEditavel key={it.key} item={it} onSoltar={aoSoltar} onMenu={() => abrirMenu(it.t, { removerDaPlaylist: { playlistId: p.id, index: i } })} />
          ))}
        </Reorder.Group>
      ) : (
        <TrackList tracks={p.tracks} onPlay={(i) => tocarLista(p.tracks, i)} extraDe={(i) => ({ removerDaPlaylist: { playlistId: p.id, index: i } })} />
      )}
    </div>
  );
}
