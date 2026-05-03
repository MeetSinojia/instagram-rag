import { useState, useEffect } from 'react'
import { IgIcon } from './icons.jsx'
import ScrapeView  from './views/ScrapeView.jsx'
import AskView     from './views/AskView.jsx'
import LibraryView from './views/LibraryView.jsx'
import styles from './App.module.css'

const TABS = [
  { id: 'scrape',  label: 'Scrape'  },
  { id: 'ask',     label: 'Ask'     },
  { id: 'library', label: 'Library' },
]

// FIX: Profiles are persisted to localStorage so they survive page refresh.
// This was already partially in place but the useEffect order was wrong and
// localStorage could be cleared by the setSessionProfiles([]) initial render
// before the load effect ran. Now load runs first via a lazy initializer.

function loadProfiles() {
  try {
    const saved = localStorage.getItem('instarag_profiles')
    return saved ? JSON.parse(saved) : []
  } catch {
    return []
  }
}

export default function App() {
  const [tab, setTab] = useState('scrape')

  // Lazy initializer — reads localStorage synchronously before first render,
  // so the profile list is always available immediately (no flicker, no empty flash)
  const [sessionProfiles, setSessionProfiles] = useState(loadProfiles)

  // Persist every time the list changes
  useEffect(() => {
    try {
      localStorage.setItem('instarag_profiles', JSON.stringify(sessionProfiles))
    } catch {
      // storage quota exceeded — silently ignore
    }
  }, [sessionProfiles])

  const addProfile = (p) => {
    setSessionProfiles(prev => [p, ...prev.filter(x => x.handle !== p.handle)])
  }

  const removeProfile = (handle) => {
    setSessionProfiles(prev => prev.filter(p => p.handle !== handle))
  }

  const libraryLabel = `Library${sessionProfiles.length ? ` (${sessionProfiles.length})` : ''}`

  return (
    <div className={styles.shell}>
      {/* ── Header ── */}
      <header className={styles.header}>
        <div className={styles.brand}>
          <div className={styles.logo}><IgIcon size={16} /></div>
          <span className={styles.brandName}>Instagram RAG</span>
          <span className={styles.brandSub}>FastAPI · pgvector · OpenAI</span>
        </div>
        <div className={styles.status}>
          <span className={styles.dot} />
          <span>localhost:8000</span>
        </div>
      </header>

      {/* ── Tab nav ── */}
      <nav className={styles.nav}>
        {TABS.map(t => (
          <button
            key={t.id}
            className={`${styles.tab} ${tab === t.id ? styles.activeTab : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.id === 'library' ? libraryLabel : t.label}
          </button>
        ))}
      </nav>

      {/* ── Main content ── */}
      <main className={styles.main}>
        {tab === 'scrape'  && <ScrapeView  onProfileAdded={addProfile} />}
        {tab === 'ask'     && <AskView     profiles={sessionProfiles} />}
        {tab === 'library' && <LibraryView localProfiles={sessionProfiles} onDelete={removeProfile} />}
      </main>
    </div>
  )
}