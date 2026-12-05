import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { useNavigate } from 'react-router-dom';
import { useLibrary } from '@/store/library';
import { Sheet } from '@/components/ui/Sheet';
import { toast } from '@/components/ui/Toast';
import { PlaylistCover } from './PlaylistCover';
import { plural } from '@/lib/format';
import { normalizar } from '@/lib/normalize';
import type { Track } from '@/sources';

const MAX_NOME = 60;
const MAX_DESC = 200;

/** Sugestões rápidas de nome, no clima de som automotivo. */
const SUGESTOES = ['Paredão', 'Estrada', 'Resenha', 'Treino', 'Pra relaxar', 'Só as top'];

interface EditorState {
  aberto: boolean;
  /** Sem id = criar; com id = editar a playlist existente. */
  id?: string;
  /** Músicas que entram na playlist nova (ex.: veio do menu de uma faixa). */
  tracks?: Track[];
  abrirCriar: (tracks?: Track[]) => void;
  abrirEditar: (id: string) => void;
  fechar: () => void;
}

export const useEditorPlaylist = create<EditorState>()((set) => ({
  aberto: false,
  abrirCriar: (tracks) => set({ aberto: true, id: undefined, tracks }),
  abrirEditar: (id) => set({ aberto: true, id, tracks: undefined }),
  fechar: () => set({ aberto: false }),
}));

export function EditorPlaylist() {
  const { aberto, id, tracks, fechar } = useEditorPlaylist();
  const playlists = useLibrary((s) => s.playlists);
  const existente = id ? playlists.find((p) => p.id === id) : undefined;
  const editando = !!existente;
  const navigate = useNavigate();
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');

  useEffect(() => {
    if (!aberto) return;
    setNome(existente?.name ?? '');
    setDescricao(existente?.descricao ?? '');
    // só ao abrir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, id]);

  const limpo = nome.trim();
  const repetido = !!limpo && playlists.some((p) => p.id !== id && normalizar(p.name) === normalizar(limpo));
  const faixas = existente?.tracks ?? tracks ?? [];

  const salvar = () => {
    if (!limpo) return;
    const lib = useLibrary.getState();
    if (editando) {
      lib.editarPlaylist(existente.id, { nome: limpo, descricao });
      toast('Playlist atualizada');
      fechar();
      return;
    }
    const novoId = lib.criarPlaylist(limpo, tracks ?? [], descricao);
    fechar();
    if (tracks?.length) {
      toast(`Criada "${limpo}" com ${plural(tracks.length, 'música', 'músicas')}`);
    } else {
      // playlist vazia: já abre com a busca para adicionar músicas
      navigate(`/playlist/${novoId}?adicionar=1`);
    }
  };

  return (
    <Sheet aberto={aberto} onFechar={fechar} titulo={editando ? 'Editar playlist' : 'Nova playlist'}>
      <form
        className="space-y-4 px-5 pb-2 pt-1"
        onSubmit={(e) => {
          e.preventDefault();
          salvar();
        }}
      >
        <div className="flex items-center gap-4">
          <PlaylistCover tracks={faixas} className="h-20 w-20 shrink-0 rounded-lg shadow-lg" />
          <div className="min-w-0 text-sm text-texto-2">
            <p className="truncate text-base font-semibold text-texto">{limpo || 'Sem nome ainda'}</p>
            <p>{faixas.length ? plural(faixas.length, 'música', 'músicas') : 'Você escolhe as músicas em seguida'}</p>
          </div>
        </div>

        <label className="block">
          <span className="mb-1.5 flex justify-between text-sm font-medium">
            Nome
            <span className="text-xs font-normal text-texto-2">
              {limpo.length}/{MAX_NOME}
            </span>
          </span>
          <input
            autoFocus
            required
            maxLength={MAX_NOME}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex.: Paredão de sábado"
            className="min-h-[48px] w-full rounded-lg border border-grafite bg-carbono px-3 text-base outline-none focus:border-ciano"
          />
          {repetido && <span className="mt-1 block text-xs text-amber-300">Já existe uma playlist com esse nome.</span>}
        </label>

        {!editando && !limpo && (
          <div className="flex flex-wrap gap-2" aria-label="Sugestões de nome">
            {SUGESTOES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setNome(s)}
                className="h-9 rounded-full bg-white/[0.08] px-3 text-sm hover:bg-white/[0.14]"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <label className="block">
          <span className="mb-1.5 flex justify-between text-sm font-medium">
            Descrição <span className="text-xs font-normal text-texto-2">opcional</span>
          </span>
          <textarea
            rows={2}
            maxLength={MAX_DESC}
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Pra que serve essa playlist?"
            className="w-full resize-none rounded-lg border border-grafite bg-carbono px-3 py-2.5 text-base outline-none focus:border-ciano"
          />
        </label>

        <div className="flex gap-3 pt-1">
          <button type="button" onClick={fechar} className="h-12 flex-1 rounded-full border border-grafite font-semibold hover:bg-white/5">
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!limpo}
            className="h-12 flex-1 rounded-full bg-ciano font-bold text-preto transition-opacity disabled:opacity-40"
          >
            {editando ? 'Salvar' : faixas.length ? 'Criar playlist' : 'Criar'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
