import { useEffect, useState } from 'react';
import { Download, Share, WifiOff, X, AlertTriangle } from 'lucide-react';
import { useSettings } from '@/store/settings';
import { usePlayer } from '@/store/player';
import { isIOS, isSafari, isStandalone } from '@/lib/platform';
import { useInstall } from './install';
import { useCatalogo } from '@/features/search/catalogo';

function useOnline() {
  const [on, setOn] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const a = () => setOn(true);
    const b = () => setOn(false);
    window.addEventListener('online', a);
    window.addEventListener('offline', b);
    return () => {
      window.removeEventListener('online', a);
      window.removeEventListener('offline', b);
    };
  }, []);
  return on;
}

export function Banners() {
  const online = useOnline();
  const dispensado = useSettings((s) => s.bannerInstalarDispensado);
  const dispensar = useSettings((s) => s.dispensarBanner);
  const evento = useInstall((s) => s.evento);
  const instalar = useInstall((s) => s.instalar);
  const avisoConexao = usePlayer((s) => s.avisoConexao);
  const fecharAviso = usePlayer((s) => s.fecharAviso);
  const indexando = useCatalogo((s) => s.status === 'indexando' && s.total > 1);
  const feitas = useCatalogo((s) => s.feitas);
  const total = useCatalogo((s) => s.total);

  const mostrarIOS = isIOS && isSafari && !isStandalone() && !dispensado;
  const mostrarAndroid = !!evento && !isStandalone() && !dispensado;

  return (
    <div className="relative z-40 empty:hidden">
      {!online && (
        <div role="status" className="flex items-center justify-center gap-2 bg-carbono-2 px-4 py-1.5 text-xs text-texto-2">
          <WifiOff size={14} /> Você está offline. As músicas voltam quando a conexão voltar.
        </div>
      )}
      {avisoConexao && (
        <div role="alert" className="flex items-center gap-3 bg-pico/15 px-4 py-2 text-sm">
          <AlertTriangle size={16} className="shrink-0 text-pico" />
          <span className="flex-1">Várias faixas falharam seguidas. Verifique sua conexão e toque em play para tentar de novo.</span>
          <button aria-label="Fechar aviso" onClick={fecharAviso} className="alvo inline-flex items-center justify-center">
            <X size={16} />
          </button>
        </div>
      )}
      {(mostrarIOS || mostrarAndroid) && (
        <div className="flex items-center gap-3 border-b border-grafite bg-carbono px-4 py-2 text-sm">
          {mostrarIOS ? <Share size={18} className="shrink-0 text-ciano" /> : <Download size={18} className="shrink-0 text-ciano" />}
          <span className="flex-1">
            {mostrarIOS ? (
              <>Instale o app: toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>.</>
            ) : (
              <>Instale o JR Player na tela inicial para abrir mais rápido.</>
            )}
          </span>
          {mostrarAndroid && (
            <button onClick={() => instalar()} className="min-h-[36px] rounded-full bg-ciano px-3 text-xs font-semibold text-preto">
              Instalar
            </button>
          )}
          <button aria-label="Dispensar" onClick={dispensar} className="alvo -mr-2 inline-flex items-center justify-center text-texto-2">
            <X size={16} />
          </button>
        </div>
      )}
      {indexando && (
        <div className="h-[2px] w-full bg-grafite" role="progressbar" aria-label="Indexando músicas para a busca" aria-valuemin={0} aria-valuemax={total} aria-valuenow={feitas}>
          <div className="h-full bg-ciano/70 transition-[width] duration-300" style={{ width: `${Math.round((feitas / Math.max(1, total)) * 100)}%` }} />
        </div>
      )}
    </div>
  );
}
