// Pagamentos do JR Player (Mercado Pago). Mensalidade recorrente:
//   cartão -> assinatura (preapproval): o Mercado Pago cobra sozinho todo mês
//   pix    -> 1 mês por pagamento (o app lembra antes de vencer)
// Ações do app (POST JSON, com login): planos | pix | status | cartao | cancelar | conferir
// Sem login (compra nova): dados | pix | cartao com { comprador }, status | estado com { chave }.
// Nesse caminho o código de acesso só sai por e-mail depois do pagamento aprovado.
// Avisos do Mercado Pago (webhook): POST ?aviso=1, nunca confia no aviso: busca o pagamento na API.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { chaveConfere, chaveDaCompra, lerComprador } from './visitante.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};
const MP = 'https://api.mercadopago.com';
const TOKEN = Deno.env.get('MP_ACCESS_TOKEN') ?? '';
const APP = Deno.env.get('APP_URL') ?? 'https://pendrive.prismacreative.com.br';
const AQUI = `${Deno.env.get('SUPABASE_URL')}/functions/v1/pagamento`;


// ---- Meta Conversions API (Purchase server-side) ----
// Tokens so via secrets do Supabase (cadastrados pelo dono). Nunca token no front.
// Sem secret: nao envia e nao quebra. O primeiro destino e o pixel do projeto e e
// ele que decide se a compra foi enviada; o antigo recebe junto ate a campanha virar.
const TOKEN_ANTIGO = Deno.env.get('META_CAPI_TOKEN') ?? '';
const TOKEN_JR = Deno.env.get('META_CAPI_TOKEN_JR') ?? '';
const META_DESTINOS = [
  { pixel: '2388845731969572', token: TOKEN_JR || TOKEN_ANTIGO }, // JR Player | Atualização de Pendrive
  { pixel: '419289056703195', token: TOKEN_ANTIGO }, // tráfego (antigo)
].filter((d) => d.token);
// So diz se os segredos existem, nunca o valor.
console.log('capi', JSON.stringify({ tokenJr: !!TOKEN_JR, tokenAntigo: !!TOKEN_ANTIGO }));
const META_TEST_EVENT_CODE = Deno.env.get('META_TEST_EVENT_CODE') ?? '';

const CAMPOS_ATRIB = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid','gclid','fbp','fbc','referrer','landing_page'] as const;
function atribuicaoLimpa(bruta: unknown): Record<string, string> {
  const saida: Record<string, string> = {};
  if (!bruta || typeof bruta !== 'object') return saida;
  for (const campo of CAMPOS_ATRIB) {
    const v = (bruta as Record<string, unknown>)[campo];
    if (typeof v === 'string' && v.trim()) saida[campo] = v.trim().slice(0, 300);
  }
  return saida;
}
/** Só conta como aceite o "sim" explícito do aviso de cookies. */
const medicaoAceita = (bruta: unknown) =>
  !!bruta && typeof bruta === 'object' && (bruta as Record<string, unknown>).medicao === 'sim';
