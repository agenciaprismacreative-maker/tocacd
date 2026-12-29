import { useEffect, useRef, useState } from 'react';
import { Check, Copy, CreditCard, Loader2, QrCode, ShieldCheck, X } from 'lucide-react';
import { entrarNoServidor, pagamento, useConta } from './conta';

interface Pix {
  id: string;
  copiaECola: string;
  qrBase64: string;
  expira: string;
  valor: number;
}

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });


/**
 * Selo de confiança do pagamento: rodapé informativo discreto,
 * sem caixa nem cara de botão (texto limpo, sem certificação inventada).
 */
function SeloPagamentoSeguro({ claro = false }: { claro?: boolean }) {
  return (
    <footer className={`mt-4 flex items-center gap-2.5 rounded-2xl border p-3.5 text-left ${claro ? 'border-sky-200 bg-sky-50' : 'border-ciano-brilho/30 bg-ciano-brilho/[0.07]'}`}>
      <span aria-hidden className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${claro ? 'bg-sky-100 text-sky-600' : 'bg-ciano-brilho/15 text-ciano-brilho'}`}>
        <ShieldCheck size={20} />
      </span>
      <span className="min-w-0">
        <strong className={`block whitespace-nowrap text-[13.5px] font-bold leading-snug max-[380px]:whitespace-normal max-[380px]:text-balance ${claro ? 'text-slate-900' : 'text-white'}`}>Pagamento seguro via Mercado Pago</strong>
        <span className={`mt-0.5 block text-[12.5px] leading-normal ${claro ? 'text-slate-600' : 'text-texto-2'}`}>Seus dados de pagamento são processados pelo Mercado Pago, em ambiente protegido.</span>
      </span>
    </footer>
  );
}

type Metodo = 'cartao' | 'pix';

const METODOS: { id: Metodo; titulo: string; descricao: string; selo?: string }[] = [
  {
    id: 'cartao',
    titulo: 'Cartão de crédito',
    descricao: 'Renova sozinho todo mês. Cancele quando quiser, sem multa.',
    selo: 'Recomendado',
  },
  {
    id: 'pix',
    titulo: 'Pix',
    descricao: 'Aprovação na hora. Paga 1 mês por vez, sem renovação automática.',
  },
];

/**
 * Assinatura mensal: cartão (renova sozinho todo mês) ou Pix (paga 1 mês por vez).
 * O acesso é liberado assim que o Mercado Pago confirma.
 */
export function Planos({ onPago, onFechar }: { onPago?: () => void; onFechar?: () => void }) {
  const plano = useConta((s) => s.plano);
  const sessao = useConta((s) => s.sessao);
  const emailConta = useConta((s) => s.email);
  const logado = !!(sessao && emailConta);
  const testeAte = useConta((s) => s.testeAte);
  const porPasta = useConta((s) => s.porPasta);
  const [preco, setPreco] = useState<number | null>(null);
  const [pix, setPix] = useState<Pix | null>(null);
  const [ocupado, setOcupado] = useState<'pix' | 'cartao' | 'conferir' | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [metodo, setMetodo] = useState<Metodo>('cartao');
  const [aceite, setAceite] = useState(false);
  const [erroAceite, setErroAceite] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [aguardandoCartao, setAguardandoCartao] = useState(false);
  const pago = useRef(false);

  useEffect(() => {
    pagamento<{ preco: number }>('planos')
      .then((r) => setPreco(r.preco))
      .catch(() => setPreco(35.9)); // visitante sem login: preço vigente da LP
  }, []);

  const liberado = async () => {
    if (pago.current) return;
    pago.current = true;
    await entrarNoServidor().catch(() => undefined);
    useConta.setState({ mostrarPlanos: false });
    onPago?.();
  };

  // Pix: confere a cada 4 s se o pagamento caiu
  useEffect(() => {
    if (!pix) return;
    const t = setInterval(async () => {
      try {
        const r = await pagamento<{ status: string }>('status', { id: pix.id });
        if (r.status === 'approved') {
          clearInterval(t);
          await liberado();
        }
      } catch {
        /* tenta de novo */
      }
    }, 4000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pix]);

  // voltou do Mercado Pago (cartão): confere sozinho
  useEffect(() => {
    if (!aguardandoCartao) return;
    const f = () => document.visibilityState === 'visible' && void conferir(true);
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aguardandoCartao]);

  const gerarPix = async () => {
    setOcupado('pix');
    setErro(null);
    try {
      setPix(await pagamento<Pix>('pix'));
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setOcupado(null);
    }
  };

  const assinarCartao = async () => {
    setOcupado('cartao');
    setErro(null);
    // abre a janela já no toque (iPhone bloqueia janela aberta depois de esperar o servidor)
    const janela = window.open('', '_blank');
    try {
      const r = await pagamento<{ link: string }>('cartao');
      setAguardandoCartao(true);
      if (janela) janela.location.href = r.link;
      else location.href = r.link;
    } catch (e) {
      janela?.close();
      setErro((e as Error).message);
    } finally {
      setOcupado(null);
    }
  };

  const conferir = async (silencioso = false) => {
    setOcupado('conferir');
    try {
      const r = await pagamento<{ validoAte: string | null }>('conferir');
      if (r.validoAte && new Date(r.validoAte) > new Date()) await liberado();
      else if (!silencioso) setErro('Ainda não recebemos a confirmação. Pode levar alguns minutos no cartão.');
    } catch (e) {
      if (!silencioso) setErro((e as Error).message);
    } finally {
      setOcupado(null);
    }
  };

  const copiar = async () => {
    if (!pix) return;
    try {
      await navigator.clipboard.writeText(pix.copiaECola);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      /* sem permissão: o código fica visível para copiar à mão */
    }
  };

  const diasTeste = testeAte ? Math.max(0, Math.ceil((new Date(testeAte).getTime() - Date.now()) / 864e5)) : 0;

  return (
    <div className="relative w-full">
      {onFechar && (
        <button aria-label="Fechar" onClick={onFechar} className="alvo absolute right-0 top-0 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-texto-2 transition-colors hover:bg-white/10 hover:text-white">
          <X size={22} />
        </button>
      )}
      <div className="flex items-start justify-between gap-5 border-b border-white/10 pb-4 pr-12">
        <div>
          <p className="rotulo text-ciano-brilho">Seu pedido</p>
          <h2 className="mt-1.5 text-[26px] font-extrabold leading-tight tracking-tight text-white">Assinatura JR Player</h2>
          <span className="mt-1.5 block text-sm leading-relaxed text-texto-2">Acesso completo ao repertório, direto no celular, iPhone ou Android.</span>
        </div>
        <span className="shrink-0 pt-5 text-right text-[27px] font-extrabold leading-none tracking-tight text-white">
          {preco ? reais(preco) : '—'}
          <span className="ml-1 text-sm normal-case text-texto-2">/mês</span>
        </span>
      </div>
      <ul className="mt-4 grid gap-x-5 gap-y-2 text-[13.5px] leading-snug sm:grid-cols-2">
        {['Todas as músicas e pastas do pendrive', 'Atualização nova todo mês, direto no app', 'Baixe para ouvir sem internet', 'Até 2 aparelhos'].map((b) => (
          <li key={b} className="flex items-start gap-2">
            <Check size={16} className="mt-0.5 shrink-0 text-ciano-brilho" aria-hidden /> <span>{b}</span>
          </li>
        ))}
      </ul>
      {plano === 'teste' && diasTeste > 0 && (
        <p className="chanfro-sm mt-4 bg-white/[0.06] px-3 py-2 text-sm text-texto-2">
          Você está no teste grátis ({diasTeste} {diasTeste === 1 ? 'dia' : 'dias'} restantes): ouve as {porPasta} primeiras músicas de cada pasta.
        </p>
      )}

      {erro && (
        <p role="alert" className="chanfro-sm mt-4 border border-pico/40 bg-pico/10 px-3 py-2 text-sm">
          {erro}
        </p>
      )}

      {!pix ? (
        <div className="mt-5 grid gap-6 md:grid-cols-[minmax(0,1fr)_336px] md:gap-7">
          <section aria-label="Pagamento">
            <h3 className="flex items-start gap-3 text-[17px] font-extrabold leading-snug tracking-tight text-white">
              <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ciano-brilho text-sm font-extrabold text-black">1</span>
              Selecione o método de pagamento desejado
            </h3>
            <div role="radiogroup" aria-label="Método de pagamento" className="mt-4 space-y-3">
              {METODOS.map((m) => {
                const selecionado = metodo === m.id;
                const Icone = m.id === 'cartao' ? CreditCard : QrCode;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={selecionado}
                    disabled={!!ocupado}
                    onClick={() => setMetodo(m.id)}
                    className={`flex w-full items-center gap-3.5 rounded-2xl border p-4 text-left transition-colors disabled:opacity-60 sm:p-5 ${
                      selecionado
                        ? 'border-ciano-brilho bg-ciano-brilho/10'
                        : 'border-white/12 bg-white/[0.03] hover:border-white/30 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span
                      aria-hidden
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                        selecionado ? 'border-ciano-brilho' : 'border-white/35'
                      }`}
                    >
                      {selecionado && <span className="h-2.5 w-2.5 rounded-full bg-ciano-brilho" />}
                    </span>
                    <span
                      aria-hidden
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                        selecionado ? 'bg-ciano-brilho/20 text-ciano-brilho' : 'bg-white/[0.06] text-texto-2'
                      }`}
                    >
                      <Icone size={20} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2 font-semibold">
                        {m.titulo}
                        {m.selo && (
                          <span className="rounded-full bg-ciano-brilho/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-ciano-brilho">
                            {m.selo}
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block text-sm leading-relaxed text-texto-2">{m.descricao}</span>
                    </span>
                    {selecionado && <Check size={20} className="shrink-0 text-ciano-brilho" aria-hidden />}
                  </button>
                );
              })}
            </div>
            {aguardandoCartao && (
              <button
                disabled={!!ocupado}
                onClick={() => conferir()}
                className="mt-3 flex h-11 w-full items-center justify-center gap-2 text-sm font-medium text-texto-2 underline-offset-4 hover:underline disabled:opacity-50"
              >
                {ocupado === 'conferir' && <Loader2 size={16} className="animate-spin" aria-hidden />}
                Já paguei no cartão, conferir liberação
              </button>
            )}
          </section>

          <aside aria-label="Resumo do pedido" className="h-fit rounded-2xl border border-white bg-white p-5 text-slate-900 shadow-[0_18px_45px_rgba(0,0,0,0.35)] md:sticky md:top-0">
            <h4 className="text-[17px] font-extrabold tracking-tight text-slate-950">Resumo do pedido</h4>
            <div className="mt-4 flex items-start justify-between gap-4 text-sm leading-relaxed text-slate-600">
              <span>
                Assinatura JR Player
                <span className="block text-xs text-slate-500">{metodo === 'cartao' ? 'Cartão · renova todo mês' : 'Pix · vale por 1 mês'}</span>
              </span>
              <span>{preco ? reais(preco) : '—'}</span>
            </div>
            <div className="mt-4 flex items-center justify-between gap-4 border-t border-slate-200 pt-4 text-base font-extrabold text-slate-950">
              <span>Total hoje</span>
              <span>{preco ? reais(preco) : '—'}</span>
            </div>

            <label className="mt-5 flex cursor-pointer items-start gap-2.5 text-[13.5px] leading-relaxed text-slate-600">
              <input
                type="checkbox"
                checked={aceite}
                onChange={(e) => { setAceite(e.target.checked); setErroAceite(false); }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-ciano-brilho"
              />
              <span>
                Li e aceito os{' '}
                <a href="/termos/" target="_blank" rel="noopener" className="font-semibold text-sky-700 underline underline-offset-2 hover:text-sky-800">Termos de Uso</a>{' '}
                e a{' '}
                <a href="/privacidade/" target="_blank" rel="noopener" className="font-semibold text-sky-700 underline underline-offset-2 hover:text-sky-800">Política de Privacidade</a>.
              </span>
            </label>
            {erroAceite && (
              <p role="alert" className="mt-2 text-[13px] font-medium text-red-600">Aceite os Termos de Uso e a Política de Privacidade para continuar.</p>
            )}

            <button
              disabled={!preco || !!ocupado}
              onClick={() => {
                if (!logado) { onFechar?.(); return; }
                if (!aceite) { setErroAceite(true); return; }
                if (metodo === 'cartao') void assinarCartao();
                else void gerarPix();
              }}
              className="btn-acao mt-4 flex min-h-14 w-full items-center justify-center gap-2 px-3 py-2 text-center text-sm leading-tight whitespace-normal [letter-spacing:0.02em] disabled:opacity-50 sm:text-[15px]"
            >
              {ocupado === 'cartao' || ocupado === 'pix' ? (
                <Loader2 size={20} className="shrink-0 animate-spin" aria-hidden />
              ) : metodo === 'cartao' ? (
                <CreditCard size={20} className="shrink-0" aria-hidden />
              ) : (
                <QrCode size={20} className="shrink-0" aria-hidden />
              )}
              {!logado ? 'Criar conta grátis e assinar' : metodo === 'cartao' ? 'Continuar com cartão' : `Gerar Pix${preco ? ` de ${reais(preco)}` : ''}`}
            </button>

            <p className="mt-3 text-center text-sm text-slate-500">Cancele quando quiser, sem multa.</p>
            <SeloPagamentoSeguro claro />
            <a
              href="https://wa.me/5584999250865"
              target="_blank"
              rel="noopener"
              className="mt-4 flex h-12 w-full items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-sm font-semibold text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-100"
            >
              Dúvida? Falar no WhatsApp
            </a>
          </aside>
        </div>
      ) : (
        <div className="mx-auto mt-6 max-w-md space-y-4 text-center">
          <p className="text-[15px] leading-relaxed text-texto-2">Abra o app do seu banco, escolha Pix e leia o QR Code ou use o copia e cola. Assim que aprovar, o acesso libera automaticamente.</p>
          <img src={`data:image/png;base64,${pix.qrBase64}`} alt="QR Code do Pix" className="mx-auto h-56 w-56 rounded-2xl bg-white p-2" />
          <button onClick={copiar} className="btn-acao flex h-12 w-full items-center justify-center gap-2">
            {copiado ? <Check size={18} /> : <Copy size={18} />}
            {copiado ? 'Copiado!' : 'Copiar código Pix'}
          </button>
          <p className="flex items-center justify-center gap-2 text-sm text-texto-2">
            <Loader2 size={16} className="animate-spin" /> Aguardando o pagamento… libera na hora.
          </p>
          <button onClick={() => setPix(null)} className="text-sm text-texto-2 underline">
            Escolher outra forma
          </button>
          <SeloPagamentoSeguro />
        </div>
      )}
    </div>
  );
}

/** Janela de planos por cima do app (aberta ao tocar numa música bloqueada, em "Assinar" etc.). */
export function PlanosModal() {
  const aberto = useConta((s) => s.mostrarPlanos);
  if (!aberto) return null;
  const fechar = () => useConta.setState({ mostrarPlanos: false });
  return (
    <div role="dialog" aria-modal="true" aria-label="Assinatura" className="fixed inset-0 z-[70] flex items-end justify-center bg-black/75 p-2 backdrop-blur-sm sm:items-center sm:p-6" onClick={fechar}>
      <div className="max-h-[94dvh] w-full max-w-[880px] overflow-y-auto rounded-t-3xl border border-white/10 bg-gradient-to-b from-[#0e263d] via-[#0a1c2e] to-[#081826] p-5 pb-safe shadow-2xl sm:rounded-3xl sm:p-7 sm:pb-7" onClick={(e) => e.stopPropagation()}>
        <Planos onFechar={fechar} />
      </div>
    </div>
  );
}
