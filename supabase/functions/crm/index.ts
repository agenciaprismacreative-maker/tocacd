// Envia ao CRM as vendas pagas que estão na fila (public.crm_vendas), uma vez por pagamento.
// Não aceita dados de fora: quem chama só pede para olhar a fila. O endereço fica no secret CRM_WEBHOOK_URL.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corpoDaVenda, type Venda } from './venda.ts';

const URL_CRM = Deno.env.get('CRM_WEBHOOK_URL') ?? '';
const MAX_TENTATIVAS = 12;
const adm = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'Content-Type': 'application/json' } });

async function enviar(v: Venda) {
  let falha = '';
  try {
    const r = await fetch(URL_CRM, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': v.id },
      body: JSON.stringify(corpoDaVenda(v)),
      signal: AbortSignal.timeout(20_000),
    });
    if (!r.ok) falha = `CRM respondeu ${r.status}`;
    await r.body?.cancel();
  } catch (e) {
    // só o tipo do erro: a mensagem completa pode trazer o endereço secreto
    falha = e instanceof Error ? e.name : 'falha de rede';
  }
  const espera = Math.min(2 ** v.tentativas, 360) * 60_000;
  const { error } = await adm.from('crm_vendas').update(
    falha
      ? { status: v.tentativas >= MAX_TENTATIVAS ? 'falhou' : 'pendente', ultimo_erro: falha, proxima_em: new Date(Date.now() + espera).toISOString() }
      : { status: 'enviado', enviado_em: new Date().toISOString(), ultimo_erro: null },
  ).eq('id', v.id);
  if (falha) console.error('Venda não enviada ao CRM', v.id, falha);
  if (error) console.error('Fila do CRM não atualizada', v.id, error.message);
  return !falha;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ erro: 'metodo' }, 405);
  if (!URL_CRM) return json({ erro: 'nao_configurado' }, 503);
  const { data, error } = await adm.rpc('pegar_vendas_crm');
  if (error) {
    console.error('Fila do CRM indisponível', error.message);
    return json({ erro: 'fila' }, 500);
  }
  const r = await Promise.all(((data ?? []) as Venda[]).map(enviar));
  return json({ ok: true, enviadas: r.filter(Boolean).length, falhas: r.filter((x) => !x).length });
});
