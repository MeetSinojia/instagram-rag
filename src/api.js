// All FastAPI calls go through this module.
// Vite proxies /api/* → http://localhost:8000/* in dev (see vite.config.js).
// In production set VITE_API_BASE in your .env file.

const BASE = import.meta.env.VITE_API_BASE ?? '/api'

async function request(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `HTTP ${res.status}`)
  }
  return res.json()
}

// POST /scrape  — trigger Apify scrape + ingest pipeline
// Body:   { username: string }
// Returns: { post_count: number, chunk_count: number, message?: string }
export const scrapeProfile = (username) =>
  request('POST', '/scrape', { username })

// POST /chat  — RAG question against pgvector + OpenAI
// Body:   { username: string, question: string }
// Returns: { answer: string, sources?: { caption: string, likes: number, url: string }[] }
// FIX: username was missing from the function signature — caused ReferenceError at runtime
export const queryRAG = (username, question, history = []) =>
  request('POST', '/chat', { username, question, history })

// GET /profiles  — list indexed profiles from Supabase
// Returns: { profiles: { username: string, post_count: number, chunk_count: number, scraped_at: string }[] }
export const getProfiles = () =>
  request('GET', '/profiles')

// DELETE /profiles/:username  — remove all data for a profile
export const deleteProfile = (username) =>
  request('DELETE', `/profiles/${username}`)