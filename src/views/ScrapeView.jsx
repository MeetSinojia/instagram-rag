import { useState } from 'react'
import { CheckIcon, SpinIcon } from '../icons.jsx'
import { scrapeProfile } from '../api.js'
import styles from './ScrapeView.module.css'

const STEPS = [
  { label: 'Fetch posts via Apify',        detail: 'Triggers actor · polls until complete' },
  { label: 'Persist raw data to SQLite',   detail: 'apify_scraper.py → database.py' },
  { label: 'Generate OpenAI embeddings',   detail: 'text-embedding-3-small per chunk' },
  { label: 'Index vectors into ChromaDB',  detail: 'rag_pipeline.py · persistent store' },
]

export default function ScrapeView({ onProfileAdded }) {
  const [handle, setHandle] = useState('')
  const [status, setStatus] = useState('idle')   // idle | running | done | error
  const [step, setStep] = useState(-1)
  const [result, setResult] = useState(null)
  const [errorMsg, setErrorMsg] = useState('')

  const doScrape = async () => {
  const h = handle.replace('@', '').trim()
  if (!h) return

  setStatus('running')
  setErrorMsg('')
  setResult(null)

  try {
    await scrapeProfile(h)

    // ✅ START POLLING
    const interval = setInterval(async () => {
      const res = await fetch(`/api/status/${h}`)
      const data = await res.json()

      if (data.reels_count > 0) {
        clearInterval(interval)

        const reelsRes = await fetch(`/api/reels?username=${h}`)
        const reels = await reelsRes.json()

        setResult({
          handle: h,
          post_count: reels.length,
          chunk_count: reels.length // or from backend if available
        })

        setStatus('done')

        onProfileAdded?.({
          handle: h,
          post_count: reels.length,
          chunk_count: reels.length,
          scraped_at: new Date().toISOString()
        })
      }
    }, 5000)

  } catch (err) {
    setErrorMsg(err.message || 'Backend unreachable')
    setStatus('error')
  }
}

  const reset = () => {
    setStatus('idle')
    setHandle('')
    setStep(-1)
    setResult(null)
    setErrorMsg('')
  }

  return (
    <div className={styles.wrap}>
      <p className={styles.desc}>
        Enter an Instagram handle to kick off the full ingestion pipeline.
        Posts are scraped via Apify, stored in SQLite, embedded with OpenAI, and
        indexed into ChromaDB for retrieval.
      </p>

      {status === 'idle' && (
        <div className={styles.inputGroup}>
          <label className={styles.label}>Instagram handle</label>
          <div className={styles.inputRow}>
            <input
              className={styles.input}
              value={handle}
              onChange={e => setHandle(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && doScrape()}
              placeholder="@natgeo"
            />
            <button
              className={styles.btnScrape}
              onClick={doScrape}
              disabled={!handle.trim()}
            >
              Scrape
            </button>
          </div>
        </div>
      )}

      {(status === 'running' || status === 'done' || status === 'error') && (
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <span className={styles.handle}>@{handle.replace('@', '')}</span>
            <span className={styles.statusLabel}>
              {status === 'running' ? 'Indexing…' : status === 'done' ? 'Complete' : 'Error'}
            </span>
          </div>

          <div className={styles.steps}>
            {STEPS.map((s, i) => {
              const done = step > i
              const active = step === i && status === 'running'
              return (
                <div key={i} className={`${styles.step} ${done ? styles.done : ''} ${active ? styles.active : ''}`}>
                  <div className={styles.stepIcon}>
                    {done ? <CheckIcon /> : active ? <SpinIcon /> : <span className={styles.dot} />}
                  </div>
                  <div className={styles.stepText}>
                    <span className={styles.stepLabel}>{s.label}</span>
                    <span className={styles.stepDetail}>{s.detail}</span>
                  </div>
                </div>
              )
            })}
          </div>

          {status === 'done' && result && (
            <div className={styles.resultRow}>
              <div className={styles.resultBadge} data-color="green">
                <span className={styles.badgeNum}>{result.post_count ?? '—'}</span>
                <span className={styles.badgeLabel}>posts</span>
              </div>
              <div className={styles.resultBadge} data-color="blue">
                <span className={styles.badgeNum}>{result.chunk_count ?? '—'}</span>
                <span className={styles.badgeLabel}>chunks</span>
              </div>
              <div className={styles.resultBadge} data-color="pink">
                <span className={styles.badgeNum}>✓</span>
                <span className={styles.badgeLabel}>indexed</span>
              </div>
              <button className={styles.btnSecondary} onClick={reset}>
                Scrape another
              </button>
            </div>
          )}

          {status === 'error' && (
            <div className={styles.errorBox}>
              <span>⚠ {errorMsg}</span>
              <button className={styles.btnSecondary} onClick={reset}>Try again</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
