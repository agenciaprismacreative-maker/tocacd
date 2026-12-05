import { forwardRef, type ButtonHTMLAttributes } from 'react';

type Variante = 'primario' | 'fisico' | 'fantasma';

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante }>(
  function Button({ variante = 'fisico', className = '', ...p }, ref) {
    const base = 'alvo inline-flex items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold disabled:opacity-50';
    const v =
      variante === 'primario'
        ? 'bg-ciano text-preto shadow-glow active:scale-[0.98] transition-transform'
        : variante === 'fisico'
          ? 'botao-fisico text-texto'
          : 'text-texto-2 hover:text-texto';
    return <button ref={ref} className={`${base} ${v} ${className}`} {...p} />;
  },
);

export function IconButton({
  label,
  className = '',
  ativo,
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; ativo?: boolean }) {
  return (
    <button
      aria-label={label}
      title={label}
      aria-pressed={ativo}
      className={`alvo inline-flex items-center justify-center rounded-full transition-colors ${ativo ? 'text-ciano-brilho' : 'text-texto-2 hover:text-texto'} ${className}`}
      {...p}
    />
  );
}
