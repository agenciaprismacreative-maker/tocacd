import type { Track } from '@/sources';
import { servidor } from './conta';

/**
 * Links assinados das músicas (valem 12 h). Pedidos em lote e guardados aqui, para a próxima
 * música já ter o link pronto quando a atual acabar (sem ida ao servidor com a tela bloqueada).
 */
const links = new Map<string, { url: string; expira: number }>();
const MARGEM = 20 * 60_000; // renova quando faltar menos de 20 min
const LOTE = 60;

/** Chave do arquivo no acervo (id "r2:<chave>"). */
export const chaveDe = (t: { id: string }) => (t.id.startsWith('r2:') ? t.id.slice(3) : null);

/** Link pronto (sem esperar), se houver e ainda estiver valendo. */
export function linkPronto(t: Track): string | null {
  const k = chaveDe(t);
  const l = k ? links.get(k) : undefined;
  return l && l.expira - Date.now() > MARGEM ? l.url : null;
}

let pendente: Promise<void> | null = null;
const fila = new Set<string>();

/** Garante links para estas músicas (pede ao servidor só as que faltam, em lotes). */
export async function garantirLinks(tracks: Track[]): Promise<void> {
  for (const t of tracks) {
    const k = chaveDe(t);
    if (k && !linkPronto(t)) fila.add(k);
  }
  if (!fila.size) return;
  // junta pedidos feitos quase ao mesmo tempo
  while (pendente) await pendente;
  if (!fila.size) return;
  const lote = [...fila].slice(0, LOTE);
  lote.forEach((k) => fila.delete(k));
  pendente = (async () => {
    try {
      const r = await servidor<{ links: Record<string, string>; expira: number }>('assinar', { chaves: lote });
      for (const [k, url] of Object.entries(r.links)) links.set(k, { url, expira: r.expira });
    } finally {
      pendente = null;
    }
  })();
  await pendente;
  if (fila.size) await garantirLinks([]);
}

/** Link de uma música, esperando o servidor se preciso. */
export async function linkDe(t: Track): Promise<string | null> {
  const pronto = linkPronto(t);
  if (pronto) return pronto;
  await garantirLinks([t]);
  return linkPronto(t);
}
