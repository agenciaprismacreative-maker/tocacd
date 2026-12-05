import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { usePlayer } from '@/store/player';
import { useSettings, type Iluminacao } from '@/store/settings';
import { useBreadcrumb, useFolder, useRootId } from '@/features/library/hooks';
import { useCatalogo } from '@/features/search/catalogo';
import { nomePasta } from '@/lib/names';
import { engine } from '@/audio/AudioEngine';
import { prefersReducedMotion } from '@/lib/platform';
import { DisplayMatriz } from './DisplayMatriz';
import { paraDisplay } from './fonte5x7';
import type { Track } from '@/sources';

export const CORES: Record<Iluminacao, { cor: string; nome: string }> = {
  ambar: { cor: '#FFB020', nome: 'AMBAR' },
  verde: { cor: '#5CFF6E', nome: 'VERDE' },
  vermelho: { cor: '#FF3B30', nome: 'VERMELHO' },
  azul: { cor: '#3CC8FF', nome: 'AZUL' },
  rgb: { cor: '#FF3BD4', nome: 'RGB' }, // a cor real gira o tempo todo (ver useIluminacaoRgb)
};
const ORDEM_COR: Iluminacao[] = ['ambar', 'verde', 'vermelho', 'azul', 'rgb'];
/** Cor da iluminação como variável CSS: no modo RGB ela muda a cada quadro sem rerender. */
const ILUM = 'var(--ilum)';
/** Mesma cor com transparência (0–100). */
const alfa = (pct: number) => `color-mix(in srgb, var(--ilum) ${pct}%, transparent)`;
/** Matiz do RGB no instante `ms` (volta completa a cada ~9 s). */
export const matizRgb = (ms: number) => (ms / 25) % 360;
const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const DISPS = ['MUSICA', 'ARTISTA', 'PASTA', 'RELOGIO'] as const;
const PASSOS_VOL = 40;

const p3 = (n: number) => String(Math.max(0, Math.min(999, n))).padStart(3, '0');
const mmss = (s: number) => {
  const t = Math.max(0, Math.floor(s || 0));
  return `${String(Math.floor(t / 60) % 100).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

type Item = { tipo: 'pasta'; id: string; nome: string } | { tipo: 'faixa'; t: Track; i: number };

/** Tecla física do painel, com a legenda iluminada na cor escolhida. */
function Tecla({
  rotulo,
  sub,
  onClick,
  aceso,
  cor,
  className = '',
  aria,
}: {
  rotulo: ReactNode;
  sub?: string;
  onClick: () => void;
  aceso?: boolean;
  cor: string;
  className?: string;
  aria: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={aria}
      aria-pressed={aceso}
      className={`relative flex min-h-[48px] select-none flex-col items-center justify-center rounded-md border border-black/80 bg-gradient-to-b from-[#2a2e33] to-[#141619] px-2 text-[13px] font-bold tracking-wider shadow-[0_2px_0_#000,inset_0_1px_0_rgba(255,255,255,0.08)] transition-transform active:translate-y-[1px] active:shadow-[0_1px_0_#000] ${className}`}
      style={{ color: cor, textShadow: `0 0 6px ${alfa(60)}` }}
    >
      <span className="leading-none">{rotulo}</span>
      {sub && <span className="mt-1 text-[9px] font-semibold leading-none tracking-[0.18em] text-white/45" style={{ textShadow: 'none' }}>{sub}</span>}
      {aceso !== undefined && (
        <span
          className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full"
          style={{ background: aceso ? cor : '#2a2a2a', boxShadow: aceso ? `0 0 6px ${cor}` : 'none' }}
        />
      )}
    </button>
  );
}

/**
 * Botão giratório (potenciômetro). Gira seguindo o dedo/mouse em círculo OU arrastando para
 * cima/baixo; a roda do mouse e as setas do teclado também giram. Toque rápido = apertar (PUSH);
 * segurar = voltar uma pasta. A rotação é aplicada direto no elemento (sem rerender a cada movimento).
 */
