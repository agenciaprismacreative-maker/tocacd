import type { Track } from '@/sources';
import { useCatalogo } from '@/features/search/catalogo';

/** Pastas que têm música, na ordem do acervo (a mesma ordem do pendrive). */
export function pastasComMusica(): string[] {
  const ordem: string[] = [];
  const vistas = new Set<string>();
  for (const e of useCatalogo.getState().entradas) {
    if (!vistas.has(e.t.folderId)) {
      vistas.add(e.t.folderId);
      ordem.push(e.t.folderId);
    }
  }
  return ordem;
}

/** Músicas da pasta vizinha (dir = 1 próxima, -1 anterior), dando a volta no fim do acervo. */
export function faixasDaPastaVizinha(folderId: string | undefined, dir: number): Track[] {
  const pastas = pastasComMusica();
  if (!pastas.length) return [];
  const atual = folderId ? pastas.indexOf(folderId) : -1;
  const n = pastas.length;
  const alvo = pastas[(((atual + dir) % n) + n) % n];
  return useCatalogo
    .getState()
    .entradas.filter((e) => e.t.folderId === alvo)
    .map((e) => e.t);
}

/** A fila é uma pasta inteira (e não playlist, busca ou curtidas)? */
export function filaEhPasta(fila: Track[]): boolean {
  if (!fila.length) return false;
  const f = fila[0].folderId;
  return fila.every((t) => t.folderId === f);
}
