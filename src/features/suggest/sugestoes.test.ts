import { describe, expect, it } from 'vitest';
import { calcularSugestoes } from './sugestoes';
import type { Track } from '@/sources';

const t = (id: string, artist: string, folderId: string): Track => ({ id, fileName: id, title: id, artist, folderId, folderPath: [folderId], mimeType: 'audio/mpeg' });

describe('sugestões', () => {
  const cat = [t('a1', 'Zé', 'forro'), t('a2', 'Zé', 'forro'), t('b1', 'Maria', 'arrocha'), t('c1', 'Zé', 'arrocha'), t('d1', 'Outro', 'funk')];
  it('sugere do mesmo artista/gênero das curtidas e nunca as curtidas nem as rejeitadas', () => {
    const r = calcularSugestoes(cat, [cat[0]], new Map(), new Map([['a2', cat[1]]]));
    const ids = r.map((x) => x.id);
    expect(ids).toContain('c1');
    expect(ids).not.toContain('a1');
    expect(ids).not.toContain('a2');
    expect(ids).not.toContain('d1');
  });
  it('sem curtidas nem histórico não sugere nada', () => {
    expect(calcularSugestoes(cat, [], new Map(), new Map())).toEqual([]);
  });
});
