import type { Env } from './types'

export async function listRecords<T>(env: Env, userId: string, collection: string): Promise<T[]> {
  const result = await env.DB.prepare(
    'SELECT data FROM records WHERE user_id = ? AND collection = ? ORDER BY updated_at DESC',
  )
    .bind(userId, collection)
    .all()
  return (result.results ?? []).map((row) => JSON.parse(String(row.data)) as T)
}

export async function getRecord<T>(env: Env, userId: string, collection: string, id: string): Promise<T | null> {
  const result = await env.DB.prepare(
    'SELECT data FROM records WHERE user_id = ? AND collection = ? AND id = ?',
  )
    .bind(userId, collection, id)
    .first()
  return result ? (JSON.parse(String(result.data)) as T) : null
}

export async function putRecord<T extends Record<string, unknown>>(
  env: Env,
  userId: string,
  collection: string,
  record: T,
  id = String(record.id ?? crypto.randomUUID()),
): Promise<T> {
  const updated_at = new Date().toISOString()
  const stored = { ...record, id, updated_at }
  await env.DB.prepare(
    'INSERT INTO records (user_id, collection, id, data, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, collection, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
  )
    .bind(userId, collection, id, JSON.stringify(stored), updated_at)
    .run()
  return stored
}

export async function deleteRecord(env: Env, userId: string, collection: string, id: string): Promise<void> {
  await env.DB.prepare('DELETE FROM records WHERE user_id = ? AND collection = ? AND id = ?')
    .bind(userId, collection, id)
    .run()
}

export async function deleteCollection(env: Env, userId: string, collection: string): Promise<void> {
  await env.DB.prepare('DELETE FROM records WHERE user_id = ? AND collection = ?')
    .bind(userId, collection)
    .run()
}
