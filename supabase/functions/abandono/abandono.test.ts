import { describe, expect, it } from 'vitest';
import { corpoDoAbandono, situacao } from './abandono';

const base = { id: 'link:x', produto: 'link' as const, nome: ' João Silva ', whatsapp: '5584999998888', email: null, valor: '11.9', mp_pagamentos: null, assinatura_id: null, tentativas: 1 };
describe('compra não concluída enviada ao CRM', () => {
  it('via link', () => expect(corpoDoAbandono(base)).toEqual({ evento: 'compra_nao_concluida', id: 'link:x', produto: 1, nome: 'João Silva', telefone: '84999998888', email: '', valor: '11.90' }));
  it('app', () => expect(corpoDoAbandono({ ...base, produto: 'app', valor: 35.9 })).toMatchObject({ produto: 2, valor: '35.90' }));
  it('nunca parece venda paga', () => expect(corpoDoAbandono(base)).not.toHaveProperty('status'));
});
describe('situação no Mercado Pago', () => {
  it('um Pix pago entre vários vencidos conta como pago', () => expect(situacao(['cancelled', 'approved'], null)).toBe('pago'));
  it('reembolsado não recebe lembrete', () => expect(situacao(['refunded'], null)).toBe('pago'));
  it('assinatura ativa conta como pago', () => expect(situacao([], 'authorized')).toBe('pago'));
  it('Pix ainda aberto espera', () => expect(situacao(['cancelled', 'pending'], null)).toBe('aberto'));
  it('vencido, ou cartão nunca concluído, é desistência', () => {
    expect(situacao(['cancelled'], null)).toBe('desistiu');
    expect(situacao([], 'pending')).toBe('desistiu');
  });
});
