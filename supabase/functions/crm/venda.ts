export interface Venda {
  id: string;
  produto: 'link' | 'app';
  nome: string | null;
  whatsapp: string | null;
  valor: number | string;
  tentativas: number;
}

/** Corpo combinado com o CRM: produto 1 = via link, 2 = app; telefone com DDD, sem o 55; valor em reais. */
export function corpoDaVenda(v: Venda) {
  const tel = (v.whatsapp ?? '').replace(/\D/g, '');
  return {
    status: 'paid',
    produto: v.produto === 'link' ? 1 : 2,
    nome: (v.nome ?? '').trim(),
    telefone: tel.length >= 12 && tel.startsWith('55') ? tel.slice(2) : tel,
    valor: Number(v.valor).toFixed(2),
  };
}
