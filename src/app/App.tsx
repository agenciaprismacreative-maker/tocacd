import { lazy, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { MotionConfig } from 'framer-motion';
import { queryClient, persister, DIA } from './queryClient';
import { Shell } from './Shell';
import { useRender } from '@/lib/render';
import { AccessScreen } from '@/features/access/AccessScreen';
import { useAtualizacaoAtiva, useSettings } from '@/store/settings';
import { useLibrary } from '@/store/library';
import { iniciarPlayer, usePlayer } from '@/store/player';
import { useCatalogo } from '@/features/search/catalogo';
import { getSource, reiniciarAcervo } from '@/sources';
import { ContaScreen } from '@/features/conta/ContaScreen';
import { PlanosModal } from '@/features/conta/Planos';
import { ErroServidor, entrarNoServidor, erroDeConta, lerLinkDeLogin, licencaValida, useConta } from '@/features/conta/conta';
import { ACERVO_NOVO, CONFERIR_ACERVO } from '@/features/conta/acervo';
import { cifrarAntigos, definirLicenca } from '@/features/offline/offline';
import { acessoPadrao, vencido } from '@/features/access/accessService';
import { config } from '@/lib/config';
import { Splash } from './Splash';
import './install';
import { useOffline } from '@/features/offline/offline';
import { engine } from '@/audio/AudioEngine';

// code splitting por rota
const Home = lazy(() => import('@/routes/Home'));
const Pasta = lazy(() => import('@/routes/Pasta'));
const Buscar = lazy(() => import('@/routes/Buscar'));
const Biblioteca = lazy(() => import('@/routes/Biblioteca'));
const Playlist = lazy(() => import('@/routes/Playlist'));
const Artista = lazy(() => import('@/routes/Artista'));
const Fila = lazy(() => import('@/routes/Fila'));
const Config = lazy(() => import('@/routes/Config'));
const Admin = lazy(() => import('@/routes/Admin'));

function Inicializacao() {
  const atualizacao = useAtualizacaoAtiva();
  const iniciarIndice = useCatalogo((s) => s.iniciar);
  useEffect(() => {
    useLibrary.getState().carregar();
    iniciarPlayer();
    // só em desenvolvimento: acesso para testes pelo console
    if (import.meta.env.DEV) Object.assign(window, { __jr: { engine, usePlayer, useLibrary, useSettings, useCatalogo } });
    useRender.getState().carregar();
    // pré-carrega as telas quando o navegador estiver livre
    const telas = () => {
      for (const t of [
        () => import('@/routes/Pasta'),
        () => import('@/routes/Buscar'),
        () => import('@/routes/Biblioteca'),
        () => import('@/routes/Playlist'),
        () => import('@/routes/Artista'),
        () => import('@/routes/Fila'),
        () => import('@/routes/Config'),
      ])
        t().catch(() => undefined);
    };
    const ric = (window as { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback;
    if (ric) ric(telas);
    else setTimeout(telas, 1500);
  }, []);
  useEffect(() => {
    if (!atualizacao) return;
    getSource(atualizacao.pastaId, atualizacao.nome);
    // R2 e demonstração enviam CORS: visualizador real (exceto iOS, que usa o simulado)
    if (atualizacao.pastaId.startsWith('r2d:') || atualizacao.pastaId.startsWith('demo:')) engine.ativarCors();
    useOffline.getState().iniciar();
    // indexação em segundo plano, depois que a primeira tela já apareceu
    const t = setTimeout(() => iniciarIndice(atualizacao.pastaId), 800);
    return () => clearTimeout(t);
  }, [atualizacao, iniciarIndice]);

  // contas: a abertura sempre pergunta ao servidor se o repertório mudou. Aqui: renova as telas quando
  // mudou e confere de novo ao voltar para o app, a cada 30 min e quando uma música não abre
  useEffect(() => {
    if (!config.contas || !atualizacao?.pastaId.startsWith('r2d:')) return;
    let ultima = 0;
    const conferir = async () => {
      if (document.visibilityState !== 'visible' || Date.now() - ultima < 60_000) return;
      ultima = Date.now();
      const fonte = getSource(atualizacao.pastaId) as { versao?: string };
      if (!fonte.versao) return;
      const { temNovidade } = await import('@/features/conta/acervo');
      if (await temNovidade(fonte.versao)) {
        reiniciarAcervo();
        await queryClient.invalidateQueries();
        iniciarIndice(atualizacao.pastaId, true);
      }
    };
    const renovarTelas = () => void queryClient.invalidateQueries();
    window.addEventListener(ACERVO_NOVO, renovarTelas);
    window.addEventListener(CONFERIR_ACERVO, conferir);
    document.addEventListener('visibilitychange', conferir);
    const timer = setInterval(conferir, 30 * 60_000);
    return () => {
      window.removeEventListener(ACERVO_NOVO, renovarTelas);
      window.removeEventListener(CONFERIR_ACERVO, conferir);
      document.removeEventListener('visibilitychange', conferir);
      clearInterval(timer);
    };
  }, [atualizacao, iniciarIndice]);
  return null;
}

if (config.contas) lerLinkDeLogin();

/** Contas: confere a conta no servidor ao abrir (sem internet, segue com a licença guardada). */
function useContaConferida() {
  const sessao = useConta((s) => s.sessao);
  const email = useConta((s) => s.email);
  const [aviso, setAviso] = useState<string | null>(null);
  useEffect(() => {
    if (!config.contas) return;
    definirLicenca(licencaValida);
    if (!sessao || !email) return;
    entrarNoServidor()
      .then(() => cifrarAntigos())
      .catch((e) => {
        if (!erroDeConta(e)) return; // sem internet ou servidor fora: segue offline
        setAviso((e as Error).message);
        if (['limite_aparelhos', 'aparelho_removido', 'vencido'].includes((e as ErroServidor).codigo)) useConta.setState({ email: null });
        else useConta.getState().limpar();
      });
    // só ao abrir o app (ou ao trocar de conta)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email]);
  return { precisaEntrar: config.contas && (!sessao || !email), aviso };
}

// Sem tela de acesso: entra direto na atualização padrão (fase de validação)
if (!config.accessEnabled) {
  const padrao = acessoPadrao();
  const atual = useSettings.getState().acesso;
  if (!atual || atual.codigo !== padrao.codigo || atual.atualizacoes[0]?.pastaId !== padrao.atualizacoes[0].pastaId) {
    useSettings.getState().entrar(padrao);
  }
}

export function App() {
  const conta = useContaConferida();
  const acesso = useSettings((s) => s.acesso);
  const sair = useSettings((s) => s.sair);
  const sessao = useConta((s) => s.sessao);
  const email = useConta((s) => s.email);
  const [abertura, setAbertura] = useState(true);
  useEffect(() => {
    if (acesso && vencido(acesso.validade)) sair();
  }, [acesso, sair]);

  // Link "assinar" da landing (?assinar=1): abre direto a tela de assinatura.
  // Sem login, cai na tela de entrada (cadastro/teste) e a intenção fica
  // guardada para abrir os planos assim que entrar. Assinante logado só vê
  // o modal, sem quebrar o fluxo normal do Player.
  useEffect(() => {
    if (!config.contas) return;
    const params = new URLSearchParams(location.search);
    if (params.has('assinar') || params.has('assinatura')) {
      if (params.has('assinar')) sessionStorage.setItem('jr-assinar', '1');
      // retorno do checkout do cartão: a tela de planos confere a liberação sozinha
      if (params.has('assinatura')) sessionStorage.setItem('jr-assinatura-retorno', '1');
      params.delete('assinar');
      params.delete('assinatura');
      const resto = params.toString();
      history.replaceState(null, '', location.pathname + (resto ? `?${resto}` : '') + location.hash);
    }
    if (sessionStorage.getItem('jr-assinatura-retorno')) useConta.setState({ mostrarPlanos: true });
    if (sessionStorage.getItem('jr-assinar')) {
      // Visitante sem login também vê a tela de planos primeiro; a intenção
      // só é consumida depois do login, para reabrir os planos ao entrar.
      if (sessao && email) sessionStorage.removeItem('jr-assinar');
      useConta.setState({ mostrarPlanos: true });
    }
  }, [sessao, email, acesso]);

  return (
    <MotionConfig reducedMotion="user">
      <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: DIA, buster: 'v3' }}>
        {conta.precisaEntrar ? (
          <ContaScreen aviso={conta.aviso} />
        ) : !acesso ? (
          <AccessScreen />
        ) : (
          <BrowserRouter>
            <Inicializacao />
            <Routes>
              <Route element={<Shell />}>
                <Route index element={<Home />} />
                <Route path="pasta/:id" element={<Pasta />} />
                <Route path="buscar" element={<Buscar />} />
                <Route path="biblioteca" element={<Biblioteca />} />
                <Route path="playlist/:id" element={<Playlist />} />
                <Route path="artista/:nome" element={<Artista />} />
                <Route path="fila" element={<Fila />} />
                <Route path="config" element={<Config />} />
                <Route path="admin" element={<Admin />} />
                <Route path="*" element={<Home />} />
              </Route>
            </Routes>
          </BrowserRouter>
        )}
      </PersistQueryClientProvider>
      {config.contas && <PlanosModal />}
      {abertura && <Splash onFim={() => setAbertura(false)} />}
    </MotionConfig>
  );
}