function Knob({
  onGirar,
  onApertar,
  onSegurar,
  cor,
  rotulo,
}: {
  onGirar: (d: number) => void;
  onApertar: () => void;
  onSegurar?: () => void;
  cor: string;
  rotulo: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const disco = useRef<HTMLDivElement>(null);
  const ang = useRef(0);
  const PASSO = 16; // graus por "clique" do potenciômetro
  const s = useRef<{ a: number; x: number; y: number; acc: number; total: number; segurou: boolean; timer: number; circular: boolean } | null>(null);
  const cbs = useRef({ onGirar, onApertar, onSegurar });
  cbs.current = { onGirar, onApertar, onSegurar };

  const girarVisual = (d: number) => {
    ang.current += d;
    if (disco.current) disco.current.style.transform = `rotate(${ang.current}deg)`;
  };
  const acumular = (d: number) => {
    const st = s.current;
    if (!st) return;
    st.acc += d;
    st.total += Math.abs(d);
    girarVisual(d);
    while (Math.abs(st.acc) >= PASSO) {
      const dir = Math.sign(st.acc);
      st.acc -= dir * PASSO;
      cbs.current.onGirar(dir);
      navigator.vibrate?.(3);
    }
  };
  const centro = () => {
    const r = ref.current!.getBoundingClientRect();
    return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, raio: r.width / 2 };
  };

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={rotulo}
      aria-valuetext={rotulo}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        const { cx, cy, raio } = centro();
        // começou na borda = giro em círculo; começou no miolo = arrastar para cima/baixo
        const circular = Math.hypot(e.clientX - cx, e.clientY - cy) > raio * 0.55;
        const timer = window.setTimeout(() => {
          const st = s.current;
          if (st && st.total < 8 && cbs.current.onSegurar) {
            st.segurou = true;
            navigator.vibrate?.(20);
            cbs.current.onSegurar();
          }
        }, 650);
        s.current = { a: Math.atan2(e.clientY - cy, e.clientX - cx), x: e.clientX, y: e.clientY, acc: 0, total: 0, segurou: false, timer, circular };
      }}
      onPointerMove={(e) => {
        const st = s.current;
        if (!st) return;
        const { cx, cy, raio } = centro();
        const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
        const a = Math.atan2(e.clientY - cy, e.clientX - cx);
        let d: number;
        if (st.circular && dist > raio * 0.25) {
          // giro em círculo: diferença de ângulo
          d = ((a - st.a) * 180) / Math.PI;
          if (d > 180) d -= 360;
          if (d < -180) d += 360;
        } else {
          // perto do centro o ângulo fica instável: usa arrastar (cima = horário)
          d = (st.y - e.clientY + (e.clientX - st.x)) * 1.3;
        }
        st.a = a;
        st.x = e.clientX;
        st.y = e.clientY;
        acumular(d);
      }}
      onPointerUp={() => {
        const st = s.current;
        if (st) {
          clearTimeout(st.timer);
          if (!st.segurou && st.total < 8) cbs.current.onApertar();
        }
        s.current = null;
      }}
      onPointerCancel={() => {
        if (s.current) clearTimeout(s.current.timer);
        s.current = null;
      }}
      onWheel={(e) => {
        const d = e.deltaY > 0 ? -1 : 1; // rolar para baixo abaixa
        girarVisual(d * PASSO);
        cbs.current.onGirar(d);
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault();
          girarVisual(PASSO);
          onGirar(1);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          e.preventDefault();
          girarVisual(-PASSO);
          onGirar(-1);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onApertar();
        } else if (e.key === 'Backspace' || e.key === 'Escape') {
          e.preventDefault();
          onSegurar?.();
        }
      }}
      className="relative aspect-square w-full max-w-[200px] cursor-grab touch-none select-none rounded-full outline-none focus-visible:ring-2 active:cursor-grabbing"
      style={{
        background: 'radial-gradient(circle at 50% 35%, #3a3f45 0%, #1b1e22 55%, #0b0c0e 100%)',
        boxShadow: `0 10px 30px rgba(0,0,0,0.7), inset 0 2px 2px rgba(255,255,255,0.08), 0 0 0 3px #0a0a0a, 0 0 0 5px ${alfa(20)}`,
      }}
    >
      {/* serrilhado (gira) */}
      <div
        ref={disco}
        className="absolute inset-[6%] rounded-full will-change-transform"
        style={{
          background: 'repeating-conic-gradient(from 0deg, #2b2f34 0deg 4deg, #15171a 4deg 8deg)',
          boxShadow: 'inset 0 0 12px rgba(0,0,0,0.8)',
        }}
      >
        <div className="absolute inset-[14%] rounded-full" style={{ background: 'radial-gradient(circle at 45% 35%, #33383e, #121417 70%)' }} />
        <span className="absolute left-1/2 top-[9%] h-[12%] w-[5%] -translate-x-1/2 rounded-full" style={{ background: cor, boxShadow: `0 0 8px ${cor}` }} />
      </div>
      <span className="pointer-events-none absolute inset-x-0 bottom-[30%] text-center text-[10px] font-bold tracking-[0.25em] text-white/40">PUSH</span>
    </div>
  );
}

