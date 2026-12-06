// Pagamentos do JR Player (Mercado Pago). Mensalidade recorrente:
//   cartão -> assinatura (preapproval): o Mercado Pago cobra sozinho todo mês
//   pix    -> 1 mês por pagamento (o app lembra antes de vencer)
// Ações do app (POST JSON, com login): planos | pix | status | cartao | cancelar | conferir
// Avisos do Mercado Pago (webhook): POST ?aviso=1  — nunca confia no aviso: busca o pagamento na API.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};
const MP = 'https://api.mercadopago.com';
const TOKEN = Deno.env.get('MP_ACCESS_TOKEN') ?? '';
const APP = Deno.env.get('APP_URL') ?? 'https://pendrive.prismacreative.com.br';
const AQUI = `${Deno.env.get('SUPABASE_URL')}/functions/v1/pagamento`;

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
const preco = async () => Number(await config('preco_mensal', '0'));

interface Pagamento {
  id: number;
  status: string;
  transaction_amount: number;
  payment_type_id?: string;
  payment_method_id?: string;
  external_reference?: string;
  date_approved?: string;
  metadata?: Record<string, unknown>;
  point_of_interaction?: { transaction_data?: { qr_code?: string; qr_code_base64?: string; ticket_url?: string; subscription_id?: string } };
}

/** Pagamento aprovado -> estende o acesso (uma vez só por pagamento). */
async function aplicar(p: Pagamento, assinatura?: string | null) {
  const email = (p.external_reference ?? '').toLowerCase();
  if (p.status !== 'approved' || !email.includes('@')) return null;
  const tipo = p.payment_method_id === 'pix' ? 'pix' : 'cartao';
  const sub = assinatura ?? p.point_of_interaction?.transaction_data?.subscription_id ?? null;
  const { data, error } = await adm.rpc('aplicar_pagamento', { p_id: String(p.id), p_email: email, p_tipo: tipo, p_valor: p.transaction_amount, p_assinatura: sub });
  if (error) throw error;
  return data as string;
}

/** Confere no Mercado Pago os pagamentos recentes deste e-mail (se algum aviso se perdeu). */
async function conferir(email: string) {
  const r = await mp<{ results: Pagamento[] }>(
    `/v1/payments/search?external_reference=${encodeURIComponent(email)}&sort=date_created&criteria=desc&limit=10`,
  );
  const limite = Date.now() - 35 * 864e5;
  for (const p of r.results ?? []) {
    if (p.status === 'approved' && p.date_approved && new Date(p.date_approved).getTime() > limite) await aplicar(p);
  }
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
    if (s.external_reference) {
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

    if (acao === 'planos') return json({ preco: valor, diasTeste: Number(await config('dias_teste', '0')) });

    const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
    const { data: u } = await adm.auth.getUser(token);
    const email = u?.user?.email?.toLowerCase();
    if (!email) return erro('sem_login', 'Entre com seu e-mail.', 401);
    if (!(valor > 0)) return erro('sem_preco', 'Assinatura indisponível no momento.', 503);
    await adm.from('clientes').upsert({ email, valido_ate: new Date().toISOString(), origem: 'app' }, { onConflict: 'email', ignoreDuplicates: true });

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
      await adm.from('pagamentos').upsert({ id: String(p.id), email, tipo: 'pix', status: p.status, valor });
      const t = p.point_of_interaction?.transaction_data;
      return json({ id: String(p.id), copiaECola: t?.qr_code, qrBase64: t?.qr_code_base64, expira: expira.toISOString(), valor });
    }

    if (acao === 'status') {
      const p = await mp<Pagamento>(`/v1/payments/${encodeURIComponent(String(corpo.id))}`);
      if ((p.external_reference ?? '').toLowerCase() !== email) return erro('nao_e_seu', 'Pagamento não encontrado.', 404);
      const ate = await aplicar(p);
      return json({ status: p.status, acessoAte: ate });
    }

    if (acao === 'cartao') {
      const s = await mp<{ id: string; init_point: string }>('/preapproval', {
        method: 'POST',
        body: JSON.stringify({
          reason: 'JR Player - assinatura mensal',
          external_reference: email,
          payer_email: email,
          back_url: `${APP}/?assinatura=1`,
          status: 'pending',
          auto_recurring: { frequency: 1, frequency_type: 'months', transaction_amount: valor, currency_id: 'BRL' },
        }),
      });
      await adm.from('clientes').update({ assinatura_id: s.id, assinatura_status: 'pending' }).eq('email', email);
      return json({ link: s.init_point });
    }

    if (acao === 'cancelar') {
      const { data: cli } = await adm.from('clientes').select('assinatura_id').eq('email', email).maybeSingle();
      if (!cli?.assinatura_id) return erro('sem_assinatura', 'Você não tem assinatura no cartão.');
      await mp(`/preapproval/${cli.assinatura_id}`, { method: 'PUT', body: JSON.stringify({ status: 'cancelled' }) });
      await adm.from('clientes').update({ assinatura_status: 'cancelled' }).eq('email', email);
      return json({ ok: true });
    }

    if (acao === 'conferir') {
      await conferir(email);
      const { data: cli } = await adm.from('clientes').select('valido_ate, assinatura_status').eq('email', email).maybeSingle();
      return json({ validoAte: cli?.valido_ate, assinatura: cli?.assinatura_status ?? null });
    }

    return erro('acao_invalida', 'Ação inválida.');
  } catch (e) {
    console.error(e);
    return erro('falha', 'Falha no pagamento. Tente de novo em instantes.', 500);
  }
});
