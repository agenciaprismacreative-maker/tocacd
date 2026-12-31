import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Play, X } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { getSource } from '@/sources';
import { R2_ROOT } from '@/sources/R2Source';
import { nomePasta } from '@/lib/names';
import { usePlayer } from '@/store/player';
import { useNovidade, type PastaNova } from './novidade';

/** Aviso simples de repertório novo. Espera o player aberto fechar para não atrapalhar quem está ouvindo. */
export function NovidadePopup() {
  const pastas = useNovidade((s) => s.pastas);
  const fecharAviso = useNovidade((s) => s.fechar);
  const playerAberto = usePlayer((s) => s.expanded);
  const [lista, setLista] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    void useNovidade.getState().recuperar();
  }, []);

  const fechar = useCallback(() => {
    fecharAviso();
    setLista(false);
  }, [fecharAviso]);

  const abrir = (p: PastaNova) => {
    fechar();
    navigate(`/pasta/${encodeURIComponent(R2_ROOT + p.id)}`);
  };
  const escutar = async (p: PastaNova) => {
    abrir(p);
    const pasta = await getSource(R2_ROOT).listFolder(R2_ROOT + p.id).catch(() => null);
    if (pasta?.tracks.length) usePlayer.getState().tocarLista(pasta.tracks, 0);
  };

  const uma = pastas.length === 1 ? pastas[0] : null;
  return (
    <Sheet aberto={pastas.length > 0 && !playerAberto} onFechar={fechar}>
      <div className="px-5 pb-3 pt-4">
        <div className="flex items-start justify-between gap-3">
          <h2 className="whitespace-nowrap pt-2.5 font-display !text-[24px] uppercase !leading-tight tracking-wide">Novidade no repertório!</h2>
          <button aria-label="Fechar" onClick={fechar} className="alvo -mr-2 inline-flex shrink-0 items-center justify-center text-texto-2 hover:text-texto">
            <X size={20} />
          </button>
        </div>
        <p className="mt-2 text-[15px] leading-relaxed text-texto-2">
          {uma ? (
            <>
              A pasta <b className="text-texto">{nomePasta(uma.nome)}</b> foi atualizada.
            </>
          ) : (
            <>
              <b className="text-texto">{pastas.length} pastas</b> foram atualizadas.
            </>
          )}
        </p>
        {uma ? (
          <button onClick={() => void escutar(uma)} className="btn-acao chanfro-sm mt-5 w-full">
            <Play size={18} fill="currentColor" /> Escute agora
          </button>
        ) : lista ? (
          <ul className="mt-4 border-t border-grafite">
            {pastas.map((p) => (
              <li key={p.id} className="border-b border-grafite">
                <button onClick={() => abrir(p)} className="flex min-h-[52px] w-full items-center justify-between gap-3 py-2 text-left text-[15px] hover:text-ciano-brilho">
                  <span className="min-w-0">{nomePasta(p.nome)}</span>
                  <ChevronRight size={18} className="shrink-0 text-texto-2" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <button onClick={() => setLista(true)} className="btn-acao chanfro-sm mt-5 w-full">
            Confira
          </button>
        )}
      </div>
    </Sheet>
  );
}
