import { useEffect, useRef, useState } from 'react';
import { Check, Copy, CreditCard, Loader2, QrCode, ShieldCheck, X } from 'lucide-react';
import { buscarContato, entrarNoServidor, pagamento, salvarContato, useConta } from './conta';
import { acessoAtivo, acessoAumentou, contaDoToken, emailDoToken, guardarInicio, lerInicio, mostrarWhatsapp, normalizarWhatsapp, lerContatoPendente, mascararWhatsapp } from './checkout';

interface Pix {
  id: string;
  copiaECola: string;
  qrBase64: string;
  expira: string;
  valor: number;
}

interface Conferencia {
  primeira?: boolean;
  validoAte: string | null;
  pagamentoId?: string | null;
  valor?: number;
  assinatura?: string | null;
}

const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');
const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// Eventos: camada unica em public/atualizacao/tracking.js (window.JRTrack).
declare global {
  interface Window {
    JRTrack?: ((evento: string, dados?: Record<string, unknown>, opcoes?: Record<string, unknown>) => void) & {
      atribuicao?: () => Record<string, string>;
    };
  }
}
const track = (evento: string, dados?: Record<string, unknown>, opcoes?: Record<string, unknown>) => {
  try { window.JRTrack?.(evento, dados, opcoes); } catch { /* medicao nunca quebra a compra */ }
};
const atribuicao = () => { try { return window.JRTrack?.atribuicao?.() ?? {}; } catch { return {}; } };


/**
 * Selo de confiança do pagamento: rodapé informativo discreto,
 * sem caixa nem cara de botão (texto limpo, sem certificação inventada).
 */
function SeloPagamentoSeguro() {
  return (
    <p className="mt-4 flex min-w-0 items-center gap-2 text-[13px] leading-snug text-texto-2">
      <ShieldCheck size={16} className="shrink-0 text-ciano-brilho" aria-hidden />
      <span className="min-w-0">Pagamento seguro via</span>
      <img src="/atualizacao/mercado-pago.svg" alt="Mercado Pago" width={79} height={38} className="h-[38px] w-auto shrink-0" />
    </p>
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
    descricao: 'Aprovação na hora. Você paga 1 mês por vez, sem renovação automática.',
  },
];

/**
 * Assinatura mensal: cartão (renova sozinho todo mês) ou Pix (paga 1 mês por vez).
 * O acesso é liberado assim que o Mercado Pago confirma.
 */
