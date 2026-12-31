import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { config } from '@/lib/config';
import { emailDoToken, lerContatoPendente, limparContatoPendente } from './checkout';

/**
 * Conta do cliente (Supabase Auth por código no e-mail) + servidor do JR Player (função "jr").
 * Sem biblioteca do Supabase: só as 3 chamadas de login e a função, para o app continuar leve.
 */

interface Sessao {
  access: string;
  refresh: string;
  expira: number; // ms
}

export interface Licenca {
  /** Chave AES dos downloads (base64), só enquanto não foi guardada como chave não exportável. */
  chave?: string;
  expira: string; // ISO: até quando toca sem internet
}

interface ContaState {
  sessao: Sessao | null;
  email: string | null;
  nome: string | null;
  validoAte: string | null;
  admin: boolean;
  licencaExpira: string | null;
  /** 'pago' (assinante ou liberado); 'teste' é legado e não libera músicas. */
  plano: 'pago' | 'teste' | null;
  testeAte: string | null;
  porPasta: number;
  /** Status da assinatura no cartão (authorized, cancelled...). */
  assinatura: string | null;
  /** Abre a tela de planos (de qualquer lugar do app). */
  mostrarPlanos: boolean;
  /** Conta conferida pelo servidor (nesta abertura do app). */
  conferida: boolean;
  setSessao: (s: Sessao | null) => void;
  aplicarEntrada: (r: RespostaEntrar) => void;
  limpar: () => void;
}

export interface RespostaEntrar {
  email: string;
  nome: string | null;
  validoAte: string;
  admin: boolean;
  licenca: { chave?: string; expira: string | null };
  plano: 'pago' | 'teste';
  testeAte: string | null;
  porPasta: number;
  assinatura: string | null;
}

export const useConta = create<ContaState>()(
  persist(
    (set) => ({
      sessao: null,
      email: null,
      nome: null,
      validoAte: null,
      admin: false,
      licencaExpira: null,
      plano: null,
      testeAte: null,
      porPasta: 3,
      assinatura: null,
      mostrarPlanos: false,
      conferida: false,
      setSessao: (sessao) => set({ sessao }),
      aplicarEntrada: (r) =>
        set({
          email: r.email,
          nome: r.nome,
          validoAte: r.validoAte,
          admin: r.admin,
          licencaExpira: r.licenca.expira,
          plano: r.plano,
          testeAte: r.testeAte,
          porPasta: r.porPasta,
          assinatura: r.assinatura,
          conferida: true,
        }),
      limpar: () =>
        set({ sessao: null, email: null, nome: null, validoAte: null, admin: false, licencaExpira: null, plano: null, testeAte: null, assinatura: null, conferida: false }),
    }),
    {
      name: 'jr-conta',
      partialize: (s) => ({
        sessao: s.sessao,
        email: s.email,
        nome: s.nome,
        validoAte: s.validoAte,
        admin: s.admin,
        licencaExpira: s.licencaExpira,
        plano: s.plano,
        testeAte: s.testeAte,
        porPasta: s.porPasta,
        assinatura: s.assinatura,
      }),
    },
  ),
);

// ---------- aparelho ----------
const CHAVE_APARELHO = 'jr-aparelho';
export function idAparelho(): string {
  let id = localStorage.getItem(CHAVE_APARELHO);
  if (!id) {
    id = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(CHAVE_APARELHO, id);
  }
  return id;
}

export function nomeAparelho(): string {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad|Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return 'iPad';
  const android = ua.match(/Android [\d.]+; ([^;)]+)/);
  if (android) return android[1].replace(/ Build.*/, '').trim() || 'Android';
  if (/Windows/.test(ua)) return 'Computador (Windows)';
  if (/Mac/.test(ua)) return 'Computador (Mac)';
  return 'Aparelho';
}

