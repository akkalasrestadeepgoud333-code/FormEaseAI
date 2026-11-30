export interface Env {
  DB: D1Database
  AI: Ai
  ASSETS: Fetcher
  /** Optional free Google AI Studio key: `npx wrangler secret put GEMINI_API_KEY` */
  GEMINI_API_KEY?: string
  GEMINI_MODEL?: string
  /** Optional free Groq key: `npx wrangler secret put GROQ_API_KEY` */
  GROQ_API_KEY?: string
  GROQ_MODEL?: string
  /** Comma-separated Workers AI model ids to try in order (wrangler.toml [vars]). */
  AI_MODELS?: string
}

export interface UserRecord {
  id: string
  full_name: string
  email: string
  phone: string
  preferred_language: string
  created_at: string
  updated_at: string
}
