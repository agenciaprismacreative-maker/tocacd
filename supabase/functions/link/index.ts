// Atualização via link (R$11,90/edição): Mercado Pago Pix + download controlado.
// Separada da função `pagamento` (assinatura): external_reference "link:<uuid>"
// nunca é e-mail, então o fluxo da assinatura ignora estes pagamentos.
// Ações públicas (POST JSON): criar | estado | baixar
// Ações restritas (login de admin): pedidos | enviado
// Webhook do Mercado Pago: POST ?aviso=1, nunca confia no aviso: busca o pagamento na API.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { arquivoAbre, assinarVarias, type R2Cred } from './presign.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};
const MP = 'https://api.mercadopago.com';
const TOKEN = Deno.env.get('MP_ACCESS_TOKEN') ?? '';
const APP = Deno.env.get('APP_URL') ?? 'https://pendrive.prismacreative.com.br';
const AQUI = `${Deno.env.get('SUPABASE_URL')}/functions/v1/link`;
const SEGREDO_TOKEN = Deno.env.get('LINK_TOKEN_SECRET') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const WEBHOOK_SECRET = Deno.env.get('MP_WEBHOOK_SECRET') ?? '';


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

const adm = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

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

// Token pessoal do pedido: derivado por HMAC, nunca guardado no banco.
const enc = new TextEncoder();
async function tokenDoPedido(id: string) {
  const k = await crypto.subtle.importKey('raw', enc.encode(SEGREDO_TOKEN), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(`link:${id}`)));
  return btoa(String.fromCharCode(...sig.slice(0, 24))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function tokenConfere(id: string, token: string) {
  const esperado = await tokenDoPedido(id);
  if (token.length !== esperado.length) return false;
  let dif = 0;
  for (let i = 0; i < token.length; i++) dif |= token.charCodeAt(i) ^ esperado.charCodeAt(i);
  return dif === 0;
}

interface Pagamento {
  id: number;
  status: string;
  transaction_amount: number;
  currency_id?: string;
  payment_method_id?: string;
  external_reference?: string;
  date_approved?: string;
  point_of_interaction?: { transaction_data?: { qr_code?: string; qr_code_base64?: string; ticket_url?: string } };
}

interface Pedido {
  id: string;
  edicao: string;
  valor: number;
  nome: string | null;
  whatsapp: string;
  email: string | null;
  mp_payment_id: string | null;
  status: string;
  criado_em: string;
  pago_em: string | null;
  expira_download_em: string | null;
  capi_enviado_em?: string | null;
  [chave: string]: unknown;
}

const buscarPedido = async (id: string) =>
  (await adm.from('pedidos_link').select('*').eq('id', id).maybeSingle()).data as Pedido | null;

/** Purchase pelo servidor, uma vez por pedido, só para quem aceitou a medição. */
async function medirCompra(pedido: Pedido, quando: Date) {
  if (!META_DESTINOS.length || pedido.medicao_aceita !== true || !dentroDaJanelaCapi(quando)) return;
  const { data: reivindicado } = await adm.from('pedidos_link')
    .update({ capi_enviado_em: new Date().toISOString() })
    .eq('id', pedido.id).is('capi_enviado_em', null).select('id').maybeSingle();
  if (!reivindicado) return;
  const enviado = await enviarPurchaseCapi({
    eventId: `purchase_link_${pedido.id}`,
    valor: Number(pedido.valor),
    quando,
    contentName: 'Atualização via link',
    email: pedido.email,
    telefone: pedido.whatsapp,
    externalId: pedido.id,
    atribuicao: pedido as Record<string, string | null>,
  });
  // Falhou: solta a marca para o próximo aviso tentar de novo.
  if (!enviado) await adm.from('pedidos_link').update({ capi_enviado_em: null }).eq('id', pedido.id);
}

/** Pagamento aprovado e conferido -> marca pago uma vez só, abre janela de 7 dias. */
async function aplicarPagamento(p: Pagamento) {
  const ref = p.external_reference ?? '';
  if (!ref.startsWith('link:')) return null;
  const pedido = await buscarPedido(ref.slice(5));
  if (!pedido) return null;
  if (p.status === 'approved') {
    if (Math.abs(Number(p.transaction_amount) - Number(pedido.valor)) > 0.001) return null;
    if (p.currency_id && p.currency_id !== 'BRL') return null;
    if (pedido.status !== 'pago') {
      const pagoEm = p.date_approved ? new Date(p.date_approved) : new Date();
      await adm.from('pedidos_link').update({
        status: 'pago',
        mp_payment_id: String(p.id),
        pago_em: pagoEm.toISOString(),
        expira_download_em: new Date(pagoEm.getTime() + 7 * 864e5).toISOString(),
      }).eq('id', pedido.id).neq('status', 'pago');
    }
    await medirCompra(pedido, p.date_approved ? new Date(p.date_approved) : new Date())
      .catch((e) => console.error('CAPI link falhou (compra segue normal)', e));
  } else if (['cancelled', 'rejected'].includes(p.status) && pedido.status === 'pendente') {
    await adm.from('pedidos_link').update({ status: 'cancelado', mp_payment_id: String(p.id) }).eq('id', pedido.id);
  } else if (p.status === 'refunded' && pedido.status === 'pago') {
    await adm.from('pedidos_link').update({ status: 'estornado' }).eq('id', pedido.id);
  }
  return buscarPedido(pedido.id);
}

/** Se o webhook atrasar, a consulta de estado confere direto no Mercado Pago. */
async function conferirPedido(pedido: Pedido) {
  if (pedido.status === 'pago' || !pedido.mp_payment_id) return pedido;
  try {
    const p = await mp<Pagamento>(`/v1/payments/${encodeURIComponent(pedido.mp_payment_id)}`);
    return (await aplicarPagamento(p)) ?? pedido;
  } catch {
    return pedido;
  }
}

async function assinaturaWebhookOk(req: Request, id: string) {
  if (!WEBHOOK_SECRET) return true; // sem secret configurado: vale a conferência na API
  const assinatura = req.headers.get('x-signature') ?? '';
  const requestId = req.headers.get('x-request-id') ?? '';
  const partes = Object.fromEntries(assinatura.split(',').map((s) => s.trim().split('=')));
  if (!partes.ts || !partes.v1) return false;
  const manifesto = `id:${id.toLowerCase()};request-id:${requestId};ts:${partes.ts};`;
  const k = await crypto.subtle.importKey('raw', enc.encode(WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = [...new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(manifesto)))]
    .map((x) => x.toString(16).padStart(2, '0')).join('');
  return sig === partes.v1;
}

async function tratarAviso(req: Request, url: URL) {
  const corpo = await req.json().catch(() => ({}));
  const tipo = String(corpo.type ?? corpo.topic ?? url.searchParams.get('type') ?? url.searchParams.get('topic') ?? '');
  const id = String(corpo.data?.id ?? url.searchParams.get('data.id') ?? url.searchParams.get('id') ?? '');
  if (!id || tipo !== 'payment') return json({ ok: true });
  if (!(await assinaturaWebhookOk(req, id))) return erro('assinatura_invalida', 'Assinatura inválida.', 401);
  await aplicarPagamento(await mp<Pagamento>(`/v1/payments/${encodeURIComponent(id)}`));
  return json({ ok: true });
}

const ipDe = (req: Request) =>
  (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || req.headers.get('cf-connecting-ip') || null;

/** Mesmo WhatsApp com ou sem o 55 do Brasil. */
function variantesWhatsapp(whatsapp: string) {
  const variantes = new Set([whatsapp]);
  if (whatsapp.startsWith('55') && whatsapp.length >= 12) variantes.add(whatsapp.slice(2));
  if (whatsapp.length === 10 || whatsapp.length === 11) variantes.add(`55${whatsapp}`);
  return [...variantes];
}

/**
 * Antes de cobrar: procura acesso já pago desta atualização para o mesmo
 * WhatsApp e/ou e-mail, ainda dentro dos 7 dias. Pedidos pendentes recentes
 * também são conferidos no Mercado Pago, para o caso de o webhook atrasar.
 */
async function acessoExistente(edicao: string, whatsapp: string, email: string) {
  const consultas = [
    adm.from('pedidos_link').select('*')
      .eq('edicao', edicao)
      .in('whatsapp', variantesWhatsapp(whatsapp))
      .in('status', ['pago', 'pendente'])
      .order('criado_em', { ascending: false })
      .limit(10),
  ];
  if (email) {
    consultas.push(
      adm.from('pedidos_link').select('*')
        .eq('edicao', edicao)
        .ilike('email', email)
        .in('status', ['pago', 'pendente'])
        .order('criado_em', { ascending: false })
        .limit(10),
    );
  }
  const resultados = await Promise.all(consultas);
  const porId = new Map<string, Pedido>();
  for (const r of resultados) {
    if (r.error) throw r.error;
    for (const p of (r.data ?? []) as Pedido[]) porId.set(p.id, p);
  }
  const candidatos = [...porId.values()].sort((a, b) =>
    new Date(b.criado_em).getTime() - new Date(a.criado_em).getTime()
  );
  for (let pedido of candidatos) {
    if (pedido.status === 'pendente') pedido = await conferirPedido(pedido);
    if (
      pedido.status === 'pago' &&
      pedido.expira_download_em &&
      new Date(pedido.expira_download_em).getTime() > Date.now()
    ) return pedido;
  }
  return null;
}

/** Consulta "já pagou?" por telefone: liberado, vencido ou não localizado. */
async function consultarTelefone(edicao: string, whatsapp: string) {
  const { data, error } = await adm.from('pedidos_link').select('*')
    .eq('edicao', edicao)
    .in('whatsapp', variantesWhatsapp(whatsapp))
    .in('status', ['pago', 'pendente'])
    .order('criado_em', { ascending: false })
    .limit(10);
  if (error) throw error;
  let vencido: Pedido | null = null;
  for (let pedido of (data ?? []) as Pedido[]) {
    if (pedido.status === 'pendente') pedido = await conferirPedido(pedido);
    if (pedido.status !== 'pago') continue;
    if (pedido.expira_download_em && new Date(pedido.expira_download_em).getTime() > Date.now()) {
      return { situacao: 'liberado' as const, pedido };
    }
    vencido ??= pedido;
  }
  if (vencido) return { situacao: 'vencido' as const, pedido: vencido };
  return { situacao: 'nao_localizado' as const, pedido: null };
}

async function respostaAcessoExistente(pedido: Pedido) {
  const token = await tokenDoPedido(pedido.id);
  return json({
    jaLiberado: true,
    status: 'pago',
    mensagem: 'Você já tem essa atualização liberada. Não geramos uma nova cobrança.',
    pedido: pedido.id,
    token,
    expiraDownloadEm: pedido.expira_download_em,
    linkPessoal: `${APP}/atualizacao/?baixar=${pedido.id}.${token}`,
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const url = new URL(req.url);
  try {
    if (!TOKEN) return erro('nao_configurado', 'Pagamentos ainda não configurados.', 503);
    if (url.searchParams.has('aviso')) return await tratarAviso(req, url);

    const corpo = await req.json().catch(() => ({}));
    const acao = String(corpo.acao ?? '');

    if (acao === 'criar') {
      const nome = String(corpo.nome ?? '').trim().slice(0, 120);
      const whatsapp = String(corpo.whatsapp ?? '').replace(/\D/g, '');
      const email = String(corpo.email ?? '').trim().toLowerCase();
      if (whatsapp.length < 10 || whatsapp.length > 13) return erro('whatsapp_invalido', 'Informe um WhatsApp válido com DDD.');
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return erro('email_invalido', 'Informe um e-mail válido ou deixe em branco.');
      const valor = Number(await config('preco_link', '11.90'));
      const edicao = await config('link_edicao', 'dez26');
      const existente = await acessoExistente(edicao, whatsapp, email);
      if (existente) return await respostaAcessoExistente(existente);
      const { data: pedido, error } = await adm.from('pedidos_link')
        .insert({ edicao, valor, nome: nome || null, whatsapp, email: email || null, origem: String(corpo.origem ?? 'lp').slice(0, 60), ...atribuicaoLimpa(corpo.atribuicao), medicao_aceita: medicaoAceita(corpo.atribuicao) })
        .select('*').single();
      if (error) throw error;
      const expira = new Date(Date.now() + 30 * 60_000);
      const p = await mp<Pagamento>('/v1/payments', {
        method: 'POST',
        headers: { 'X-Idempotency-Key': `link-${pedido.id}` },
        body: JSON.stringify({
          transaction_amount: valor,
          description: `JR Player - atualização ${edicao} via link`,
          payment_method_id: 'pix',
          payer: { email: email || `cliente+${pedido.id}@prismacreative.com.br`, first_name: nome || undefined },
          external_reference: `link:${pedido.id}`,
          notification_url: `${AQUI}?aviso=1`,
          date_of_expiration: expira.toISOString().replace('Z', '+00:00'),
        }),
      });
      await adm.from('pedidos_link').update({ mp_payment_id: String(p.id) }).eq('id', pedido.id);
      const t = p.point_of_interaction?.transaction_data;
      return json({
        pedido: pedido.id,
        token: await tokenDoPedido(pedido.id),
        valor,
        copiaECola: t?.qr_code,
        qrBase64: t?.qr_code_base64,
        expira: expira.toISOString(),
      });
    }

    if (acao === 'consultar') {
      const whatsapp = String(corpo.whatsapp ?? '').replace(/\D/g, '');
      if (whatsapp.length < 10 || whatsapp.length > 13) return erro('whatsapp_invalido', 'Informe seu WhatsApp válido com DDD.');
      const edicao = await config('link_edicao', 'dez26');
      const r = await consultarTelefone(edicao, whatsapp);
      if (r.situacao === 'liberado' && r.pedido) return await respostaAcessoExistente(r.pedido);
      if (r.situacao === 'vencido') {
        return json({
          jaLiberado: false,
          situacao: 'vencido',
          mensagem: 'Encontramos seu pagamento, mas o prazo de 7 dias para baixar já terminou. Gere um novo pagamento para liberar de novo.',
          expiraDownloadEm: r.pedido?.expira_download_em ?? null,
        });
      }
      return json({
        jaLiberado: false,
        situacao: 'nao_localizado',
        mensagem: 'Não localizamos pagamento para este telefone nesta atualização. Confira o número ou gere o pagamento.',
      });
    }

    if (acao === 'estado') {
      const id = String(corpo.pedido ?? '');
      let pedido = await buscarPedido(id);
      if (!pedido || !(await tokenConfere(id, String(corpo.token ?? '')))) return erro('nao_encontrado', 'Pedido não encontrado.', 404);
      pedido = await conferirPedido(pedido);
      if (pedido.status === 'pendente' && Date.now() - new Date(pedido.criado_em).getTime() > 31 * 60_000) {
        await adm.from('pedidos_link').update({ status: 'expirado' }).eq('id', id).eq('status', 'pendente');
        pedido = { ...pedido, status: 'expirado' };
      }
      return json({ status: pedido.status, pagoEm: pedido.pago_em, expiraDownloadEm: pedido.expira_download_em });
    }

    if (acao === 'baixar') {
      const id = String(corpo.pedido ?? '');
      const pedido = await buscarPedido(id);
      if (!pedido || !(await tokenConfere(id, String(corpo.token ?? '')))) return erro('nao_encontrado', 'Link inválido.', 404);
      if (pedido.status !== 'pago') return erro('nao_pago', 'Pagamento ainda não confirmado.', 403);
      if (!pedido.expira_download_em || new Date(pedido.expira_download_em).getTime() < Date.now()) {
        return erro('prazo_vencido', 'O prazo de 7 dias para baixar terminou. Fale com a gente no WhatsApp.', 403);
      }
      const objeto = await config(`link_objeto_${pedido.edicao}`, '');
      if (!objeto) return erro('arquivo_indisponivel', 'Arquivo em preparação. Fale com a gente no WhatsApp.', 503);
      const cred: R2Cred = {
        conta: Deno.env.get('R2_ACCOUNT_ID') ?? 'f9b54576b2d65b79c8a8d252400265f9',
        bucket: await config('link_bucket', 'jr-atualizacoes'),
        chave: Deno.env.get('R2_ACCESS_KEY_ID') ?? '',
        segredo: Deno.env.get('R2_SECRET_ACCESS_KEY') ?? '',
      };
      if (!cred.chave || !cred.segredo) return erro('arquivo_indisponivel', 'Download indisponível no momento.', 503);
      const dispositivo = String(corpo.dispositivo ?? '').trim().slice(0, 80);
      if (!dispositivo) return erro('sem_dispositivo', 'Não foi possível identificar este aparelho.');
      const { data: dispositivos } = await adm.from('pedidos_link_dispositivos').select('dispositivo_id').eq('pedido_id', id);
      const jaRegistrado = (dispositivos ?? []).some((d) => d.dispositivo_id === dispositivo);
      if (!jaRegistrado && (dispositivos ?? []).length >= 2) {
        return erro('limite_dispositivos', 'Este link já foi usado em 2 aparelhos. Fale com a gente no WhatsApp para liberar.', 403);
      }
      // Abre o arquivo antes de registrar o aparelho: falha nossa não gasta vaga do cliente.
      const [link] = await assinarVarias(cred, [objeto], 2 * 3600, new Date(), `JR-Atualizacao-${pedido.edicao}.zip`);
      const teste = await arquivoAbre(link);
      if (!teste.ok) {
        console.error('DOWNLOAD INDISPONIVEL', objeto, teste.status, teste.detalhe);
        return erro('arquivo_indisponivel', 'Seu pagamento está confirmado, mas o arquivo não abriu agora. Tente de novo em instantes ou fale com a gente no WhatsApp. Você não perde o prazo nem a vaga deste aparelho.', 503);
      }
      const agora = new Date().toISOString();
      await adm.from('pedidos_link_dispositivos').upsert(
        { pedido_id: id, dispositivo_id: dispositivo, nome: String(corpo.nomeAparelho ?? '').slice(0, 80) || null, ip: ipDe(req), user_agent: req.headers.get('user-agent'), ultimo_acesso: agora },
        { onConflict: 'pedido_id,dispositivo_id' },
      );
      await adm.from('pedidos_link_downloads').insert({ pedido_id: id, dispositivo_id: dispositivo, ip: ipDe(req) });
      return json({ link, expiraDownloadEm: pedido.expira_download_em, dispositivosUsados: jaRegistrado ? (dispositivos ?? []).length : (dispositivos ?? []).length + 1 });
    }

    if (acao === 'pedidos' || acao === 'enviado') {
      const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
      const { data: u } = await adm.auth.getUser(token);
      const email = u?.user?.email?.toLowerCase();
      if (!email) return erro('sem_login', 'Entre com seu e-mail.', 401);
      const { data: admin } = await adm.from('admins').select('email').eq('email', email).maybeSingle();
      if (!admin) return erro('sem_permissao', 'Acesso restrito.', 403);

      if (acao === 'enviado') {
        const { error } = await adm.from('pedidos_link')
          .update({ link_enviado_em: new Date().toISOString() }).eq('id', String(corpo.pedido ?? '')).eq('status', 'pago');
        if (error) throw error;
        return json({ ok: true });
      }

      const { data, error } = await adm.from('pedidos_link').select('*')
        .eq('status', 'pago').order('pago_em', { ascending: false }).limit(50);
      if (error) throw error;
      const pedidos = await Promise.all(((data ?? []) as Pedido[]).map(async (p) => {
        const linkPessoal = `${APP}/atualizacao/?baixar=${p.id}.${await tokenDoPedido(p.id)}`;
        const w = p.whatsapp.length <= 11 ? `55${p.whatsapp}` : p.whatsapp;
        return {
          id: p.id, nome: p.nome, whatsapp: w, pagoEm: p.pago_em,
          expiraEm: p.expira_download_em, enviadoEm: p.link_enviado_em ?? null,
          texto: `Fala meu brother! Pagamento aprovado ✅\n\nSua atualização do JR Player está liberada. Você tem 7 dias para baixar, em até 2 aparelhos.\n\nSeu link pessoal: ${linkPessoal}\n\nBaixou, é só passar as pastas pro pendrive. Qualquer dúvida chama aqui!`,
        };
      }));
      return json({ pedidos });
    }

    return erro('acao_invalida', 'Ação inválida.');
  } catch (e) {
    console.error(e);
    return erro('falha', 'Falha no pagamento. Tente de novo em instantes.', 500);
  }
});
