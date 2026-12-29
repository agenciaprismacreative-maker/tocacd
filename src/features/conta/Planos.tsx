import { useEffect, useRef, useState } from 'react';
import { Check, Copy, CreditCard, Loader2, Lock, QrCode, ShieldCheck, X } from 'lucide-react';
import { entrarNoServidor, pagamento, useConta } from './conta';

interface Pix {
  id: string;
  copiaECola: string;
  qrBase64: string;
  expira: string;
  valor: number;
}

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });


/** Selo de confiança do pagamento (texto limpo, sem certificação inventada). */
function SeloPagamentoSeguro() {
  return (
    <div className="chanfro-sm mt-4 border border-white/10 bg-white/[0.04] px-3 py-2.5">
      <p className="flex items-center justify-center gap-1.5 text-sm font-semibold">
        <ShieldCheck size={17} className="shrink-0 text-ciano-brilho" />
        Pagamento seguro via Mercado Pago
      </p>
      <p className="mt-1 flex items-center justify-center gap-1.5 text-center text-xs text-texto-2">
        <Lock size={12} className="shrink-0" />
        Seus dados de pagamento são processados pelo Mercado Pago. Pix e cartão de crédito.
      </p>
    </div>
  );
}

/**
 * Assinatura mensal: cartão (renova sozinho todo mês) ou Pix (paga 1 mês por vez).
 * O acesso é liberado assim que o Mercado Pago confirma.
 */
export function Planos({ onPago, onFechar }: { onPago?: () => void; onFechar?: () => void }) {
  const plano = useConta((s) => s.plano);
  const testeAte = useConta((s) => s.testeAte);
  const porPasta = useConta((s) => s.porPasta);
  const [preco, setPreco] = useState<number | null>(null);
  const [pix, setPix] = useState<Pix | null>(null);
  const [ocupado, setOcupado] = useState<'pix' | 'cartao' | 'conferir' | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [aguardandoCartao, setAguardandoCartao] = useState(false);
  const pago = useRef(false);

  useEffect(() => {
    pagamento<{ preco: number }>('planos')
      .then((r) => setPreco(r.preco))
      .catch(() => setErro('Não foi possível carregar o preço. Confira a internet.'));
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
    <div className="relative w-full max-w-md">
      {onFechar && (
        <button aria-label="Fechar" onClick={onFechar} className="alvo absolute -right-2 -top-2 inline-flex items-center justify-center text-texto-2">
          <X size={22} />
        </button>
      )}
      <p className="rotulo text-ciano-brilho">Assinatura JR Player</p>
      <h2 className="mt-1 font-display text-3xl uppercase">
        {preco ? reais(preco) : '—'}
        <span className="ml-1 text-base text-texto-2">/mês</span>
      </h2>
      <ul className="mt-3 space-y-1.5 text-sm">
        {['Todas as músicas e pastas do pendrive', 'Atualização nova todo mês, direto no app', 'Baixe para ouvir sem internet', 'Até 2 aparelhos'].map((b) => (
          <li key={b} className="flex items-center gap-2">
            <Check size={16} className="shrink-0 text-ciano-brilho" /> {b}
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
        <div className="mt-5 space-y-2">
          <button disabled={!preco || !!ocupado} onClick={assinarCartao} className="btn-acao flex h-14 w-full items-center justify-center gap-2 disabled:opacity-50">
            {ocupado === 'cartao' ? <Loader2 size={20} className="animate-spin" /> : <CreditCard size={20} />}
            Cartão — renova sozinho
          </button>
          <button disabled={!preco || !!ocupado} onClick={gerarPix} className="btn-sec flex h-14 w-full items-center justify-center gap-2 disabled:opacity-50">
            {ocupado === 'pix' ? <Loader2 size={20} className="animate-spin" /> : <QrCode size={20} />}
            Pix — paga 1 mês
          </button>
          {aguardandoCartao && (
            <button disabled={!!ocupado} onClick={() => conferir()} className="btn-sec flex h-12 w-full items-center justify-center gap-2">
              {ocupado === 'conferir' && <Loader2 size={18} className="animate-spin" />}
              Já paguei no cartão
            </button>
          )}
          <SeloPagamentoSeguro />
          <p className="pt-1 text-center text-xs text-texto-2">Cancele quando quiser, sem multa.</p>
        </div>
      ) : (
        <div className="mt-5 space-y-3 text-center">
          <p className="text-sm text-texto-2">Abra o app do seu banco, escolha Pix e leia o QR Code ou use o copia e cola.</p>
          <img src={`data:image/png;base64,${pix.qrBase64}`} alt="QR Code do Pix" className="mx-auto h-56 w-56 bg-white p-2" />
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
    <div role="dialog" aria-modal="true" aria-label="Assinatura" className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 md:items-center" onClick={fechar}>
      <div className="carbono chanfro max-h-[92%] w-full max-w-md overflow-y-auto p-6 pb-safe md:pb-6" onClick={(e) => e.stopPropagation()}>
        <Planos onFechar={fechar} />
      </div>
    </div>
  );
}
