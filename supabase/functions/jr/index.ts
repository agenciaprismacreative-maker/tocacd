// Servidor do JR Player: confere a conta e o aparelho, entrega o acervo e assina os links das músicas.
// Ações (POST JSON { acao, ... }):
//   entrar  { aparelho, nome }   -> registra o aparelho (máx. por conta) e devolve validade + licença offline
//   acervo  { aparelho, desde? } -> lista do repertório atual (ou { igual: true }) + capas assinadas
//             montada pelos arquivos que existem no R2: trocou, apagou ou subiu música, o app acompanha
//   assinar { aparelho, chaves } -> links assinados das músicas (limite diário por conta)
//   sair    { aparelho }         -> libera a vaga deste aparelho
import { createClient } from 'npm:@supabase/supabase-js@2';
import { assinarVarias, type R2Cred } from './presign.ts';
import { conciliar, listarArquivos, versaoDe, type Arquivo, type Manifest } from './acervo.ts';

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

/** Lista de arquivos do R2, reaproveitada por 1 minuto para abrir rápido. */
const guardada = new Map<string, { em: number; arquivos: Arquivo[] }>();
async function arquivosDe(prefixo: string, conhecidas: string[]): Promise<Arquivo[]> {
  const g = guardada.get(prefixo);
  if (g && Date.now() - g.em < 60_000) return g.arquivos;
  const arquivos = await listarArquivos(r2, `${prefixo}/`, conhecidas);
  guardada.set(prefixo, { em: Date.now(), arquivos });
  return arquivos;
}

/**
 * Repertório atual. Se o R2 não responder a listagem: quem já tem uma lista fica com ela ('manter')
 * e quem está abrindo pela primeira vez recebe a última publicada.
 */
async function repertorio(prefixo: string, temLista: boolean): Promise<Manifest | 'manter' | null> {
  let falhou = false;
  const publicado = await (async () => {
    const [url] = await assinarVarias(r2, [`${prefixo}/manifest.json`], 300);
    const res = await fetch(url);
    if (res.status === 404) return null; // atualização nova, ainda sem lista publicada
    if (!res.ok) throw new Error(`manifest ${res.status}`);
    return (await res.json()) as Manifest;
  })().catch(() => {
    falhou = true;
    return null;
  });
  if (falhou && temLista) return 'manter';
  const inicio = Date.now();
  const arquivos = await arquivosDe(prefixo, (publicado?.faixas ?? []).map((f) => f.k)).catch((e) => {
    console.error('LISTAGEM DO ACERVO FALHOU', String(e));
    return null;
  });
  if (!arquivos) return temLista ? 'manter' : publicado;
  console.log(`acervo: ${arquivos.length} arquivos em ${Date.now() - inicio} ms`);
  const m = conciliar(publicado, arquivos);
  if (!m.faixas.length) return temLista ? 'manter' : publicado;
  return m;
}

/** Chave da licença offline: fixa por conta (downloads continuam valendo ao entrar de novo). */
async function chaveLicenca(userId: string) {
  const { data } = await adm.from('segredos').select('valor').eq('chave', 'licenca').single();
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(data!.valor), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode('downloads:' + userId)));
  return btoa(String.fromCharCode(...bytes));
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

    // conta nova criada pelo app: sem acesso ao repertório até assinar
    let { data: cli } = await adm.from('clientes').select('*').eq('email', email).maybeSingle();
    if (!cli) {
      await adm.from('clientes').upsert(
        { email, valido_ate: new Date().toISOString(), teste_ate: null, origem: 'app' },
        { onConflict: 'email', ignoreDuplicates: true },
      );
      cli = (await adm.from('clientes').select('*').eq('email', email).single()).data;
    }
    if (!cli || !cli.ativo) return erro('sem_acesso', 'Este acesso está bloqueado. Fale com o suporte.');
    const pago = new Date(cli.valido_ate) > new Date();
    if (!pago) {
      return erro('vencido', 'Assine para liberar o repertório.', 403, {
        validoAte: cli.valido_ate,
        testeAte: null,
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
        plano: 'pago',
        testeAte: null,
        porPasta: 0,
        assinatura: cli.assinatura_status ?? null,
        licenca: { chave: await chaveLicenca(user.id), expira: new Date(offline).toISOString() },
      });
    }

    if (!r2.chave || !r2.segredo) return erro('nao_configurado', 'Servidor sem as chaves do acervo.', 503);
    const prefixo = await config('acervo_prefixo', 'dez26');

    if (acao === 'acervo') {
      const desde = String(corpo.desde ?? '');
      const manifest = await repertorio(prefixo, desde.startsWith(`${prefixo}|`));
      if (manifest === 'manter') return json({ igual: true, versao: desde });
      if (!manifest) return erro('acervo_indisponivel', 'Acervo indisponível agora.', 502);
      const versao = `${prefixo}|${await versaoDe(manifest)}`;
      if (desde === versao) return json({ igual: true, versao });
      // capas: assinadas com a hora "travada" no dia, para o link não mudar e o navegador reaproveitar
      const capas: string[] = [...new Set((manifest.pastas as { capa?: string }[]).map((p) => p.capa).filter(Boolean) as string[])];
      const dia = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00Z');
      const links = await assinarVarias(r2, capas.map((c) => `${prefixo}/${c}`), 7 * 86400 - 60, dia);
      return json({ versao, manifest, capas: Object.fromEntries(capas.map((c, i) => [c, links[i]])) });
    }

    if (acao === 'assinar') {
      const chaves = (Array.isArray(corpo.chaves) ? corpo.chaves : []).map(String).filter((c: string) => c && !c.includes('..')).slice(0, MAX_POR_PEDIDO);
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
