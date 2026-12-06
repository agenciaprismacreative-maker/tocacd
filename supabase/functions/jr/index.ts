// Servidor do JR Player: confere a conta e o aparelho, entrega o acervo e assina os links das músicas.
// Ações (POST JSON { acao, ... }):
//   entrar  { aparelho, nome }   -> registra o aparelho (máx. por conta) e devolve validade + licença offline
//   acervo  { aparelho, desde? } -> manifest da atualização atual (ou { igual: true }) + capas assinadas
//   assinar { aparelho, chaves } -> links assinados das músicas (limite diário por conta)
//   sair    { aparelho }         -> libera a vaga deste aparelho
import { createClient } from 'npm:@supabase/supabase-js@2';
import { assinarVarias, type R2Cred } from './presign.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const DIAS_OFFLINE = 30;
const VALIDADE_LINK = 12 * 3600; // 12 h
const MAX_POR_PEDIDO = 60;

const r2: R2Cred = {
  conta: Deno.env.get('R2_ACCOUNT_ID') ?? 'f9b54576b2d65b79c8a8d252400265f9',
  bucket: Deno.env.get('R2_BUCKET') ?? 'jr-player-musicas',
  chave: Deno.env.get('R2_ACCESS_KEY_ID') ?? '',
  segredo: Deno.env.get('R2_SECRET_ACCESS_KEY') ?? '',
};

const adm = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

const json = (dados: unknown, status = 200) =>
  new Response(JSON.stringify(dados), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const erro = (codigo: string, msg: string, status = 403, extra: Record<string, unknown> = {}) =>
  json({ erro: codigo, mensagem: msg, ...extra }, status);

async function config(chave: string, padrao: string) {
  const { data } = await adm.from('config').select('valor').eq('chave', chave).maybeSingle();
  return data?.valor ?? padrao;
}

/** Chave da licença offline: fixa por conta (downloads continuam valendo ao entrar de novo). */
async function chaveLicenca(userId: string) {
  const { data } = await adm.from('segredos').select('valor').eq('chave', 'licenca').single();
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(data!.valor), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode('downloads:' + userId)));
  return btoa(String.fromCharCode(...bytes));
}

