/**
 * ATENÇÃO, PROTEÇÃO FRACA (somente piloto):
 * o acessos.json fica num arquivo público do Drive e a validação é feita no
 * navegador. Qualquer pessoa com o ID da pasta consegue listar o conteúdo.
 * Na versão final o acesso passa para autenticação real (Supabase Auth) e
 * URLs assinadas com expiração.
 */
import { DEMO_ROOT, config } from '@/lib/config';
import { HttpError, comRetry } from '@/lib/pool';

export interface Atualizacao {
  nome: string;
  pastaId: string;
}
export interface Acesso {
  codigo: string;
  cliente: string;
  atualizacoes: Atualizacao[];
  validade: string; // AAAA-MM-DD
}

export type Resultado = { ok: true; acesso: Acesso } | { ok: false; erro: string };

const igual = (a: string, b: string) => a.trim().toUpperCase() === b.trim().toUpperCase();

export function vencido(validade: string, agora = new Date()): boolean {
  if (!validade) return false;
  const fim = new Date(`${validade}T23:59:59`);
  return Number.isFinite(fim.getTime()) && fim.getTime() < agora.getTime();
}

async function carregarAcessos(): Promise<Acesso[]> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(config.accessFileId)}?alt=media&key=${encodeURIComponent(config.driveApiKey)}`;
  return comRetry(
    async () => {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new HttpError(res.status, res.statusText);
      const data = await res.json();
      if (!Array.isArray(data)) throw new Error('acessos.json inválido');
      return data as Acesso[];
    },
    2,
  );
}

export async function validarCodigo(codigoBruto: string): Promise<Resultado> {
  const codigo = codigoBruto.trim();
  if (!codigo) return { ok: false, erro: 'Digite o seu código de acesso.' };

  if (config.demoCode && igual(codigo, config.demoCode)) {
    return {
      ok: true,
      acesso: {
        codigo: config.demoCode.toUpperCase(),
        cliente: 'Demonstração',
        atualizacoes: [{ nome: 'Atualização Demonstração', pastaId: DEMO_ROOT }],
        validade: '',
      },
    };
  }

  if (!config.driveApiKey) {
    return { ok: false, erro: 'App sem chave do Google Drive configurada. Use o código de demonstração.' };
  }

  if (!config.accessFileId) {
    if (igual(codigo, config.pilotCode)) {
      return {
        ok: true,
        acesso: {
          codigo: config.pilotCode.toUpperCase(),
          cliente: 'Piloto',
          atualizacoes: [{ nome: config.rootFolderName, pastaId: config.rootFolderId }],
          validade: '',
        },
      };
    }
    return { ok: false, erro: 'Código inválido. Confira e tente de novo.' };
  }

  let lista: Acesso[];
  try {
    lista = await carregarAcessos();
  } catch {
    return { ok: false, erro: 'Não foi possível verificar o código agora. Confira sua conexão e tente novamente.' };
  }
  const acesso = lista.find((a) => igual(a.codigo, codigo));
  if (!acesso) return { ok: false, erro: 'Código inválido. Confira e tente de novo.' };
  if (vencido(acesso.validade)) {
    const data = new Date(`${acesso.validade}T12:00:00`).toLocaleDateString('pt-BR');
    return { ok: false, erro: `Este código venceu em ${data}. Fale com a JR Design para renovar.` };
  }
  if (!acesso.atualizacoes?.length) return { ok: false, erro: 'Nenhuma atualização liberada para este código.' };
  return { ok: true, acesso };
}

/** Acesso usado quando a tela de código está desligada (validação do app). */
export function acessoPadrao(): Acesso {
  const atualizacao: Atualizacao = config.r2ManifestUrl
    ? { nome: config.rootFolderName, pastaId: 'r2d:' }
    : config.driveApiKey
      ? { nome: config.rootFolderName, pastaId: config.rootFolderId }
      : { nome: 'Atualização Demonstração', pastaId: DEMO_ROOT };
  return { codigo: 'LIVRE', cliente: 'Validação', atualizacoes: [atualizacao], validade: '' };
}
