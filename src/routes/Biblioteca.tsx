import { Link, useSearchParams } from 'react-router-dom';
import { Heart, History, ListMusic, Plus } from 'lucide-react';
import { useLibrary } from '@/store/library';
import { usePlayer } from '@/store/player';
import { TrackList } from '@/components/library/TrackList';
import { PlaylistCover } from '@/components/library/PlaylistCover';
import { useEditorPlaylist } from '@/components/library/EditorPlaylist';
import { ArvorePastas } from '@/components/library/PainelPastas';
import { EmptyState } from '@/components/ui/EmptyState';
import { BotoesTocar, CabecalhoTela } from './comum';
import { plural } from '@/lib/format';

type Aba = 'pastas' | 'favoritas' | 'playlists' | 'historico';
const ABAS: { id: Aba; rotulo: string }[] = [
  { id: 'pastas', rotulo: 'Pastas' },
  { id: 'favoritas', rotulo: 'Curtidas' },
  { id: 'playlists', rotulo: 'Playlists' },
  { id: 'historico', rotulo: 'Histórico' },
];

export default function Biblioteca() {
  const [params, setParams] = useSearchParams();
  const bruta = params.get('aba');
  const aba: Aba = bruta === 'curtidas' ? 'favoritas' : ((bruta as Aba) || 'pastas');
  const favoritos = useLibrary((s) => s.favoritos);
  const playlists = useLibrary((s) => s.playlists);
  const historico = useLibrary((s) => s.historico);
  const criar = useEditorPlaylist((s) => s.abrirCriar);
  const tocarLista = usePlayer((s) => s.tocarLista);

  return (
    <div className="pb-6">
      <CabecalhoTela titulo="Biblioteca" />
      <div className="sem-barra sticky top-0 z-10 flex gap-2 overflow-x-auto bg-preto/95 px-4 py-2 backdrop-blur md:px-6" role="tablist">
        {ABAS.map((a) => (
          <button
            key={a.id}
            role="tab"
            aria-selected={aba === a.id}
            onClick={() => setParams({ aba: a.id }, { replace: true })}
            className={`h-10 rounded-full px-4 text-sm font-medium ${aba === a.id ? 'bg-texto text-preto' : 'bg-white/[0.08] hover:bg-white/[0.14]'}`}
          >
            {a.rotulo}
          </button>
        ))}
      </div>

      {aba === 'pastas' && (
        <div className="flex h-[calc(100dvh-220px)] min-h-[360px] flex-col pt-2">
          <ArvorePastas />
        </div>
      )}

      {aba === 'favoritas' &&
        (favoritos.length ? (
          <>
            <div className="px-4 py-4 md:px-6">
              <BotoesTocar tracks={favoritos} />
            </div>
            <TrackList tracks={favoritos} onPlay={(i) => tocarLista(favoritos, i)} />
          </>
        ) : (
          <EmptyState icone={<Heart size={40} />} titulo="Nenhuma favorita ainda" texto="Toque no coração de uma música para guardar aqui." />
        ))}

      {aba === 'playlists' && (
        <div className="px-2 pt-2 md:px-4">
          <button
            onClick={() => criar()}
            className="flex h-16 w-full items-center gap-3 rounded-lg px-2 text-left hover:bg-white/5"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-md border border-dashed border-grafite text-ciano">
              <Plus size={22} />
            </span>
            <span className="font-medium">Criar playlist</span>
          </button>
          {playlists.map((p) => (
            <Link key={p.id} to={`/playlist/${p.id}`} className="flex h-16 items-center gap-3 rounded-lg px-2 hover:bg-white/5">
              <PlaylistCover tracks={p.tracks} className="h-12 w-12 shrink-0 rounded-md" />
              <span className="min-w-0">
                <span className="block truncate font-medium">{p.name}</span>
                <span className="block truncate text-sm text-texto-2">{plural(p.tracks.length, 'faixa', 'faixas')}{p.descricao ? ` · ${p.descricao}` : ''}</span>
              </span>
            </Link>
          ))}
          {!playlists.length && <EmptyState icone={<ListMusic size={40} />} titulo="Nenhuma playlist" texto="Crie uma playlist e adicione músicas pelo menu “…” de cada faixa." />}
        </div>
      )}

      {aba === 'historico' &&
        (historico.length ? (
          <div className="pt-2">
            <TrackList tracks={historico} onPlay={(i) => tocarLista(historico, i)} />
          </div>
        ) : (
          <EmptyState icone={<History size={40} />} titulo="Nada tocado ainda" texto="As últimas 50 músicas que você ouvir aparecem aqui." />
        ))}
    </div>
  );
}
