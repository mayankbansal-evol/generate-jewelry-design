// ── Model configuration ──────────────────────────────────────────
// Each model reads from env var with a hardcoded fallback.
// To swap a model, set the corresponding env var in .env.local

export const FAST_MODEL = process.env.FAST_MODEL_NAME ?? 'gpt-4o-mini'
export const DESIGN_MODEL = process.env.DESIGN_MODEL_NAME ?? 'o4-mini'
export const IMAGE_MODEL = process.env.IMAGE_MODEL_NAME ?? 'gpt-image-1.5'
export const VISION_MODEL = process.env.VISION_MODEL_NAME ?? 'gpt-4o-mini'
