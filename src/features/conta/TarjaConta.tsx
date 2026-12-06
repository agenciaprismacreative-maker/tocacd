import { useConta } from './conta';
import { pedirAssinatura } from './bloqueio';
import { config } from '@/lib/config';

const diasAte = (iso: string | null) => (iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / 864e5) : 0);

/** Faixa fina no topo: teste grátis (dias restantes) ou acesso perto de vencer sem renovação automática. */
export function TarjaConta() {
  const plano = useConta((s) => s.plano);
  const testeAte = useConta((s) => s.testeAte);
  const validoAte = useConta((s) => s.validoAte);
  const assinatura = useConta((s) => s.assinatura);
  const admin = useConta((s) => s.admin);
  if (!config.contas || admin) return null;
  let texto: string | null = null;
  if (plano === 'teste') {
    const d = Math.max(0, diasAte(testeAte));
    texto = `Teste grátis · ${d <= 1 ? 'último dia' : `faltam ${d} dias`} · algumas músicas por pasta`;
  } else if (plano === 'pago' && assinatura !== 'authorized') {
    const d = diasAte(validoAte);
    if (d <= 3) texto = d <= 0 ? 'Seu acesso vence hoje' : `Seu acesso vence em ${d} ${d === 1 ? 'dia' : 'dias'}`;
  }
  if (!texto) return null;
  return (
    <button onClick={pedirAssinatura} className="flex h-9 w-full shrink-0 items-center justify-center gap-2 bg-ciano/15 px-3 text-[13px]">
      <span className="truncate text-texto">{texto}</span>
      <span className="rotulo shrink-0 text-ciano-brilho">{plano === 'teste' ? 'Assinar' : 'Renovar'}</span>
    </button>
  );
}