async function sha256Hex(texto: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
/** Devolve true só quando o pixel do projeto aceitou o evento. */
async function enviarPurchaseCapi(opts: {
  eventId: string; valor: number; quando: Date; contentName: string;
  email?: string | null; telefone?: string | null; externalId?: string;
  atribuicao?: Record<string, string | null | undefined>; ip?: string | null; userAgent?: string | null;
}): Promise<boolean> {
  if (!META_DESTINOS.length) return false;
  try {
    const userData: Record<string, unknown> = {};
    if (opts.email) userData.em = [await sha256Hex(opts.email.trim().toLowerCase())];
    if (opts.telefone) {
      let tel = opts.telefone.replace(/\D/g, '');
      if (tel.length === 10 || tel.length === 11) tel = '55' + tel;
      if (tel) userData.ph = [await sha256Hex(tel)];
    }
    if (opts.externalId) userData.external_id = [await sha256Hex(opts.externalId)];
    const at = opts.atribuicao ?? {};
    if (at.fbp) userData.fbp = at.fbp;
    if (at.fbc) userData.fbc = at.fbc;
    else if (at.fbclid) userData.fbc = `fb.1.${Date.now()}.${at.fbclid}`;
    if (opts.ip) userData.client_ip_address = opts.ip;
    if (opts.userAgent) userData.client_user_agent = opts.userAgent;
    const corpo: Record<string, unknown> = {
      data: [{
        event_name: 'Purchase',
        event_time: Math.floor(opts.quando.getTime() / 1000),
        event_id: opts.eventId,
        action_source: 'website',
        event_source_url: at.landing_page || APP,
        user_data: userData,
        custom_data: { currency: 'BRL', value: opts.valor, content_name: opts.contentName, content_type: 'product' },
      }],
    };
    if (META_TEST_EVENT_CODE) corpo.test_event_code = META_TEST_EVENT_CODE;
    const aceitos = await Promise.all(META_DESTINOS.map(async ({ pixel, token }) => {
      try {
        const res = await fetch(`https://graph.facebook.com/v21.0/${pixel}/events?access_token=${encodeURIComponent(token)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(corpo),
        });
        if (res.ok) console.log('CAPI Purchase aceito', pixel);
        else console.error('CAPI Purchase recusado', pixel, res.status, (await res.text()).slice(0, 300));
        return res.ok;
      } catch {
        // sem detalhe do erro: a mensagem pode trazer o endereço com o token
        console.error('CAPI Purchase sem resposta', pixel);
        return false;
      }
    }));
    return aceitos[0];
  } catch (e) {
    console.error('CAPI Purchase falhou (compra segue normal)', e);
    return false;
  }
}

// A Meta recusa eventos com mais de 7 dias.
const dentroDaJanelaCapi = (quando: Date) => Date.now() - quando.getTime() < 7 * 864e5;

const SEGREDO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const adm = createClient(Deno.env.get('SUPABASE_URL')!, SEGREDO, { auth: { persistSession: false } });

const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const erro = (codigo: string, mensagem: string, status = 400) => json({ erro: codigo, mensagem }, status);

async function mp<T = Record<string, unknown>>(caminho: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(MP + caminho, {
    ...init,
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Mercado Pago ${res.status}: ${JSON.stringify(j).slice(0, 300)}`);
  return j as T;
}

async function config(chave: string, padrao: string) {
  const { data } = await adm.from('config').select('valor').eq('chave', chave).maybeSingle();
  return data?.valor ?? padrao;
}
const preco = async () => Number(await config('preco_mensal', '0'));

interface Pagamento {
  id: number;
  status: string;
  transaction_amount: number;
  currency_id?: string;
  payment_type_id?: string;
  payment_method_id?: string;
  external_reference?: string;
  payer?: { email?: string };
  date_approved?: string;
  metadata?: Record<string, unknown>;
  point_of_interaction?: { transaction_data?: { qr_code?: string; qr_code_base64?: string; ticket_url?: string; subscription_id?: string } };
}

/** Primeira compra desta conta? Renovação não conta como Purchase. */
async function primeiraCompra(id: string) {
  const { data: pg } = await adm.from('pagamentos').select('email, status, aprovado_em').eq('id', id).maybeSingle();
  if (pg?.status !== 'approved' || !pg.aprovado_em) return false;
  const { data: anteriores, error } = await adm.from('pagamentos').select('id')
    .eq('email', pg.email).eq('status', 'approved').neq('id', id).lte('aprovado_em', pg.aprovado_em).limit(1);
  return !error && !anteriores?.length;
}

/** Purchase pelo servidor, uma vez por pagamento, só na primeira compra e para quem aceitou a medição. */
async function medirCompra(p: Pagamento, email: string) {
  const quando = p.date_approved ? new Date(p.date_approved) : new Date();
  if (!META_DESTINOS.length || !dentroDaJanelaCapi(quando)) return;
  const id = String(p.id);
  const { data: pg } = await adm.from('pagamentos').select('*').eq('id', id).maybeSingle();
  if (!pg || pg.capi_enviado_em) return;
  let origem = pg as Record<string, unknown>;
  if (origem.medicao_aceita == null) {
    // cobrança do cartão: a atribuição e o aceite ficam no cadastro
    const { data: cli } = await adm.from('clientes').select('*').eq('email', email).maybeSingle();
    if (cli) origem = cli as Record<string, unknown>;
  }
  if (origem.medicao_aceita !== true || !(await primeiraCompra(id))) return;
  const { data: reivindicado } = await adm.from('pagamentos')
    .update({ capi_enviado_em: new Date().toISOString() })
    .eq('id', id).is('capi_enviado_em', null).select('id').maybeSingle();
  if (!reivindicado) return;
  const enviado = await enviarPurchaseCapi({
    eventId: `purchase_app_${id}`,
    valor: Number(p.transaction_amount),
    quando,
    contentName: 'Assinatura JR Player',
    email,
    externalId: email,
    atribuicao: origem as Record<string, string | null>,
  });
  // Falhou: solta a marca para o próximo aviso tentar de novo.
  if (!enviado) await adm.from('pagamentos').update({ capi_enviado_em: null }).eq('id', id);
}

/** Comprou sem entrar: manda o código de acesso, uma vez só, quando o pagamento é aprovado. */
async function enviarCodigo(email: string) {
  const { data: vez } = await adm.from('clientes').update({ codigo_pendente: false }).eq('email', email).eq('codigo_pendente', true).select('email').maybeSingle();
  if (!vez) return;
  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/otp?redirect_to=${encodeURIComponent(APP + '/')}`, {
    method: 'POST',
    headers: { apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? SEGREDO, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, create_user: true }),
  }).catch(() => null);
  if (res?.ok) return;
  console.error('Código de acesso não enviado depois do pagamento', res?.status ?? 'sem resposta');
  await adm.from('clientes').update({ codigo_pendente: true }).eq('email', email); // a próxima conferência tenta de novo
}

/** Compra nova sem login: guarda os dados e devolve o e-mail, ou a resposta de erro para a tela. */
async function prepararVisitante(bruto: unknown): Promise<string | Response> {
  const c = lerComprador(bruto);
  if (typeof c === 'string') return erro('dados_invalidos', c);
  const { data: atual, error } = await adm.from('clientes').select('nome, whatsapp, valido_ate, ativo').eq('email', c.email).maybeSingle();
  if (error) throw error;
  if (atual?.ativo === false) return erro('conta_bloqueada', 'Não foi possível continuar com este e-mail. Fale com a gente no WhatsApp.', 403);
  if (atual && new Date(atual.valido_ate).getTime() > Date.now()) return jaTemAcesso();
  if (!atual) {
    const { error: e } = await adm.from('clientes').upsert({ email: c.email, nome: c.nome, whatsapp: c.whatsapp, valido_ate: new Date().toISOString(), origem: 'app' }, { onConflict: 'email', ignoreDuplicates: true });
    if (e) throw e;
    return c.email;
  }
  // Quem já foi cliente só troca o contato depois de entrar: aqui ninguém provou ser dono do e-mail.
  const { data: compras } = await adm.from('pagamentos').select('id').eq('email', c.email).eq('status', 'approved').limit(1);
  if (!compras?.length || !atual.nome || !atual.whatsapp) {
    const { error: e } = await adm.from('clientes').update({ nome: c.nome, whatsapp: c.whatsapp }).eq('email', c.email);
    if (e) throw e;
  }
  return c.email;
}
const jaTemAcesso = () => erro('ja_tem_acesso', 'Este e-mail já tem acesso. Entre com o código que enviamos para ele, sem pagar de novo.', 409);
const temAcesso = async (email: string) => {
  const { data } = await adm.from('clientes').select('valido_ate').eq('email', email).maybeSingle();
  return !!data && new Date(data.valido_ate).getTime() > Date.now();
};

/** Pagamento aprovado -> estende o acesso (uma vez só por pagamento). */
async function aplicar(p: Pagamento, assinatura?: string | null) {
  if (p.status === 'refunded' || p.status === 'charged_back') {
    // estornado ou contestado: tira o tempo que este pagamento somou, uma vez só
    const { error } = await adm.rpc('estornar_pagamento', { p_id: String(p.id) });
    if (error) throw error;
    return null;
  }
  if (p.status !== 'approved') return null;
  const tipo = p.payment_method_id === 'pix' ? 'pix' : 'cartao';
  const sub = assinatura ?? p.point_of_interaction?.transaction_data?.subscription_id ?? null;
  // Pix usa o e-mail como referência; a assinatura no cartão NÃO pode (o Mercado Pago
  // recusa dado pessoal em external_reference: 400 invalid_field_content). Nesse caso o
  // cliente é localizado pelo id da assinatura gravado na criação, ou pelo e-mail do pagador.
  // Só vale pagamento criado para o app: e-mail na referência (Pix) ou assinatura nossa.
  // A mesma conta do Mercado Pago recebe o link avulso ("link:<uuid>") e outras vendas,
  // que não podem liberar mês de assinatura pelo e-mail do pagador.
  const ref = (p.external_reference ?? '').toLowerCase();
  if (ref.startsWith('link:')) return null;
  if (p.currency_id && p.currency_id !== 'BRL') return null;
  let email = ref.includes('@') ? ref : '';
  if (email && !sub) {
    // Pix: o valor tem que ser o que foi cobrado na criação (ou o preço atual, se não houver registro).
    const { data: registro } = await adm.from('pagamentos').select('valor').eq('id', String(p.id)).maybeSingle();
    const esperado = Number(registro?.valor ?? await preco());
    if (!(esperado > 0) || Number(p.transaction_amount) + 0.001 < esperado) {
      console.error('Pagamento com valor abaixo do esperado, não aplicado', p.id);
      return null;
    }
  }
  if (!email && sub) {
    const { data: cli } = await adm.from('clientes').select('email').eq('assinatura_id', sub).maybeSingle();
    email = (cli?.email ?? '').toLowerCase();
  }
  if (!email && ref.startsWith('jr-assinatura-')) email = (p.payer?.email ?? '').toLowerCase();
  if (!email.includes('@')) return null;
  const { data, error } = await adm.rpc('aplicar_pagamento', { p_id: String(p.id), p_email: email, p_tipo: tipo, p_valor: p.transaction_amount, p_assinatura: sub });
  if (error) throw error;
  await Promise.all([
    medirCompra(p, email).catch((e) => console.error('CAPI assinatura falhou (acesso segue normal)', e)),
    enviarCodigo(email).catch(() => console.error('Código de acesso falhou (acesso segue normal)')),
  ]);
  return data as string;
}

/** Confere no Mercado Pago os pagamentos recentes deste e-mail (se algum aviso se perdeu). */
async function conferir(email: string): Promise<{ pagamentoId: string | null; valor: number | null }> {
  let ultimo: { pagamentoId: string | null; valor: number | null } = { pagamentoId: null, valor: null };
  let ultimoEm = 0;
  // Vale o aprovado mais recente: quem trocou o Pix pelo cartão não pode receber o id do Pix antigo.
  const anotar = (p: Pagamento) => {
    const em = new Date(p.date_approved!).getTime();
    if (em <= ultimoEm) return;
    ultimoEm = em;
    ultimo = { pagamentoId: String(p.id), valor: Number(p.transaction_amount) };
  };
  const r = await mp<{ results: Pagamento[] }>(
    `/v1/payments/search?external_reference=${encodeURIComponent(email)}&sort=date_created&criteria=desc&limit=10`,
  );
  const limite = Date.now() - 35 * 864e5;
  for (const p of r.results ?? []) {
    if (p.status === 'approved' && p.date_approved && new Date(p.date_approved).getTime() > limite) {
      await aplicar(p);
      anotar(p);
    }
  }
  // Cobranças da assinatura no cartão não carregam o e-mail na referência: conferir pela assinatura.
  const { data: cli } = await adm.from('clientes').select('assinatura_id').eq('email', email).maybeSingle();
  if (cli?.assinatura_id) {
    const a = await mp<{ results: { id: number; payment?: { id: number } }[] }>(
      `/authorized_payments/search?preapproval_id=${encodeURIComponent(cli.assinatura_id)}&limit=10`,
    ).catch(() => ({ results: [] }));
    for (const cobranca of a.results ?? []) {
      if (!cobranca.payment?.id) continue;
      const p = await mp<Pagamento>(`/v1/payments/${cobranca.payment.id}`).catch(() => null);
      if (p?.status === 'approved' && p.date_approved && new Date(p.date_approved).getTime() > limite) {
        await aplicar(p, cli.assinatura_id);
        anotar(p);
      }
    }
  }
  return ultimo;
}

async function tratarAviso(req: Request, url: URL) {
  const corpo = await req.json().catch(() => ({}));
  const tipo = String(corpo.type ?? corpo.topic ?? url.searchParams.get('type') ?? url.searchParams.get('topic') ?? '');
  const id = String(corpo.data?.id ?? url.searchParams.get('data.id') ?? url.searchParams.get('id') ?? '');
  if (!id) return json({ ok: true });
  if (tipo === 'payment') {
    await aplicar(await mp<Pagamento>(`/v1/payments/${id}`));
  } else if (tipo === 'subscription_authorized_payment') {
    const a = await mp<{ preapproval_id: string; payment?: { id: number } }>(`/authorized_payments/${id}`);
    if (a.payment?.id) await aplicar(await mp<Pagamento>(`/v1/payments/${a.payment.id}`), a.preapproval_id);
  } else if (tipo === 'subscription_preapproval') {
    const s = await mp<{ id: string; status: string; external_reference?: string }>(`/preapproval/${id}`);
    const { data: atualizados } = await adm
      .from('clientes')
      .update({ assinatura_status: s.status })
      .eq('assinatura_id', s.id)
      .select('email');
    if (!atualizados?.length && s.external_reference?.includes('@')) {
      await adm.from('clientes').update({ assinatura_id: s.id, assinatura_status: s.status }).eq('email', s.external_reference.toLowerCase());
    }
  }
  return json({ ok: true });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const url = new URL(req.url);
  try {
    if (!TOKEN) return erro('nao_configurado', 'Pagamentos ainda não configurados.', 503);
    if (url.searchParams.has('aviso')) return await tratarAviso(req, url);

    const corpo = await req.json().catch(() => ({}));
    const acao = String(corpo.acao ?? '');
    const valor = await preco();

    if (acao === 'planos') return json({ preco: valor, diasTeste: 0 });

    const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
    const { data: u } = await adm.auth.getUser(token);
    let email = u?.user?.email?.toLowerCase() ?? '';
    const visitante = !email;
    if (visitante) {
      // acompanhar a própria cobrança, provada pela chave que recebeu ao gerar
      if (acao === 'status' && (await chaveConfere(SEGREDO, String(corpo.id ?? ''), corpo.chave))) {
        const p = await mp<Pagamento>(`/v1/payments/${encodeURIComponent(String(corpo.id))}`);
        await aplicar(p);
        return json({ status: p.status, primeira: p.status === 'approved' && (await primeiraCompra(String(p.id))) });
      }
      if (acao === 'estado' && (await chaveConfere(SEGREDO, String(corpo.assinatura ?? ''), corpo.chave))) {
        const { data: cli } = await adm.from('clientes').select('email').eq('assinatura_id', String(corpo.assinatura)).maybeSingle();
        if (!cli) return json({ liberado: false });
        const ultimo = await conferir(cli.email);
        const liberado = !!ultimo.pagamentoId && (await temAcesso(cli.email));
        return json({ liberado, pagamentoId: ultimo.pagamentoId, valor: ultimo.valor, primeira: liberado && (await primeiraCompra(ultimo.pagamentoId!)) });
      }
      if (!['dados', 'pix', 'cartao'].includes(acao) || !corpo.comprador) return erro('sem_login', 'Entre com seu e-mail.', 401);
      if (!(valor > 0)) return erro('sem_preco', 'Assinatura indisponível no momento.', 503);
      const r = await prepararVisitante(corpo.comprador);
      if (typeof r !== 'string') return r;
      email = r;
      if (acao === 'dados') return json({ ok: true });
      const { count } = await adm.from('pagamentos').select('id', { count: 'exact', head: true }).eq('email', email).eq('status', 'pending').gt('criado_em', new Date(Date.now() - 3600_000).toISOString());
      if ((count ?? 0) >= 6) return erro('muitas_tentativas', 'Muitas tentativas com este e-mail. Espere um pouco ou fale com a gente no WhatsApp.', 429);
      // pagou antes e o aviso se perdeu? Libera em vez de cobrar de novo.
      await conferir(email);
      if (await temAcesso(email)) return jaTemAcesso();
    }
    if (!(valor > 0)) return erro('sem_preco', 'Assinatura indisponível no momento.', 503);
    await adm.from('clientes').upsert({ email, valido_ate: new Date().toISOString(), origem: 'app' }, { onConflict: 'email', ignoreDuplicates: true });

    // Versão antiga do app, guardada no aparelho, não pede o contato: sem ele a venda não chega ao CRM.
    if (acao === 'pix' || acao === 'cartao') {
      const { data: contato } = await adm.from('clientes').select('nome, whatsapp').eq('email', email).maybeSingle();
      if (!contato?.nome || !contato.whatsapp) {
        return erro('sem_contato', 'O app foi atualizado. Recarregue a página, ou feche e abra o app, para informar seu nome e WhatsApp.', 409);
      }
      // quem já entrou não precisa de código
      const { error: e } = await adm.from('clientes').update({ codigo_pendente: visitante }).eq('email', email);
      if (e) throw e;
    }

    if (acao === 'pix') {
      const expira = new Date(Date.now() + 30 * 60_000);
      const p = await mp<Pagamento>('/v1/payments', {
        method: 'POST',
        headers: { 'X-Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({
          transaction_amount: valor,
          description: 'JR Player - 1 mês de acesso',
          payment_method_id: 'pix',
          payer: { email },
          external_reference: email,
          notification_url: `${AQUI}?aviso=1`,
          date_of_expiration: expira.toISOString().replace('Z', '+00:00'),
        }),
      });
      await adm.from('pagamentos').upsert({ id: String(p.id), email, tipo: 'pix', status: p.status, valor, ...atribuicaoLimpa(corpo.atribuicao), medicao_aceita: medicaoAceita(corpo.atribuicao) });
      const t = p.point_of_interaction?.transaction_data;
      return json({ id: String(p.id), ...(visitante ? { chave: await chaveDaCompra(SEGREDO, String(p.id)) } : {}), copiaECola: t?.qr_code, qrBase64: t?.qr_code_base64, expira: expira.toISOString(), valor });
    }

    if (acao === 'status') {
      const p = await mp<Pagamento>(`/v1/payments/${encodeURIComponent(String(corpo.id))}`);
      if ((p.external_reference ?? '').toLowerCase() !== email) return erro('nao_e_seu', 'Pagamento não encontrado.', 404);
      const ate = await aplicar(p);
      return json({ status: p.status, acessoAte: ate, primeira: p.status === 'approved' && (await primeiraCompra(String(p.id))) });
    }

    if (acao === 'cartao') {
      // já tem assinatura ativa? não cria outra (cobrança dobrada): confere no Mercado Pago
      const { data: atual } = await adm.from('clientes').select('assinatura_id').eq('email', email).maybeSingle();
      if (atual?.assinatura_id) {
        const existente = await mp<{ status: string }>(`/preapproval/${atual.assinatura_id}`).catch(() => null);
        if (existente) {
          await adm.from('clientes').update({ assinatura_status: existente.status }).eq('email', email);
          if (existente.status === 'authorized') {
            return erro('ja_assinante', 'Você já tem uma assinatura ativa no cartão. Se o acesso não liberou, toque em conferir ou fale no WhatsApp.', 409);
          }
        }
      }
      const s = await mp<{ id: string; init_point: string }>('/preapproval', {
        method: 'POST',
        body: JSON.stringify({
          reason: 'JR Player - assinatura mensal',
          // Nunca o e-mail aqui: dado pessoal em external_reference é recusado pelo
          // Mercado Pago (400 invalid_field_content). O vínculo é o assinatura_id no banco.
          external_reference: `jr-assinatura-${crypto.randomUUID()}`,
          payer_email: email,
          back_url: `${APP}/?assinatura=1`,
          notification_url: `${AQUI}?aviso=1`,
          status: 'pending',
          auto_recurring: { frequency: 1, frequency_type: 'months', transaction_amount: valor, currency_id: 'BRL' },
        }),
      });
      await adm.from('clientes').update({ assinatura_id: s.id, assinatura_status: 'pending', ...atribuicaoLimpa(corpo.atribuicao), medicao_aceita: medicaoAceita(corpo.atribuicao) }).eq('email', email);
      return json({ link: s.init_point, ...(visitante ? { assinatura: s.id, chave: await chaveDaCompra(SEGREDO, s.id) } : {}) });
    }

    if (acao === 'cancelar') {
      const { data: cli } = await adm.from('clientes').select('assinatura_id').eq('email', email).maybeSingle();
      if (!cli?.assinatura_id) return erro('sem_assinatura', 'Você não tem assinatura no cartão.');
      await mp(`/preapproval/${cli.assinatura_id}`, { method: 'PUT', body: JSON.stringify({ status: 'cancelled' }) });
      await adm.from('clientes').update({ assinatura_status: 'cancelled' }).eq('email', email);
      return json({ ok: true });
    }

    if (acao === 'conferir') {
      const ultimo = await conferir(email);
      const { data: cli } = await adm.from('clientes').select('valido_ate, assinatura_status').eq('email', email).maybeSingle();
      return json({ validoAte: cli?.valido_ate, assinatura: cli?.assinatura_status ?? null, pagamentoId: ultimo.pagamentoId, valor: ultimo.valor, primeira: !!ultimo.pagamentoId && (await primeiraCompra(ultimo.pagamentoId)) });
    }

    return erro('acao_invalida', 'Ação inválida.');
  } catch (e) {
    console.error(e);
    return erro('falha', 'Falha no pagamento. Tente de novo em instantes.', 500);
  }
});
