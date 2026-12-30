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
