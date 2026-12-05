/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_GDRIVE_API_KEY?: string;
  readonly VITE_ACCESS_FILE_ID?: string;
  readonly VITE_APP_NAME?: string;
  readonly VITE_DEMO_CODE?: string;
  readonly VITE_ROOT_FOLDER_ID?: string;
  readonly VITE_ROOT_FOLDER_NAME?: string;
  readonly VITE_PILOT_CODE?: string;
  readonly VITE_R2_MANIFEST_URL?: string;
  readonly VITE_ACCESS_ENABLED?: string;
  readonly VITE_NOME_ORDEM?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