export function Planos({ onPago, onFechar }: { onPago?: () => void; onFechar?: () => void }) {
  const sessao = useConta((s) => s.sessao);
  // Só a sessão conta: quem está vencido chega aqui com o e-mail limpo pelo App
  // (é assim que ele cai na tela de entrada), mas continua logado para renovar.
  const logado = !!sessao;
  const [preco, setPreco] = useState<number | null>(null);
  const [pix, setPix] = useState<Pix | null>(null);
  const [ocupado, setOcupado] = useState<'pix' | 'cartao' | 'conferir' | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [metodo, setMetodo] = useState<Metodo>('cartao');
  // 'pagamento': o servidor confirmou um pagamento novo. 'acesso': a conta já estava liberada.
  const [sucesso, setSucesso] = useState<'pagamento' | 'acesso' | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const emailConta = emailDoToken(sessao?.access);
  const [nome, setNome] = useState('');
  const [whats, setWhats] = useState('');
  const [faltando, setFaltando] = useState<{ nome?: string; whats?: string }>({});
  const nomeRef = useRef<HTMLInputElement>(null);
  const whatsRef = useRef<HTMLInputElement>(null);

  // quem já informou não digita de novo
  useEffect(() => {
    if (!logado) return;
    // acabou de se cadastrar: usa o que digitou, sem esperar o servidor
    const digitado = lerContatoPendente(emailConta);
    if (digitado) {
      setNome((n) => n || digitado.nome);
      setWhats((w) => w || mostrarWhatsapp(digitado.whatsapp));
    }
    buscarContato()
      .then((c) => {
        if (c?.nome) setNome((n) => n || c.nome!);
        if (c?.whatsapp) setWhats((w) => w || mostrarWhatsapp(c.whatsapp!));
      })
      .catch(() => undefined);
  }, [logado, emailConta]);

  /** Nome e WhatsApp preenchidos? Senão mostra o erro no campo e leva até ele. */
  const contatoOk = () => {
    const f = {
      nome: nome.trim().length < 2 ? 'Digite seu nome.' : undefined,
      whats: normalizarWhatsapp(whats) ? undefined : 'Confira o número com DDD.',
    };
    setFaltando(f);
    const alvo = f.nome ? nomeRef.current : f.whats ? whatsRef.current : null;
    alvo?.focus({ preventScroll: true });
    alvo?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return !alvo;
  };
  const validoAte = useConta((s) => s.validoAte);
  const ativo = useConta((s) => s.plano === 'pago') && logado && acessoAtivo(validoAte);
  const semCobranca = useConta((s) => s.admin || s.assinatura === 'authorized') && ativo;
  const [restantePix, setRestantePix] = useState<number | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [aguardandoCartao, setAguardandoCartao] = useState(false);
  const pago = useRef(false);

  const checkoutMedido = useRef(false);
  useEffect(() => {
    if (!checkoutMedido.current) {
      checkoutMedido.current = true;
      track('ViewContent', { content_name: 'Assinatura JR Player', value: 35.9, currency: 'BRL' });
      track('InitiateCheckout', { content_name: 'Assinatura JR Player', content_category: 'app', value: 35.9, currency: 'BRL' });
    }
    pagamento<{ preco: number }>('planos')
      .then((r) => setPreco(r.preco))
      .catch(() => setPreco(35.9)); // visitante sem login: preço vigente da LP
  }, []);

  const liberado = async () => {
    if (pago.current) return;
    pago.current = true;
    try {
      await entrarNoServidor();
    } catch (e) {
      // sem confirmação do servidor não abre o app: mostra o motivo e deixa tentar de novo
      pago.current = false;
      setErro((e as Error).message);
      return;
    }
    useConta.setState({ mostrarPlanos: false });
    onPago?.();
  };

  // Pix: confere a cada 4 s se o pagamento caiu
  useEffect(() => {
    if (!pix) return;
    const t = setInterval(async () => {
      // margem depois do vencimento: quem pagou no último minuto ainda é conferido
      if (Date.now() > new Date(pix.expira).getTime() + 3 * 60_000) { clearInterval(t); return; }
      try {
        const r = await pagamento<{ status: string; primeira?: boolean }>('status', { id: pix.id });
        if (r.status === 'approved') {
          clearInterval(t);
          const chave = 'jr_purchase_app_' + pix.id;
          // renovação não é compra nova para a Meta
          if (r.primeira && !localStorage.getItem(chave)) {
            localStorage.setItem(chave, '1');
            track('Purchase', { value: pix.valor, currency: 'BRL', content_name: 'Assinatura JR Player', content_type: 'product' }, { eventId: 'purchase_app_' + pix.id, transactionId: pix.id });
          }
          setSucesso('pagamento');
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

  // voltou do checkout do cartão (?assinatura=1): confere a liberação sem esperar toque
  const retornoConferido = useRef(false);
  useEffect(() => {
    if (retornoConferido.current || !sessao) return;
    if (!sessionStorage.getItem('jr-assinatura-retorno')) return;
    retornoConferido.current = true;
    sessionStorage.removeItem('jr-assinatura-retorno');
    setAguardandoCartao(true);
    void conferir(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessao]);

  /** Antes de cobrar: algum pagamento já feito liberou a conta sem o app saber? Então não cobra de novo. */
  const jaPago = (r: Conferencia) => !!r.pagamentoId && acessoAtivo(r.validoAte) && !acessoAtivo(useConta.getState().validoAte);

  const gerarPix = async () => {
    setOcupado('pix');
    setErro(null);
    setAviso(null);
    track('AddPaymentInfo', { value: preco ?? 35.9, currency: 'BRL', content_name: 'Assinatura JR Player', payment_type: 'pix' });
    try {
      if (jaPago(await pagamento<Conferencia>('conferir'))) return setSucesso('acesso');
      await salvarContato(nome, normalizarWhatsapp(whats)!);
      setPix(await pagamento<Pix>('pix', { atribuicao: atribuicao() }));
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setOcupado(null);
    }
  };

  const assinarCartao = async () => {
    setOcupado('cartao');
    setErro(null);
    setAviso(null);
    // abre a janela já no toque (iPhone bloqueia janela aberta depois de esperar o servidor)
    const janela = window.open('', '_blank');
    track('AddPaymentInfo', { value: preco ?? 35.9, currency: 'BRL', content_name: 'Assinatura JR Player', payment_type: 'cartao' });
    try {
      const antes = await pagamento<Conferencia>('conferir');
      if (jaPago(antes)) {
        janela?.close();
        return setSucesso('acesso');
      }
      await salvarContato(nome, normalizarWhatsapp(whats)!);
      const r = await pagamento<{ link: string }>('cartao', { atribuicao: atribuicao() });
      guardarInicio(contaDoToken(useConta.getState().sessao?.access), antes.validoAte);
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
    setErro(null);
    setAviso(null);
    try {
      const r = await pagamento<Conferencia>('conferir');
      if (r.assinatura) useConta.setState({ assinatura: r.assinatura });
      const inicio = lerInicio(contaDoToken(useConta.getState().sessao?.access));
      // só a validade que aumentou depois do início prova o pagamento (acesso válido sozinho não prova)
      if (inicio && acessoAumentou(inicio.antes, r.validoAte)) {
        if (r.pagamentoId && r.primeira) {
          const chave = 'jr_purchase_app_' + r.pagamentoId;
          if (!localStorage.getItem(chave)) {
            localStorage.setItem(chave, '1');
            track('Purchase', { value: r.valor ?? preco ?? 35.9, currency: 'BRL', content_name: 'Assinatura JR Player', content_type: 'product' }, { eventId: 'purchase_app_' + r.pagamentoId, transactionId: r.pagamentoId });
          }
        }
        setSucesso('pagamento');
      } else {
        setAviso('Pagamento ainda não confirmado. Se você já pagou, pode levar alguns minutos. Se não pagou, é só escolher como quer pagar.');
      }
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
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      /* sem permissão: o código fica visível para copiar à mão */
    }
  };

  useEffect(() => {
    if (!pix?.expira) { setRestantePix(null); return; }
    const fim = new Date(pix.expira).getTime();
    const atualizar = () => setRestantePix(Math.max(0, Math.floor((fim - Date.now()) / 1000)));
    atualizar();
    const t = setInterval(atualizar, 1000);
    return () => clearInterval(t);
  }, [pix]);


  const jaLiberado = sucesso === 'acesso' || (!sucesso && semCobranca);
  const cabecalho = sucesso === 'pagamento'
    ? { rotulo: 'Tudo certo', titulo: 'Seu JR Player está liberado', texto: 'Pagamento aprovado. É só abrir e curtir.' }
    : jaLiberado
    ? { rotulo: 'Acesso ativo', titulo: 'Esta conta já tem acesso', texto: 'Você não precisa pagar de novo. É só abrir o app.' }
    : ativo && validoAte
    ? { rotulo: 'Renovar acesso', titulo: 'Garanta mais um mês', texto: `Seu acesso vale até ${data(validoAte)}. O novo mês soma a partir dessa data.` }
    : { rotulo: 'Falta pouco', titulo: 'Seu JR Player está quase pronto', texto: 'Pague e o app libera na hora no seu celular ou tablet.' };
  // Na janela: cabeçalho fixo e só o corpo rola. Na tela de entrada: fluxo normal.
  const naJanela = !!onFechar;
  const valorPlano = preco ? reais(preco) : 'R$ 35,90';

  return (
    <div className={naJanela ? 'relative flex min-h-0 w-full flex-1 flex-col' : 'relative w-full'}>
      {onFechar && (
        <button aria-label="Fechar" onClick={onFechar} className="absolute right-4 top-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#24506C] bg-white/[0.08] text-[#EEF5FA] transition-colors after:absolute after:-inset-1 hover:bg-white/[0.14] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ciano-brilho">
          <X size={20} aria-hidden />
        </button>
      )}
      <div className={`shrink-0 border-b border-[#1B3A50] ${naJanela ? 'bg-[#0A1824] pb-4 pl-5 pr-[72px] pt-5 md:pl-8' : 'pb-4'}`}>
        <p className="rotulo text-ciano-brilho">{cabecalho.rotulo}</p>
        <h2 id="jr-planos-titulo" className="mt-1.5 text-[21px] font-extrabold leading-tight tracking-tight text-white md:text-[26px]">{cabecalho.titulo}</h2>
        <p className="mt-1 text-[14.5px] leading-relaxed text-texto-2">{cabecalho.texto}</p>
      </div>
      <div className={naJanela ? 'rolagem rolagem-fina min-h-0 flex-1 px-5 pb-44 pt-6 min-[720px]:pb-6 md:px-8' : 'pt-6'}>
      <ul className="grid gap-x-5 gap-y-2 text-[13.5px] leading-snug md:grid-cols-2">
        {['Todas as músicas e pastas do pendrive', 'Atualização nova todo mês, direto no app', 'Baixe para ouvir sem internet', 'iPhone, iPad e Android, em até 2 aparelhos'].map((b) => (
          <li key={b} className="flex items-start gap-2">
            <Check size={16} className="mt-0.5 shrink-0 text-ciano-brilho" aria-hidden /> <span>{b}</span>
          </li>
        ))}
      </ul>

      {erro && (
        <p role="alert" className="chanfro-sm mt-4 border border-pico/40 bg-pico/10 px-3 py-2 text-sm">
          {erro}
        </p>
      )}

      {aviso && !sucesso && (
        <p role="status" className="chanfro-sm mt-4 border border-[#24506C] bg-white/[0.04] px-3 py-2 text-sm text-texto-2">
          {aviso}
        </p>
      )}

      {sucesso || jaLiberado ? (
        <div className="mx-auto mt-6 max-w-md space-y-4 text-center">
          <p className="text-[15px] leading-relaxed text-texto-2">Você pode usar em até 2 aparelhos.</p>
          <button onClick={() => void liberado()} className="flex min-h-14 w-full items-center justify-center rounded-xl bg-[#22c55e] px-4 text-[17px] font-extrabold text-[#04120a] transition hover:brightness-110">
            {jaLiberado ? 'Abrir o JR Player' : 'Começar a ouvir'}
          </button>
          {!jaLiberado && <SeloPagamentoSeguro />}
        </div>
      ) : !pix ? (
        <div className="mt-7 grid gap-6 min-[720px]:grid-cols-[minmax(0,1fr)_320px] min-[720px]:gap-8">
          <section aria-label="Pagamento">
            {logado && (
              <fieldset className="mb-7">
                <legend className="flex items-start gap-3 text-[17px] font-extrabold leading-snug tracking-tight text-white">
                  <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ciano-brilho text-sm font-extrabold text-black">1</span>
                  Seus dados
                </legend>
                <label className="mt-4 block">
                  <span className="mb-1.5 block text-sm font-semibold text-white">Nome</span>
                  <input ref={nomeRef} value={nome} onChange={(e) => { setNome(e.target.value); setFaltando((f) => ({ ...f, nome: undefined })); }} autoComplete="name" maxLength={120} aria-invalid={!!faltando.nome} aria-describedby="jr-erro-nome" className="h-12 w-full rounded-xl border border-[#24506C] bg-white/[0.04] px-4 text-base text-white outline-none placeholder:text-texto-2/60 focus:border-ciano-brilho aria-[invalid=true]:border-pico" />
                  <span id="jr-erro-nome" role="alert" className="mt-1 block text-sm text-pico empty:hidden">{faltando.nome}</span>
                </label>
                <label className="mt-3 block">
                  <span className="mb-1.5 block text-sm font-semibold text-white">WhatsApp com DDD</span>
                  <input ref={whatsRef} value={whats} onChange={(e) => { setWhats(mascararWhatsapp(e.target.value)); setFaltando((f) => ({ ...f, whats: undefined })); }} type="tel" inputMode="tel" autoComplete="tel-national" maxLength={20} placeholder="(84) 99999-9999" aria-invalid={!!faltando.whats} aria-describedby="jr-erro-whats" className="h-12 w-full rounded-xl border border-[#24506C] bg-white/[0.04] px-4 text-base text-white outline-none placeholder:text-texto-2/60 focus:border-ciano-brilho aria-[invalid=true]:border-pico" />
                  <span id="jr-erro-whats" role="alert" className="mt-1 block text-sm text-pico empty:hidden">{faltando.whats}</span>
                </label>
                <p className="mt-2 text-[13px] leading-snug text-texto-2">Usamos para avisar sobre sua compra e dar suporte.</p>
              </fieldset>
            )}
            <h3 className="flex items-start gap-3 text-[17px] font-extrabold leading-snug tracking-tight text-white">
              <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ciano-brilho text-sm font-extrabold text-black">{logado ? 2 : 1}</span>
              Selecione o método de pagamento desejado
            </h3>
            {metodo === 'cartao' && emailConta && (
              <p className="mt-3 text-sm leading-relaxed text-texto-2">
                No Mercado Pago, use este mesmo e-mail: <b className="break-all text-white">{emailConta}</b>. Com outro e-mail o pagamento pode ser recusado.
              </p>
            )}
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
                    className={`flex min-h-[72px] w-full items-center gap-3.5 rounded-2xl border p-4 text-left transition-colors disabled:opacity-60 md:p-5 ${
                      selecionado
                        ? 'border-ciano-brilho bg-[#18B8F2]/10'
                        : 'border-[#24506C] bg-white/[0.03] hover:border-white/30 hover:bg-white/[0.06]'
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
                      className={`hidden h-10 w-10 shrink-0 items-center justify-center rounded-full md:flex ${
                        selecionado ? 'bg-[#18B8F2]/20 text-ciano-brilho' : 'bg-white/[0.06] text-texto-2'
                      }`}
                    >
                      <Icone size={20} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2 font-semibold">
                        {m.titulo}
                        {m.selo && (
                          <span className="rounded-full bg-[#18B8F2]/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-ciano-brilho">
                            {m.selo}
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block text-sm leading-relaxed text-texto-2">{m.descricao}</span>
                    </span>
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

          <aside aria-label="Resumo do pedido" className="h-fit rounded-2xl border border-white/10 bg-[#0a1824] p-5 text-white min-[720px]:sticky min-[720px]:top-0">
            <p className="rotulo text-ciano-brilho">Seu plano</p>
            <h4 className="mt-1.5 text-[17px] font-extrabold tracking-tight text-white">JR Player · plano mensal</h4>
            <div className="mt-4 flex items-start justify-between gap-4 text-sm leading-relaxed text-texto-2">
              <span>{metodo === 'cartao' ? 'Cartão, renova todo mês' : 'Pix, vale por 1 mês'}</span>
              <span className="whitespace-nowrap">{valorPlano}/mês</span>
            </div>
            <div className="mt-4 flex items-center justify-between gap-4 border-t border-white/10 pt-4 text-base font-extrabold text-white">
              <span>Total hoje</span>
              <span>{valorPlano}</span>
            </div>

            {/* celular: botão de pagar sempre à mão, com o valor e a regra de renovação junto */}
            <div className={naJanela ? 'fixed inset-x-0 bottom-0 z-10 border-t border-[#1B3A50] bg-[#0A1824] px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 min-[720px]:static min-[720px]:mt-4 min-[720px]:border-0 min-[720px]:bg-transparent min-[720px]:p-0' : 'mt-4'}>
            {naJanela && <p className="mb-2 flex justify-between text-sm font-bold text-white min-[720px]:hidden"><span>Plano mensal</span><span>{valorPlano}/mês</span></p>}
            <button
              disabled={!preco || !!ocupado}
              onClick={() => {
                if (!logado) { onFechar?.(); return; }
                if (!contatoOk()) return;
                if (metodo === 'cartao') void assinarCartao();
                else void gerarPix();
              }}
              className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#22c55e] px-3 py-2 text-center text-[16px] font-extrabold leading-tight text-[#04120a] transition hover:brightness-110 disabled:opacity-60"
            >
              {ocupado === 'cartao' || ocupado === 'pix' ? (
                <Loader2 size={20} className="shrink-0 animate-spin" aria-hidden />
              ) : metodo === 'cartao' ? (
                <CreditCard size={20} className="shrink-0" aria-hidden />
              ) : (
                <QrCode size={20} className="shrink-0" aria-hidden />
              )}
              {ocupado === 'pix' ? 'Gerando Pix…' : !logado ? 'Criar conta e liberar' : metodo === 'cartao' ? 'Liberar meu acesso' : 'Pagar 1 mês e liberar'}
            </button>
            <p className="mt-2 text-center text-[13px] leading-snug text-texto-2">{metodo === 'cartao' ? 'Renova todo mês. Cancele quando quiser, sem multa.' : 'Sem renovação automática.'}</p>
            </div>
            {!logado && onFechar && (
              <button type="button" onClick={onFechar} className="mt-2 min-h-11 w-full text-sm font-semibold text-ciano-brilho underline underline-offset-4">Já tenho o app? Entrar</button>
            )}

            <p className="mt-3 text-[13px] leading-relaxed text-texto-2">
              Ao pagar, você aceita os{' '}
              <a href="/termos/" target="_blank" rel="noopener" className="text-ciano-brilho underline underline-offset-2">Termos de Uso</a>{' '}
              e a{' '}
              <a href="/privacidade/" target="_blank" rel="noopener" className="text-ciano-brilho underline underline-offset-2">Política de Privacidade</a>.
            </p>
            <SeloPagamentoSeguro />
            <a
              href="https://wa.me/5584999250865"
              target="_blank"
              rel="noopener"
              className="mt-3 inline-block py-2 text-sm font-semibold text-ciano-brilho underline underline-offset-4"
            >
              Dúvida? Falar no WhatsApp
            </a>
          </aside>
        </div>
      ) : (
        <div className="mx-auto mt-6 max-w-md space-y-4 text-center">
          <p className="text-[15px] leading-relaxed text-texto-2">Valor: <strong className="text-white">{reais(pix.valor)}</strong>. Assim que aprovar, o acesso libera automaticamente.</p>
          <div className="flex flex-col items-center gap-4">
            <img src={`data:image/png;base64,${pix.qrBase64}`} alt="QR Code do Pix" width={220} height={220} className="h-[200px] w-[200px] rounded-2xl bg-white p-3 md:h-[220px] md:w-[220px]" />
            <button onClick={copiar} className="order-first flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#22c55e] px-4 text-[17px] font-extrabold text-[#04120a] transition hover:brightness-110 md:order-none">
              {copiado ? <Check size={18} /> : <Copy size={18} />}
              {copiado ? 'Código copiado' : 'Copiar código Pix'}
            </button>
          </div>
          <ol className="list-decimal space-y-1 pl-6 text-left text-[15px] leading-relaxed text-texto-2">
            <li>Abra o app do seu banco.</li>
            <li>Escolha Pix copia e cola e cole o código, ou leia o QR Code.</li>
            <li>Confira o valor e confirme o pagamento.</li>
          </ol>
          <p className="text-sm font-semibold text-ciano-brilho" role="status">
            {restantePix !== null && restantePix > 0
              ? `Este código vale por mais ${Math.floor(restantePix / 60)}:${String(restantePix % 60).padStart(2, '0')} (validade de 30 minutos).`
              : 'Este código vale por 30 minutos.'}
          </p>
          {restantePix === 0 ? (
            <>
              <p className="text-sm text-texto-2">Este código venceu e não aceita mais pagamento. Gere um novo para continuar.</p>
              <button onClick={() => setPix(null)} className="flex min-h-14 w-full items-center justify-center rounded-xl bg-[#22c55e] px-4 text-[17px] font-extrabold text-[#04120a] transition hover:brightness-110">
                Gerar novo código
              </button>
            </>
          ) : (
            <>
              <p className="flex items-center justify-center gap-2 text-sm text-texto-2">
                <Loader2 size={16} className="animate-spin" /> Aguardando pagamento…
              </p>
              <button onClick={() => setPix(null)} className="text-sm text-texto-2 underline">
                Escolher outra forma
              </button>
            </>
          )}
          <SeloPagamentoSeguro />
        </div>
      )}
      </div>
    </div>
  );
}

/** Janela de planos por cima do app (aberta ao tocar numa música bloqueada, em "Assinar" etc.). */
export function PlanosModal() {
  const aberto = useConta((s) => s.mostrarPlanos);
  const caixaRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const anterior = document.activeElement as HTMLElement | null;
    caixaRef.current?.querySelector<HTMLElement>('[aria-label="Fechar"]')?.focus({ preventScroll: true });
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') useConta.setState({ mostrarPlanos: false });
      if (e.key !== 'Tab' || !caixaRef.current) return;
      const focaveis = [...caixaRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled])')]
        .filter((el) => el.offsetParent !== null);
      if (!focaveis.length) return;
      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
    };
    document.addEventListener('keydown', aoTeclar);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', aoTeclar);
      document.body.style.overflow = '';
      anterior?.focus?.({ preventScroll: true });
    };
  }, [aberto]);
  if (!aberto) return null;
  const fechar = () => useConta.setState({ mostrarPlanos: false });
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="jr-planos-titulo" className="fixed inset-0 z-[70] flex items-stretch justify-center bg-black/75 backdrop-blur-sm md:items-center md:p-4" onClick={fechar}>
      <div ref={caixaRef} className="flex h-dvh max-h-dvh w-full max-w-[880px] flex-col overflow-hidden border-[#1B3A50] bg-[#0e2132] pb-safe shadow-2xl md:h-auto md:max-h-[calc(100dvh-32px)] md:rounded-[22px] md:border md:border-t-2 md:border-t-ciano md:pb-0" onClick={(e) => e.stopPropagation()}>
        <Planos onFechar={fechar} />
      </div>
    </div>
  );
}
