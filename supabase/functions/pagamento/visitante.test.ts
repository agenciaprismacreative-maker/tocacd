import { describe, expect, it } from 'vitest';
import { chaveConfere, chaveDaCompra, lerComprador } from './visitante';

const ok = { nome: ' João Silva ', whatsapp: '(84) 99999-8888', email: ' Joao@Teste.com ' };
describe('dados do comprador', () => {
  it('limpa e aceita', () => expect(lerComprador(ok)).toEqual({ nome: 'João Silva', whatsapp: '5584999998888', email: 'joao@teste.com' }));
  it('recusa dado faltando ou torto', () => {
    expect(lerComprador({ ...ok, nome: 'J' })).toBe('Digite seu nome.');
    expect(lerComprador({ ...ok, whatsapp: '8499998888' })).toBe('Confira o WhatsApp com DDD e o 9.');
    for (const email of ['', 'joao', 'joao@teste', 'a b@teste.com', 'link:x@teste.com', '%@teste.com']) expect(lerComprador({ ...ok, email })).toBe('Digite um e-mail válido.');
    expect(typeof lerComprador(null)).toBe('string');
  });
});
describe('chave da compra', () => {
  it('só abre a própria cobrança', async () => {
    const c = await chaveDaCompra('segredo', '123');
    expect(await chaveConfere('segredo', '123', c)).toBe(true);
    expect(await chaveConfere('segredo', '124', c)).toBe(false);
    expect(await chaveConfere('outro', '123', c)).toBe(false);
    expect(await chaveConfere('segredo', '123', '')).toBe(false);
    expect(await chaveConfere('segredo', '', undefined)).toBe(false);
  });
});
