import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { nomePasta } from '@/lib/names';

export function Breadcrumb({ trilha, rootId }: { trilha: { id: string; name: string }[]; rootId: string }) {
  if (trilha.length <= 1) return null;
  return (
    <nav aria-label="Caminho da pasta" className="sem-barra flex items-center gap-1 overflow-x-auto whitespace-nowrap px-4 text-sm text-texto-2 md:px-6">
      {trilha.map((p, i) => {
        const ultimo = i === trilha.length - 1;
        const to = p.id === rootId ? '/' : `/pasta/${encodeURIComponent(p.id)}`;
        return (
          <span key={p.id} className="flex items-center gap-1">
            {ultimo ? (
              <span aria-current="page" className="text-texto">{nomePasta(p.name)}</span>
            ) : (
              <Link to={to} className="flex min-h-[44px] items-center hover:text-texto">
                {i === 0 ? 'Início' : nomePasta(p.name)}
              </Link>
            )}
            {!ultimo && <ChevronRight size={14} aria-hidden />}
          </span>
        );
      })}
    </nav>
  );
}
