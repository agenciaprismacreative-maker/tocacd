const env = import.meta.env;

export const config = {
  appName: env.VITE_APP_NAME || 'Player JR Atualização',
  driveApiKey: env.VITE_GDRIVE_API_KEY || '',
  accessFileId: env.VITE_ACCESS_FILE_ID || '',
  demoCode: (env.VITE_DEMO_CODE ?? 'DEMO').trim(),
  rootFolderId: env.VITE_ROOT_FOLDER_ID || '1f1YC5wNJ3ly4OWho63YeJ54wY5KE_gYM',
  rootFolderName: env.VITE_ROOT_FOLDER_NAME || 'Atualização JR',
  pilotCode: (env.VITE_PILOT_CODE || 'JR-PILOTO').trim(),
  /** URL pública do manifest.json no Cloudflare R2. Quando definida, é a fonte padrão. */
  r2ManifestUrl: env.VITE_R2_MANIFEST_URL || '',
  /** Tela de código de acesso. Desligada durante a validação do app. */
  /** Ordem no nome do arquivo: "artista-musica" (padrão) ou "musica-artista". */
  ordemNome: (import.meta.env.VITE_NOME_ORDEM === 'musica-artista' ? 'musica-artista' : 'artista-musica') as 'artista-musica' | 'musica-artista',
  accessEnabled: env.VITE_ACCESS_ENABLED === 'true',
  version: '0.1.0',
};

/** Prefixo usado para identificar a fonte de demonstração. */
export const DEMO_ROOT = 'demo:root';
