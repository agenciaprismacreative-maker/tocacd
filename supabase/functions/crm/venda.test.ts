import { describe, expect, it } from 'vitest';
import { corpoDaVenda, esperaMs, MAX_TENTATIVAS } from './venda';

const base = { id: 'x', nome: 'João Silva', whatsapp: '5584999998888', email: 'Joao@teste.test', tentativas: 1, tipo: 'primeira' as const };
describe('venda enviada ao CRM', () => {
  it('via link', () => expect(corpoDaVenda({ ...base, produto: 'link', valor: '11.90' })).toEqual({ status: 'paid', produto: 1, tipo: 'primeira', nome: 'João Silva', telefone: '84999998888', email: 'joao@teste.test', valor: '11.90' }));
  it('app', () => expect(corpoDaVenda({ ...base, produto: 'app', tipo: 'renovacao', valor: 35.9 })).toEqual({ status: 'paid', produto: 2, tipo: 'renovacao', nome: 'João Silva', telefone: '84999998888', email: 'joao@teste.test', valor: '35.90' }));
  it('todas as tentativas cabem em 24 h, mesmo com 10 min de atraso em cada', () => {
    let total = 0;
    for (let n = 1; n < MAX_TENTATIVAS; n++) total += esperaMs(n) + 11 * 60_000;
    expect(total).toBeLessThan(24 * 36e5);
  });
  it('DDD 55 sem código do país não perde o DDD', () => expect(corpoDaVenda({ ...base, whatsapp: '55999998888', produto: 'app', valor: 35.9 }).telefone).toBe('55999998888'));
});
