import { create } from 'zustand';
import { kvDel, kvGet, kvSet } from '@/db/db';

export interface PastaNova {
  id: string; // id da pasta no acervo (sem o prefixo da fonte)
  nome: string;
}
interface ListaAcervo {
  pastas: { id: string; nome: string }[];
  faixas: { k: string; p: string; s?: number }[];
}

/** Pastas que ganharam música nova ou trocada (só remoção não conta), na ordem do repertório. */
export function pastasAtualizadas(antes: unknown, agora: unknown): PastaNova[] {
  const a = antes as ListaAcervo | undefined;
  const b = agora as ListaAcervo | undefined;
  if (!Array.isArray(a?.faixas) || !Array.isArray(b?.faixas)) return [];
  const tinha = new Map(a.faixas.map((f) => [f.k, f.s]));
  const mudou = new Set(b.faixas.filter((f) => !tinha.has(f.k) || tinha.get(f.k) !== f.s).map((f) => f.p));
  return b.pastas.filter((p) => mudou.has(p.id)).map(({ id, nome }) => ({ id, nome }));
}

const KV = 'novidade';

interface NovidadeState {
  pastas: PastaNova[];
  /** Junta com o que ainda não foi visto e guarda até a pessoa fechar o aviso. */
  avisar: (novas: PastaNova[]) => void;
  recuperar: () => Promise<void>;
  fechar: () => void;
}

export const useNovidade = create<NovidadeState>()((set, get) => ({
  pastas: [],
  avisar: (novas) => {
    if (!novas.length) return;
    const ids = new Set(novas.map((p) => p.id));
    const pastas = [...get().pastas.filter((p) => !ids.has(p.id)), ...novas];
    set({ pastas });
    void kvSet(KV, pastas);
  },
  recuperar: async () => {
    const salvas = await kvGet<PastaNova[]>(KV).catch(() => undefined);
    if (salvas?.length) get().avisar(salvas.filter((p) => !get().pastas.some((x) => x.id === p.id)));
  },
  fechar: () => {
    set({ pastas: [] });
    void kvDel(KV);
  },
}));
