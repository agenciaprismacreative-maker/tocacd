export interface Abandono {
  id: string;
  produto: 'link' | 'app';
  nome: string;
  whatsapp: string;
  email: string | null;
  valor: number | string;
  mp_pagamentos: string[] | null;
  assinatura_id: string | null;
  tentativas: number;
}

export const MAX_TENTATIVAS = 8;
export const esperaMs = (tentativa: number) => Math.min(2 ** tentativa, 240) * 60_000;

/** Corpo combinado com o CRM. Nunca leva status de pagamento: não é venda. */
export function corpoDoAbandono(a: Abandono) {
  const tel = a.whatsapp.replace(/\D/g, '');
  return {
    evento: 'compra_nao_concluida',
    id: a.id,
    produto: a.produto === 'link' ? 1 : 2,
    nome: a.nome.trim(),
    telefone: tel.length >= 12 && tel.startsWith('55') ? tel.slice(2) : tel,
    email: (a.email ?? '').trim().toLowerCase(),
    valor: Number(a.valor).toFixed(2),
  };
}

/** Situação no Mercado Pago: pago não recebe lembrete; em aberto espera; o resto é desistência. */
export function situacao(pagamentos: string[], assinatura: string | null): 'pago' | 'aberto' | 'desistiu' {
  if (assinatura === 'authorized' || pagamentos.some((s) => ['approved', 'authorized', 'refunded', 'charged_back', 'in_mediation'].includes(s))) return 'pago';
  if (pagamentos.some((s) => s === 'pending' || s === 'in_process')) return 'aberto';
  return 'desistiu';
}
