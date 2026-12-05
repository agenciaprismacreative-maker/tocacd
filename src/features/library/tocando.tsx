import { usePlayer } from '@/store/player';
import { EqMini } from '@/components/library/EqMini';

/**
 * Relação de uma pasta com a música atual:
 * - 'aqui': a música que está tocando é desta pasta;
 * - 'dentro': está numa subpasta dela (ex.: o gênero Forró quando toca Forró > Gustavo Godoy).
 * As ids de pasta do R2 são caminhos ("r2d:Forró/Gustavo Godoy"), então "dentro" é prefixo + "/".
 */
export type RelacaoTocando = 'aqui' | 'dentro' | null;

export function useTocandoPasta(folderId: string | undefined): { relacao: RelacaoTocando; tocando: boolean } {
  const relacao = usePlayer((s): RelacaoTocando => {
    const atual = s.queue[s.index]?.folderId;
    if (!atual || !folderId) return null;
    if (atual === folderId) return 'aqui';
    if (atual.startsWith(folderId + '/')) return 'dentro';
    return null;
  });
  const tocando = usePlayer((s) => s.playing);
  return { relacao, tocando: relacao !== null && tocando };
}

/** Selo "Tocando agora" / "Tocando aqui dentro" com o equalizador animado. */
export function SeloTocando({ relacao, tocando, compacto }: { relacao: RelacaoTocando; tocando: boolean; compacto?: boolean }) {
  if (!relacao) return null;
  const texto = relacao === 'aqui' ? (tocando ? 'Tocando agora' : 'Pausado aqui') : tocando ? 'Tocando aqui dentro' : 'Pausado aqui dentro';
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-ciano-brilho" title={texto}>
      <EqMini tocando={tocando} />
      {!compacto && <span>{texto}</span>}
    </span>
  );
}
