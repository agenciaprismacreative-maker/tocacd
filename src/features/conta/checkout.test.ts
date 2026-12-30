import { describe, expect, it } from 'vitest';
import { acessoAtivo, acessoAumentou, contaDoToken, mostrarWhatsapp, normalizarWhatsapp, mascararWhatsapp } from './checkout';

describe('confirmação do pagamento', () => {
  it('conta com acesso até 2126 que não pagou não conta como paga', () => {
    expect(acessoAumentou('2126-12-06T13:45:19Z', '2126-12-06T13:45:19Z')).toBe(false);
  });
  it('dias sobrando sem pagamento novo não contam', () => {
    expect(acessoAumentou('2027-01-10T00:00:00Z', '2027-01-10T00:00:00Z')).toBe(false);
  });
  it('conta nova: validade criada agora não conta como pagamento', () => {
    expect(acessoAumentou('2026-12-30T03:00:00Z', '2026-12-30T03:00:02Z')).toBe(false);
  });
  it('pagamento somou um mês: conta', () => {
    expect(acessoAumentou('2027-01-10T00:00:00Z', '2027-02-10T00:00:00Z')).toBe(true);
    expect(acessoAumentou(null, '2027-02-10T00:00:00Z')).toBe(true);
  });
  it('sem resposta do servidor não conta', () => {
    expect(acessoAumentou(null, null)).toBe(false);
    expect(acessoAumentou('2027-01-10T00:00:00Z', undefined)).toBe(false);
  });
  it('acesso vencido não é ativo', () => {
    expect(acessoAtivo('2020-01-01T00:00:00Z')).toBe(false);
    expect(acessoAtivo(null)).toBe(false);
  });
  it('lê a conta do token e tolera token ruim', () => {
    expect(contaDoToken('a.' + btoa(JSON.stringify({ sub: 'abc' })) + '.c')).toBe('abc');
    expect(contaDoToken('ruim')).toBe('');
    expect(contaDoToken(undefined)).toBe('');
  });
});

describe('WhatsApp do comprador', () => {
  it('aceita com máscara, com 55 e com zero na frente', () => {
    for (const n of ['(84) 99999-8888', '84999998888', '+55 84 99999-8888', '084999998888']) expect(normalizarWhatsapp(n)).toBe('5584999998888');
  });
  it('recusa sem DDD, fixo e número curto', () => {
    for (const n of ['99999-8888', '(84) 3222-1111', '849999', '']) expect(normalizarWhatsapp(n)).toBe(null);
  });
  it('DDD 55 não é confundido com o código do Brasil', () => {
    expect(normalizarWhatsapp('(55) 99999-8888')).toBe('5555999998888');
  });
  it('formata enquanto digita e ao colar com +55', () => {
    expect(mascararWhatsapp('84')).toBe('84');
    expect(mascararWhatsapp('84999')).toBe('(84) 999');
    expect(mascararWhatsapp('84999998888')).toBe('(84) 99999-8888');
    expect(mascararWhatsapp('+55 84 99999-8888')).toBe('(84) 99999-8888');
    expect(mascararWhatsapp('(55) 99999-8888')).toBe('(55) 99999-8888');
  });
  it('mostra formatado', () => expect(mostrarWhatsapp('5584999998888')).toBe('(84) 99999-8888'));
});
