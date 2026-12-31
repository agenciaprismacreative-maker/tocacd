import { expect, it, vi } from 'vitest';

vi.mock('@/db/db', () => ({ kvGet: async () => undefined, kvSet: async () => undefined, kvDel: async () => undefined }));
const { pastasAtualizadas } = await import('./novidade');

const antes = {
  pastas: [{ id: 'A', nome: '01 A' }, { id: 'B', nome: '02 B' }, { id: 'C', nome: '03 C' }],
  faixas: [{ k: 'A/1.mp3', p: 'A', s: 1 }, { k: 'B/1.mp3', p: 'B', s: 1 }, { k: 'C/1.mp3', p: 'C', s: 1 }, { k: 'C/2.mp3', p: 'C', s: 1 }],
};

it('avisa música nova e trocada, não avisa quando só saiu música', () => {
  const agora = {
    pastas: antes.pastas,
    faixas: [{ k: 'A/nova.mp3', p: 'A', s: 1 }, { k: 'B/1.mp3', p: 'B', s: 2 }, { k: 'C/1.mp3', p: 'C', s: 1 }],
  };
  expect(pastasAtualizadas(antes, agora).map((p) => p.id)).toEqual(['A', 'B']);
});

it('nada mudou ou primeira abertura: sem aviso', () => {
  expect(pastasAtualizadas(antes, antes)).toEqual([]);
  expect(pastasAtualizadas(undefined, antes)).toEqual([]);
});
