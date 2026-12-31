import { kvGet, kvSet } from '@/db/db';
import { pastasAtualizadas, useNovidade } from '@/features/novidade/novidade';
import { servidor } from './conta';

/**
 * Acervo vindo do servidor (bucket privado). Guarda a última cópia no aparelho:
 * abre sem internet e só baixa de novo quando sai uma atualização nova.
 */
interface AcervoSalvo {
  versao: string;
  manifest: unknown;
  capas: Record<string, string>;
  capasEm: number;
}
const KV = 'acervo';
/** Avisa a interface que a lista mudou em relação à cópia guardada (na abertura do app). */
export const ACERVO_NOVO = 'jr-acervo-novo';
/** Pede para conferir a lista já (uma música não abriu). */
export const CONFERIR_ACERVO = 'jr-conferir-acervo';
const CAPAS_VALEM = 4 * 864e5; // links das capas valem 7 dias; renova com folga

export async function carregarAcervo(): Promise<AcervoSalvo> {
  const salvo = await kvGet<AcervoSalvo>(KV).catch(() => undefined);
  const capasNovas = salvo && Date.now() - salvo.capasEm < CAPAS_VALEM;
  try {
    const r = await servidor<{ igual?: boolean; versao: string; manifest?: unknown; capas?: Record<string, string> }>('acervo', {
      desde: capasNovas ? salvo.versao : undefined,
    });
    if (r.igual && salvo) return salvo;
    const novo: AcervoSalvo = { versao: r.versao, manifest: r.manifest, capas: r.capas ?? {}, capasEm: Date.now() };
    void kvSet(KV, novo);
    if (salvo && salvo.versao !== novo.versao) {
      useNovidade.getState().avisar(pastasAtualizadas(salvo.manifest, novo.manifest));
      window.dispatchEvent(new Event(ACERVO_NOVO));
    }
    return novo;
  } catch (e) {
    if (salvo) return salvo; // sem internet: usa a última cópia
    throw e;
  }
}

/** Saiu atualização nova no servidor? (compara só a versão, resposta pequena) */
export async function temNovidade(versaoAtual: string): Promise<boolean> {
  try {
    const r = await servidor<{ igual?: boolean; versao: string; manifest?: unknown; capas?: Record<string, string> }>('acervo', { desde: versaoAtual });
    if (r.igual) return false;
    const salvo = await kvGet<AcervoSalvo>(KV).catch(() => undefined);
    useNovidade.getState().avisar(pastasAtualizadas(salvo?.manifest, r.manifest));
    await kvSet(KV, { versao: r.versao, manifest: r.manifest, capas: r.capas ?? {}, capasEm: Date.now() } satisfies AcervoSalvo);
    return true;
  } catch {
    return false;
  }
}
