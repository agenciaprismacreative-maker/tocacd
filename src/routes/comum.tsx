import { Play, Shuffle } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Track } from '@/sources';
import { usePlayer } from '@/store/player';

export function BotoesTocar({ tracks }: { tracks: Track[] }) {
  const tocar = usePlayer((s) => s.tocarLista);
  const vazio = tracks.length === 0;
  return (
    <div className="flex gap-3">
      <button
        disabled={vazio}
        onClick={() => tocar(tracks, 0, { shuffle: false })}
        className="btn-acao"
      >
        <Play size={20} fill="currentColor" /> Tocar
      </button>
      <button
        disabled={vazio}
        onClick={() => tocar(tracks, 0, { shuffle: true })}
        className="btn-sec"
      >
        <Shuffle size={20} /> Aleatório
      </button>
    </div>
  );
}

export function Secao({ titulo, acao, children }: { titulo: string; acao?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-8">
      <div className="mb-3 flex items-end justify-between px-4 md:px-6">
        <h2 className="font-display text-xl uppercase tracking-wide">{titulo}</h2>
        {acao}
      </div>
      {children}
    </section>
  );
}

export function CabecalhoTela({ titulo }: { titulo: string }) {
  return (
    <header className="px-4 pb-2 pt-6 md:px-6">
      <h1 className="font-display text-xl uppercase tracking-wide md:text-2xl">{titulo}</h1>
    </header>
  );
}
