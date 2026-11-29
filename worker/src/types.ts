export interface Env {
  DB: D1Database
  AI: Ai
  ASSETS: Fetcher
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
