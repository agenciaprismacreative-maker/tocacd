import type { ReactNode } from 'react';
import { AlertTriangle, RotateCw, WifiOff } from 'lucide-react';

export function EmptyState({ icone, titulo, texto, acao }: { icone?: ReactNode; titulo: string; texto?: string; acao?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-8 py-16 text-center">
      {icone && <div className="mb-4 text-ciano">{icone}</div>}
      <p className="text-lg font-semibold">{titulo}</p>
      {texto && <p className="mt-2 max-w-sm text-sm text-texto-2">{texto}</p>}
      {acao && <div className="mt-6">{acao}</div>}
    </div>
  );
}

export function ErrorState({ onRetry, texto }: { onRetry: () => void; texto?: string }) {
  const offline = typeof navigator !== 'undefined' && !navigator.onLine;
  return (
    <EmptyState
      icone={offline ? <WifiOff size={40} /> : <AlertTriangle size={40} />}
      titulo={offline ? 'Você está sem internet' : 'Não foi possível carregar'}
      texto={texto ?? (offline ? 'Conecte-se e tente de novo.' : 'O Google Drive não respondeu. Tente novamente em instantes.')}
      acao={
        <button onClick={onRetry} className="botao-fisico alvo inline-flex items-center gap-2 rounded-full px-5 text-sm font-semibold">
          <RotateCw size={16} /> Tentar novamente
        </button>
      }
    />
  );
}
