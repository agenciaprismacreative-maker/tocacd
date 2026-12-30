import { isIOS } from '@/lib/platform';

export type EngineEvent =
  | 'play'
  | 'pause'
  | 'waiting'
  | 'playing'
  | 'ended'
  | 'error'
  | 'durationchange'
  | 'nearend'
  | 'seeked';

export interface MediaInfo {
  title: string;
  artist: string;
  album: string;
  artwork?: string;
}

type Handler = () => void;

export interface ControlesMidia {
  play: Handler;
  pause: Handler;
  next: Handler;
  prev: Handler;
}

/**
 * Motor de áudio único, fora do React. Usa dois elementos <audio>:
 * `cur` toca a faixa atual e `nxt` pré-carrega a próxima a partir de 75%.
 * A interface só envia comandos e assina eventos.
 */
class AudioEngine {
  private cur!: HTMLAudioElement;
  private nxt!: HTMLAudioElement;
  private curId: string | null = null;
  private nxtId: string | null = null;
  /** Dados da última troca para o elemento pré-carregado (para desfazer se o sistema bloquear o play). */
  private troca: { url: string; id: string; anterior: HTMLAudioElement } | null = null;
  private nearEndFired = false;
  private pendingSeek: number | null = null;
  private listeners = new Map<EngineEvent, Set<Handler>>();
  private lastPositionUpdate = 0;

  // Visualizador real (Web Audio). Nunca usado no iOS/iPadOS.
  private cors = false;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  /** Volume e reforço aplicados no Web Audio (permite volume no iPhone e passar de 100%). */
  private ganho: GainNode | null = null;
  private limitador: DynamicsCompressorNode | null = null;
  private volume = 1;
  private reforco = 1;
  /** iPhone/iPad: usuário aceitou controlar o volume pelo app (o som passa pelo Web Audio). */
  private volumeApp = false;
  /** O sinal do analisador já sai com o volume do elemento aplicado? (medido no navegador) */
  analiseIncluiVolume = false;
  private conectados = new WeakSet<HTMLAudioElement>();
  private corsCarregado = new WeakMap<HTMLAudioElement, boolean>();

