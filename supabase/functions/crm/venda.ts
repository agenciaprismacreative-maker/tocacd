export interface Venda {
  id: string;
  produto: 'link' | 'app';
  tipo: 'primeira' | 'renovacao';
  nome: string | null;
  whatsapp: string | null;
  email: string | null;
  valor: number | string;
  tentativas: number;
}

/** Todas as tentativas cabem em 24 h: depois disso o CRM deixa de reconhecer a repetição. */
export const MAX_TENTATIVAS = 10;
export const esperaMs = (tentativa: number) => Math.min(2 ** tentativa, 240) * 60_000;

/** Corpo combinado com o CRM: produto 1 = via link, 2 = app; telefone com DDD, sem o 55; valor em reais. */
export function corpoDaVenda(v: Venda) {
  const tel = (v.whatsapp ?? '').replace(/\D/g, '');
  return {
    status: 'paid',
    produto: v.produto === 'link' ? 1 : 2,
    tipo: v.tipo,
    nome: (v.nome ?? '').trim(),
    telefone: tel.length >= 12 && tel.startsWith('55') ? tel.slice(2) : tel,
    email: (v.email ?? '').trim().toLowerCase(),
    valor: Number(v.valor).toFixed(2),
  };
}
