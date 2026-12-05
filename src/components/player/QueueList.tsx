import { Reorder, useDragControls } from 'framer-motion';
import { GripVertical, X } from 'lucide-react';
import { memo, useEffect, useState } from 'react';
import { usePlayer } from '@/store/player';
import type { Track } from '@/sources';
import { Cover } from '@/components/ui/Cover';
import { EqMini } from '@/components/library/EqMini';

const LIMITE = 150;

interface Item {
  key: string;
  t: Track;
  i: number;
}

const LinhaFila = memo(function LinhaFila({ item, onSoltar }: { item: Item; onSoltar: (item: Item) => void }) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={controls}
      onDragEnd={() => onSoltar(item)}
      className="flex h-14 items-center gap-2 rounded-lg bg-carbono pr-1"
    >
      <button
        aria-label={`Arrastar ${item.t.title}`}
        className="alvo inline-flex cursor-grab touch-none items-center justify-center text-texto-2 active:cursor-grabbing"
        onPointerDown={(e) => controls.start(e)}
      >
        <GripVertical size={18} />
      </button>
      <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => usePlayer.getState().irPara(item.i)}>
        <Cover fileId={item.t.coverFileId} nome={item.t.folderPath[item.t.folderPath.length - 1] ?? item.t.title} className="h-10 w-10 shrink-0 rounded" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{item.t.title}</span>
          <span className="block truncate text-xs text-texto-2">{item.t.artist}</span>
        </span>
      </button>
      <button
        aria-label={`Remover ${item.t.title} da fila`}
        className="alvo inline-flex items-center justify-center text-texto-2 hover:text-texto"
        onClick={() => usePlayer.getState().removerDaFila(item.i)}
      >
        <X size={18} />
      </button>
    </Reorder.Item>
  );
});

/** Fila: "Tocando agora" no topo e as próximas faixas, reordenáveis por arrastar. */
export function QueueList() {
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  const playing = usePlayer((s) => s.playing);
  const atual = queue[index];
  const proximas: Item[] = queue.slice(index + 1, index + 1 + LIMITE).map((t, k) => ({ key: `${t.id}-${index + 1 + k}`, t, i: index + 1 + k }));

  const [ordem, setOrdem] = useState(proximas);
  const assinatura = proximas.map((p) => p.key).join('|');
  useEffect(() => setOrdem(proximas), [assinatura]);
  const aoSoltar = (item: Item) => {
    const pos = ordem.findIndex((p) => p.key === item.key);
    if (pos >= 0 && index + 1 + pos !== item.i) usePlayer.getState().reordenarFila(item.i, index + 1 + pos);
  };

  if (!atual) return <p className="px-4 py-8 text-center text-sm text-texto-2">A fila está vazia. Toque uma música para começar.</p>;

  return (
    <div className="space-y-4">
      <section>
        <h3 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-texto-2">Tocando agora</h3>
        <div className="flex items-center gap-3 rounded-lg bg-ciano/[0.07] p-2">
          <Cover fileId={atual.coverFileId} nome={atual.folderPath[atual.folderPath.length - 1] ?? atual.title} className="h-12 w-12 rounded" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ciano-brilho">{atual.title}</p>
            <p className="truncate text-xs text-texto-2">{atual.artist}</p>
          </div>
          <EqMini tocando={playing} />
        </div>
      </section>
      <section>
        <h3 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-texto-2">
          A seguir {queue.length - index - 1 > LIMITE ? `(mostrando ${LIMITE} de ${queue.length - index - 1})` : ''}
        </h3>
        {proximas.length === 0 ? (
          <p className="px-1 text-sm text-texto-2">Nenhuma faixa depois desta.</p>
        ) : (
          <Reorder.Group axis="y" values={ordem} onReorder={setOrdem} className="space-y-1">
            {ordem.map((item) => (
              <LinhaFila key={item.key} item={item} onSoltar={aoSoltar} />
            ))}
          </Reorder.Group>
        )}
      </section>
    </div>
  );
}
