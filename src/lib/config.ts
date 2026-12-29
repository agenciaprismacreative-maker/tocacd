const env = import.meta.env;

/** Teste das contas antes de ligar para todos: abrir com ?contas=1 (desliga com ?contas=0). */
function testeContas(): boolean {
  try {
    const q = new URLSearchParams(location.search).get('contas');
    if (q === '1' || new URLSearchParams(location.search).has('assinar')) localStorage.setItem('jr-teste-contas', '1');
    if (q === '0') localStorage.removeItem('jr-teste-contas');
    return localStorage.getItem('jr-teste-contas') === '1';
  } catch {
    return false;
  }
}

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
  /** Contas (login por e-mail, acervo privado com links assinados, downloads cifrados). */
  contas: env.VITE_CONTAS === 'true' || testeContas(),
  supabaseUrl: env.VITE_SUPABASE_URL || 'https://uprnjjilqzejghzfhkjv.supabase.co',
  /** Chave pública (publishable) do Supabase: pode ir no app, quem protege os dados é o RLS. */
  supabaseKey: env.VITE_SUPABASE_KEY || 'sb_publishable_aD3jKdaj4cK6k7w22WtKKw_ND_knnIf',
  version: '0.2.0',
};

/** Prefixo usado para identificar a fonte de demonstração. */
export const DEMO_ROOT = 'demo:root';
