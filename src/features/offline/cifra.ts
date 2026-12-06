import { kvGet, kvSet } from '@/db/db';

/**
 * Cifra dos downloads (AES-GCM). A chave vem do servidor no login, é guardada como
 * chave NÃO exportável (o próprio app não consegue lê-la de volta) e só serve neste aparelho.
 * Arquivo baixado = 12 bytes de IV + áudio cifrado: fora do app não toca.
 */
const CHAVE_KV = 'licenca-chave';
let chave: CryptoKey | null | undefined;

export async function guardarChaveLicenca(base64: string) {
  const bruta = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  chave = await crypto.subtle.importKey('raw', bruta, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  await kvSet(CHAVE_KV, chave);
}

export async function chaveLicenca(): Promise<CryptoKey | null> {
  if (chave === undefined) chave = (await kvGet<CryptoKey>(CHAVE_KV).catch(() => undefined)) ?? null;
  return chave;
}

export async function cifrar(dados: ArrayBuffer): Promise<ArrayBuffer | null> {
  const k = await chaveLicenca();
  if (!k) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, dados));
  const out = new Uint8Array(12 + c.length);
  out.set(iv);
  out.set(c, 12);
  return out.buffer;
}

export async function decifrar(dados: ArrayBuffer): Promise<ArrayBuffer | null> {
  const k = await chaveLicenca();
  if (!k || dados.byteLength < 13) return null;
  try {
    return await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(dados, 0, 12) }, k, new Uint8Array(dados, 12));
  } catch {
    return null;
  }
}
