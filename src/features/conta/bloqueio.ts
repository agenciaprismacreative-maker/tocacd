import { posicaoNaPasta } from '@/sources';
import { bloqueadaNoTeste, useConta } from './conta';

/** Música bloqueada para quem não tem assinatura ativa. */
export const bloqueada = (t: { id: string }) => bloqueadaNoTeste(t, posicaoNaPasta);

/** Abre a tela de assinatura. */
export const pedirAssinatura = () => useConta.setState({ mostrarPlanos: true });
