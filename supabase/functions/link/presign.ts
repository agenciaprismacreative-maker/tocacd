// Link assinado (S3 SigV4, query string) para ler um arquivo do R2 privado.
// Só WebCrypto: roda igual no Deno (Supabase) e no Node.
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha256 = async (s: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
async function hmac(chave: ArrayBuffer | Uint8Array, msg: string) {
  const k = await crypto.subtle.importKey('raw', chave, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, enc.encode(msg));
}
// RFC 3986 (como o S3 espera)
const codificar = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());

export interface R2Cred {
  conta: string;
  bucket: string;
  chave: string;
  segredo: string;
}

/** Gera várias URLs assinadas de uma vez (mesma data/escopo, chave derivada só uma vez). */
export async function assinarVarias(c: R2Cred, objetos: string[], segundos: number, agora = new Date(), nomeArquivo = ''): Promise<string[]> {
  const host = `${c.conta}.r2.cloudflarestorage.com`;
  const amz = agora.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); // 20261206T120000Z
  const dia = amz.slice(0, 8);
  const escopo = `${dia}/auto/s3/aws4_request`;
  let k = await hmac(enc.encode('AWS4' + c.segredo), dia);
  k = await hmac(k, 'auto');
  k = await hmac(k, 's3');
  const kAss = await crypto.subtle.importKey('raw', await hmac(k, 'aws4_request'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const qs =
    `X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=${codificar(`${c.chave}/${escopo}`)}` +
    `&X-Amz-Date=${amz}&X-Amz-Expires=${segundos}&X-Amz-SignedHeaders=host` +
    // Força o navegador a baixar com nome de .zip em vez de tentar abrir o arquivo.
    (nomeArquivo ? `&response-content-disposition=${codificar(`attachment; filename="${nomeArquivo}"`)}&response-content-type=${codificar('application/zip')}` : '');
  return Promise.all(
    objetos.map(async (obj) => {
      const caminho = `/${c.bucket}/` + obj.split('/').map(codificar).join('/');
      const canon = `GET\n${caminho}\n${qs}\nhost:${host}\n\nhost\nUNSIGNED-PAYLOAD`;
      const aAssinar = `AWS4-HMAC-SHA256\n${amz}\n${escopo}\n${await sha256(canon)}`;
      const sig = hex(await crypto.subtle.sign('HMAC', kAss, enc.encode(aAssinar)));
      return `https://${host}${caminho}?${qs}&X-Amz-Signature=${sig}`;
    }),
  );
}

/** O link abre mesmo? Pede só o primeiro byte. Tenta 2 vezes para não barrar por oscilação. */
export async function arquivoAbre(link: string): Promise<{ ok: boolean; status: number; detalhe: string }> {
  let status = 0;
  let detalhe = '';
  for (let i = 0; i < 2; i++) {
    try {
      const res = await fetch(link, { headers: { Range: 'bytes=0-0' }, signal: AbortSignal.timeout(6000) });
      status = res.status;
      if (status === 206) {
        await res.body?.cancel();
        return { ok: true, status, detalhe: '' };
      }
      // Só lê o texto quando é erro: um 200 aqui seria o arquivo inteiro.
      if (res.ok) await res.body?.cancel();
      else detalhe = (await res.text()).match(/<Code>(\w+)<\/Code>/)?.[1] ?? '';
    } catch {
      detalhe = 'sem_resposta';
    }
  }
  return { ok: false, status, detalhe };
}
