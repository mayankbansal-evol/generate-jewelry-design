// ── Model configuration ──────────────────────────────────────────
// Pixel generation and editing stay on OpenAI; language operations run through Pi.
export const IMAGE_MODEL = process.env.IMAGE_MODEL_NAME ?? 'gpt-image-2'
