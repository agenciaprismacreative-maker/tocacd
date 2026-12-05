export function EqMini({ tocando }: { tocando: boolean }) {
  return (
    <span className={`flex h-4 items-end gap-[2px] ${tocando ? '' : 'eq-pausado'}`} aria-hidden>
      {[0, 0.25, 0.5].map((d) => (
        <span key={d} className="eq-barra h-full w-[3px] rounded-sm bg-ciano-brilho" style={{ animationDelay: `${-d}s` }} />
      ))}
    </span>
  );
}
