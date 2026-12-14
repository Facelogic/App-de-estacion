/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Address of the API ("/api" behind a proxy, or a full URL). Empty: the demo backend. */
  readonly VITE_API_URL?: string;
  /** "false" hides the camera simulator. */
  readonly VITE_SIMULATOR?: string;
  /** "human" (the real camera) or "simulator". Empty: human with the API, simulator in the demo. */
  readonly VITE_CAMERA?: string;
  /** Where Human's models are served. Empty: the CDN of the pinned version. */
  readonly VITE_FACE_MODELS_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
