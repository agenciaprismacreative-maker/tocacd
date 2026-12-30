import { useEffect, useMemo, useState } from 'react';
import { Loader2, Plus, Smartphone } from 'lucide-react';
import { CabecalhoTela } from './comum';
import { config } from '@/lib/config';
import { token, useConta } from '@/features/conta/conta';
import { ComprasLink } from './ComprasLink';
import { toast } from '@/components/ui/Toast';

/** Painel do dono: clientes, validade, aparelhos e qual atualização está no ar. */

interface Cliente {
  email: string;
  nome: string | null;
  valido_ate: string;
  ativo: boolean;
  max_aparelhos: number;
  obs: string | null;
}
interface Aparelho {
  id: string;
  email: string;
  nome: string | null;
  aparelho_id: string;
  ultimo_acesso: string;
}

async function rest<T>(caminho: string, init: RequestInit = {}): Promise<T> {
  const t = await token();
  const res = await fetch(`${config.supabaseUrl}/rest/v1/${caminho}`, {
    ...init,
    headers: {
      apikey: config.supabaseKey,
      Authorization: `Bearer ${t}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message ?? `Erro ${res.status}`);
  return res.status === 204 ? (undefined as T) : res.json();
}

const hojeMais = (dias: number) => new Date(Date.now() + dias * 864e5).toISOString().slice(0, 10);
const dataCurta = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');

export default function Admin() {
  const admin = useConta((s) => s.admin);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [aparelhos, setAparelhos] = useState<Aparelho[]>([]);
  const [prefixo, setPrefixo] = useState('');
  const [ajustes, setAjustes] = useState({ preco_mensal: '', dias_teste: '', teste_por_pasta: '' });
  const [pagamentos, setPagamentos] = useState<{ id: string; email: string; tipo: string; valor: number; aprovado_em: string | null; status: string }[]>([]);
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [novo, setNovo] = useState({ email: '', nome: '', validade: hojeMais(30), aparelhos: 2 });

  const recarregar = async () => {
    setCarregando(true);
    try {
      const [c, a, cfg, pg] = await Promise.all([
        rest<Cliente[]>('clientes?select=*&order=criado_em.desc'),
        rest<Aparelho[]>('aparelhos?select=id,email,nome,aparelho_id,ultimo_acesso&order=ultimo_acesso.desc'),
        rest<{ chave: string; valor: string }[]>('config?select=*'),
        rest<typeof pagamentos>('pagamentos?select=id,email,tipo,valor,aprovado_em,status&order=criado_em.desc&limit=100'),
      ]);
      setPagamentos(pg);
      const v = (k: string) => cfg.find((x) => x.chave === k)?.valor ?? '';
      setAjustes({ preco_mensal: v('preco_mensal'), dias_teste: v('dias_teste'), teste_por_pasta: v('teste_por_pasta') });
      setClientes(c);
      setAparelhos(a);
      setPrefixo(cfg.find((x) => x.chave === 'acervo_prefixo')?.valor ?? '');
    } catch (e) {
      toast(`Não carregou: ${(e as Error).message}`);
    } finally {
      setCarregando(false);
    }
  };
  useEffect(() => {
    if (admin) void recarregar();
  }, [admin]);

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return q ? clientes.filter((c) => c.email.includes(q) || (c.nome ?? '').toLowerCase().includes(q)) : clientes;
  }, [clientes, busca]);

  if (!admin) return <p className="p-6 text-texto-2">Área só para o dono.</p>;

  const salvar = async (c: Partial<Cliente> & { email: string }, msg = 'Salvo') => {
    try {
      const email = c.email.trim().toLowerCase();
      if (clientes.some((x) => x.email === email)) {
        await rest(`clientes?email=eq.${encodeURIComponent(email)}`, { method: 'PATCH', body: JSON.stringify({ ...c, email }) });
      } else {
        await rest('clientes', { method: 'POST', body: JSON.stringify({ ...c, email }) });
      }
      toast(msg);
      await recarregar();
    } catch (e) {
      toast(`Erro: ${(e as Error).message}`);
    }
  };

  const adicionar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(novo.email.trim())) return toast('E-mail inválido');
    await salvar(
      { email: novo.email, nome: novo.nome || null, valido_ate: `${novo.validade}T23:59:59-03:00`, max_aparelhos: novo.aparelhos, ativo: true },
      'Cliente liberado',
    );
    setNovo({ email: '', nome: '', validade: hojeMais(30), aparelhos: 2 });
  };

  const renovar = (c: Cliente, dias: number) => {
    const base = Math.max(Date.now(), new Date(c.valido_ate).getTime());
    return salvar({ email: c.email, valido_ate: new Date(base + dias * 864e5).toISOString() }, `Renovado até ${dataCurta(new Date(base + dias * 864e5).toISOString())}`);
  };

  const desconectar = async (a: Aparelho) => {
    try {
      await rest(`aparelhos?id=eq.${a.id}`, { method: 'DELETE' });
      toast('Aparelho desconectado');
      await recarregar();
    } catch (e) {
      toast(`Erro: ${(e as Error).message}`);
    }
  };

  const salvarPrefixo = async () => {
    const v = prefixo.trim();
    if (!/^[\w-]+$/.test(v)) return toast('Use só letras, números e traço (ex.: jan27)');
    try {
      await rest('config?chave=eq.acervo_prefixo', { method: 'PATCH', body: JSON.stringify({ valor: v }) });
      toast(`Atualização no ar: ${v}. Os clientes recebem ao abrir o app.`);
    } catch (e) {
      toast(`Erro: ${(e as Error).message}`);
    }
  };

  const salvarAjustes = async () => {
    const preco = Number(ajustes.preco_mensal.replace(',', '.'));
    if (!(preco > 0)) return toast('Preço inválido');
    try {
      for (const [chave, valor] of Object.entries({ ...ajustes, preco_mensal: preco.toFixed(2) })) {
        await rest(`config?chave=eq.${chave}`, { method: 'PATCH', body: JSON.stringify({ valor: String(valor).trim() }) });
      }
      toast('Ajustes salvos');
    } catch (e) {
      toast(`Erro: ${(e as Error).message}`);
    }
  };

  const mesAtual = new Date().toISOString().slice(0, 7);
  const aprovados = pagamentos.filter((p) => p.status === 'approved');
  const noMes = aprovados.filter((p) => (p.aprovado_em ?? '').startsWith(mesAtual));
  const totalMes = noMes.reduce((s, p) => s + Number(p.valor), 0);

  const campo = 'chanfro-sm h-11 w-full border border-grafite bg-carbono-2 px-3 text-base outline-none focus:border-ciano';
  const ativos = clientes.filter((c) => c.ativo && new Date(c.valido_ate) > new Date()).length;

  return (
    <div className="pb-10">
      <CabecalhoTela titulo="Painel do dono" />
      <div className="mx-auto max-w-3xl space-y-6 px-3 md:px-4">
        <div className="grid grid-cols-3 gap-2">
          <Numero rotulo="Clientes ativos" valor={ativos} />
          <Numero rotulo="Cadastrados" valor={clientes.length} />
          <Numero rotulo="Aparelhos" valor={aparelhos.length} />
        </div>

        <section className="chanfro carbono-trama border-t-2 border-ciano p-4">
          <p className="rotulo text-texto-2">Atualização no ar</p>
          <p className="mt-1 text-sm text-texto-2">Nome da pasta no R2 (ex.: dez26, jan27). Ao trocar, todos recebem a nova lista ao abrir o app.</p>
          <div className="mt-3 flex gap-2">
            <input value={prefixo} onChange={(e) => setPrefixo(e.target.value)} className={campo} aria-label="Pasta da atualização" />
            <button onClick={salvarPrefixo} className="btn-acao h-11 shrink-0 px-5">
              Publicar
            </button>
          </div>
        </section>

        <ComprasLink />

        <section className="chanfro bg-carbono p-4">
          <p className="rotulo text-texto-2">Assinatura</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <label className="text-sm text-texto-2">
              Preço/mês (R$)
              <input inputMode="decimal" value={ajustes.preco_mensal} onChange={(e) => setAjustes({ ...ajustes, preco_mensal: e.target.value })} className={`${campo} mt-1`} />
            </label>
            <label className="text-sm text-texto-2">
              Dias de teste
              <input inputMode="numeric" value={ajustes.dias_teste} onChange={(e) => setAjustes({ ...ajustes, dias_teste: e.target.value.replace(/\D/g, '') })} className={`${campo} mt-1`} />
            </label>
            <label className="text-sm text-texto-2">
              Músicas/pasta no teste
              <input inputMode="numeric" value={ajustes.teste_por_pasta} onChange={(e) => setAjustes({ ...ajustes, teste_por_pasta: e.target.value.replace(/\D/g, '') })} className={`${campo} mt-1`} />
            </label>
          </div>
          <button onClick={salvarAjustes} className="btn-acao mt-3 h-11 px-5">
            Salvar
          </button>
        </section>

        <section className="chanfro bg-carbono p-4">
          <div className="flex items-baseline justify-between">
            <p className="rotulo text-texto-2">Recebido este mês</p>
            <p className="font-display text-2xl text-ciano-brilho">{totalMes.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
          </div>
          <p className="text-xs text-texto-2">{noMes.length} pagamentos aprovados (valor bruto, antes da taxa do Mercado Pago)</p>
          <ul className="mt-3 max-h-64 space-y-1 overflow-y-auto">
            {pagamentos.map((p) => (
              <li key={p.id} className="flex items-center gap-2 text-sm">
                <span className={`rotulo w-14 shrink-0 ${p.tipo === 'pix' ? 'text-[#3ddc84]' : 'text-ciano-brilho'}`}>{p.tipo}</span>
                <span className="min-w-0 flex-1 truncate">{p.email}</span>
                <span className="shrink-0 text-texto-2">{p.status === 'approved' ? Number(p.valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : 'pendente'}</span>
              </li>
            ))}
            {!pagamentos.length && <li className="text-sm text-texto-2">Nenhum pagamento ainda.</li>}
          </ul>
        </section>

        <form onSubmit={adicionar} className="chanfro bg-carbono p-4">
          <p className="rotulo mb-3 text-texto-2">Liberar cliente</p>
          <div className="grid gap-2 md:grid-cols-2">
            <input value={novo.email} onChange={(e) => setNovo({ ...novo, email: e.target.value })} placeholder="E-mail do cliente" type="email" className={campo} />
            <input value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} placeholder="Nome (opcional)" className={campo} />
            <label className="text-sm text-texto-2">
              Válido até
              <input type="date" value={novo.validade} onChange={(e) => setNovo({ ...novo, validade: e.target.value })} className={`${campo} mt-1`} />
            </label>
            <label className="text-sm text-texto-2">
              Aparelhos
              <input type="number" min={1} max={10} value={novo.aparelhos} onChange={(e) => setNovo({ ...novo, aparelhos: Number(e.target.value) || 1 })} className={`${campo} mt-1`} />
            </label>
          </div>
          <button type="submit" className="btn-acao mt-3 inline-flex h-11 items-center gap-2 px-5">
            <Plus size={18} /> Liberar
          </button>
        </form>

        <section>
          <div className="mb-2 flex items-center gap-2">
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar cliente" className={campo} />
            {carregando && <Loader2 size={20} className="shrink-0 animate-spin text-ciano-brilho" />}
          </div>
          <ul className="space-y-2">
            {lista.map((c) => {
              const vencido = new Date(c.valido_ate) < new Date();
              const seus = aparelhos.filter((a) => a.email === c.email);
              return (
                <li key={c.email} className="chanfro-sm bg-carbono">
                  <button onClick={() => setAberto(aberto === c.email ? null : c.email)} className="flex w-full items-center gap-3 px-3 py-3 text-left">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${!c.ativo ? 'bg-texto-2' : vencido ? 'bg-pico' : 'bg-[#3ddc84]'}`} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{c.nome || c.email}</span>
                      <span className="block truncate text-xs text-texto-2">
                        {c.nome ? `${c.email} · ` : ''}
                        {!c.ativo ? 'bloqueado' : vencido ? `venceu ${dataCurta(c.valido_ate)}` : `até ${dataCurta(c.valido_ate)}`} · {seus.length}/{c.max_aparelhos} aparelhos
                      </span>
                    </span>
                  </button>
                  {aberto === c.email && (
                    <div className="space-y-3 border-t border-grafite px-3 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button onClick={() => renovar(c, 30)} className="btn-acao h-11 px-4">
                          +30 dias
                        </button>
                        <button onClick={() => renovar(c, 365)} className="btn-sec h-11 px-4">
                          +1 ano
                        </button>
                        <button onClick={() => salvar({ email: c.email, ativo: !c.ativo }, c.ativo ? 'Cliente bloqueado' : 'Cliente liberado')} className="btn-sec h-11 px-4">
                          {c.ativo ? 'Bloquear' : 'Desbloquear'}
                        </button>
                        <button
                          onClick={() => salvar({ email: c.email, max_aparelhos: c.max_aparelhos >= 5 ? 1 : c.max_aparelhos + 1 })}
                          className="btn-sec h-11 px-4"
                        >
                          Aparelhos: {c.max_aparelhos}
                        </button>
                      </div>
                      {seus.length === 0 ? (
                        <p className="text-sm text-texto-2">Nenhum aparelho conectado.</p>
                      ) : (
                        <ul className="space-y-1">
                          {seus.map((a) => (
                            <li key={a.id} className="flex items-center gap-3">
                              <Smartphone size={18} className="shrink-0 text-ciano-brilho" />
                              <span className="min-w-0 flex-1 text-sm">
                                {a.nome ?? 'Aparelho'} <span className="text-texto-2">· último uso {dataCurta(a.ultimo_acesso)}</span>
                              </span>
                              <button onClick={() => desconectar(a)} className="btn-sec h-10 px-3 text-sm">
                                Desconectar
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Numero({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <div className="chanfro-sm bg-carbono px-3 py-3">
      <p className="font-display text-2xl text-ciano-brilho">{valor}</p>
      <p className="rotulo text-texto-2">{rotulo}</p>
    </div>
  );
}
