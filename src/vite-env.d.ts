/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Address of the API ("/api" behind a proxy, or a full URL). Empty: the demo backend. */
  readonly VITE_API_URL?: string;
  /** "false" hides the camera simulator. */
  readonly VITE_SIMULATOR?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
