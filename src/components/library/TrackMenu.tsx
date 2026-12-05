import { useNavigate } from 'react-router-dom';
import { Folder, Heart, ListEnd, ListPlus, ListStart, Plus, ThumbsDown, User, X } from 'lucide-react';
import { useState } from 'react';
import { Sheet, SheetItem } from '@/components/ui/Sheet';
import { Cover } from '@/components/ui/Cover';
import { useUi } from '@/store/ui';
import { usePlayer } from '@/store/player';
import { useLibrary } from '@/store/library';
import { toast } from '@/components/ui/Toast';
import { PlaylistCover } from './PlaylistCover';
import { useRootId } from '@/features/library/hooks';

export function TrackMenu() {
  const t = useUi((s) => s.menuTrack);
  const extra = useUi((s) => s.menuExtra);
  const fechar = useUi((s) => s.fecharMenu);
  const escolher = useUi((s) => s.escolherPlaylist);
  const fav = useLibrary((s) => (t ? s.favIds.has(t.id) : false));
  const rejeitada = useLibrary((s) => (t ? s.dislikes.has(t.id) : false));
  const navigate = useNavigate();
  const rootId = useRootId();

  return (
    <Sheet aberto={!!t} onFechar={fechar}>
      {t && (
        <>
          <div className="flex items-center gap-3 border-b border-grafite px-5 pb-3 pt-2">
            <Cover fileId={t.coverFileId} nome={t.folderPath[t.folderPath.length - 1] ?? t.title} className="h-12 w-12 rounded-md" />
            <div className="min-w-0">
              <p className="truncate font-semibold">{t.title}</p>
              <p className="truncate text-sm text-texto-2">{t.artist}</p>
            </div>
          </div>
          <SheetItem icone={<ListStart size={20} />} onClick={() => { usePlayer.getState().tocarEmSeguida(t); toast('Vai tocar em seguida'); fechar(); }}>
            Tocar em seguida
          </SheetItem>
          <SheetItem icone={<ListEnd size={20} />} onClick={() => { usePlayer.getState().adicionarAFila(t); toast('Adicionada à fila'); fechar(); }}>
            Adicionar à fila
          </SheetItem>
          <SheetItem icone={<ListPlus size={20} />} onClick={() => escolher([t])}>
            Adicionar à playlist
          </SheetItem>
          <SheetItem icone={<Heart size={20} fill={fav ? 'currentColor' : 'none'} />} onClick={() => { useLibrary.getState().toggleFavorito(t); fechar(); }}>
            {fav ? 'Remover das curtidas' : 'Curtir'}
          </SheetItem>
          <SheetItem
            icone={<ThumbsDown size={20} fill={rejeitada ? 'currentColor' : 'none'} />}
            onClick={() => {
              const marcou = usePlayer.getState().naoCurtir(t);
              toast(marcou ? 'Marcada como não curti. Ela será pulada.' : 'Voltou a tocar normalmente');
              fechar();
            }}
          >
            {rejeitada ? 'Desfazer "não curti"' : 'Não curti (pular sempre)'}
          </SheetItem>
          <SheetItem
            icone={<User size={20} />}
            onClick={() => {
              fechar();
              usePlayer.getState().setExpanded(false);
              navigate('/artista/' + encodeURIComponent(t.artist));
            }}
          >
            Ver artista
          </SheetItem>
          <SheetItem
            icone={<Folder size={20} />}
            onClick={() => {
              fechar();
              usePlayer.getState().setExpanded(false);
              navigate(t.folderId === rootId ? '/' : `/pasta/${encodeURIComponent(t.folderId)}`);
            }}
          >
            Ir para a pasta
          </SheetItem>
          {extra?.removerDaPlaylist && (
            <SheetItem
              perigo
              icone={<X size={20} />}
              onClick={() => {
                const r = extra.removerDaPlaylist!;
                useLibrary.getState().removerDaPlaylist(r.playlistId, r.index);
                toast('Removida da playlist');
                fechar();
              }}
            >
              Remover desta playlist
            </SheetItem>
          )}
        </>
      )}
    </Sheet>
  );
}

export function AddToPlaylistSheet() {
  const tracks = useUi((s) => s.playlistPara);
  const fechar = useUi((s) => s.fecharPlaylist);
  const playlists = useLibrary((s) => s.playlists);
  const [nova, setNova] = useState('');
  const lib = useLibrary.getState;

  const criar = () => {
    if (!tracks) return;
    const nome = nova.trim() || `Minha playlist ${playlists.length + 1}`;
    lib().criarPlaylist(nome, tracks);
    toast(`Criada "${nome}"`);
    setNova('');
    fechar();
  };

  return (
    <Sheet aberto={!!tracks} onFechar={fechar} titulo="Adicionar à playlist">
      <form
        className="flex gap-2 px-5 pb-3"
        onSubmit={(e) => {
          e.preventDefault();
          criar();
        }}
      >
        <input
          value={nova}
          onChange={(e) => setNova(e.target.value)}
          placeholder="Nova playlist"
          aria-label="Nome da nova playlist"
          className="min-h-[44px] flex-1 rounded-lg border border-grafite bg-carbono px-3 text-base outline-none focus:border-ciano"
        />
        <button type="submit" aria-label="Criar playlist" className="alvo inline-flex items-center justify-center rounded-lg bg-ciano px-3 text-preto">
          <Plus size={20} />
        </button>
      </form>
      {playlists.map((p) => (
        <button
          key={p.id}
          onClick={() => {
            if (!tracks) return;
            lib().adicionarNaPlaylist(p.id, tracks);
            toast(`Adicionada em "${p.name}"`);
            fechar();
          }}
          className="flex min-h-[56px] w-full items-center gap-3 px-5 text-left hover:bg-white/5"
        >
          <PlaylistCover tracks={p.tracks} className="h-10 w-10 rounded" />
          <span className="min-w-0 flex-1 truncate text-sm">{p.name}</span>
          <span className="text-xs text-texto-2">{p.tracks.length}</span>
        </button>
      ))}
    </Sheet>
  );
}
