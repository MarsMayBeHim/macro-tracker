/// <reference types="vite/client" />

declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  /** e.g. https://abcdefghijkl.supabase.co (see SUPABASE.md) */
  readonly VITE_SUPABASE_URL?: string;
  /** Public by design (sb_publishable_… or the legacy anon key). Never the secret/service_role key. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
