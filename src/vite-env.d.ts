/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_IMAGE_API_KEY?: string
  readonly VITE_IMAGE_BASE_URL?: string
  readonly VITE_IMAGE_MODEL?: string
  readonly VITE_IMAGE_AREA?: string
  readonly VITE_IMAGE_N?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
