// Janela de compra do app dentro da página de venda (/atualizacao/): só os planos, sem o Player.
import ReactDOM from 'react-dom/client';
import './styles/index.css';
import { PlanosModal } from '@/features/conta/Planos';
import { useConta } from '@/features/conta/conta';

if (window.parent === window) {
  location.replace('/?assinar=1');
} else {
  const avisar = (tipo: 'jr-app-pronto' | 'jr-app-fechar') => window.parent.postMessage(tipo, location.origin);
  // mesma medição da página: não duplica visita nem pede o aceite de cookies outra vez
  window.JRTrack = (window.parent as Window).JRTrack;
  useConta.setState({ mostrarPlanos: true });
  ReactDOM.createRoot(document.getElementById('jr-comprar')!).render(
    <PlanosModal onFechar={() => avisar('jr-app-fechar')} onAbrirApp={() => window.parent.location.assign('/')} />,
  );
  requestAnimationFrame(() => avisar('jr-app-pronto'));
}
