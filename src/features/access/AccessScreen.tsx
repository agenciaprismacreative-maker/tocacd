import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { validarCodigo } from './accessService';
import { useSettings } from '@/store/settings';
import { config } from '@/lib/config';

export function AccessScreen() {
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const entrar = useSettings((s) => s.entrar);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setCarregando(true);
    setErro(null);
    const r = await validarCodigo(codigo);
    setCarregando(false);
    if (r.ok) entrar(r.acesso);
    else setErro(r.erro);
  };

  return (
    <div className="carbono relative flex min-h-[100dvh] items-center justify-center overflow-hidden px-6 pb-safe pt-safe">
      {/* brilho ciano sutil atrás do logo */}
      <div className="pointer-events-none absolute left-1/2 top-[30%] h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-ciano/20 blur-[100px]" />
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="relative w-full max-w-sm">
        <div className="mb-10 flex flex-col items-center text-center">
          <img src="/favicon.svg" alt="" className="h-24 w-24 drop-shadow-[0_0_30px_rgba(24,184,242,0.45)]" />
          <h1 className="mt-5 font-display text-2xl uppercase tracking-wide">
            JR <span className="text-ciano-brilho">Player</span>
          </h1>
          <p className="mt-2 text-sm text-texto-2">Sua atualização de pendrive, direto no celular.</p>
        </div>
        <form onSubmit={enviar} className="space-y-4" noValidate>
          <label className="block">
            <span className="mb-2 block text-sm font-medium">Código de acesso</span>
            <input
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase())}
              autoCapitalize="characters"
              autoComplete="one-time-code"
              autoCorrect="off"
              spellCheck={false}
              placeholder="JR-DEZ26-0001"
              aria-invalid={!!erro}
              aria-describedby={erro ? 'erro-codigo' : undefined}
              className="h-14 w-full rounded-xl border border-grafite bg-carbono px-4 text-center font-mono text-lg tracking-widest outline-none transition-colors placeholder:text-texto-2/50 focus:border-ciano focus:shadow-glow"
            />
          </label>
          {erro && (
            <p id="erro-codigo" role="alert" className="rounded-lg border border-pico/40 bg-pico/10 px-3 py-2 text-sm">
              {erro}
            </p>
          )}
          <button
            type="submit"
            disabled={carregando || !codigo.trim()}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-ciano text-base font-semibold text-preto shadow-glow transition-transform active:scale-[0.98] disabled:opacity-50"
          >
            {carregando && <Loader2 size={20} className="animate-spin" />}
            Entrar
          </button>
        </form>
        {config.demoCode && (
          <p className="mt-6 text-center text-xs text-texto-2">
            Quer só testar? Use o código <button className="font-mono text-ciano-brilho underline-offset-2 hover:underline" onClick={() => setCodigo(config.demoCode.toUpperCase())}>{config.demoCode.toUpperCase()}</button>
          </p>
        )}
      </motion.div>
    </div>
  );
}
