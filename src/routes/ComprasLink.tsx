import { useEffect, useState } from 'react';
import { Check, Loader2, MessageCircle } from 'lucide-react';
import { comprasLink } from '@/features/conta/conta';
import { toast } from '@/components/ui/Toast';

interface Compra {
  id: string;
  nome: string | null;
  whatsapp: string;
  pagoEm: string;
  expiraEm: string;
  enviadoEm: string | null;
  texto: string;
}

const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** Compras da atualização via link: abre o WhatsApp do cliente com o link pessoal já escrito. */
export function ComprasLink() {
  const [compras, setCompras] = useState<Compra[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    comprasLink<{ pedidos: Compra[] }>('pedidos')
      .then((r) => setCompras(r.pedidos))
      .catch((e) => setErro((e as Error).message));
  }, []);

  const marcar = async (c: Compra) => {
    try {
      await comprasLink('enviado', { pedido: c.id });
      setCompras((l) => l?.map((x) => (x.id === c.id ? { ...x, enviadoEm: new Date().toISOString() } : x)) ?? null);
    } catch (e) {
      toast(`Não marcou como enviado: ${(e as Error).message}`);
    }
  };

  const faltam = compras?.filter((c) => !c.enviadoEm).length ?? 0;

  return (
    <section className="chanfro bg-carbono p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="rotulo text-texto-2">Compras via link</p>
        {faltam > 0 && <p className="text-sm font-semibold text-ciano-brilho">{faltam === 1 ? '1 link para enviar' : `${faltam} links para enviar`}</p>}
      </div>
      <p className="mt-1 text-sm text-texto-2">O download já libera na tela de quem paga. Aqui você manda o link pessoal no WhatsApp, com a mensagem pronta.</p>
      {erro && <p role="alert" className="mt-3 text-sm">Não carregou: {erro}</p>}
      {!erro && !compras && <Loader2 size={20} className="mt-3 animate-spin text-ciano-brilho" aria-label="Carregando" />}
      {compras && !compras.length && <p className="mt-3 text-sm text-texto-2">Nenhuma compra ainda.</p>}
      {!!compras?.length && (
        <ul className="mt-3 max-h-96 space-y-2 overflow-y-auto">
          {compras.map((c) => {
            const vencido = new Date(c.expiraEm) < new Date();
            return (
              <li key={c.id} className="chanfro-sm flex items-center gap-3 bg-carbono-2 px-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{c.nome || c.whatsapp}</span>
                  <span className="block text-xs text-texto-2">
                    Pago {quando(c.pagoEm)} · {vencido ? 'prazo vencido' : `baixa até ${quando(c.expiraEm)}`}
                  </span>
                  {c.enviadoEm && (
                    <span className="mt-0.5 flex items-center gap-1 text-xs text-ciano-brilho">
                      <Check size={14} aria-hidden /> WhatsApp aberto {quando(c.enviadoEm)}
                    </span>
                  )}
                </span>
                {!vencido && (
                  <a
                    href={`https://wa.me/${c.whatsapp}?text=${encodeURIComponent(c.texto)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => void marcar(c)}
                    className={`${c.enviadoEm ? 'btn-sec' : 'btn-acao'} inline-flex h-11 shrink-0 items-center gap-2 px-4 text-sm`}
                  >
                    <MessageCircle size={18} aria-hidden /> {c.enviadoEm ? 'Reenviar' : 'Enviar'}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