export function Paredao() {
  const t = usePlayer((s) => s.queue[s.index]);
  const index = usePlayer((s) => s.index);
  const playing = usePlayer((s) => s.playing);
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  const setExpanded = usePlayer((s) => s.setExpanded);
  const volume = useSettings((s) => s.volume);
  const iluminacao = useSettings((s) => s.iluminacao);
  const setModo = useSettings((s) => s.setModo);
  const rootId = useRootId() ?? '';
  const corReal = CORES[iluminacao].cor;
  const cor = ILUM;
  const raiz = useRef<HTMLDivElement>(null);
  // RGB: gira a matiz da iluminação continuamente (só a variável CSS muda)
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    if (iluminacao !== 'rgb') {
      el.style.setProperty('--ilum', corReal);
      return;
    }
    let raf = 0;
    const passo = (t: number) => {
      el.style.setProperty('--ilum', `hsl(${matizRgb(t).toFixed(1)} 100% 58%)`);
      raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [iluminacao, corReal]);
  const reduzido = prefersReducedMotion();

  const [tela, setTela] = useState<'play' | 'lista' | 'abc'>('play');
  const [disp, setDisp] = useState(0);
  const [msg, setMsg] = useState<{ l1?: string; l2: string; ate: number } | null>(null);
  const [, setRelogio] = useState(0);
  const volAntes = useRef(0.5);

  // relógio da tela (tempo da faixa) — 4x por segundo basta para mm:ss
  useEffect(() => {
    const i = setInterval(() => setRelogio((x) => x + 1), 250);
    return () => clearInterval(i);
  }, []);
  const avisar = useCallback((l2: string, l1?: string) => setMsg({ l1, l2, ate: Date.now() + 1600 }), []);
  const msgAtiva = msg && msg.ate > Date.now() ? msg : null;

  // ----- pastas na ordem do acervo (para FOLDER ▲▼ e o número F) -----
  const entradas = useCatalogo((s) => s.entradas);
  const pastasComMusica = useMemo(() => {
    const ordem: string[] = [];
    const vistas = new Set<string>();
    for (const e of entradas) if (!vistas.has(e.t.folderId)) vistas.add(e.t.folderId), ordem.push(e.t.folderId);
    return ordem;
  }, [entradas]);
  const numPasta = t ? pastasComMusica.indexOf(t.folderId) + 1 : 0;

  const trocarPasta = (dir: number) => {
    if (!pastasComMusica.length) return avisar('CARREGANDO...');
    const atual = t ? pastasComMusica.indexOf(t.folderId) : -1;
    const n = pastasComMusica.length;
    const prox = pastasComMusica[(((atual + dir) % n) + n) % n];
    const faixas = entradas.filter((e) => e.t.folderId === prox).map((e) => e.t);
    if (!faixas.length) return;
    usePlayer.getState().tocarLista(faixas, 0, { shuffle: false });
    avisar(nomePasta(faixas[0].folderPath[faixas[0].folderPath.length - 1] ?? ''), `□ F${p3(pastasComMusica.indexOf(prox) + 1)}`);
  };

  // ----- volume (0–40, como nos aparelhos) -----
  const passoVol = Math.round(volume * PASSOS_VOL);
  const mudarVol = (d: number) => {
    const novo = Math.max(0, Math.min(PASSOS_VOL, passoVol + d));
    useSettings.getState().setVolume(novo / PASSOS_VOL);
    avisar(`VOLUME      ${String(novo).padStart(2, '0')}`);
  };
  const att = () => {
    if (volume > 0) {
      volAntes.current = volume;
      useSettings.getState().setVolume(0);
      avisar('ATT  ON');
    } else {
      useSettings.getState().setVolume(volAntes.current || 0.5);
      avisar('ATT  OFF');
    }
  };

  // ----- modo LISTA: navegação pasta a pasta, um item por vez -----
  const { data: trilhaAtual } = useBreadcrumb(t?.folderId);
  const [pilha, setPilha] = useState<string[]>([]);
  const [cursor, setCursor] = useState(0);
  const [letra, setLetra] = useState(0);
  const pastaLista = pilha[pilha.length - 1];
  const { data: conteudo } = useFolder(tela !== 'play' ? pastaLista : undefined);
  const { data: metaLista } = useBreadcrumb(tela !== 'play' ? pastaLista : undefined);
  const itens: Item[] = useMemo(() => {
    if (!conteudo) return [];
    return [
      ...conteudo.folders.map((f) => ({ tipo: 'pasta' as const, id: f.id, nome: nomePasta(f.name) })),
      ...conteudo.tracks.map((faixa, i) => ({ tipo: 'faixa' as const, t: faixa, i })),
    ];
  }, [conteudo]);
  const posicionado = useRef<string | null>(null);
  // ao abrir uma pasta da lista, o cursor começa na música que está tocando (se estiver nela)
  useEffect(() => {
    if (!conteudo || posicionado.current === pastaLista) return;
    posicionado.current = pastaLista;
    const i = t ? itens.findIndex((it) => it.tipo === 'faixa' && it.t.id === t.id) : -1;
    if (i >= 0) setCursor(i);
  }, [conteudo, pastaLista, itens, t]);

  const abrirLista = () => {
    if (tela !== 'play') {
      setTela('play');
      return;
    }
    const ids = trilhaAtual?.map((p) => p.id) ?? [];
    setPilha(ids.length ? ids : [rootId]);
    posicionado.current = null;
    setCursor(0);
    setTela('lista');
  };
  const rolarLista = (d: number) => setCursor((c) => (itens.length ? (c + d + itens.length) % itens.length : 0));
  const entrar = () => {
    const it = itens[cursor];
    if (!it) return;
    if (it.tipo === 'pasta') {
      setPilha((p) => [...p, it.id]);
      posicionado.current = null;
      setCursor(0);
    } else {
      usePlayer.getState().tocarLista(conteudo!.tracks, it.i, { shuffle: false });
      setTela('play');
    }
  };
  const sair = () => {
    if (pilha.length > 1) {
      const saindo = pilha[pilha.length - 1];
      setPilha((p) => p.slice(0, -1));
      posicionado.current = pilha[pilha.length - 2];
      // volta com o cursor na pasta de onde saiu
      setTimeout(() => setCursor(Math.max(0, itensRef.current.findIndex((it) => it.tipo === 'pasta' && it.id === saindo))), 0);
    } else setTela('play');
  };
  const itensRef = useRef(itens);
  itensRef.current = itens;
  const buscarLetra = () => {
    const l = LETRAS[letra];
    const nomeDe = (it: Item) => paraDisplay(it.tipo === 'pasta' ? it.nome : it.t.title).replace(/^[^A-Z0-9]+/, '');
    let i = itens.findIndex((it) => nomeDe(it) >= l && nomeDe(it).startsWith(l));
    if (i < 0) i = itens.findIndex((it) => nomeDe(it) >= l);
    if (i >= 0) setCursor(i);
    else avisar(`NADA COM ${l}`);
    setTela('lista');
  };

  // ----- botões -----
  const girar = (d: number) => (tela === 'lista' ? rolarLista(d) : tela === 'abc' ? setLetra((x) => (x + d + LETRAS.length) % LETRAS.length) : mudarVol(d));
  // apertar o botão giratório: na música abre a lista de pastas; na lista entra/toca; no ABC busca
  const ok = () => (tela === 'lista' ? entrar() : tela === 'abc' ? buscarLetra() : abrirLista());
  // segurar o botão giratório: volta uma pasta (no ABC, volta para a lista)
  const segurar = () => (tela === 'lista' ? sair() : tela === 'abc' ? setTela('lista') : undefined);
  const voltarFaixa = () => (tela === 'lista' ? sair() : usePlayer.getState().anterior());
  const avancarFaixa = () => (tela === 'lista' ? entrar() : usePlayer.getState().proxima());
  const pastaCima = () => (tela === 'lista' ? rolarLista(-1) : trocarPasta(1));
  const pastaBaixo = () => (tela === 'lista' ? rolarLista(1) : trocarPasta(-1));
  const rdm = () => {
    usePlayer.getState().toggleShuffle();
    avisar(`RANDOM ${usePlayer.getState().shuffle ? 'ON' : 'OFF'}`);
  };
  const rpt = () => {
    usePlayer.getState().cycleRepeat();
    const r = usePlayer.getState().repeat;
    avisar(r === 'one' ? 'REPEAT  TRACK' : r === 'all' ? 'REPEAT  ALL' : 'REPEAT  OFF');
  };
  const illum = () => {
    const prox = ORDEM_COR[(ORDEM_COR.indexOf(iluminacao) + 1) % ORDEM_COR.length];
    useSettings.getState().setIluminacao(prox);
    avisar(`ILLUM ${CORES[prox].nome}`);
  };
  const trocarDisp = () => {
    const n = (disp + 1) % DISPS.length;
    setDisp(n);
    avisar(`DISP ${DISPS[n]}`);
  };

  // ----- textos do display -----
  let l1: string;
  let l2: string;
  if (tela === 'lista') {
    const nomeL = metaLista?.length ? (pastaLista === rootId ? 'RAIZ' : nomePasta(metaLista[metaLista.length - 1].name)) : '...';
    l1 = `${p3(cursor + 1)}/${p3(itens.length)} ${nomeL}`;
    const it = itens[cursor];
    l2 = !conteudo ? 'LENDO...' : !it ? 'PASTA VAZIA' : it.tipo === 'pasta' ? `►□${it.nome}` : `►♪${it.t.title}`;
  } else if (tela === 'abc') {
    l1 = 'BUSCA  ABC';
    l2 = `LETRA  < ${LETRAS[letra]} >`;
  } else if (!t) {
    l1 = '  JR AUDIO';
    l2 = 'APERTE LIST';
  } else {
    l1 = `${playing ? '▶' : '‖'}F${p3(numPasta)} T${p3(index + 1)} ${mmss(engine.currentTime)}`;
    const pasta = nomePasta(t.folderPath[t.folderPath.length - 1] ?? '');
    const agora = new Date();
    l2 =
      disp === 0
        ? `♪${t.title} - ${t.artist}`
        : disp === 1
          ? t.artist
          : disp === 2
            ? `□${pasta}`
            : `   ${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;
  }
  if (msgAtiva) {
    if (msgAtiva.l1) l1 = msgAtiva.l1;
    l2 = msgAtiva.l2;
  }

  const ind = (txt: string, on: boolean) => (
    <span className="rounded-sm px-1 text-[10px] font-bold tracking-wider" style={{ color: on ? cor : alfa(15), textShadow: on ? `0 0 6px ${cor}` : 'none' }}>
      {txt}
    </span>
  );

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Player modo Paredão"
      ref={raiz}
      style={{ ['--ilum' as string]: corReal }}
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#060708] text-white"
      initial={reduzido ? { opacity: 0 } : { y: '100%' }}
      animate={reduzido ? { opacity: 1 } : { y: 0 }}
      exit={reduzido ? { opacity: 0 } : { y: '100%' }}
      transition={{ duration: reduzido ? 0 : 0.28, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {/* luz ambiente da iluminação */}
      <div className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(120% 60% at 50% 30%, ${alfa(8)}, transparent 60%)` }} />

      <header className="relative flex h-14 shrink-0 items-center justify-between px-3 pt-safe">
        <button aria-label="Minimizar player" onClick={() => setExpanded(false)} className="alvo inline-flex items-center justify-center rounded-full text-white/70 hover:bg-white/10">
          <ChevronDown size={28} />
        </button>
        <p className="text-[11px] font-bold tracking-[0.3em] text-white/50">MODO PAREDÃO</p>
        <button
          onClick={() => setModo('normal')}
          className="h-9 rounded-full border border-white/15 px-3 text-xs font-bold tracking-wider text-white/80 hover:bg-white/10"
          aria-label="Voltar ao player normal"
        >
          NORMAL
        </button>
      </header>

      <div className="rolagem relative flex min-h-0 flex-1 items-center justify-center px-3 pb-safe">
        {/* frente do aparelho */}
        <section
          aria-label="Frente do som"
          className="grid w-full max-w-[1100px] gap-4 rounded-[22px] border border-white/10 p-4 md:landscape:grid-cols-[200px_1fr_170px] md:landscape:items-center md:landscape:gap-5 md:landscape:p-5"
          style={{
            background: 'linear-gradient(180deg, #202328 0%, #101215 45%, #08090b 100%)',
            boxShadow: '0 30px 80px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.08), inset 0 -2px 0 rgba(0,0,0,0.6)',
          }}
        >
          {/* display (primeiro no celular) */}
          <div className="order-1 md:landscape:order-2">
            <div className="mb-1.5 flex items-center justify-between px-1">
              <span className="text-[11px] font-black italic tracking-[0.2em] text-white/70">
                JR<span style={{ color: cor }}>·</span>AUDIO
              </span>
              <span className="text-[9px] font-semibold tracking-[0.2em] text-white/30">MP3 · USB · 50W×4</span>
            </div>
            <div
              className="relative overflow-hidden rounded-lg border border-black p-2.5"
              style={{ background: `linear-gradient(180deg, #050607, #0b0d0e)`, boxShadow: `inset 0 0 20px rgba(0,0,0,0.9), inset 0 0 40px ${alfa(5)}` }}
            >
              <div className="mb-1 flex flex-wrap items-center gap-1">
                {ind('MP3', !!t)}
                {ind('RDM', shuffle)}
                {ind(repeat === 'one' ? 'RPT 1' : 'RPT', repeat !== 'off')}
                {ind('ATT', volume === 0)}
                {ind('LIST', tela === 'lista')}
                {ind('ABC', tela === 'abc')}
                <span className="ml-auto">{ind(`VOL ${String(passoVol).padStart(2, '0')}`, true)}</span>
              </div>
              <div className="h-[clamp(120px,34vw,150px)] md:landscape:h-[clamp(70px,13vw,120px)]">
                <DisplayMatriz linha1={l1} linha2={l2} cor={iluminacao === 'rgb' ? 'rgb' : corReal} tocando={playing} espectro={tela === 'play'} />
              </div>
              {/* reflexo do vidro */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.06] via-transparent to-transparent" />
            </div>
            {/* transporte */}
            <div className="mt-3 grid grid-cols-5 gap-2">
              <Tecla cor={cor} rotulo="|◄◄" sub={tela === 'lista' ? 'VOLTA' : 'TRACK'} onClick={voltarFaixa} aria={tela === 'lista' ? 'Voltar uma pasta' : 'Faixa anterior'} />
              <Tecla cor={cor} rotulo={playing ? '❚❚' : '►'} sub="PLAY" onClick={() => usePlayer.getState().alternar()} aria={playing ? 'Pausar' : 'Tocar'} />
              <Tecla cor={cor} rotulo="►►|" sub={tela === 'lista' ? 'ENTRA' : 'TRACK'} onClick={avancarFaixa} aria={tela === 'lista' ? 'Entrar' : 'Próxima faixa'} />
              <Tecla cor={cor} rotulo="▲" sub="FOLDER" onClick={pastaCima} aria={tela === 'lista' ? 'Item anterior' : 'Próxima pasta'} />
              <Tecla cor={cor} rotulo="▼" sub="FOLDER" onClick={pastaBaixo} aria={tela === 'lista' ? 'Próximo item' : 'Pasta anterior'} />
            </div>
          </div>

          {/* botão giratório */}
          <div className="order-2 flex items-center justify-center gap-4 md:landscape:order-1 md:landscape:flex-col">
            <div className="flex flex-col gap-2 md:landscape:hidden">
              <Tecla cor={cor} rotulo="−" sub="VOL" onClick={() => (tela === 'play' ? mudarVol(-1) : girar(-1))} aria="Girar para a esquerda" className="w-14" />
            </div>
            <div className="w-[min(46vw,190px)]">
              <Knob
                cor={cor}
                onGirar={girar}
                onApertar={ok}
                onSegurar={segurar}
                rotulo={
                  tela === 'lista'
                    ? 'Girar para rolar a lista, apertar para abrir, segurar para voltar'
                    : tela === 'abc'
                      ? 'Girar para escolher a letra, apertar para buscar'
                      : `Volume ${passoVol}. Girar muda o volume, apertar abre as pastas`
                }
              />
            </div>
            <div className="flex flex-col gap-2 md:landscape:hidden">
              <Tecla cor={cor} rotulo="+" sub="VOL" onClick={() => (tela === 'play' ? mudarVol(1) : girar(1))} aria="Girar para a direita" className="w-14" />
            </div>
          </div>

          {/* funções */}
          <div className="order-3 grid grid-cols-4 gap-2 md:landscape:grid-cols-2">
            <Tecla cor={cor} rotulo="LIST" sub="BUSCA" onClick={abrirLista} aceso={tela !== 'play'} aria="Lista de pastas e músicas" />
            <Tecla
              cor={cor}
              rotulo="ABC"
              sub="LETRA"
              onClick={() => (tela === 'lista' ? setTela('abc') : tela === 'abc' ? setTela('lista') : (abrirLista(), setTimeout(() => setTela('abc'), 0)))}
              aceso={tela === 'abc'}
              aria="Busca por letra"
            />
            <Tecla cor={cor} rotulo="RDM" sub="ALEAT." onClick={rdm} aceso={shuffle} aria="Aleatório" />
            <Tecla cor={cor} rotulo="RPT" sub="REPETE" onClick={rpt} aceso={repeat !== 'off'} aria="Repetir" />
            <Tecla cor={cor} rotulo="DISP" sub="TELA" onClick={trocarDisp} aria="Trocar informação do display" />
            <Tecla cor={cor} rotulo="ATT" sub="MUDO" onClick={att} aceso={volume === 0} aria="Silenciar" />
            <Tecla cor={cor} rotulo="ILLUM" sub="COR" onClick={illum} aria="Trocar a cor da iluminação" />
            <Tecla cor={cor} rotulo="OK" sub="PUSH" onClick={ok} aria="Confirmar" />
          </div>
        </section>
      </div>
    </motion.div>
  );
}
