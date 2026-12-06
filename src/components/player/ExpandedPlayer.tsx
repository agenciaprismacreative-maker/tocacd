import { AnimatePresence, motion, useDragControls, useMotionValue, useSpring } from 'framer-motion';
import { Radio, ChevronDown, Clapperboard, FolderTree, Heart, ListMusic, MoreHorizontal, ThumbsDown } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePlayer } from '@/store/player';
import { useLibrary } from '@/store/library';
import { useSettings } from '@/store/settings';
import { useUi } from '@/store/ui';
import { Cover } from '@/components/ui/Cover';
import { Sheet } from '@/components/ui/Sheet';
import { toast } from '@/components/ui/Toast';
import { capaGerada } from '@/lib/cover';
import { capaRender, useRender } from '@/lib/render';
import { coverUrl } from '@/sources';
import { nomePasta } from '@/lib/names';
import { formatarTempo } from '@/lib/format';
import { prefersReducedMotion } from '@/lib/platform';
import { Controls } from './Controls';
import { ProgressBar } from './ProgressBar';
import { Letreiro } from './DigitalDisplay';
import { Visualizer } from './Visualizer';
import { QueueList } from './QueueList';
import { Volume } from './Volume';
import { NavegadorPastas } from './NavegadorPastas';
import { Paredao } from '@/features/paredao/Paredao';
import { FundoVideo } from './FundoVideo';
import { useEngineTime } from './useEngineTime';

function CapaInclinavel({ fileId, nome }: { fileId?: string; nome: string }) {
  const rx = useSpring(useMotionValue(0), { stiffness: 200, damping: 20 });
  const ry = useSpring(useMotionValue(0), { stiffness: 200, damping: 20 });
  const reduzido = prefersReducedMotion();
  return (
    <motion.div
      layoutId="capa-player"
      transition={{ duration: reduzido ? 0 : 0.28, ease: [0.2, 0.8, 0.2, 1] }}
      className="relative aspect-square w-full overflow-visible"
      style={{ perspective: 800 }}
      onPointerMove={(e) => {
        if (reduzido || (e.pointerType !== 'mouse' && !e.buttons)) return;
        const r = e.currentTarget.getBoundingClientRect();
        ry.set(((e.clientX - r.left) / r.width - 0.5) * 10);
        rx.set(-((e.clientY - r.top) / r.height - 0.5) * 10);
      }}
      onPointerLeave={() => {
        rx.set(0);
        ry.set(0);
      }}
      onPointerUp={() => {
        rx.set(0);
        ry.set(0);
      }}
    >
      <motion.div style={{ rotateX: rx, rotateY: ry }} className="relative h-full w-full">
        <AnimatePresence initial={false}>
          <motion.div
            key={fileId ?? nome}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduzido ? 0 : 0.25 }}
            className="absolute inset-0"
          >
            <Cover fileId={fileId} nome={nome} semTexto className="h-full w-full rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.7)]" />
          </motion.div>
        </AnimatePresence>
        {/* reflexo ciano na borda inferior */}
        <div className="pointer-events-none absolute inset-x-6 -bottom-3 h-6 rounded-full bg-ciano-brilho/30 blur-xl" />
      </motion.div>
    </motion.div>
  );
}


function Tempos() {
  const a = useRef<HTMLSpanElement>(null);
  const b = useRef<HTMLSpanElement>(null);
  useEngineTime((t, d) => {
    if (a.current) a.current.textContent = formatarTempo(t);
    if (b.current) b.current.textContent = formatarTempo(d);
  });
  return (
    <span className="shrink-0 font-mono text-sm tabular-nums text-ciano/90">
      <span ref={a}>0:00</span>
      <span className="text-texto-2"> / </span>
      <span ref={b}>0:00</span>
    </span>
  );
}

/** Botão da doca inferior: ícone + rótulo, alvo de 56px, estado ligado em ciano. */
function Doca({ icone, rotulo, ativo = false, onClick, label }: { icone: ReactNode; rotulo: string; ativo?: boolean; onClick: () => void; label?: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={label ?? rotulo}
      aria-pressed={ativo}
      className={`flex h-14 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors active:scale-[0.96] ${
        ativo ? 'bg-ciano/15 text-ciano-brilho' : 'text-texto-2 hover:bg-white/[0.06] hover:text-texto'
      }`}
    >
      {icone}
      <span className="leading-none">{rotulo}</span>
    </button>
  );
}

