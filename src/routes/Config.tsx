import { Link } from 'react-router-dom';
import { buscarContato, buscarFormaDePagamento, entrarNoServidor, pagamento, sairDaConta, useConta } from '@/features/conta/conta';
import { pedirAssinatura } from '@/features/conta/bloqueio';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { RotateCcw, LogOut, RefreshCw, Smartphone, Layers } from 'lucide-react';
import { useSettings } from '@/store/settings';
import { usePlayer } from '@/store/player';
import { useCatalogo } from '@/features/search/catalogo';
import { useRootId } from '@/features/library/hooks';
import { useInstall } from '@/app/install';
import { db, kvDel } from '@/db/db';
import { engine } from '@/audio/AudioEngine';
import { toast } from '@/components/ui/Toast';
import { mostrarWhatsapp } from '@/features/conta/checkout';
import { config } from '@/lib/config';
import { isIOS } from '@/lib/platform';
import { CabecalhoTela } from './comum';
import { CORES } from '@/features/paredao/Paredao';

const NOME_COR = { ambar: 'Âmbar', verde: 'Verde', vermelho: 'Vermelho', azul: 'Azul', rgb: 'RGB (todas as cores)' } as const;

function Linha({ icone, titulo, texto, onClick, perigo, disabled }: { icone: React.ReactNode; titulo: string; texto?: string; onClick: () => void; perigo?: boolean; disabled?: boolean }) {
  return (
    <button disabled={disabled} onClick={onClick} className={`flex min-h-[64px] w-full items-center gap-4 rounded-xl px-4 text-left hover:bg-white/5 disabled:opacity-50 ${perigo ? 'text-pico' : ''}`}>
      <span className={perigo ? '' : 'text-ciano'}>{icone}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{titulo}</span>
        {texto && <span className="block text-sm text-texto-2">{texto}</span>}
      </span>
    </button>
  );
}

/** Reforço de volume (passa de 100% com limitador) e, no iPhone, volume pelo app. */
function SecaoVolume() {
  const reforco = useSettings((s) => s.reforco);
  const setReforco = useSettings((s) => s.setReforco);
  const reforcoAtivo = !isIOS;
  return (
    <div className="mt-5 border-t border-grafite pt-4">
      <p className="text-sm font-semibold">Reforço de volume</p>
      <p className="mb-2 text-xs text-texto-2">Deixa o som mais alto que o normal, com limitador para não distorcer.</p>
      <div className="flex flex-wrap gap-2">
        {[1, 1.5, 2].map((r) => (
          <button
            key={r}
            disabled={!reforcoAtivo}
            onClick={() => setReforco(r)}
            aria-pressed={reforco === r}
            className={`chanfro-sm h-11 border px-4 text-sm font-semibold disabled:opacity-40 ${reforco === r ? 'border-ciano bg-ciano/10' : 'border-grafite'}`}
          >
            {r === 1 ? 'Normal' : `${r * 100}%`}
          </button>
        ))}
      </div>
      {isIOS && <p className="mt-3 text-xs text-texto-2">No iPhone o volume e o reforço ficam pelos botões do próprio aparelho (limite do sistema).</p>}
    </div>
  );
}

/** Escolha do visual do player: Normal ou Paredão (retrô), e a cor da iluminação do Paredão. */
function SecaoPlayer() {
  const modo = useSettings((s) => s.modo);
  const setModo = useSettings((s) => s.setModo);
  const iluminacao = useSettings((s) => s.iluminacao);
  const setIluminacao = useSettings((s) => s.setIluminacao);
  const temFaixa = usePlayer((s) => s.queue.length > 0);
  const opcao = (ativo: boolean) =>
    `flex min-h-[64px] flex-1 flex-col items-start justify-center chanfro-sm border px-4 text-left transition-colors ${
      ativo ? 'border-ciano bg-ciano/10' : 'border-grafite hover:bg-white/[0.04]'
    }`;
  return (
    <section className="chanfro carbono-trama border-t-2 border-ciano p-4">
      <p className="text-xs uppercase tracking-widest text-texto-2">Visual do player</p>
      <div className="mt-3 flex gap-3" role="radiogroup" aria-label="Visual do player">
        <button role="radio" aria-checked={modo === 'normal'} onClick={() => setModo('normal')} className={opcao(modo === 'normal')}>
          <span className="font-semibold">Normal</span>
          <span className="text-xs text-texto-2">Capa, espectro e vídeo de fundo</span>
        </button>
        <button role="radio" aria-checked={modo === 'paredao'} onClick={() => setModo('paredao')} className={opcao(modo === 'paredao')}>
          <span className="font-semibold">Paredão</span>
          <span className="text-xs text-texto-2">Som automotivo retrô, display em pontos</span>
        </button>
      </div>
      <SecaoVolume />
      {modo === 'paredao' && (
        <div className="mt-4">
          <p className="mb-2 text-sm text-texto-2">Cor da iluminação</p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(CORES) as (keyof typeof CORES)[]).map((k) => (
              <button
                key={k}
                onClick={() => setIluminacao(k)}
                aria-pressed={iluminacao === k}
                className={`inline-flex chanfro-sm h-11 items-center gap-2 border px-4 text-sm font-semibold ${iluminacao === k ? 'border-white/60' : 'border-grafite'}`}
              >
                <span
                  className="h-3 w-3 rounded-full"
                  style={
                    k === 'rgb'
                      ? { background: 'conic-gradient(#ff3b30, #ffb020, #5cff6e, #3cc8ff, #b45cff, #ff3b30)' }
                      : { background: CORES[k].cor, boxShadow: `0 0 8px ${CORES[k].cor}` }
                  }
                />
                {NOME_COR[k]}
              </button>
            ))}
          </div>
          <button
            onClick={() => usePlayer.getState().setExpanded(true)}
            className="mt-4 chanfro-sm inline-flex h-11 items-center bg-[#FFB020] px-5 text-sm font-bold text-black"
          >
            {temFaixa ? 'Abrir o Paredão' : 'Abrir o Paredão e escolher música'}
          </button>
        </div>
      )}
    </section>
  );
}

