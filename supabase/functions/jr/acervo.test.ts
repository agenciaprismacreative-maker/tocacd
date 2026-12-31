import { describe, expect, it } from 'vitest';
import { conciliar, lerPagina, versaoDe, type Manifest } from './acervo';

const publicado: Manifest = {
  versao: 1,
  nome: 'Atualização Dezembro 2026',
  geradoEm: '2026-12-05',
  pastas: [
    { id: '', nome: 'Atualização Dezembro 2026', pai: null },
    { id: '02 Piseiro', nome: '02 Piseiro', pai: '' },
    { id: '01 Forro', nome: '01 Forro', pai: '' },
    { id: '01 Forro/13 Gustavo', nome: '13 Gustavo', pai: '01 Forro' },
  ],
  faixas: [
    { k: '02 Piseiro/01 A.mp3', p: '02 Piseiro', s: 10 },
    { k: '01 Forro/13 Gustavo/00 ANTIGA.mp3', p: '01 Forro/13 Gustavo', s: 10 },
  ],
};
const ids = (m: Manifest) => m.pastas.map((p) => p.id);

describe('conciliar', () => {
  it('pasta trocada: saem as músicas antigas e entram as novas, em ordem', () => {
    const m = conciliar(publicado, [
      { k: '02 Piseiro/01 A.mp3', s: 10 },
      { k: '01 Forro/13 Gustavo/10 NOVA.mp3', s: 10 },
      { k: '01 Forro/13 Gustavo/2 NOVA.mp3', s: 10 },
    ]);
    expect(m.faixas.map((f) => f.k)).toEqual(['02 Piseiro/01 A.mp3', '01 Forro/13 Gustavo/2 NOVA.mp3', '01 Forro/13 Gustavo/10 NOVA.mp3']);
    expect(ids(m)).toEqual(['', '02 Piseiro', '01 Forro', '01 Forro/13 Gustavo']);
  });

  it('pasta apagada some e pasta nova entra com a pasta acima dela e a capa', () => {
    const m = conciliar(publicado, [
      { k: '02 Piseiro/01 A.mp3', s: 10 },
      { k: '03 Arrocha/01 CD/capa.jpg', s: 5 },
      { k: '03 Arrocha/01 CD/01 B.mp3', s: 10 },
    ]);
    expect(ids(m)).toEqual(['', '02 Piseiro', '03 Arrocha', '03 Arrocha/01 CD']);
    expect(m.pastas.at(-1)?.capa).toBe('03 Arrocha/01 CD/capa.jpg');
  });

  it('ignora lixo, arquivo vazio e o próprio manifest', () => {
    const m = conciliar(null, [
      { k: 'manifest.json', s: 9 },
      { k: '01 X/', s: 0 },
      { k: '01 X/._a.mp3', s: 4 },
      { k: '01 X/vazia.mp3', s: 0 },
      { k: '01 X/01 ok.MP3', s: 4 },
    ]);
    expect(m.faixas.map((f) => f.k)).toEqual(['01 X/01 ok.MP3']);
  });

  it('a versão muda quando uma música muda e fica igual quando nada muda', async () => {
    const a = [{ k: '01 X/01 a.mp3', s: 4 }];
    const v1 = await versaoDe(conciliar(publicado, a));
    expect(await versaoDe(conciliar(publicado, [...a]))).toBe(v1);
    expect(await versaoDe(conciliar(publicado, [{ k: '01 X/01 a.mp3', s: 5 }]))).not.toBe(v1);
  });
});

it('lê nomes com acento, espaço, mais e e comercial', () => {
  const p = lerPagina(
    '<L><IsTruncated>true</IsTruncated><NextContinuationToken>a&amp;b</NextContinuationToken><Contents><Key>dez26/01%20P%C3%93S+X/A%2BB%20%26%20C.mp3</Key><Size>7</Size></Contents></L>',
    'dez26/',
  );
  expect(p).toEqual({ arquivos: [{ k: '01 PÓS X/A+B & C.mp3', s: 7 }], continuar: 'a&b' });
});
