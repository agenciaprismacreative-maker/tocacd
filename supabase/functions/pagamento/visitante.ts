// Compra do app sem entrar na conta: dados primeiro, pagamento depois, código por e-mail no fim.
export interface Comprador {
  nome: string;
  whatsapp: string;
  email: string;
}

/** Confere o que foi digitado. Devolve o comprador limpo ou o aviso para a tela. */
export function lerComprador(bruto: unknown): Comprador | string {
  const b = (bruto && typeof bruto === 'object' ? bruto : {}) as Record<string, unknown>;
  const nome = String(b.nome ?? '').trim().slice(0, 120);
  const email = String(b.email ?? '').trim().toLowerCase();
  let zap = String(b.whatsapp ?? '').replace(/\D/g, '');
  if (zap.length === 11) zap = '55' + zap;
  if (nome.length < 2) return 'Digite seu nome.';
  if (!/^55[1-9]\d9\d{8}$/.test(zap)) return 'Confira o WhatsApp com DDD e o 9.';
  // sem % nem espaço ou aspas: o e-mail vira referência do pagamento
  if (email.length > 160 || !/^[a-z0-9._+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email)) return 'Digite um e-mail válido.';
  return { nome, whatsapp: zap, email };
}

const enc = new TextEncoder();
/** Chave que só o servidor sabe criar: prova que quem pergunta é quem gerou a cobrança. */
export async function chaveDaCompra(segredo: string, referencia: string) {
  const k = await crypto.subtle.importKey('raw', enc.encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const s = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(`compra-app:${referencia}`)));
  return [...s].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export async function chaveConfere(segredo: string, referencia: string, chave: unknown) {
  const certa = await chaveDaCompra(segredo, referencia);
  const dada = String(chave ?? '');
  if (!referencia || dada.length !== certa.length) return false;
  let dif = 0;
  for (let i = 0; i < certa.length; i++) dif |= certa.charCodeAt(i) ^ dada.charCodeAt(i);
  return dif === 0;
}
