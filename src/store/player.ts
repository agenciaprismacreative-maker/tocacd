import { create } from 'zustand';
import { engine } from '@/audio/AudioEngine';
import { coverUrl, foraDoAcervo, type Track } from '@/sources';
import { kvGet, kvSet } from '@/db/db';
import { nomePasta } from '@/lib/names';
import { useLibrary } from './library';
import { useSettings } from './settings';
import { faixasDaPastaVizinha, filaEhPasta } from '@/features/library/proximaPasta';
import { estaSalva, manterLocais, urlSincrona, urlTocavel, useOffline } from '@/features/offline/offline';
import { garantirLinks, linkPronto } from '@/features/conta/links';
import { bloqueada, pedirAssinatura } from '@/features/conta/bloqueio';
import { useCatalogo } from '@/features/search/catalogo';
import { CONFERIR_ACERVO } from '@/features/conta/acervo';
import { toast } from '@/components/ui/Toast';
import { config } from '@/lib/config';

export type Repeat = 'off' | 'all' | 'one';

interface PlayerState {
  queue: Track[];
  base: Track[]; // fila na ordem original (para desligar o aleatório)
  index: number;
  shuffle: boolean;
  repeat: Repeat;
  playing: boolean;
  buffering: boolean;
  duration: number;
  expanded: boolean;
  aviso: string | null;
  avisoConexao: boolean;
  restaurado: boolean;

