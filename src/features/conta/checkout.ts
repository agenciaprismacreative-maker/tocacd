/**
 * Regras que decidem o que a tela de pagamento pode afirmar.
 * Ter acesso válido NÃO prova pagamento: a conta pode ter dias sobrando ou acesso liberado pelo dono.
 * Só vale como pago quando a validade no servidor aumentou depois que o checkout começou.
 */
const CHAVE = 'jr-checkout-cartao';
const PRAZO = 2 * 864e5;
const MARGEM = 3600_000;

interface Inicio {
  conta: string;
  antes: string | null;
  em: number;
}

const ms = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() || 0 : 0);

export const acessoAtivo = (validoAte: string | null | undefined, agora = Date.now()) => ms(validoAte) > agora;

/** O servidor somou tempo de acesso desde o início do checkout? */
export const acessoAumentou = (antes: string | null, depois: string | null | undefined) => ms(depois) > ms(antes) + MARGEM;

function campoDoToken(token: string | undefined, campo: 'sub' | 'email'): string {
  try {
    const meio = token!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return String(JSON.parse(atob(meio))[campo] ?? '');
  } catch {
    return '';
  }
}

/** Id da conta dentro do token, para não misturar o checkout de uma conta com outra. */
export const contaDoToken = (token: string | undefined) => campoDoToken(token, 'sub');
/** E-mail da conta (só para mostrar na tela; quem vale é o servidor). */
export const emailDoToken = (token: string | undefined) => campoDoToken(token, 'email');

/** Guarda a validade de antes do pagamento (o retorno do Mercado Pago pode abrir em outra aba). */
export function guardarInicio(conta: string, antes: string | null) {
  localStorage.setItem(CHAVE, JSON.stringify({ conta, antes, em: Date.now() } satisfies Inicio));
}

export function lerInicio(conta: string, agora = Date.now()): Inicio | null {
  try {
    const i = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Inicio | null;
    return i && conta && i.conta === conta && agora - i.em < PRAZO ? i : null;
  } catch {
    return null;
  }
}

/** WhatsApp do Brasil com DDD, no formato 55DDDNUMERO. null = número inválido. */
export function normalizarWhatsapp(texto: string): string | null {
  let n = texto.replace(/\D/g, '').replace(/^0+/, '');
  if (n.length === 13 && n.startsWith('55')) n = n.slice(2);
  return /^[1-9]\d9\d{8}$/.test(n) ? '55' + n : null;
}

/** 5584999998888 -> (84) 99999-8888 */
export const mostrarWhatsapp = (n: string) => n.replace(/^55(\d{2})(\d{5})(\d{4})$/, '($1) $2-$3');

/** Formata enquanto digita ou cola: (84) 99999-8888. */
export function mascararWhatsapp(texto: string): string {
  let n = texto.replace(/\D/g, '').replace(/^0+/, '');
  if (n.length > 11 && n.startsWith('55')) n = n.slice(2);
  n = n.slice(0, 11);
  if (n.length < 3) return n;
  return `(${n.slice(0, 2)}) ${n.length > 7 ? `${n.slice(2, 7)}-${n.slice(7)}` : n.slice(2)}`;
}

/** Nome e WhatsApp digitados antes do código: esperam a conta confirmar (o link do e-mail pode abrir em outra aba). */
const CHAVE_CONTATO = 'jr-contato-pendente';
export interface ContatoPendente {
  email: string;
  nome: string;
  whatsapp: string;
}

export function guardarContatoPendente(c: ContatoPendente) {
  localStorage.setItem(CHAVE_CONTATO, JSON.stringify({ ...c, email: c.email.trim().toLowerCase(), em: Date.now() }));
}

/** Só devolve o contato da mesma conta, por até 2 dias. */
export function lerContatoPendente(email: string, agora = Date.now()): ContatoPendente | null {
  try {
    const c = JSON.parse(localStorage.getItem(CHAVE_CONTATO) ?? 'null') as (ContatoPendente & { em: number }) | null;
    return c && email && c.email === email.toLowerCase() && agora - c.em < PRAZO ? c : null;
  } catch {
    return null;
  }
}

/** Compra no cartão feita sem entrar na conta: o Mercado Pago pode voltar em outra aba. */
const CHAVE_VISITANTE = 'jr-compra-visitante';
export interface CompraVisitante {
  email: string;
  assinatura: string;
  chave: string;
}
export function guardarCompraVisitante(c: CompraVisitante) {
  localStorage.setItem(CHAVE_VISITANTE, JSON.stringify({ ...c, em: Date.now() }));
}
export function lerCompraVisitante(agora = Date.now()): CompraVisitante | null {
  try {
    const c = JSON.parse(localStorage.getItem(CHAVE_VISITANTE) ?? 'null') as (CompraVisitante & { em: number }) | null;
    return c && c.email && c.chave && agora - c.em < PRAZO ? c : null;
  } catch {
    return null;
  }
}
export const limparCompraVisitante = () => localStorage.removeItem(CHAVE_VISITANTE);

export const limparContatoPendente = () => localStorage.removeItem(CHAVE_CONTATO);
