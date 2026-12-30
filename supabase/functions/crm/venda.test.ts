import { describe, expect, it } from 'vitest';
import { corpoDaVenda } from './venda';

const base = { id: 'x', nome: 'João Silva', whatsapp: '5584999998888', tentativas: 1 };
describe('venda enviada ao CRM', () => {
  it('via link', () => expect(corpoDaVenda({ ...base, produto: 'link', valor: '11.90' })).toEqual({ status: 'paid', produto: 1, nome: 'João Silva', telefone: '84999998888', valor: '11.90' }));
  it('app', () => expect(corpoDaVenda({ ...base, produto: 'app', valor: 35.9 })).toEqual({ status: 'paid', produto: 2, nome: 'João Silva', telefone: '84999998888', valor: '35.90' }));
  it('DDD 55 sem código do país não perde o DDD', () => expect(corpoDaVenda({ ...base, whatsapp: '55999998888', produto: 'app', valor: 35.9 }).telefone).toBe('55999998888'));
});