  atual: () => Track | null;
  tocarLista: (tracks: Track[], inicio?: number, opts?: { shuffle?: boolean }) => void;
  irPara: (i: number) => void;
  alternar: () => void;
  tocar: () => void;
  pausar: () => void;
  proxima: (auto?: boolean) => void;
  anterior: () => void;
  seek: (t: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  tocarEmSeguida: (t: Track) => void;
  adicionarAFila: (t: Track) => void;
  removerDaFila: (i: number) => void;
  reordenarFila: (de: number, para: number) => void;
  /** Marca/desmarca "não curti"; se for a faixa atual, pula para a próxima. */
  naoCurtir: (t: Track) => boolean;
  setExpanded: (v: boolean) => void;
  fecharAviso: () => void;
}

function embaralhar<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

let falhasSeguidas = 0;
/** Última falha contada: o navegador avisa a mesma falha duas vezes (evento e play recusado). */
let ultimaFalha = { id: '', em: 0 };

/** Saiu do repertório (e não está baixada): fica na fila ou playlist antiga, mas não é tocada. */
const saiuDoRepertorio = (t: Track) => foraDoAcervo(t.id) && !estaSalva(t);

/** Próxima faixa da fila que não foi marcada como "não curti". */
export function proximaPermitida(queue: Track[], index: number, circular: boolean): number | null {
  const dl = useLibrary.getState().dislikes;
  const n = queue.length;
  for (let passo = 1; passo <= n; passo++) {
    const i = index + passo;
    if (i >= n && !circular) return null;
    const k = i % n;
    if (k === index) return null;
    if (!dl.has(queue[k].id) && !bloqueada(queue[k]) && !saiuDoRepertorio(queue[k])) return k;
  }
  return null;
}
let timerPular: ReturnType<typeof setTimeout> | null = null;
/** Música baixada sendo lida do aparelho (enquanto isso, eventos da anterior são ignorados). */
let carregandoLocal: string | null = null;
/** Id da próxima música já preparada (endereço local pronto). */
let proximaPreparada: string | undefined;

export const usePlayer = create<PlayerState>()((set, get) => {
  const carregar = (autoplay: boolean, startAt?: number) => {
    const t = get().atual();
    if (timerPular) clearTimeout(timerPular);
    if (!t) {
      engine.stop();
      engine.setMediaInfo(null);
      return;
    }
    set({ duration: 0, buffering: autoplay, aviso: null });
    const pronta = urlSincrona(t, linkPronto);
    if (pronta) {
      // endereço já pronto (internet, link já assinado, ou baixada já preparada no "quase no fim"):
      // carrega na hora, sem intervalo: essencial com a tela bloqueada, senão o iPhone adormece o app
      carregandoLocal = null;
      engine.load(pronta, t.id, { autoplay, startAt });
      manterLocais([t.id, proximaPreparada]);
    } else {
      // baixada (lê do aparelho) ou link ainda não assinado. Para a anterior e marca o carregamento
      // pendente (assim o "fim" da anterior não pula uma faixa nem o "voltar" mexe na faixa errada)
      engine.pause();
      carregandoLocal = t.id;
      urlTocavel(t)
        .then((u) => {
          if (carregandoLocal === t.id) carregandoLocal = null;
          if (get().atual()?.id !== t.id) return;
          engine.load(u, t.id, { autoplay, startAt });
          manterLocais([t.id, proximaPreparada]);
        })
        .catch(() => {
          if (carregandoLocal === t.id) carregandoLocal = null;
          set({ buffering: false, aviso: 'Sem conexão para tocar esta música.' });
        });
    }
    engine.setMediaInfo({
      title: t.title,
      artist: t.artist,
      album: nomePasta(t.folderPath[t.folderPath.length - 1] ?? ''),
      artwork: coverUrl(t.coverFileId),
    });
    if (autoplay) useLibrary.getState().registrarTocada(t);
  };

  const proximoIndice = (auto: boolean): number | null => {
    const { index, queue, repeat } = get();
    if (auto && repeat === 'one') return index;
    return proximaPermitida(queue, index, repeat === 'all') ?? (repeat === 'all' && queue.length ? index : null);
  };

  return {
    queue: [],
    base: [],
    index: 0,
    shuffle: false,
    repeat: 'off',
    playing: false,
    buffering: false,
    duration: 0,
    expanded: false,
    aviso: null,
    avisoConexao: false,
    restaurado: false,

    atual: () => get().queue[get().index] ?? null,

    tocarLista: (tracks, inicio = 0, opts) => {
      if (!tracks.length) return;
      // teste grátis: música bloqueada -> convida a assinar; toca a primeira liberada da lista
      if (bloqueada(tracks[Math.max(0, Math.min(inicio, tracks.length - 1))])) {
        pedirAssinatura();
        const livre = tracks.findIndex((t) => !bloqueada(t));
        if (livre < 0 || !opts?.shuffle) return;
        inicio = livre;
      }
      if (saiuDoRepertorio(tracks[Math.max(0, Math.min(inicio, tracks.length - 1))])) {
        const livre = proximaPermitida(tracks, inicio, true);
        toast('Esta música saiu do repertório');
        if (livre === null) return;
        inicio = livre;
      }
      const shuffle = opts?.shuffle ?? get().shuffle;
      const i = Math.max(0, Math.min(inicio, tracks.length - 1));
      falhasSeguidas = 0;
      if (shuffle) {
        // aleatório a partir da faixa tocada; "Aleatório" sem faixa escolhida sorteia a primeira
        const dl = useLibrary.getState().dislikes;
        const permitidas = tracks.map((_, k) => k).filter((k) => !dl.has(tracks[k].id) && !bloqueada(tracks[k]) && !saiuDoRepertorio(tracks[k]));
        const primeira =
          opts?.shuffle && inicio === 0
            ? (permitidas.length ? permitidas[Math.floor(Math.random() * permitidas.length)] : 0)
            : i;
        const resto = tracks.filter((_, k) => k !== primeira);
        set({ base: tracks, queue: [tracks[primeira], ...embaralhar(resto)], index: 0, shuffle: true, avisoConexao: false });
      } else {
        set({ base: tracks, queue: tracks, index: i, shuffle: false, avisoConexao: false });
      }
      carregar(true);
    },

    irPara: (i) => {
      if (i < 0 || i >= get().queue.length) return;
      if (bloqueada(get().queue[i])) return pedirAssinatura();
      if (saiuDoRepertorio(get().queue[i])) return toast('Esta música saiu do repertório');
      falhasSeguidas = 0;
      set({ index: i, avisoConexao: false });
      carregar(true);
    },

    alternar: () => (engine.paused ? get().tocar() : get().pausar()),
    tocar: () => {
      const t = get().atual();
      if (!t) return;
      // sessão antiga parada numa música que saiu do repertório: segue para a próxima
      if (saiuDoRepertorio(t)) return get().proxima();
      if (!engine.currentId) {
        carregar(true);
        return;
      }
      set({ avisoConexao: false });
      engine.play();
    },
    pausar: () => engine.pause(),

    proxima: (auto = false) => {
      const prox = proximoIndice(auto);
      if (prox === null) {
        // fim de uma pasta tocando sozinha: segue para a próxima pasta, como no som do carro
        const fila = get().queue;
        if (filaEhPasta(fila)) {
          const seguintes = faixasDaPastaVizinha(fila[0].folderId, 1);
          if (seguintes.length && seguintes[0].folderId !== fila[0].folderId) {
            const inicio = get().shuffle ? Math.floor(Math.random() * seguintes.length) : 0;
            get().tocarLista(seguintes, inicio);
            return;
          }
        }
        // fim da fila: volta para o início e pausa
        engine.pause();
        engine.seek(0);
        return;
      }
      if (prox === get().index) {
        engine.seek(0);
        engine.play();
        return;
      }
      if (prox === 0 && get().shuffle && get().queue.length > 2) {
        // nova volta no aleatório: embaralha de novo, sem começar pela que acabou nem por uma "não curti"
        const ultima = get().atual()?.id;
        let nova = embaralhar(get().queue);
        if (nova[0]?.id === ultima) nova = [...nova.slice(1), nova[0]];
        const inicio = proximaPermitida(nova, -1, false) ?? 0;
        set({ queue: nova, index: inicio });
        carregar(true);
        return;
      }
      set({ index: prox });
      carregar(true);
    },

    anterior: () => {
      if ((!carregandoLocal && engine.currentTime > 3) || get().index === 0) {
        engine.seek(0);
        return;
      }
      let i = get().index - 1;
      while (i > 0 && saiuDoRepertorio(get().queue[i])) i--;
      if (saiuDoRepertorio(get().queue[i])) {
        engine.seek(0);
        return;
      }
      set({ index: i });
      carregar(!engine.paused || get().playing);
    },

    seek: (t) => engine.seek(t),

    toggleShuffle: () => {
      const { shuffle, base, queue, index } = get();
      const atual = queue[index];
      if (!atual) {
        set({ shuffle: !shuffle });
        return;
      }
      if (!shuffle) {
        const resto = base.filter((t) => t.id !== atual.id);
        set({ shuffle: true, queue: [atual, ...embaralhar(resto)], index: 0 });
      } else {
        const i = base.findIndex((t) => t.id === atual.id);
        set({ shuffle: false, queue: base, index: Math.max(0, i) });
      }
    },

    cycleRepeat: () => {
      const r = get().repeat;
      set({ repeat: r === 'off' ? 'all' : r === 'all' ? 'one' : 'off' });
    },

    tocarEmSeguida: (t) => {
      const { queue, index, base } = get();
      if (!queue.length) {
        get().tocarLista([t], 0);
        return;
      }
      const q = queue.slice();
      q.splice(index + 1, 0, t);
      set({ queue: q, base: [...base, t] });
    },

    adicionarAFila: (t) => {
      const { queue, base } = get();
      if (!queue.length) {
        get().tocarLista([t], 0);
        return;
      }
      set({ queue: [...queue, t], base: [...base, t] });
    },

    removerDaFila: (i) => {
      const { queue, index, base } = get();
      if (i === index || i < 0 || i >= queue.length) return;
      const removida = queue[i];
      const q = queue.filter((_, k) => k !== i);
      const bi = base.findIndex((t) => t.id === removida.id);
      set({
        queue: q,
        base: bi >= 0 ? base.filter((_, k) => k !== bi) : base,
        index: i < index ? index - 1 : index,
      });
    },

    reordenarFila: (de, para) => {
      const { queue, index } = get();
      if (de === para) return;
      const q = queue.slice();
      const [x] = q.splice(de, 1);
      q.splice(para, 0, x);
      let ni = index;
      if (de === index) ni = para;
      else if (de < index && para >= index) ni = index - 1;
      else if (de > index && para <= index) ni = index + 1;
      set({ queue: q, index: ni });
    },

    naoCurtir: (t) => {
      const marcou = useLibrary.getState().toggleDislike(t);
      if (marcou && get().atual()?.id === t.id && get().queue.length > 1) get().proxima();
      return marcou;
    },
    setExpanded: (expanded) => set({ expanded }),
    fecharAviso: () => set({ aviso: null, avisoConexao: false }),
  };
});

// ---------- Ligação com o AudioEngine ----------
let iniciado = false;

export function iniciarPlayer() {
  if (iniciado) return;
  iniciado = true;
  const st = usePlayer;

  engine.setVolume(useSettings.getState().volume);
  useSettings.subscribe((s, p) => s.volume !== p.volume && engine.setVolume(s.volume));

  // contas: já pede os links das próximas músicas da fila (a troca fica instantânea, mesmo bloqueado)
  if (config.contas) {
    let ultimo = '';
    st.subscribe((s) => {
      const proximas = s.queue.slice(s.index, s.index + 25).filter((t) => !estaSalva(t));
      const marca = proximas.map((t) => t.id).join('|');
      if (!proximas.length || marca === ultimo) return;
      ultimo = marca;
      void garantirLinks(proximas).catch(() => undefined);
    });
  }
  engine.setReforco(useSettings.getState().reforco);
  // iPhone: o "volume pelo app" (Web Audio) travava a música em segundo plano; desligado de vez
  if (useSettings.getState().volumeApp) useSettings.getState().setVolumeApp(false);
  useSettings.subscribe((s, p) => {
    if (s.reforco !== p.reforco) engine.setReforco(s.reforco);
  });

  engine.on('play', () => {
    st.setState({ playing: true });
    engine.setPlaybackState('playing');
  });
  engine.on('pause', () => {
    st.setState({ playing: false, buffering: false });
    engine.setPlaybackState('paused');
  });
  engine.on('waiting', () => st.setState({ buffering: true }));
  engine.on('playing', () => {
    st.setState({ buffering: false, playing: !engine.paused });
    if (!engine.paused) {
      falhasSeguidas = 0;
      if (st.getState().aviso) st.setState({ aviso: null });
    }
  });
  engine.on('durationchange', () => st.setState({ duration: engine.duration }));
  engine.on('ended', () => {
    if (carregandoLocal) return; // a próxima já está sendo lida do aparelho
    st.getState().proxima(true);
  });
  engine.on('nearend', () => {
    const s = st.getState();
    const { index, queue, repeat } = s;
    const prox = repeat === 'one' ? null : proximaPermitida(queue, index, repeat === 'all' && !s.shuffle);
    let t: Track | null = null;
    if (prox !== null) t = queue[prox];
    else if (repeat === 'off' && filaEhPasta(queue) && !s.shuffle) {
      // última música da pasta: já deixa a primeira da próxima pasta pronta
      const seguinte = faixasDaPastaVizinha(queue[0].folderId, 1)[0];
      if (seguinte && seguinte.folderId !== queue[0].folderId) t = seguinte;
    }
    if (!t) return;
    const alvo = t;
    proximaPreparada = alvo.id;
    void urlTocavel(alvo).then((u) => {
      if (proximaPreparada === alvo.id) engine.preload(u, alvo.id);
    });
  });
  engine.on('error', () => {
    const idErro = engine.currentId;
    if (idErro && idErro === ultimaFalha.id && Date.now() - ultimaFalha.em < 1500) return;
    ultimaFalha = { id: idErro ?? '', em: Date.now() };
    const s = st.getState();
    const t = s.atual();
    if (t && t.id === idErro && saiuDoRepertorio(t)) {
      if (!s.playing && !s.buffering) return;
      if (proximaPermitida(s.queue, s.index, true) !== null) return s.proxima();
    }
    // com internet e mesmo assim não abriu: a lista pode ter mudado agora
    if (navigator.onLine) window.dispatchEvent(new Event(CONFERIR_ACERVO));
    falhasSeguidas++;
    if (falhasSeguidas >= 3) {
      engine.pause();
      st.setState({ playing: false, buffering: false, aviso: null, avisoConexao: true });
      return;
    }
    const ia = st.getState().buffering || st.getState().playing;
    if (!ia) {
      // faixa carregada sem tocar (ex.: retomando a sessão sem internet): não sai pulando sozinho
      st.setState({ aviso: 'Não foi possível carregar esta faixa.', buffering: false });
      return;
    }
    st.setState({ aviso: 'Não foi possível tocar esta faixa. Pulando…', buffering: false });
    if (timerPular) clearTimeout(timerPular);
    // em segundo plano o temporizador pode nem rodar (app adormecido): pula na hora
    if (document.visibilityState === 'hidden') {
      st.getState().proxima(true);
      return;
    }
    timerPular = setTimeout(() => {
      if (engine.currentId === idErro) st.getState().proxima(true);
    }, 3000);
  });

  engine.setMediaHandlers({
    play: () => st.getState().tocar(),
    pause: () => st.getState().pausar(),
    next: () => st.getState().proxima(),
    prev: () => st.getState().anterior(),
  });

  void restaurarSessao().then(tirarDaFilaOQueSaiu);
  persistirSessao();
  // repertório novo carregado: a fila guardada pode ter música que não existe mais
  useCatalogo.subscribe((s, p) => {
    if (s.status === 'pronto' && p.status !== 'pronto') tirarDaFilaOQueSaiu();
  });
}

/** Tira da fila as músicas que saíram do repertório. A que está tocando segue até o fim. */
function tirarDaFilaOQueSaiu() {
  const { queue, base, index, shuffle } = usePlayer.getState();
  const atual = queue[index];
  if (!atual || !queue.some(saiuDoRepertorio)) return;
  const fica = (t: Track) => (t === atual && !engine.paused) || !saiuDoRepertorio(t);
  const nova = queue.filter(fica);
  const seguinte = queue.slice(index).find(fica) ?? nova[0];
  usePlayer.setState({ queue: nova, base: shuffle ? base.filter(fica) : nova, index: Math.max(0, nova.indexOf(seguinte)), aviso: null });
  if (seguinte === atual) return;
  engine.stop();
  engine.setMediaInfo(null);
}

// ---------- Retomar sessão ----------
interface Sessao {
  queue: Track[];
  base: Track[];
  index: number;
  shuffle: boolean;
  repeat: Repeat;
  posicao: number;
}

async function restaurarSessao() {
  const [s] = await Promise.all([kvGet<Sessao>('sessao'), useOffline.getState().iniciar()]);
  // o usuário já começou a tocar algo enquanto lia a sessão: não atropela
  if (engine.currentId || usePlayer.getState().queue.length) {
    usePlayer.setState({ restaurado: true });
    return;
  }
  if (s && Array.isArray(s.queue) && s.queue.length) {
    usePlayer.setState({
      queue: s.queue,
      base: s.base?.length ? s.base : s.queue,
      index: Math.min(s.index, s.queue.length - 1),
      shuffle: !!s.shuffle,
      repeat: s.repeat ?? 'off',
    });
    const t = usePlayer.getState().atual();
    if (t) {
      // sem tocar automaticamente
      void urlTocavel(t).then((u) => engine.load(u, t.id, { autoplay: false, startAt: s.posicao }));
      engine.setMediaInfo({
        title: t.title,
        artist: t.artist,
        album: nomePasta(t.folderPath[t.folderPath.length - 1] ?? ''),
        artwork: coverUrl(t.coverFileId),
      });
    }
  }
  usePlayer.setState({ restaurado: true });
}

function persistirSessao() {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const salvar = () => {
    const s = usePlayer.getState();
    if (!s.restaurado) return;
    const dados: Sessao = {
      queue: s.queue,
      base: s.base,
      index: s.index,
      shuffle: s.shuffle,
      repeat: s.repeat,
      posicao: engine.currentTime,
    };
    kvSet('sessao', dados);
  };
  const agendar = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(salvar, 600);
  };
  usePlayer.subscribe((s, p) => {
    if (s.queue !== p.queue || s.index !== p.index || s.shuffle !== p.shuffle || s.repeat !== p.repeat || s.playing !== p.playing) {
      agendar();
    }
  });
  setInterval(() => !engine.paused && salvar(), 5000);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && salvar());
  window.addEventListener('pagehide', salvar);
}
