/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_MINIMAX_API_KEY?: string
  readonly VITE_MINIMAX_BASE_URL?: string
  readonly VITE_MINIMAX_IMAGE_MODEL?: string
  readonly VITE_MINIMAX_AREA?: string
  readonly VITE_MINIMAX_N?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