// ---------- login por código ----------
const auth = (caminho: string, corpo: unknown, token?: string) =>
  fetch(`${config.supabaseUrl}/auth/v1/${caminho}`, {
    method: 'POST',
    headers: {
      apikey: config.supabaseKey,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(corpo),
  });

const msgAuth = async (res: Response, padrao: string) => {
  const j = await res.json().catch(() => ({}));
  const m = String(j.msg ?? j.error_description ?? j.message ?? '');
  // intervalo entre dois pedidos do mesmo e-mail (vem com o mesmo código de erro do limite geral)
  const espera = /after (\d+) seconds?/i.exec(m);
  if (espera) return `O código já foi enviado. Confira o e-mail e o spam. Para pedir outro, espere ${espera[1]} segundos.`;
  // limite de envio do projeto inteiro, não deste e-mail
  if (j.error_code === 'over_email_send_rate_limit' || /email rate limit/i.test(m)) {
    return 'O envio de códigos está no limite agora. Se você já recebeu um código, toque em "Já tenho um código". Senão, tente de novo em 1 hora ou chame no WhatsApp.';
  }
  if (res.status === 429 || /rate limit|security purposes/i.test(m)) return 'Muitas tentativas agora. Espere alguns minutos e tente de novo. Se já pediu um código, confira a caixa de entrada e o spam.';
  if (/expired|invalid/i.test(m)) return 'Código errado ou vencido. Confira ou peça outro.';
  return padrao;
};

/** Envia o código de acesso para o e-mail. */
export async function pedirCodigo(email: string): Promise<string | null> {
  try {
    const res = await auth(`otp?redirect_to=${encodeURIComponent(location.origin + '/')}`, { email: email.trim().toLowerCase(), create_user: true });
    return res.ok ? null : await msgAuth(res, 'Não foi possível enviar o código. Confira o e-mail.');
  } catch {
    return 'Sem conexão. Conecte à internet para entrar.';
  }
}

function guardarSessao(j: { access_token: string; refresh_token: string; expires_in: number }) {
  useConta.getState().setSessao({ access: j.access_token, refresh: j.refresh_token, expira: Date.now() + j.expires_in * 1000 });
}

/** Confere o código digitado e abre a sessão. */
export async function confirmarCodigo(email: string, codigo: string): Promise<string | null> {
  try {
    const res = await auth('verify', { type: 'email', email: email.trim().toLowerCase(), token: codigo.replace(/\D/g, '') });
    if (!res.ok) return await msgAuth(res, 'Código errado ou vencido. Confira ou peça outro.');
    guardarSessao(await res.json());
    return null;
  } catch {
    return 'Sem conexão. Conecte à internet para entrar.';
  }
}

/** Entrada pelo link do e-mail: o Supabase volta com os tokens no endereço (#access_token=...). */
export function lerLinkDeLogin(): boolean {
  const h = new URLSearchParams(location.hash.slice(1));
  const access = h.get('access_token');
  const refresh = h.get('refresh_token');
  if (!access || !refresh) return false;
  guardarSessao({ access_token: access, refresh_token: refresh, expires_in: Number(h.get('expires_in')) || 3600 });
  history.replaceState(null, '', location.pathname + location.search);
  return true;
}

let renovando: Promise<string | null> | null = null;
/** Token válido (renova sozinho quando está para vencer). null = precisa entrar de novo. */
export async function token(): Promise<string | null> {
  const s = useConta.getState().sessao;
  if (!s) return null;
  if (s.expira - Date.now() > 120_000) return s.access;
  renovando ??= (async () => {
    try {
      const res = await fetch(`${config.supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: { apikey: config.supabaseKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: s.refresh }),
      });
      if (res.status >= 400 && res.status < 500) {
        useConta.getState().setSessao(null);
        return null;
      }
      if (!res.ok) return s.access;
      const j = await res.json();
      guardarSessao(j);
      return j.access_token as string;
    } catch {
      return s.access; // sem internet: segue com o que tem
    } finally {
      renovando = null;
    }
  })();
  return renovando;
}

// ---------- servidor ----------
export class ErroServidor extends Error {
  constructor(
    public codigo: string,
    mensagem: string,
    public status: number,
    public extra: Record<string, unknown> = {},
  ) {
    super(mensagem);
  }
}

/** Chama a função do servidor. Erros de conta (sem acesso, aparelho removido) vêm como ErroServidor. */
export function servidor<T>(acao: string, dados: Record<string, unknown> = {}): Promise<T> {
  return chamarFuncao<T>('jr', acao, dados);
}

/** Pagamentos (Mercado Pago). */
export function pagamento<T>(acao: string, dados: Record<string, unknown> = {}): Promise<T> {
  return chamarFuncao<T>('pagamento', acao, dados);
}

/** Nome e WhatsApp do comprador (só da própria conta: o banco confere pelo login). */
export async function buscarContato(): Promise<{ nome: string | null; whatsapp: string | null } | null> {
  const t = await token();
  const email = useConta.getState().email ?? emailDoToken(t ?? undefined);
  if (!t || !email) return null;
  const res = await fetch(`${config.supabaseUrl}/rest/v1/clientes?select=nome,whatsapp&email=eq.${encodeURIComponent(email.toLowerCase())}`, {
    headers: { apikey: config.supabaseKey, Authorization: `Bearer ${t}` },
  });
  return res.ok ? ((await res.json())[0] ?? null) : null;
}

export async function salvarContato(nome: string, whatsapp: string) {
  const t = await token();
  if (!t) throw new ErroServidor('sem_login', 'Entre com seu e-mail.', 401);
  const res = await fetch(`${config.supabaseUrl}/rest/v1/rpc/salvar_contato`, {
    method: 'POST',
    headers: { apikey: config.supabaseKey, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_nome: nome, p_whatsapp: whatsapp }),
  });
  if (!res.ok) throw new ErroServidor('contato', 'Não foi possível salvar seus dados. Tente de novo.', res.status);
  useConta.setState({ nome: nome.trim() });
}

/** Como foi o último pagamento aprovado desta conta. null = nenhum (acesso liberado pelo dono). */
export async function buscarFormaDePagamento(): Promise<'pix' | 'cartao' | null> {
  const t = await token();
  const email = useConta.getState().email ?? emailDoToken(t ?? undefined);
  if (!t || !email) throw new ErroServidor('sem_login', 'Entre com seu e-mail.', 401);
  const res = await fetch(
    `${config.supabaseUrl}/rest/v1/pagamentos?select=tipo&status=eq.approved&email=eq.${encodeURIComponent(email.toLowerCase())}&order=aprovado_em.desc&limit=1`,
    { headers: { apikey: config.supabaseKey, Authorization: `Bearer ${t}` } },
  );
  if (!res.ok) throw new ErroServidor('pagamentos', 'Não foi possível ler o plano.', res.status);
  return (await res.json())[0]?.tipo ?? null;
}

/** Grava o nome e o WhatsApp digitados no cadastro. Se falhar, a tela de pagamento pede de novo. */
async function enviarContatoPendente() {
  const c = lerContatoPendente(emailDoToken(useConta.getState().sessao?.access));
  if (!c) return;
  try {
    await salvarContato(c.nome, c.whatsapp);
    limparContatoPendente();
  } catch {
    /* tenta na próxima abertura */
  }
}

/** Compras da atualização via link (só o dono). */
export function comprasLink<T>(acao: 'pedidos' | 'enviado', dados: Record<string, unknown> = {}): Promise<T> {
  return chamarFuncao<T>('link', acao, dados);
}

/** Compra nova, sem entrar na conta: o código de acesso chega por e-mail depois do pagamento. */
export function pagamentoVisitante<T>(acao: string, dados: Record<string, unknown> = {}): Promise<T> {
  return chamarFuncao<T>('pagamento', acao, dados, config.supabaseKey);
}

async function chamarFuncao<T>(funcao: string, acao: string, dados: Record<string, unknown>, semConta?: string): Promise<T> {
  const t = semConta ?? (await token());
  if (!t) throw new ErroServidor('sem_login', 'Entre com seu e-mail.', 401);
  const res = await fetch(`${config.supabaseUrl}/functions/v1/${funcao}`, {
    method: 'POST',
    headers: { apikey: config.supabaseKey, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ acao, aparelho: idAparelho(), ...dados }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    const { erro, mensagem, ...extra } = j as { erro?: string; mensagem?: string };
    throw new ErroServidor(erro ?? 'falha', mensagem ?? 'Falha ao falar com o servidor.', res.status, extra);
  }
  return j as T;
}

/** Erros que significam "esta conta/aparelho não pode mais usar" (volta para a tela de entrada). */
export const erroDeConta = (e: unknown) =>
  e instanceof ErroServidor && ['sem_login', 'sem_acesso', 'vencido', 'aparelho_removido', 'limite_aparelhos'].includes(e.codigo);

/**
 * Registra este aparelho e recebe validade + licença dos downloads.
 * Conta vencida: antes de recusar, confere no Mercado Pago se a mensalidade foi paga e o aviso
 * se perdeu, para quem renovou no cartão não cair na tela de pagamento.
 */
export async function entrarNoServidor(): Promise<RespostaEntrar> {
  await enviarContatoPendente();
  const entrar = () => servidor<RespostaEntrar>('entrar', { nome: nomeAparelho() });
  const r = await entrar().catch(async (e) => {
    if (!(e instanceof ErroServidor) || e.codigo !== 'vencido') throw e;
    const c = await pagamento<{ validoAte: string | null; pagamentoId?: string | null }>('conferir').catch(() => null);
    if (!c?.pagamentoId || !c.validoAte || new Date(c.validoAte).getTime() <= Date.now()) throw e;
    return entrar();
  });
  if (r.licenca.chave) {
    const { guardarChaveLicenca } = await import('@/features/offline/cifra');
    await guardarChaveLicenca(r.licenca.chave);
  }
  useConta.getState().aplicarEntrada(r);
  return r;
}

/** Sai da conta e libera a vaga deste aparelho. Downloads ficam guardados (cifrados) para quando entrar de novo. */
export async function sairDaConta() {
  try {
    await servidor('sair');
  } catch {
    /* sem internet: a vaga é liberada pelo dono no painel */
  }
  const t = useConta.getState().sessao?.access;
  // só este aparelho: sem o scope, o Supabase encerra a conta em todos
  if (t) void auth('logout?scope=local', {}, t).catch(() => undefined);
  useConta.getState().limpar();
}

/** Pode tocar sem internet? (licença dos downloads dentro do prazo) */
export function licencaValida(agora = Date.now()) {
  const exp = useConta.getState().licencaExpira;
  return !!exp && new Date(exp).getTime() > agora;
}

/**
 * Música bloqueada sem assinatura ativa?
 * posicao = lugar da música dentro da pasta, contando de 0.
 */
export function bloqueadaNoTeste(t: { id: string }, _posicao: (id: string) => number | undefined): boolean {
  const s = useConta.getState();
  if (!config.contas || !t.id.startsWith('r2:')) return false;
  return s.plano !== 'pago';
}
