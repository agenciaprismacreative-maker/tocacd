import { QueueList } from '@/components/player/QueueList';
import { CabecalhoTela } from './comum';

export default function Fila() {
  return (
    <div className="pb-6">
      <CabecalhoTela titulo="Fila" />
      <div className="px-3 md:px-5">
        <QueueList />
      </div>
    </div>
  );
}
