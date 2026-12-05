import { describe, expect, it } from 'vitest';
import { deveIgnorar, ehAudio, nomePasta, parseNomeArquivo, prioridadeCapa } from './names';
import { normalizar } from './normalize';
import { capaGerada } from './cover';

describe('parseNomeArquivo', () => {
  it('separa artista e música', () => {
    expect(parseNomeArquivo('Zé Vaqueiro - Letícia.mp3', '01 PISEIRO')).toEqual({ artist: 'Zé Vaqueiro', title: 'Letícia' });
  });
  it('remove numeração inicial em vários formatos', () => {
    expect(parseNomeArquivo('01 - Artista - Música.mp3', 'X')).toEqual({ artist: 'Artista', title: 'Música' });
    expect(parseNomeArquivo('01. Artista - Música.m4a', 'X')).toEqual({ artist: 'Artista', title: 'Música' });
    expect(parseNomeArquivo('07 Artista - Música.flac', 'X')).toEqual({ artist: 'Artista', title: 'Música' });
  });
  it('usa o nome da pasta como artista quando não há separador', () => {
    expect(parseNomeArquivo('03 Música_Solta.mp3', '02 FORRÓ')).toEqual({ artist: 'FORRÓ', title: 'Música Solta' });
  });
  it('normaliza underscores e espaços duplos', () => {
    expect(parseNomeArquivo('Banda__X   -  Som_Alto.mp3', 'P')).toEqual({ artist: 'Banda X', title: 'Som Alto' });
  });
  it('mantém nomes que são só números', () => {
    expect(parseNomeArquivo('2025.mp3', 'P').title).toBe('2025');
  });
});

describe('filtros', () => {
  it('reconhece áudio por extensão e ignora lixo', () => {
    expect(ehAudio('a.mp3')).toBe(true);
    expect(ehAudio('a.FLAC')).toBe(true);
    expect(ehAudio('a.wav', 'audio/wav')).toBe(true);
    expect(ehAudio('pack.zip', 'application/zip')).toBe(false);
    expect(ehAudio('desktop.ini')).toBe(false);
    expect(ehAudio('._a.mp3')).toBe(false);
    expect(deveIgnorar('Thumbs.db')).toBe(true);
  });
  it('prioriza capas', () => {
    expect(prioridadeCapa('CAPA.JPG')).toBe(0);
    expect(prioridadeCapa('folder.jpg')).toBe(4);
    expect(prioridadeCapa('foto.jpg')).toBe(-1);
  });
  it('limpa nome de pasta', () => {
    expect(nomePasta('01 PISEIRO')).toBe('PISEIRO');
    expect(nomePasta('02 - FORRÓ')).toBe('FORRÓ');
    expect(nomePasta('Arrocha')).toBe('Arrocha');
  });
});

describe('busca e capa', () => {
  it('normaliza sem acento', () => {
    expect(normalizar('Forró Paredão')).toBe('forro paredao');
  });
  it('capa gerada é determinística', () => {
    expect(capaGerada('01 PISEIRO')).toBe(capaGerada('01 PISEIRO'));
    expect(capaGerada('01 PISEIRO')).not.toBe(capaGerada('02 FORRÓ'));
  });
});

describe('nomes da atualização real', () => {
  it('remove assinaturas e numeração composta', () => {
    expect(nomePasta('01.2 FUNK RJ @VITUSINCERO')).toBe('FUNK RJ');
    expect(nomePasta('00 - DODO PRESSÃO 2027 @VSATUALIZACOES')).toBe('DODO PRESSÃO 2027');
    expect(parseNomeArquivo('03- Sem Ter Você.mp3', 'X').title).toBe('Sem Ter Você');
  });
});

describe('ordem música - artista (atualização dez26)', () => {
  const o = { ordem: 'musica-artista' as const };
  it('inverte os lados', () => {
    expect(parseNomeArquivo('02 AI CE ME LIGA - ZE VAQUEIRO.mp3', '00 SeleHits', { ...o, pastaEhArtista: false })).toEqual({ title: 'AI CE ME LIGA', artist: 'ZE VAQUEIRO' });
  });
  it('sufixo "Ao Vivo" fica no título', () => {
    expect(parseNomeArquivo('Se Eu Fosse Você - Ao Vivo.mp3', '07 Nattan', o)).toEqual({ title: 'Se Eu Fosse Você - Ao Vivo', artist: 'Nattan' });
  });
  it('pasta de gênero não vira artista; extensão dupla sai', () => {
    expect(parseNomeArquivo('Grafith Meu Mozão.mp3.mp3', '00 SeleHits', { ...o, pastaEhArtista: false })).toEqual({ title: 'Grafith Meu Mozão', artist: 'Vários artistas' });
  });
});

describe('casos reais da atualização', () => {
  const o = { ordem: 'musica-artista' as const };
  it('"Música - FUNK" não vira artista FUNK', () => {
    expect(parseNomeArquivo('26 TRAJADAO DE LALA - FUNK.mp3', '00 SeleHits', { ...o, pastaEhArtista: false })).toEqual({ title: 'TRAJADAO DE LALA', artist: 'Vários artistas' });
  });
  const pasta = '00 Wesley Safadão - Viva WS no Modo Prime';
  it('"Música - Artista - Álbum" descarta o álbum da pasta', () => {
    expect(parseNomeArquivo('01 - Vai Toma - Wesley Safadão - Viva WS no Modo Prime.mp3', pasta, o)).toEqual({ title: 'Vai Toma', artist: 'Wesley Safadão' });
  });
  it('pot-pourri mantém todas as músicas no título', () => {
    expect(parseNomeArquivo('06 - Na Frente do Cabaré - To Nem Aí - Carro de Playboy - Wesley Safadão - Viva WS no Modo Prime.mp3', pasta, o)).toEqual({
      title: 'Na Frente do Cabaré - To Nem Aí - Carro de Playboy',
      artist: 'Wesley Safadão',
    });
  });
});