// músicas liberadas no teste (as N primeiras de cada pasta, na ordem do manifest); guardado por instância
let livresCache: { chave: string; livres: Set<string>; em: number } | null = null;
async function livresNoTeste(prefixo: string, porPasta: number): Promise<Set<string>> {
  const chave = `${prefixo}|${porPasta}`;
  if (livresCache?.chave === chave && Date.now() - livresCache.em < 10 * 60_000) return livresCache.livres;
  const [url] = await assinarVarias(r2, [`${prefixo}/manifest.json`], 300);
  const m = await (await fetch(url)).json();
  const conta = new Map<string, number>();
  const livres = new Set<string>();
  for (const f of m.faixas as { k: string; p: string }[]) {
    const n = conta.get(f.p) ?? 0;
    if (n < porPasta) livres.add(f.k);
    conta.set(f.p, n + 1);
  }
  livresCache = { chave, livres, em: Date.now() };
  return livres;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
    const { data: u } = await adm.auth.getUser(token);
    const user = u?.user;
    if (!user?.email) return erro('sem_login', 'Entre com seu e-mail.', 401);
    const email = user.email.toLowerCase();

    const corpo = await req.json().catch(() => ({}));
    const acao = String(corpo.acao ?? '');
    const aparelho = String(corpo.aparelho ?? '').slice(0, 80);
    if (!aparelho) return erro('sem_aparelho', 'Aparelho não identificado.', 400);

    // sair libera a vaga mesmo com o acesso vencido
    if (acao === 'sair') {
      await adm.from('aparelhos').delete().eq('user_id', user.id).eq('aparelho_id', aparelho);
      return json({ ok: true });
    }

    // conta nova criada pelo app: ganha o teste grátis (só na primeira vez)
    let { data: cli } = await adm.from('clientes').select('*').eq('email', email).maybeSingle();
    if (!cli) {
      const dias = Number(await config('dias_teste', '0'));
      await adm.from('clientes').upsert(
        { email, valido_ate: new Date().toISOString(), teste_ate: new Date(Date.now() + dias * 864e5).toISOString(), origem: 'app' },
        { onConflict: 'email', ignoreDuplicates: true },
      );
      cli = (await adm.from('clientes').select('*').eq('email', email).single()).data;
    }
    if (!cli || !cli.ativo) return erro('sem_acesso', 'Este acesso está bloqueado. Fale com o suporte.');
    const pago = new Date(cli.valido_ate) > new Date();
    const emTeste = !pago && !!cli.teste_ate && new Date(cli.teste_ate) > new Date();
    if (!pago && !emTeste) {
      return erro('vencido', cli.teste_ate ? 'Seu acesso terminou. Assine para continuar ouvindo.' : 'Assine para começar a ouvir.', 403, {
        validoAte: cli.valido_ate,
        testeAte: cli.teste_ate,
      });
    }

    // aparelho: já registrado ou cabe mais um?
    const { data: meus } = await adm.from('aparelhos').select('aparelho_id, nome, ultimo_acesso').eq('user_id', user.id);
    const registrado = meus?.some((a) => a.aparelho_id === aparelho);
    if (!registrado) {
      if (acao !== 'entrar') return erro('aparelho_removido', 'Este aparelho foi desconectado da conta. Entre de novo.', 401);
      if ((meus?.length ?? 0) >= cli.max_aparelhos) {
        return erro('limite_aparelhos', `Sua conta já está em ${cli.max_aparelhos} aparelhos. Saia de um deles para usar aqui.`, 403, {
          aparelhos: meus,
        });
      }
      await adm.from('aparelhos').insert({ user_id: user.id, email, aparelho_id: aparelho, nome: String(corpo.nome ?? '').slice(0, 80) || null });
    } else {
      await adm.from('aparelhos').update({ ultimo_acesso: new Date().toISOString() }).eq('user_id', user.id).eq('aparelho_id', aparelho);
    }

    if (acao === 'entrar') {
      const { data: ehAdm } = await adm.from('admins').select('email').eq('email', email).maybeSingle();
      const offline = Math.min(Date.now() + DIAS_OFFLINE * 864e5, new Date(cli.valido_ate).getTime());
      return json({
        email,
        nome: cli.nome,
        validoAte: cli.valido_ate,
        admin: !!ehAdm,
        plano: pago ? 'pago' : 'teste',
        testeAte: cli.teste_ate,
        porPasta: Number(await config('teste_por_pasta', '3')),
        assinatura: cli.assinatura_status ?? null,
        // no teste não tem download (licença offline só para assinante)
        licenca: pago ? { chave: await chaveLicenca(user.id), expira: new Date(offline).toISOString() } : { expira: null },
      });
    }

    if (!r2.chave || !r2.segredo) return erro('nao_configurado', 'Servidor sem as chaves do acervo.', 503);
    const prefixo = await config('acervo_prefixo', 'dez26');

    if (acao === 'acervo') {
      const [url] = await assinarVarias(r2, [`${prefixo}/manifest.json`], 300);
      const res = await fetch(url);
      if (!res.ok) return erro('acervo_indisponivel', 'Acervo indisponível agora.', 502);
      const manifest = await res.json();
      const versao = `${prefixo}|${manifest.geradoEm}`;
      if (corpo.desde === versao) return json({ igual: true, versao });
      // capas: assinadas com a hora "travada" no dia, para o link não mudar e o navegador reaproveitar
      const capas: string[] = [...new Set((manifest.pastas as { capa?: string }[]).map((p) => p.capa).filter(Boolean) as string[])];
      const dia = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00Z');
      const links = await assinarVarias(r2, capas.map((c) => `${prefixo}/${c}`), 7 * 86400 - 60, dia);
      return json({ versao, manifest, capas: Object.fromEntries(capas.map((c, i) => [c, links[i]])) });
    }

    if (acao === 'assinar') {
      let chaves = (Array.isArray(corpo.chaves) ? corpo.chaves : []).map(String).filter((c: string) => c && !c.includes('..')).slice(0, MAX_POR_PEDIDO);
      if (emTeste) {
        // teste grátis: só as primeiras músicas de cada pasta
        const livres = await livresNoTeste(prefixo, Number(await config('teste_por_pasta', '3')));
        chaves = chaves.filter((c: string) => livres.has(c));
      }
      if (!chaves.length) return json({ links: {} });
      const limite = Number(await config('limite_diario', '1500'));
      const { data: total } = await adm.rpc('contar_uso', { p_user: user.id, p_n: chaves.length });
      if (Number(total) > limite) return erro('limite_diario', 'Limite de músicas do dia atingido. Volta a liberar amanhã.', 429);
      const links = await assinarVarias(r2, chaves.map((c: string) => `${prefixo}/${c}`), VALIDADE_LINK);
      return json({ links: Object.fromEntries(chaves.map((c: string, i: number) => [c, links[i]])), expira: Date.now() + VALIDADE_LINK * 1000 });
    }

    return erro('acao_invalida', 'Ação inválida.', 400);
  } catch (e) {
    console.error(e);
    return erro('falha', 'Falha no servidor.', 500);
  }
});
