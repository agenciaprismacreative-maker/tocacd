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
import { getSource } from '@/sources';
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
    // limpa caches da versão anterior que quebravam as capas
    if (typeof caches !== 'undefined') void caches.delete('capas-r2');
    // indexação em segundo plano, depois que a primeira tela já apareceu
    const t = setTimeout(() => iniciarIndice(atualizacao.pastaId), 800);
    return () => clearTimeout(t);
  }, [atualizacao, iniciarIndice]);
  return null;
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
  const acesso = useSettings((s) => s.acesso);
  const sair = useSettings((s) => s.sair);
  const [abertura, setAbertura] = useState(true);
  useEffect(() => {
    if (acesso && vencido(acesso.validade)) sair();
  }, [acesso, sair]);

  return (
    <MotionConfig reducedMotion="user">
      <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: DIA, buster: 'v3' }}>
        {!acesso ? (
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
                <Route path="*" element={<Home />} />
              </Route>
            </Routes>
          </BrowserRouter>
        )}
      </PersistQueryClientProvider>
      {abertura && <Splash onFim={() => setAbertura(false)} />}
    </MotionConfig>
  );
}
