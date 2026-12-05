import { useLayoutEffect, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { Track } from '@/sources';
import { TrackRow, CabecalhoTabela } from './TrackRow';
import { useScrollEl } from '@/app/scroll';

interface Props {
  tracks: Track[];
  onPlay: (index: number) => void;
  mostrarCapa?: boolean;
  mostrarPasta?: boolean;
  cabecalho?: boolean;
  extraDe?: (index: number) => Parameters<typeof TrackRow>[0]['extra'];
}

/** Lista virtualizada: rola liso mesmo com milhares de faixas. */
export function TrackList({ tracks, onPlay, mostrarCapa = true, mostrarPasta = true, cabecalho = false, extraDe }: Props) {
  const scrollRef = useScrollEl();
  const listaRef = useRef<HTMLDivElement>(null);
  const [margem, setMargem] = useState(0);

  useLayoutEffect(() => {
    const el = listaRef.current;
    const sc = scrollRef?.current;
    if (!el || !sc) return;
    const medir = () => setMargem(el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(sc);
    if (el.parentElement) ro.observe(el.parentElement);
    return () => ro.disconnect();
  }, [scrollRef]);

  const v = useVirtualizer({
    count: tracks.length,
    getScrollElement: () => scrollRef?.current ?? null,
    estimateSize: () => (typeof window !== 'undefined' && window.innerWidth >= 600 ? 58 : 56),
    overscan: 8,
    scrollMargin: margem,
    getItemKey: (i) => `${tracks[i]?.id}-${i}`,
  });

  return (
    <>
    {cabecalho && <CabecalhoTabela mostrarPasta={mostrarPasta} />}
    <div ref={listaRef} role="list" className="relative px-2 md:px-4" style={{ height: v.getTotalSize() }}>
      {v.getVirtualItems().map((item) => {
        const t = tracks[item.index];
        return (
          <div
            key={item.key}
            role="listitem"
            className="absolute left-2 right-2 top-0 md:left-4 md:right-4"
            style={{ height: item.size, transform: `translateY(${item.start - v.options.scrollMargin}px)` }}
          >
            <TrackRow track={t} numero={item.index + 1} mostrarCapa={mostrarCapa} mostrarPasta={mostrarPasta} onPlay={() => onPlay(item.index)} extra={extraDe?.(item.index)} />
          </div>
        );
      })}
    </div>
    </>
  );
}
