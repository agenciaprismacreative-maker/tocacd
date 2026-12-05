import { useMemo } from 'react';
import type { Track } from '@/sources';
import { useLibrary } from '@/store/library';
import { useCatalogo } from '@/features/search/catalogo';
import { normalizar } from '@/lib/normalize';

/**
 * Sugestões locais (sem servidor): pontua as faixas do catálogo pelo que a
 * pessoa curte e mais toca. Mesmo artista pesa mais que mesmo gênero.
 * Faixas marcadas como "não curti" nunca entram.
 */
export function calcularSugestoes(
  catalogo: Track[],
  curtidas: Track[],
  plays: Map<string, { t: Track; n: number }>,
  dislikes: Map<string, Track>,
  limite = 30,
): Track[] {
  if (!catalogo.length || (!curtidas.length && !plays.size)) return [];
  const artista = new Map<string, number>();
  const pasta = new Map<string, number>();
  const somar = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
  for (const t of curtidas) {
    somar(artista, normalizar(t.artist), 3);
    somar(pasta, t.folderId, 1.5);
  }
  for (const { t, n } of plays.values()) {
    const peso = Math.min(n, 10);
    somar(artista, normalizar(t.artist), 0.5 * peso);
    somar(pasta, t.folderId, 0.3 * peso);
  }
  // artistas e pastas de faixas rejeitadas perdem pontos
  for (const t of dislikes.values()) {
    somar(artista, normalizar(t.artist), -2);
    somar(pasta, t.folderId, -0.5);
  }
  const curtidasIds = new Set(curtidas.map((t) => t.id));
  const candidatos: { t: Track; s: number }[] = [];
  for (const t of catalogo) {
    if (curtidasIds.has(t.id) || dislikes.has(t.id)) continue;
    const jaTocou = plays.get(t.id)?.n ?? 0;
    const s = (artista.get(normalizar(t.artist)) ?? 0) + (pasta.get(t.folderId) ?? 0) - jaTocou * 0.8;
    if (s > 0.5) candidatos.push({ t, s: s + Math.random() * 0.6 }); // leve variação a cada visita
  }
  candidatos.sort((a, b) => b.s - a.s);
  // diversidade: no máximo 3 faixas por artista
  const porArtista = new Map<string, number>();
  const out: Track[] = [];
  for (const c of candidatos) {
    const k = normalizar(c.t.artist);
    const n = porArtista.get(k) ?? 0;
    if (n >= 3) continue;
    porArtista.set(k, n + 1);
    out.push(c.t);
    if (out.length >= limite) break;
  }
  return out;
}

export function useSugestoes() {
  const entradas = useCatalogo((s) => s.entradas);
  const favoritos = useLibrary((s) => s.favoritos);
  const plays = useLibrary((s) => s.plays);
  const dislikes = useLibrary((s) => s.dislikes);
  const catalogo = useMemo(() => entradas.map((e) => e.t), [entradas]);
  const paraVoce = useMemo(() => calcularSugestoes(catalogo, favoritos, plays, dislikes), [catalogo, favoritos, plays, dislikes]);
  const maisTocadas = useMemo(
    () =>
      [...plays.values()]
        .filter((p) => !dislikes.has(p.t.id))
        .sort((a, b) => b.n - a.n)
        .slice(0, 20)
        .map((p) => p.t),
    [plays, dislikes],
  );
  return { paraVoce, maisTocadas };
}
