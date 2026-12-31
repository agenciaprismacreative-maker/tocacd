// Envia ao CRM quem preencheu os dados e não pagou (public.crm_abandonos), uma vez por pessoa a cada 30 dias.
// Não aceita dados de fora: quem chama só pede para olhar a fila. O endereço fica no secret CRM_ABANDONO_URL.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corpoDoAbandono, esperaMs, MAX_TENTATIVAS, situacao, type Abandono } from './abandono.ts';

const URL_CRM = Deno.env.get('CRM_ABANDONO_URL') ?? '';
const TOKEN = Deno.env.get('MP_ACCESS_TOKEN') ?? '';
const adm = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'Content-Type': 'application/json' } });

async function statusMp(caminho: string) {
  const r = await fetch(`https://api.mercadopago.com${caminho}`, { headers: { Authorization: `Bearer ${TOKEN}` }, signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`Mercado Pago ${r.status} em ${caminho.split('/').slice(0, -1).join('/')}`);
  return String((await r.json()).status ?? '');
}

async function tratar(a: Abandono) {
  let mudanca: Record<string, unknown>;
  try {
    // Sem a confirmação do Mercado Pago não envia: melhor perder um lembrete que cobrar quem pagou.
    const pagamentos = await Promise.all((a.mp_pagamentos ?? []).map((id) => statusMp(`/v1/payments/${encodeURIComponent(id)}`)));
    // 403 ou 404: assinatura começada na conta anterior do Mercado Pago e nunca paga (nenhuma estava ativa na troca).
    const assinatura = a.assinatura_id
      ? await statusMp(`/preapproval/${encodeURIComponent(a.assinatura_id)}`).catch((e) => { if (/Mercado Pago 40[34]/.test(String(e))) return null; throw e; })
      : null;
    const s = situacao(pagamentos, assinatura);
    if (s === 'pago') {
      console.error('Compra paga no Mercado Pago sem confirmação no banco', a.id);
      mudanca = { status: 'pago' };
    } else {
      if (s === 'aberto') throw new Error('pagamento ainda em aberto');
      const r = await fetch(URL_CRM, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': a.id },
        body: JSON.stringify(corpoDoAbandono(a)),
        signal: AbortSignal.timeout(30_000),
      }).catch((e) => { throw new Error(`CRM: ${e instanceof Error ? e.name : 'falha de rede'}`); }); // a mensagem completa pode trazer o endereço secreto
      if (!r.ok) throw new Error(`CRM respondeu ${r.status}`);
      const corpo = await r.json().catch(() => null);
      if (!['gravado', 'repetido', 'ignorado'].includes(corpo?.resultado)) throw new Error('CRM respondeu sem resultado');
      mudanca = { status: 'enviado', resultado: corpo.resultado, enviado_em: new Date().toISOString(), ultimo_erro: null };
    }
  } catch (e) {
    const falha = e instanceof Error ? e.message.slice(0, 120) : 'falha';
    console.error('Compra não concluída não enviada ao CRM', a.id, falha);
    mudanca = { status: a.tentativas >= MAX_TENTATIVAS ? 'falhou' : 'pendente', ultimo_erro: falha, proxima_em: new Date(Date.now() + esperaMs(a.tentativas)).toISOString() };
  }
  const { error } = await adm.from('crm_abandonos').update(mudanca).eq('id', a.id);
  if (error) console.error('Fila de compras não concluídas não atualizada', a.id, error.message);
  return mudanca.status;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ erro: 'metodo' }, 405);
  if (!URL_CRM || !TOKEN) return json({ erro: 'nao_configurado' }, 503);
  const { data, error } = await adm.rpc('pegar_abandonos_crm');
  if (error) {
    console.error('Fila de compras não concluídas indisponível', error.message);
    return json({ erro: 'fila' }, 500);
  }
  const r = await Promise.all(((data ?? []) as Abandono[]).map(tratar));
  return json({ ok: true, tratados: r.length });
});