export function ExpandedPlayer() {
  const expanded = usePlayer((s) => s.expanded);
  const setExpanded = usePlayer((s) => s.setExpanded);
  const t = usePlayer((s) => s.queue[s.index]);
  const playing = usePlayer((s) => s.playing);
  const naoCurtir = usePlayer((s) => s.naoCurtir);
  const curtida = useLibrary((s) => (t ? s.favIds.has(t.id) : false));
  const rejeitada = useLibrary((s) => (t ? s.dislikes.has(t.id) : false));
  const toggleFavorito = useLibrary((s) => s.toggleFavorito);
  const fundo = useSettings((s) => s.fundo);
  const modo = useSettings((s) => s.modo);
  const setModo = useSettings((s) => s.setModo);
  const setFundo = useSettings((s) => s.setFundo);
  const temFundos = useRender((s) => s.fundos.length > 0);
  const capas = useRender((s) => s.capas);
  const abrirMenu = useUi((s) => s.abrirMenu);
  const [fila, setFila] = useState(false);
  const [pastas, setPastas] = useState(false);
  const drag = useDragControls();
  const reduzido = prefersReducedMotion();

  // botão voltar do Android / gesto: fecha o player primeiro
  const eraAberto = useRef(false);
  useEffect(() => {
    if (!expanded) {
      // fechado pela interface: remove a entrada extra do histórico
      if (eraAberto.current && window.history.state?.jrPlayer) window.history.back();
      eraAberto.current = false;
      return;
    }
    eraAberto.current = true;
    if (!window.history.state?.jrPlayer) {
      window.history.pushState({ ...(window.history.state ?? {}), jrPlayer: true }, '');
    }
    const voltar = () => {
      if (!window.history.state?.jrPlayer) setExpanded(false);
    };
    window.addEventListener('popstate', voltar);
    return () => window.removeEventListener('popstate', voltar);
  }, [expanded, setExpanded]);

  if (modo === 'paredao') return <AnimatePresence>{expanded && <Paredao key="paredao" />}</AnimatePresence>;
  if (!t) return null;
  const pasta = t.folderPath[t.folderPath.length - 1] ?? '';
  const imgFundo = coverUrl(t.coverFileId) ?? capaRender(pasta || t.title, capas) ?? capaGerada(pasta || t.title);
  const videoLigado = temFundos && fundo !== 'off';

  return (
    <AnimatePresence>
      {expanded && (
        <motion.div
          key="expandido"
          role="dialog"
          aria-modal="true"
          aria-label="Player"
          className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-preto"
          initial={reduzido ? { opacity: 0 } : { y: '100%' }}
          animate={reduzido ? { opacity: 1 } : { y: 0 }}
          exit={reduzido ? { opacity: 0 } : { y: '100%' }}
          transition={{ duration: reduzido ? 0 : 0.28, ease: [0.2, 0.8, 0.2, 1] }}
          drag="y"
          dragListener={false}
          dragControls={drag}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 0.7 }}
          onDragEnd={(_, i) => (i.offset.y > 120 || i.velocity.y > 600) && setExpanded(false)}
        >
          {/* fundo: vídeo dos renders (bem opaco) ou a capa desfocada */}
          {videoLigado ? (
            <FundoVideo chave={pasta || t.title} />
          ) : (
            <img src={imgFundo} alt="" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover opacity-40 blur-[60px]" />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-preto/60 via-preto/80 to-preto" />

          <div className="relative flex min-h-0 flex-1 flex-col pt-safe px-safe">
            <header className="flex h-16 shrink-0 touch-none items-center gap-2 px-2" onPointerDown={(e) => drag.start(e)}>
              <button aria-label="Fechar player" onClick={() => setExpanded(false)} className="alvo inline-flex shrink-0 items-center justify-center rounded-full text-texto hover:bg-white/10">
                <ChevronDown size={28} />
              </button>
              <button
                onClick={() => setPastas(true)}
                onPointerDown={(e) => e.stopPropagation()}
                aria-label={`Navegar pelas pastas. Tocando da pasta ${nomePasta(pasta)}`}
                className="mx-auto min-w-0 max-w-[70%] rounded-xl px-3 py-1.5 text-center hover:bg-white/[0.08]"
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-texto-2">Tocando da pasta</p>
                <p className="flex items-center justify-center gap-1.5 truncate text-sm font-bold">
                  <FolderTree size={14} className="shrink-0 text-ciano" />
                  <span className="truncate">{nomePasta(pasta)}</span>
                </p>
              </button>
              <button
                onClick={() => setModo('paredao')}
                onPointerDown={(e) => e.stopPropagation()}
                aria-label="Ligar modo Paredão (player retrô)"
                title="Modo Paredão"
                className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-white/15 px-3 text-[11px] font-bold tracking-wider text-[#FFB020] hover:bg-white/10"
              >
                <Radio size={15} /> PAREDÃO
              </button>
              <button aria-label="Mais opções" onClick={() => abrirMenu(t)} className="alvo inline-flex shrink-0 items-center justify-center rounded-full text-texto hover:bg-white/10">
                <MoreHorizontal size={24} />
              </button>
            </header>

            <div className="rolagem flex min-h-0 flex-1 flex-col px-4 pb-safe md:px-10">
              <div className="mx-auto flex w-full max-w-[1100px] flex-1 flex-col justify-center gap-4 py-2 md:landscape:flex-row md:landscape:items-center md:landscape:gap-10">
                {/* capa */}
                <div
                  className="mx-auto w-full max-w-[min(360px,36dvh)] shrink-0 md:landscape:max-w-[min(440px,62dvh)] md:landscape:flex-1"
                  onPointerDown={(e) => e.pointerType !== 'mouse' && drag.start(e)}
                >
                  <CapaInclinavel fileId={t.coverFileId} nome={pasta || t.title} />
                </div>

                <div className="flex w-full flex-col gap-3 md:landscape:max-w-[560px] md:landscape:flex-1">
                  {/* frente do som (head unit): display, espectro, progresso e transporte */}
                  <section
                    aria-label="Painel do som"
                    className="rounded-2xl border border-white/10 bg-[#05080a]/85 p-4 shadow-[0_20px_50px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md"
                  >
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <Letreiro
                          texto={t.title}
                          className="font-mono text-[clamp(20px,5.4vw,28px)] uppercase leading-tight text-ciano-brilho [text-shadow:0_0_14px_var(--ciano-glow)]"
                        />
                        <p className="truncate text-[15px] text-texto/80">{t.artist}</p>
                      </div>
                      <Tempos />
                    </div>

                    <div className="mt-3 h-[clamp(64px,11dvh,104px)] rounded-lg bg-black/60 px-2 py-2 ring-1 ring-inset ring-white/[0.06]">
                      <Visualizer ativo={expanded} tocando={playing} modo="espectro" barras={28} />
                    </div>

                    <div className="mt-3">
                      <ProgressBar mono mostrarTempos={false} />
                    </div>

                    <div className="mt-3">
                      <Controls tamanho={72} fisico />
                    </div>
                  </section>

                  {/* doca de ações: tudo alinhado, com rótulo */}
                  <nav aria-label="Ações da música" className="grid grid-cols-5 gap-1 rounded-2xl border border-white/[0.06] bg-black/40 p-1.5 backdrop-blur">
                    <Doca
                      icone={<Heart size={22} fill={curtida ? 'currentColor' : 'none'} />}
                      rotulo="Curtir"
                      ativo={curtida}
                      onClick={() => toggleFavorito(t)}
                      label={curtida ? 'Remover das curtidas' : 'Curtir'}
                    />
                    <Doca
                      icone={<ThumbsDown size={22} fill={rejeitada ? 'currentColor' : 'none'} />}
                      rotulo="Não curti"
                      ativo={rejeitada}
                      onClick={() => {
                        const m = naoCurtir(t);
                        toast(m ? 'Não curti: essa música será pulada' : 'Voltou a tocar normalmente');
                      }}
                    />
                    <Doca icone={<FolderTree size={22} />} rotulo="Pastas" onClick={() => setPastas(true)} label="Navegar pelas pastas" />
                    <Doca icone={<ListMusic size={22} />} rotulo="Fila" onClick={() => setFila(true)} label="Mostrar fila" />
                    <Doca
                      icone={<Clapperboard size={22} />}
                      rotulo="Fundo"
                      ativo={videoLigado}
                      onClick={() => {
                        if (!temFundos) return toast('Os vídeos de fundo ainda estão sendo preparados');
                        setFundo(fundo === 'off' ? 'auto' : 'off');
                      }}
                      label={videoLigado ? 'Desligar vídeo de fundo' : 'Ligar vídeo de fundo'}
                    />
                  </nav>

                  <Volume className="px-2" largura="flex-1" mostrarValor />
                </div>
              </div>
            </div>
          </div>

          <NavegadorPastas aberto={pastas} onFechar={() => setPastas(false)} />

          <Sheet aberto={fila} onFechar={() => setFila(false)} titulo="Fila">
            <div className="px-4">
              <QueueList />
            </div>
          </Sheet>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
