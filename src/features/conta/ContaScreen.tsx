import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Loader2, Smartphone } from 'lucide-react';
import { config } from '@/lib/config';
import { Planos } from './Planos';
import { ErroServidor, confirmarCodigo, entrarNoServidor, pedirCodigo, token, useConta } from './conta';

interface AparelhoConta {
  aparelho_id: string;
  nome: string | null;
  ultimo_acesso: string;
}

/** Entrada por e-mail: recebe um código de 6 dígitos e confirma. */
export function ContaScreen({ aviso }: { aviso?: string | null }) {
  const [etapa, setEtapa] = useState<'email' | 'codigo' | 'aparelhos' | 'plano'>(useConta.getState().sessao ? 'aparelhos' : 'email');
  const [email, setEmail] = useState(useConta.getState().email ?? '');
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState<string | null>(aviso ?? null);
  const [ocupado, setOcupado] = useState(false);
  const [aparelhos, setAparelhos] = useState<AparelhoConta[]>([]);

  const registrar = async () => {
    try {
      await entrarNoServidor();
    } catch (e) {
      if (e instanceof ErroServidor && e.codigo === 'vencido') {
        // conta existe, mas sem assinatura ativa
        setErro(e.message);
        setEtapa('plano');
        return;
      }
      if (e instanceof ErroServidor && e.codigo === 'limite_aparelhos') {
        setAparelhos((e.extra.aparelhos as AparelhoConta[]) ?? []);
        setEtapa('aparelhos');
      }
      setErro(e instanceof Error ? e.message : 'Não foi possível entrar.');
      if (!(e instanceof ErroServidor) || e.codigo !== 'limite_aparelhos') {
        if (e instanceof ErroServidor && e.status < 500) useConta.getState().limpar();
        setEtapa('email');
      }
    }
  };

  // voltou do link do e-mail (ou reabriu com sessão): confere a conta sozinho
  useEffect(() => {
    if (!useConta.getState().sessao) return;
    setOcupado(true);
    void registrar().finally(() => setOcupado(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enviarEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErro('Digite um e-mail válido.');
    setOcupado(true);
    setErro(null);
    const falha = await pedirCodigo(email);
    setOcupado(false);
    if (falha) setErro(falha);
    else setEtapa('codigo');
  };

  const jaTenhoCodigo = () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErro('Digite o e-mail que recebeu o código.');
    setErro(null);
    setEtapa('codigo');
  };

  const enviarCodigo = async (e: React.FormEvent) => {
    e.preventDefault();
    setOcupado(true);
    setErro(null);
    const falha = await confirmarCodigo(email, codigo);
    if (falha) {
      setOcupado(false);
      return setErro(falha);
    }
    await registrar();
    setOcupado(false);
  };

  const desconectar = async (a: AparelhoConta) => {
    setOcupado(true);
    try {
      const t = await token();
      await fetch(`${config.supabaseUrl}/rest/v1/aparelhos?aparelho_id=eq.${encodeURIComponent(a.aparelho_id)}`, {
        method: 'DELETE',
        headers: { apikey: config.supabaseKey, Authorization: `Bearer ${t}` },
      });
      setErro(null);
      await registrar();
    } finally {
      setOcupado(false);
    }
  };

  const campo =
    'chanfro-sm h-14 w-full border border-grafite bg-carbono px-4 text-center text-lg outline-none transition-colors placeholder:text-texto-2/50 focus:border-ciano';
  const botao = 'btn-acao flex h-14 w-full items-center justify-center gap-2 text-base disabled:opacity-50';

  return (
    <div className="carbono relative flex min-h-full items-center justify-center overflow-hidden px-6 pb-safe pt-safe">
      <div className="pointer-events-none absolute left-1/2 top-[30%] h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-ciano/20 blur-[100px]" />
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="relative w-full max-w-sm py-10">
        <div className="mb-10 flex flex-col items-center text-center">
          <img src="/favicon.svg" alt="" className="h-24 w-24 drop-shadow-[0_0_30px_rgba(24,184,242,0.45)]" />
          <h1 className="mt-5 font-display text-2xl uppercase tracking-wide">
            JR <span className="text-ciano-brilho">Player</span>
          </h1>
          <p className="mt-2 text-sm text-texto-2">Sua atualização de pendrive, direto no celular.</p>
        </div>

        {etapa === 'email' && (
          <form onSubmit={enviarEmail} className="space-y-4" noValidate>
            <label className="block">
              <span className="rotulo mb-2 block text-texto-2">Seu e-mail</span>
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@email.com"
                aria-invalid={!!erro}
                className={campo}
              />
            </label>
            {erro && <Erro texto={erro} />}
            <button type="submit" disabled={ocupado || !email.trim()} className={botao}>
              {ocupado && <Loader2 size={20} className="animate-spin" />}
              Receber código
            </button>
            {erro && (
              <div className="grid gap-3">
                <button type="button" onClick={jaTenhoCodigo} className="btn-sec h-12 w-full text-sm">
                  Já tenho um código
                </button>
                <a
                  href="https://wa.me/5584999250865?text=Oi%2C%20n%C3%A3o%20consegui%20receber%20o%20c%C3%B3digo%20do%20JR%20Player"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-sec flex h-12 w-full items-center justify-center text-sm"
                >
                  Falar no WhatsApp
                </a>
              </div>
            )}
            <p className="text-center text-xs text-texto-2">Primeira vez? Digite seu e-mail: a conta é criada na hora. Depois é só escolher como pagar. Já tem o app? Use o mesmo e-mail.</p>
          </form>
        )}

        {etapa === 'codigo' && (
          <form onSubmit={enviarCodigo} className="space-y-4" noValidate>
            <p className="text-center text-sm text-texto-2">
              Digite o código que chegou em <b className="text-texto">{email.trim().toLowerCase()}</b> ou toque no link do e-mail. Confira também o spam.
            </p>
            <label className="block">
              <span className="rotulo mb-2 block text-texto-2">Código</span>
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 8))}
                placeholder="000000"
                aria-invalid={!!erro}
                className={`${campo} font-mono tracking-[0.4em]`}
              />
            </label>
            {erro && <Erro texto={erro} />}
            <button type="submit" disabled={ocupado || codigo.length < 6} className={botao}>
              {ocupado && <Loader2 size={20} className="animate-spin" />}
              Entrar
            </button>
            <button type="button" onClick={() => { setEtapa('email'); setCodigo(''); setErro(null); }} className="btn-sec h-12 w-full">
              Trocar e-mail ou pedir outro código
            </button>
          </form>
        )}

        {etapa === 'plano' && (
          <div className="space-y-4">
            {erro && <p className="text-center text-sm text-texto-2">{erro}</p>}
            <Planos onPago={() => setErro(null)} />
            <button onClick={() => { useConta.getState().limpar(); setEtapa('email'); setErro(null); }} className="btn-sec h-12 w-full">
              Entrar com outro e-mail
            </button>
          </div>
        )}

        {etapa === 'aparelhos' && (
          <div className="space-y-4">
            {erro && <Erro texto={erro} />}
            {aparelhos.length > 0 && (
              <>
                <p className="text-sm text-texto-2">Desconecte um aparelho para usar neste. Ele volta a funcionar se entrar de novo depois.</p>
                <ul className="space-y-2">
                  {aparelhos.map((a) => (
                    <li key={a.aparelho_id} className="chanfro-sm flex items-center gap-3 bg-carbono px-3 py-2">
                      <Smartphone size={20} className="shrink-0 text-ciano-brilho" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{a.nome ?? 'Aparelho'}</span>
                        <span className="block text-xs text-texto-2">Último uso {new Date(a.ultimo_acesso).toLocaleDateString('pt-BR')}</span>
                      </span>
                      <button disabled={ocupado} onClick={() => desconectar(a)} className="btn-sec h-11 px-3 text-sm">
                        Desconectar
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <button disabled={ocupado} onClick={() => { setErro(null); void registrar(); }} className={botao}>
              {ocupado && <Loader2 size={20} className="animate-spin" />}
              Tentar de novo
            </button>
            <button onClick={() => { useConta.getState().limpar(); setEtapa('email'); setErro(null); }} className="btn-sec h-12 w-full">
              Entrar com outro e-mail
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}

function Erro({ texto }: { texto: string }) {
  return (
    <p role="alert" className="chanfro-sm border border-pico/40 bg-pico/10 px-3 py-2 text-sm">
      {texto}
    </p>
  );
}
