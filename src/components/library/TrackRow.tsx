import { memo } from 'react';
import { Lock, MoreHorizontal, Play, ThumbsDown } from 'lucide-react';
import { useConta } from '@/features/conta/conta';
import { bloqueada } from '@/features/conta/bloqueio';
import type { Track } from '@/sources';
import { Cover } from '@/components/ui/Cover';
import { EqMini } from './EqMini';
import { FavButton } from './FavButton';
import { usePlayer } from '@/store/player';
import { useLibrary } from '@/store/library';
import { useUi } from '@/store/ui';
import { useLongPress } from '@/lib/useLongPress';
import { nomePasta } from '@/lib/names';

interface Props {
  track: Track;
  numero?: number;
  onPlay: () => void;
  mostrarCapa?: boolean;
  mostrarPasta?: boolean;
  extra?: Parameters<ReturnType<typeof useUi.getState>['abrirMenu']>[1];
}

/** Linha de faixa no estilo tabela: nº · capa/título/artista · pasta · ações. */
export const TrackRow = memo(function TrackRow({ track, numero, onPlay, mostrarCapa = true, mostrarPasta = true, extra }: Props) {
  const ativa = usePlayer((s) => s.queue[s.index]?.id === track.id);
  const tocando = usePlayer((s) => s.queue[s.index]?.id === track.id && s.playing);
  const rejeitada = useLibrary((s) => s.dislikes.has(track.id));
  // teste grátis: cadeado nas músicas só para assinantes
  const trancada = useConta((s) => s.plano === 'teste') && bloqueada(track);
  const abrirMenu = useUi((s) => s.abrirMenu);
  const longo = useLongPress(() => abrirMenu(track, extra));
  const pasta = track.folderPath[track.folderPath.length - 1] ?? '';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onPlay}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPlay();
        }
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        abrirMenu(track, extra);
      }}
      {...longo}
      aria-label={`${track.title}, ${track.artist}${ativa ? ', tocando agora' : ''}${rejeitada ? ', marcada como não curti' : ''}`}
      className={`group grid h-14 cursor-pointer select-none items-center gap-3 rounded-md pl-1 pr-0 transition-colors hover:bg-white/[0.07] active:bg-white/[0.1] md:h-[58px] md:gap-4 md:pl-3 ${
        mostrarPasta ? 'grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[28px_minmax(0,4fr)_minmax(0,2fr)_auto]' : 'grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[28px_minmax(0,1fr)_auto]'
      } ${rejeitada || trancada ? 'opacity-45' : ''}`}
    >
      {/* número (desktop/tablet): vira play no hover, equalizador quando tocando */}
      <div className="hidden w-7 justify-end text-[15px] tabular-nums text-texto-2 md:flex">
        {ativa ? (
          <EqMini tocando={tocando} />
        ) : (
          <>
            <span className="group-hover:hidden">{numero}</span>
            <Play size={14} fill="currentColor" className="hidden text-texto group-hover:block" />
          </>
        )}
      </div>

      <div className="flex min-w-0 items-center gap-3">
        {mostrarCapa && <Cover fileId={track.coverFileId} nome={pasta || track.title} className="h-11 w-11 shrink-0 rounded md:h-10 md:w-10" />}
        <div className="min-w-0">
          <p className={`truncate text-[15px] leading-snug ${ativa ? 'font-semibold text-ciano-brilho' : 'text-texto'}`}>
            {ativa && <span className="mr-1.5 inline-block align-middle md:hidden"><EqMini tocando={tocando} /></span>}
            {track.title}
          </p>
          <p className="flex items-center gap-1 truncate text-[13px] text-texto-2">
            {trancada && <Lock size={12} className="shrink-0 text-ciano-brilho" aria-label="Só para assinantes" />}
            {rejeitada && <ThumbsDown size={12} className="shrink-0" />}
            <span className="truncate">{track.artist}</span>
          </p>
        </div>
      </div>

      {mostrarPasta && <p className="hidden truncate text-sm text-texto-2 md:block">{nomePasta(pasta)}</p>}

      <div className="flex items-center">
        <FavButton track={track} size={18} className="hidden md:inline-flex [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus:opacity-100 [@media(hover:hover)]:aria-pressed:opacity-100" />
        <button
          aria-label={`Mais opções de ${track.title}`}
          onClick={(e) => {
            e.stopPropagation();
            abrirMenu(track, extra);
          }}
          className="alvo inline-flex items-center justify-center rounded-full text-texto-2 hover:text-texto [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus:opacity-100"
        >
          <MoreHorizontal size={20} />
        </button>
      </div>
    </div>
  );
});

export function CabecalhoTabela({ mostrarPasta = true }: { mostrarPasta?: boolean }) {
  return (
    <div
      className={`mx-2 mb-2 hidden h-9 items-center gap-4 border-b border-white/10 pl-3 pr-[44px] text-xs uppercase tracking-wider text-texto-2 md:mx-4 md:grid ${
        mostrarPasta ? 'grid-cols-[28px_minmax(0,4fr)_minmax(0,2fr)]' : 'grid-cols-[28px_minmax(0,1fr)]'
      }`}
    >
      <span className="text-right">#</span>
      <span>Título</span>
      {mostrarPasta && <span>Pasta</span>}
    </div>
  );
}