  constructor() {
    if (typeof document === 'undefined') return;
    this.cur = this.criarElemento();
    this.nxt = this.criarElemento();
    // no primeiro toque, "libera" o segundo elemento (iOS/Android exigem gesto por elemento)
    const liberar = () => {
      this.desbloquear(this.nxt);
      this.desbloquear(this.cur);
      document.removeEventListener('pointerdown', liberar, true);
      document.removeEventListener('keydown', liberar, true);
    };
    document.addEventListener('pointerdown', liberar, true);
    document.addEventListener('keydown', liberar, true);
    // o iPhone suspende o áudio ao bloquear/trocar de app: retoma ao voltar
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => undefined);
    });
  }

  /** Toca um silêncio curtíssimo num elemento vazio para ele poder tocar depois sem toque do usuário. */
  private desbloquear(el: HTMLAudioElement) {
    if (el.getAttribute('src')) return;
    try {
      el.src = SILENCIO;
      const p = el.play();
      const fim = () => {
        if (el.getAttribute('src') === SILENCIO) {
          el.pause();
          el.removeAttribute('src');
          el.load();
        }
      };
      if (p) p.then(fim, fim);
      else fim();
    } catch {
      /* ignore */
    }
  }

  private criarElemento(): HTMLAudioElement {
    const el = document.createElement('audio');
    el.preload = 'auto';
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', '');
    // dentro da página (escondido): o iPhone mantém o som em segundo plano com mais confiança
    el.style.display = 'none';
    el.muted = this.mudo;
    el.setAttribute('aria-hidden', 'true');
    (document.body ?? document.documentElement).appendChild(el);
    if (this.cors) el.crossOrigin = 'anonymous';
    const so = (fn: () => void) => () => {
      if (el === this.cur) fn();
    };
    el.addEventListener('play', so(() => this.emit('play')));
    el.addEventListener('pause', so(() => this.emit('pause')));
    el.addEventListener('waiting', so(() => this.emit('waiting')));
    el.addEventListener(
      'playing',
      so(() => {
        this.registrarControles();
        this.emit('playing');
      }),
    );
    el.addEventListener('canplay', so(() => this.emit('playing')));
    el.addEventListener('ended', so(() => this.emit('ended')));
    el.addEventListener('seeked', so(() => this.emit('seeked')));
    el.addEventListener(
      'error',
      so(() => {
        if (el.getAttribute('src')) this.emit('error');
      }),
    );
    el.addEventListener(
      'loadedmetadata',
      so(() => {
        if (this.pendingSeek != null) {
          try {
            el.currentTime = Math.min(this.pendingSeek, Math.max(0, (el.duration || 0) - 1));
          } catch {
            /* ignore */
          }
          this.pendingSeek = null;
        }
        this.emit('durationchange');
        this.atualizarPosicao();
      }),
    );
    el.addEventListener(
      'durationchange',
      so(() => {
        this.emit('durationchange');
        this.atualizarPosicao();
      }),
    );
    el.addEventListener(
      'timeupdate',
      so(() => {
        const d = el.duration;
        if (!this.nearEndFired && Number.isFinite(d) && d > 0 && el.currentTime / d >= 0.75) {
          this.nearEndFired = true;
          this.emit('nearend');
        }
        const agora = performance.now();
        if (agora - this.lastPositionUpdate > 1000) {
          this.lastPositionUpdate = agora;
          this.atualizarPosicao();
        }
      }),
    );
    return el;
  }

  on(ev: EngineEvent, fn: Handler): () => void {
    let s = this.listeners.get(ev);
    if (!s) this.listeners.set(ev, (s = new Set()));
    s.add(fn);
    return () => s!.delete(fn);
  }

  private emit(ev: EngineEvent) {
    this.listeners.get(ev)?.forEach((fn) => fn());
  }

  get currentId() {
    return this.curId;
  }
  get currentTime() {
    return this.cur?.currentTime ?? 0;
  }
  get duration() {
    const d = this.cur?.duration;
    return Number.isFinite(d) ? d : 0;
  }
  get paused() {
    return this.cur?.paused ?? true;
  }
  get buffering() {
    return !!this.cur && !this.cur.paused && this.cur.readyState < 3;
  }
  get preloadedId() {
    return this.nxtId;
  }

  /** Carrega a faixa. Se ela já estiver pré-carregada, troca os elementos sem silêncio. */
  load(url: string, id: string, opts: { autoplay: boolean; startAt?: number }) {
    this.nearEndFired = false;
    this.pendingSeek = opts.startAt && opts.startAt > 0 ? opts.startAt : null;

    this.troca = null;
    // Troca sem silêncio (gapless) só com a tela ativa e fora do iOS. Em segundo plano / tela
    // desligada o sistema pode impedir outro elemento de começar a tocar sozinho: aí a próxima
    // música entra no mesmo elemento que já estava tocando (o que o sistema sempre permite).
    const podeTrocar = !isIOS && document.visibilityState === 'visible';
    if (this.nxtId === id && this.nxt.getAttribute('src') && !podeTrocar) {
      this.limpar(this.nxt);
      this.nxtId = null;
    }
    if (this.nxtId === id && this.nxt.getAttribute('src')) {
      const antigo = this.cur;
      this.troca = { url, id, anterior: antigo };
      this.cur = this.nxt;
      this.nxt = antigo;
      this.curId = id;
      this.limpar(this.nxt);
      this.nxtId = null;
      if (this.pendingSeek != null && this.cur.readyState >= 1) {
        this.cur.currentTime = this.pendingSeek;
        this.pendingSeek = null;
      }
      this.emit('durationchange');
    } else {
      this.cur.pause();
      this.prepararCors(this.cur);
      this.cur.src = url;
      this.cur.load();
      this.curId = id;
    }
    this.conectarSePossivel(this.cur);
    if (opts.autoplay) this.play();
    else this.emit('pause');
  }

  preload(url: string, id: string) {
    if (this.nxtId === id || this.curId === id) return;
    this.prepararCors(this.nxt);
    this.nxt.src = url;
    this.nxt.load();
    this.nxtId = id;
  }

  private limpar(el: HTMLAudioElement) {
    el.pause();
    el.removeAttribute('src');
    try {
      el.load();
    } catch {
      /* ignore */
    }
  }

  play(): Promise<void> {
    if (!this.cur.getAttribute('src')) return Promise.resolve();
    this.ctx?.state === 'suspended' && this.ctx.resume().catch(() => undefined);
    const p = this.cur.play();
    return p
      ? p.catch((e: unknown) => {
          // NotAllowedError: o navegador exige um toque do usuário (iOS). Fica pausado.
          if ((e as DOMException)?.name === 'NotAllowedError') {
            // bloqueado no elemento pré-carregado: tenta de novo no elemento que estava tocando
            const tr = this.troca;
            if (tr && this.cur !== tr.anterior) {
              this.troca = null;
              const bloqueado = this.cur;
              this.cur = tr.anterior;
              this.nxt = bloqueado;
              this.limpar(this.nxt);
              this.prepararCors(this.cur);
              this.cur.src = tr.url;
              this.cur.load();
              this.conectarSePossivel(this.cur);
              return this.play();
            }
            this.emit('pause');
          }
          else if ((e as DOMException)?.name !== 'AbortError') this.emit('error');
        })
      : Promise.resolve();
  }

  pause() {
    this.cur?.pause();
  }

  seek(t: number) {
    if (!this.cur) return;
    const d = this.duration;
    this.cur.currentTime = Math.max(0, d ? Math.min(t, d - 0.25) : t);
    this.atualizarPosicao();
  }

  stop() {
    this.limpar(this.cur);
    this.limpar(this.nxt);
    this.curId = this.nxtId = null;
    this.emit('pause');
  }

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    this.aplicarVolume();
  }

  /** Reforço de volume (1 = normal, até 2 = dobro), com limitador para não distorcer. */
  setReforco(r: number) {
    this.reforco = Math.max(1, Math.min(2, r));
    this.aplicarVolume();
  }

  /** Mudo que funciona também no iPhone (lá o volume é ignorado, mas "muted" vale). */
  setMudo(m: boolean) {
    this.cur.muted = m;
    this.nxt.muted = m;
    this.mudo = m;
  }
  private mudo = false;

  /** O reforço de volume está valendo na faixa atual? (só com o som passando pelo Web Audio) */
  get reforcoAtivo() {
    return !!this.ganho && this.conectados.has(this.cur);
  }

  /** O volume do app tem efeito agora? (no iPhone só com o volume pelo app ligado) */
  get volumeFunciona() {
    return !isIOS || (this.volumeApp && this.conectados.has(this.cur));
  }

  get volumeAppLigado() {
    return this.volumeApp;
  }

  /**
   * iPhone/iPad: o elemento de áudio ignora o volume definido por sites. Ligando isto, o som passa
   * pelo Web Audio, onde o volume (e o reforço) funcionam. Deve ser chamado a partir de um toque.
   */
  setVolumeApp(on: boolean) {
    if (on === this.volumeApp) return;
    this.volumeApp = on;
    if (on) {
      if (!this.cors) {
        this.cors = true;
        this.religar();
      }
    } else if (isIOS) {
      this.desativarCors();
    }
  }

  private aplicarVolume() {
    for (const el of [this.cur, this.nxt]) {
      if (!el) continue;
      // roteado pelo Web Audio: o elemento fica no máximo e quem controla é o ganho
      el.volume = this.conectados.has(el) && this.ganho ? 1 : this.volume;
    }
    if (this.ganho && this.ctx) {
      const alvo = this.volume * this.reforco;
      this.ganho.gain.setTargetAtTime(alvo, this.ctx.currentTime, 0.03);
      // com reforço o compressor soma ganho automático: limiar mais baixo para os picos não estourarem
      if (this.limitador) this.limitador.threshold.value = this.reforco > 1 ? -6 : 0;
    }
  }

  /** Recarrega a faixa atual no mesmo ponto (para passar a usar o Web Audio). */
  private religar() {
    const src = this.cur.getAttribute('src');
    const id = this.curId;
    if (!src || !id) return;
    const tocando = !this.cur.paused;
    const t = this.cur.currentTime;
    this.limpar(this.nxt);
    this.nxtId = null;
    this.curId = null;
    this.load(src, id, { autoplay: tocando, startAt: t });
  }

  // ---------- Media Session ----------
  setMediaInfo(info: MediaInfo | null) {
    if (!('mediaSession' in navigator)) return;
    if (!info) {
      navigator.mediaSession.metadata = null;
      return;
    }
    navigator.mediaSession.metadata = new MediaMetadata({
      title: info.title,
      artist: info.artist,
      album: info.album,
      artwork: info.artwork
        ? [
            { src: info.artwork, sizes: '512x512', type: 'image/jpeg' },
            { src: info.artwork, sizes: '256x256', type: 'image/jpeg' },
          ]
        : [{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }],
    });
  }

  setMediaHandlers(h: ControlesMidia) {
    this.controles = h;
    this.registrarControles();
  }
  private controles: ControlesMidia | null = null;

  /**
   * Registra os botões da tela bloqueada e da central de controle. Repetido a cada faixa que
   * começa: o iPhone monta os controles quando o som inicia, e o que foi registrado antes disso
   * pode se perder (aí ele mostra ±10 s no lugar de anterior/próxima).
   */
  private registrarControles() {
    const h = this.controles;
    if (!h || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const set = (a: MediaSessionAction, fn: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(a, fn);
      } catch {
        /* ação não suportada */
      }
    };
    // sem "avançar/voltar 10 s": com eles o iPhone e centrais do carro trocam faixa anterior/próxima por ±10 s
    set('seekforward', null);
    set('seekbackward', null);
    set('play', h.play);
    set('pause', h.pause);
    set('nexttrack', h.next);
    set('previoustrack', h.prev);
    set('seekto', (d) => d.seekTime != null && this.seek(d.seekTime));
  }

  setPlaybackState(s: 'playing' | 'paused' | 'none') {
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = s;
  }

  private atualizarPosicao() {
    if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return;
    const d = this.duration;
    if (!d) return;
    try {
      navigator.mediaSession.setPositionState({
        duration: d,
        position: Math.min(this.currentTime, d),
        playbackRate: this.cur.playbackRate || 1,
      });
    } catch {
      /* ignore */
    }
  }

  // ---------- Visualizador real (Web Audio) ----------
  /** Visualizador real só fora do iOS. No iOS o Web Audio quebra o som em segundo plano. */
  get podeAnalisar() {
    return (!isIOS || this.volumeApp) && typeof AudioContext !== 'undefined';
  }

  /**
   * Liga o modo CORS para as próximas faixas. Só chamar depois de confirmar
   * que a origem envia cabeçalhos CORS; caso contrário a faixa ficaria muda.
   */
  ativarCors() {
    if (!this.podeAnalisar || this.cors) return;
    this.cors = true;
  }

  get corsAtivo() {
    return this.cors;
  }

  /** Desliga o visualizador real: recria os elementos sem roteamento Web Audio. */
  desativarCors() {
    if (!this.cors) return;
    this.cors = false;
    const vol = this.volume;
    const tocando = !this.cur.paused;
    const src = this.cur.getAttribute('src');
    const t = this.cur.currentTime;
    const id = this.curId;
    this.limpar(this.cur);
    this.limpar(this.nxt);
    this.cur.remove();
    this.nxt.remove();
    this.cur = this.criarElemento();
    this.nxt = this.criarElemento();
    this.setVolume(vol);
    this.nxtId = null;
    if (src && id) {
      this.curId = null;
      this.load(src, id, { autoplay: tocando, startAt: t });
    }
  }

  private prepararCors(el: HTMLAudioElement) {
    const querCors = this.cors;
    if (querCors) el.crossOrigin = 'anonymous';
    else if (!this.conectados.has(el)) el.removeAttribute('crossorigin');
    this.corsCarregado.set(el, querCors);
  }

  private conectarSePossivel(el: HTMLAudioElement) {
    if (!this.cors || !this.corsCarregado.get(el) || this.conectados.has(el)) return;
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 256;
        this.analyser.smoothingTimeConstant = 0.75;
        // faixa -> ganho (volume x reforço) -> limitador -> analisador -> saída
        this.ganho = this.ctx.createGain();
        this.limitador = this.ctx.createDynamicsCompressor();
        this.limitador.knee.value = 0;
        this.limitador.ratio.value = 20;
        this.limitador.attack.value = 0.003;
        this.limitador.release.value = 0.2;
        this.ganho.connect(this.limitador);
        this.limitador.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);
        this.analiseIncluiVolume = true;
      }
      const src = this.ctx.createMediaElementSource(el);
      src.connect(this.ganho!);
      this.conectados.add(el);
      this.aplicarVolume();
    } catch {
      /* sem Web Audio: segue no modo simulado */
    }
  }

  /** Analisador disponível somente quando a faixa atual está roteada pelo Web Audio. */
  getAnalyser(): AnalyserNode | null {
    if (!this.analyser || !this.conectados.has(this.cur) || !this.corsCarregado.get(this.cur)) return null;
    if (this.ctx?.state !== 'running') return null;
    return this.analyser;
  }
}

/** WAV de silêncio (~0,05 s) usado para liberar o elemento de áudio no primeiro toque. */
const SILENCIO =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';

export const engine = new AudioEngine();

/** Verifica se a origem do áudio permite leitura por CORS (necessário para o visualizador real). */
export async function testarCors(url: string): Promise<boolean> {
  if (url.startsWith('blob:')) return true;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(url, { headers: { Range: 'bytes=0-1' }, signal: ctrl.signal, mode: 'cors' });
    clearTimeout(t);
    ctrl.abort();
    return res.ok || res.status === 206;
  } catch {
    return false;
  }
}