function Dado({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="shrink-0 text-sm text-texto-2">{rotulo}</dt>
      <dd className="min-w-0 break-words text-right font-semibold [overflow-wrap:anywhere]">{valor}</dd>
    </div>
  );
}

function SecaoConta() {
  const email = useConta((s) => s.email);
  const validoAte = useConta((s) => s.validoAte);
  const licenca = useConta((s) => s.licencaExpira);
  const admin = useConta((s) => s.admin);
  const plano = useConta((s) => s.plano);
  const assinatura = useConta((s) => s.assinatura);
  const nome = useConta((s) => s.nome);
  const [whats, setWhats] = useState<string | null>(null);
  // undefined = ainda não sabe (ou sem internet)
  const [forma, setForma] = useState<'pix' | 'cartao' | null | undefined>(undefined);
  useEffect(() => {
    buscarContato()
      .then((c) => {
        if (c?.nome) useConta.setState({ nome: c.nome });
        setWhats(c?.whatsapp ?? null);
      })
      .catch(() => undefined);
    buscarFormaDePagamento().then(setForma).catch(() => undefined);
  }, [email, validoAte]);
  const ativo = plano === 'pago' && !!validoAte && new Date(validoAte) > new Date();
  const nomePlano = !ativo
    ? 'Sem plano ativo'
    : admin
      ? 'Acesso do dono'
      : assinatura === 'authorized'
        ? 'Mensal no cartão, renova sozinho'
        : forma === 'cartao'
          ? 'Mensal no cartão, sem renovação'
          : forma === 'pix'
            ? 'Mensal no Pix'
            : forma === null
              ? 'Acesso liberado'
              : 'JR Player mensal';
  const [cancelando, setCancelando] = useState(false);
  const cancelar = async () => {
    if (!confirmar) return setConfirmar(true);
    setCancelando(true);
    try {
      await pagamento('cancelar');
      await entrarNoServidor().catch(() => undefined);
      toast('Assinatura cancelada. Você continua ouvindo até o fim do mês já pago.');
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setCancelando(false);
      setConfirmar(false);
    }
  };
  const [confirmar, setConfirmar] = useState(false);
  return (
    <section className="chanfro carbono-trama border-t-2 border-ciano p-4">
      <h2 className="rotulo text-texto-2">Seu plano</h2>
      <dl className="mt-3 divide-y divide-grafite text-[15px]">
        <Dado rotulo="Nome" valor={nome || 'Não informado'} />
        <Dado rotulo="Plano" valor={nomePlano} />
        {validoAte && <Dado rotulo={ativo ? 'Vencimento' : 'Venceu em'} valor={new Date(validoAte).toLocaleDateString('pt-BR')} />}
        {whats && <Dado rotulo="WhatsApp" valor={mostrarWhatsapp(whats)} />}
        <Dado rotulo="E-mail" valor={email ?? ''} />
      </dl>
      {licenca && <p className="mt-3 text-sm text-texto-2">Downloads tocam sem internet até {new Date(licenca).toLocaleDateString('pt-BR')} (renova sozinho ao conectar)</p>}
      {!admin && (
        <div className="mt-4 flex flex-wrap gap-2">
          {assinatura !== 'authorized' && (
            <button onClick={pedirAssinatura} className="btn-acao inline-flex h-11 items-center px-5">
              Renovar
            </button>
          )}
          {assinatura === 'authorized' && (
            <button disabled={cancelando} onClick={cancelar} className="btn-sec inline-flex h-11 items-center px-4">
              {confirmar ? 'Toque de novo para cancelar' : 'Cancelar assinatura'}
            </button>
          )}
        </div>
      )}
      {admin && (
        <Link to="/admin" className="btn-acao mt-4 inline-flex h-11 items-center px-5">
          Painel do dono
        </Link>
      )}
    </section>
  );
}

