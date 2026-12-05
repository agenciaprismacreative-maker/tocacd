import type { Folder, FolderListing, MusicSource, Track } from './MusicSource';
import { DEMO_ROOT } from '@/lib/config';
import { parseNomeArquivo } from '@/lib/names';

/**
 * Fonte de demonstração: pastas fictícias e músicas sintetizadas no próprio
 * navegador (WAV gerado em memória). Serve para testar o player sem Drive.
 */
const GENEROS = ['01 PISEIRO', '02 FORRÓ', '03 ARROCHA', '04 PAREDÃO', '05 SERTANEJO', '06 ELETRÔNICA'];
const ARTISTAS = ['Banda Turbo', 'DJ Grave', 'Os Paredões', 'Zé do Som', 'MC Subwoofer', 'Trio Neon', 'Cia do Arrocha'];
const MUSICAS = [
  'Batida no Porta-Malas', 'Luz de Neon', 'Estrada à Noite', 'Grave que Treme', 'Saudade no Rádio',
  'Coração Amplificado', 'Volume no Talo', 'Pôr do Sol na BR', 'Paredão Ligado', 'Vem Dançar',
  'Fim de Semana', 'Cabeça Erguida', 'Ciano Elétrico', 'Bass Boost', 'Último Gole',
];

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

export class DemoSource implements MusicSource {
  readonly rootId = DEMO_ROOT;
  private folders = new Map<string, Folder>();
  private listings = new Map<string, FolderListing>();
  private urls = new Map<string, string>();

  constructor() {
    const root: Folder = { id: DEMO_ROOT, name: 'Atualização Demonstração', parentId: null };
    this.folders.set(root.id, root);
    const rootFolders: Folder[] = [];
    GENEROS.forEach((g, gi) => {
      const f: Folder = { id: `demo:g${gi}`, name: g, parentId: DEMO_ROOT };
      this.folders.set(f.id, f);
      rootFolders.push(f);
      const r = rng(gi * 97 + 13);
      const n = gi === 3 ? 1000 : 8 + Math.floor(r() * 10); // PAREDÃO com 1.000 faixas para teste de rolagem
      const tracks: Track[] = [];
      for (let i = 0; i < n; i++) {
        const artista = ARTISTAS[Math.floor(r() * ARTISTAS.length)];
        const musica = MUSICAS[Math.floor(r() * MUSICAS.length)] + (n > 50 ? ` ${i + 1}` : '');
        const fileName = `${String(i + 1).padStart(2, '0')} ${artista} - ${musica}.wav`;
        const { title, artist } = parseNomeArquivo(fileName, g);
        tracks.push({
          id: `demo:t${gi}-${i}`,
          fileName,
          title,
          artist,
          folderId: f.id,
          folderPath: [root.name, g],
          mimeType: 'audio/wav',
        });
      }
      this.listings.set(f.id, { folders: [], tracks });
    });
    this.listings.set(DEMO_ROOT, { folders: rootFolders, tracks: [] });
  }

  async listFolder(folderId: string): Promise<FolderListing> {
    await new Promise((r) => setTimeout(r, 120));
    const l = this.listings.get(folderId);
    if (!l) throw new Error('Pasta não encontrada');
    return l;
  }

  async getFolder(folderId: string): Promise<Folder> {
    const f = this.folders.get(folderId);
    if (!f) throw new Error('Pasta não encontrada');
    return f;
  }

  getStreamUrl(track: Track): string {
    const hit = this.urls.get(track.id);
    if (hit) return hit;
    const url = URL.createObjectURL(sintetizar(track.id));
    this.urls.set(track.id, url);
    if (this.urls.size > 12) {
      const [k, v] = this.urls.entries().next().value as [string, string];
      URL.revokeObjectURL(v);
      this.urls.delete(k);
    }
    return url;
  }

  getCoverUrl(fileId: string): string {
    return fileId;
  }

  async buildIndex(_rootId: string, onProgress?: (done: number, total: number) => void): Promise<Track[]> {
    const all: Track[] = [];
    const ids = [...this.listings.keys()];
    ids.forEach((id, i) => {
      all.push(...this.listings.get(id)!.tracks);
      onProgress?.(i + 1, ids.length);
    });
    return all;
  }
}

/** Gera ~24 s de uma batida simples (WAV 22 kHz mono). */
function sintetizar(seedStr: string): Blob {
  let seed = 0;
  for (const c of seedStr) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  const r = rng(seed);
  const sr = 22050;
  const dur = 24;
  const n = sr * dur;
  const bpm = 90 + Math.floor(r() * 50);
  const beat = (60 / bpm) * sr;
  const base = 41.2 * Math.pow(2, Math.floor(r() * 7) / 12);
  const escala = [0, 3, 5, 7, 10, 12, 15];
  const melodia = Array.from({ length: 16 }, () => escala[Math.floor(r() * escala.length)]);
  const buf = new ArrayBuffer(44 + n * 2);
  const dv = new DataView(buf);
  const w = (o: number, s: string) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF');
  dv.setUint32(4, 36 + n * 2, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, sr, true);
  dv.setUint32(28, sr * 2, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  w(36, 'data');
  dv.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const pb = i % beat;
    const nb = Math.floor(i / beat);
    const kickEnv = Math.exp(-pb / (sr * 0.09));
    const kick = Math.sin(2 * Math.PI * (45 + 90 * kickEnv) * (pb / sr)) * kickEnv * 0.9;
    const nota = base * 2 * Math.pow(2, melodia[nb % 16] / 12);
    const half = beat / 2;
    const ph = i % half;
    const arpEnv = Math.exp(-ph / (sr * 0.12));
    const arp = (Math.sin(2 * Math.PI * nota * 2 * t) > 0 ? 1 : -1) * arpEnv * 0.12;
    const bass = Math.sin(2 * Math.PI * base * t) * 0.35 * (0.6 + 0.4 * Math.sin((2 * Math.PI * pb) / beat));
    const hat = nb % 2 === 1 && pb < sr * 0.03 ? (r() * 2 - 1) * 0.15 : 0;
    const fade = Math.min(1, t / 0.5, (dur - t) / 1.2);
    const v = Math.max(-1, Math.min(1, (kick + arp + bass + hat) * fade * 0.8));
    dv.setInt16(44 + i * 2, v * 32767, true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}
