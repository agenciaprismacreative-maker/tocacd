export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Retry com backoff exponencial (1 s, 2 s, 4 s, 8 s) em 403, 429 e 5xx. */
export async function comRetry<T>(fn: () => Promise<T>, tentativas = 4): Promise<T> {
  let atraso = 1000;
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 0;
      const retentavel = status === 403 || status === 429 || status >= 500 || status === 0;
      if (!retentavel || i >= tentativas) throw e;
      await sleep(atraso);
      atraso *= 2;
    }
  }
}

/** Limita a concorrência de tarefas assíncronas. */
export function criarFila(limite: number) {
  let ativos = 0;
  const espera: (() => void)[] = [];
  return async function executar<T>(fn: () => Promise<T>): Promise<T> {
    if (ativos >= limite) await new Promise<void>((r) => espera.push(r));
    ativos++;
    try {
      return await fn();
    } finally {
      ativos--;
      espera.shift()?.();
    }
  };
}