export default function Config() {
  const acesso = useSettings((s) => s.acesso);
  const ativa = useSettings((s) => s.ativa);
  const setAtiva = useSettings((s) => s.setAtiva);
  const sair = useSettings((s) => s.sair);
  const rootId = useRootId();
  const qc = useQueryClient();
  const iniciarIndice = useCatalogo((s) => s.iniciar);
  const statusIndice = useCatalogo((s) => s.status);
  const evento = useInstall((s) => s.evento);
  const instalar = useInstall((s) => s.instalar);
  const [ocupado, setOcupado] = useState(false);

  const atualizarCatalogo = async () => {
    if (!rootId) return;
    setOcupado(true);
    await qc.invalidateQueries({ queryKey: ['pasta', rootId], refetchType: 'all' });
    await db.catalogo.delete(rootId).catch(() => undefined);
    iniciarIndice(rootId, true);
    setOcupado(false);
    toast('Catálogo atualizado');
  };

  const limparCache = async () => {
    setOcupado(true);
    qc.clear();
    const chaves = await db.kv.toCollection().primaryKeys().catch(() => [] as string[]);
    await Promise.all(chaves.filter((k) => String(k).startsWith('rq:')).map((k) => kvDel(String(k))));
    await db.catalogo.clear().catch(() => undefined);
    if ('caches' in window) {
      const nomes = await caches.keys();
      await Promise.all(nomes.filter((n) => n === 'capas').map((n) => caches.delete(n)));
    }
    if (rootId) iniciarIndice(rootId, true);
    setOcupado(false);
    toast('Cache limpo. Favoritos e playlists foram mantidos.');
  };

  return (
    <div className="pb-8">
      <CabecalhoTela titulo="Configurações" />
      <div className="mx-auto max-w-2xl space-y-6 px-2 md:px-4">
        {config.contas && <SecaoConta />}
        {!config.contas && acesso && (
          <section className="chanfro carbono-trama border-t-2 border-ciano p-4">
            <p className="text-xs uppercase tracking-widest text-texto-2">Acesso</p>
            <p className="mt-1 font-semibold">{acesso.cliente}</p>
            <p className="font-mono text-sm text-ciano-brilho">{acesso.codigo}</p>
            {acesso.validade && <p className="mt-1 text-sm text-texto-2">Válido até {new Date(`${acesso.validade}T12:00:00`).toLocaleDateString('pt-BR')}</p>}
            {acesso.atualizacoes.length > 1 && (
              <label className="mt-4 block">
                <span className="mb-1 flex items-center gap-2 text-sm text-texto-2">
                  <Layers size={16} /> Trocar atualização
                </span>
                <select value={ativa} onChange={(e) => setAtiva(Number(e.target.value))} className="min-h-[48px] w-full rounded-lg border border-grafite bg-carbono-2 px-3 text-base">
                  {acesso.atualizacoes.map((a, i) => (
                    <option key={a.pastaId} value={i}>
                      {a.nome}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </section>
        )}

        <SecaoPlayer />

        <section>
          <Linha icone={<RefreshCw size={22} className={statusIndice === 'indexando' ? 'animate-spin' : ''} />} titulo="Atualizar catálogo" texto="Lê de novo as pastas e músicas do pendrive" onClick={atualizarCatalogo} disabled={ocupado} />
          <Linha icone={<RotateCcw size={22} />} titulo="Recarregar capas e catálogo" texto="Busca de novo as capas e a lista do pendrive. Suas músicas, favoritos, playlists e downloads continuam." onClick={limparCache} disabled={ocupado} />
          {evento && <Linha icone={<Smartphone size={22} />} titulo="Instalar app" texto="Adicionar o JR Player à tela inicial" onClick={() => instalar()} />}
        </section>

        <section className="border-t border-grafite pt-4">
          <Linha
            perigo
            icone={<LogOut size={22} />}
            titulo="Sair"
            texto={config.contas ? 'Sai da conta e libera a vaga deste aparelho. Os downloads continuam guardados.' : 'Remove o código deste aparelho'}
            onClick={async () => {
              engine.stop();
              usePlayer.setState({ queue: [], base: [], index: 0, expanded: false });
              kvDel('sessao');
              if (config.contas) await sairDaConta();
              else sair();
            }}
          />
        </section>

        <p className="px-4 text-center text-xs text-texto-2">
          {config.appName} · versão {config.version}
        </p>
      </div>
    </div>
  );
}
