import { useState, useRef, useEffect } from 'react'
import { SendIcon, SpinIcon, SearchIcon } from '../icons.jsx'
import { queryRAG } from '../api.js'
import ReactMarkdown from 'react-markdown'
import styles from './AskView.module.css'

// ─────────────────────────────────────────────────────────
// FIX 1: Chat history is persisted to localStorage so it
//         survives page refresh and tab switches.
// FIX 2: queryRAG now receives a username (was missing,
//         causing a ReferenceError in api.js).
// FIX 3: When multiple profiles are scraped, the chat
//         queries ALL of them (global mode). The user can
//         also pick a specific profile from the selector.
// ─────────────────────────────────────────────────────────

const STORAGE_KEY = 'instarag_chat_history'

const WELCOME = {
  role: 'assistant',
  content:
    'Ask me anything about the scraped Instagram profiles. I will search across all indexed content and synthesise an answer using OpenAI.',
}

function loadHistory() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) {
      const parsed = JSON.parse(saved)
      // Always ensure the welcome message is first
      if (parsed.length > 0) return parsed
    }
  } catch {
    // corrupted — start fresh
  }
  return [WELCOME]
}

function saveHistory(messages) {
  try {
    // Keep last 100 messages max to avoid blowing out localStorage
    const toSave = messages.slice(-100)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave))
  } catch {
    // storage quota — silently ignore
  }
}

const SUGGESTIONS = [
  'What are the main themes across all posts?',
  'Summarise the most recent 10 posts',
  'Which hashtags appear most frequently?',
  'What is the overall tone of the content?',
  'List the most engaging posts and why',
  'What products or brands are mentioned?',
]

function Message({ msg }) {
  const isUser = msg.role === 'user'
  return (
    <div className={`${styles.msgRow} ${isUser ? styles.userRow : ''}`}>
      {!isUser && (
        <div className={styles.avatar}>
          <SearchIcon size={13} />
        </div>
      )}
      <div className={`${styles.bubble} ${isUser ? styles.userBubble : styles.aiBubble}`}>
        {isUser
          ? msg.content
          : <ReactMarkdown components={{
              p:      ({node, ...p}) => <p className={styles.mdP} {...p} />,
              ul:     ({node, ...p}) => <ul className={styles.mdUl} {...p} />,
              ol:     ({node, ...p}) => <ol className={styles.mdOl} {...p} />,
              li:     ({node, ...p}) => <li className={styles.mdLi} {...p} />,
              strong: ({node, ...p}) => <strong className={styles.mdStrong} {...p} />,
              h1:     ({node, ...p}) => <p className={styles.mdH} {...p} />,
              h2:     ({node, ...p}) => <p className={styles.mdH} {...p} />,
              h3:     ({node, ...p}) => <p className={styles.mdH} {...p} />,
            }}>{msg.content}</ReactMarkdown>
        }
        {msg.sources?.length > 0 && (
          <div className={styles.sources}>
            <span className={styles.sourcesLabel}>Sources</span>
            {msg.sources.map((s, i) => (
              <div key={i} className={styles.sourceChip}>
                <span className={styles.sourceHandle}>@{s.username ?? 'unknown'}</span>
                <span className={styles.sourceText}>{s.caption?.slice(0, 80) ?? s.text?.slice(0, 80)}…</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default function AskView({ profiles }) {
  // FIX: Lazy initializer reads localStorage on first mount — chat history persists
  const [messages, setMessages] = useState(loadHistory)
  const [query, setQuery]       = useState('')
  const [loading, setLoading]   = useState(false)
  // FIX: selectedHandle = '' means "query all profiles" (global / cross-profile mode)
  const [selectedHandle, setSelectedHandle] = useState('')
  const bottomRef = useRef(null)
  const inputRef  = useRef(null)

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  // Persist chat history every time messages change
  useEffect(() => {
    saveHistory(messages)
  }, [messages])

  const send = async (text) => {
    const q = (text ?? query).trim()
    if (!q || loading) return
    setQuery('')

    const userMsg = { role: 'user', content: q }
    setMessages(prev => [...prev, userMsg])
    setLoading(true)

    try {
      if (profiles.length === 0) {
        throw new Error('No profiles indexed yet. Head to the Scrape tab first.')
      }

      // selectedHandle='' means "All profiles" → send "*" so the backend
      // skips the username filter and searches across every scraped profile.
      const handle = selectedHandle || '*'

      // Send last HISTORY_MESSAGES messages as context (exclude the welcome message)
      const historyToSend = messages
        .filter(m => m.role === 'user' || m.role === 'assistant')
        .slice(-6)   // last 6 messages = 3 exchanges
        .map(m => ({ role: m.role, content: m.content }))

      const data = await queryRAG(handle, q, historyToSend)

      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: data.answer ?? data.response ?? JSON.stringify(data),
          sources: data.sources ?? [],
        },
      ])
    } catch (err) {
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: `⚠ ${err.message}`,
        },
      ])
    }

    setLoading(false)
    inputRef.current?.focus()
  }

  const clearHistory = () => {
    const fresh = [WELCOME]
    setMessages(fresh)
    saveHistory(fresh)
  }

  const noProfiles    = profiles.length === 0
  const showSuggestions = messages.length === 1 && !loading

  return (
    <div className={styles.wrap}>
      {/* ── Profile selector + clear button ── */}
      <div className={styles.toolbar}>
        {profiles.length > 0 && (
          <select
            className={styles.profileSelect}
            value={selectedHandle}
            onChange={e => setSelectedHandle(e.target.value)}
            title="Choose which profile to query (or query all)"
          >
            <option value="">All profiles</option>
            {profiles.map(p => {
              const h = p.handle ?? p.username
              return <option key={h} value={h}>@{h}</option>
            })}
          </select>
        )}
        {messages.length > 1 && (
          <button className={styles.clearBtn} onClick={clearHistory} title="Clear chat history">
            Clear history
          </button>
        )}
      </div>

      {noProfiles && (
        <div className={styles.warning}>
          <span>⚠</span>
          No profiles indexed yet — head to the Scrape tab first.
        </div>
      )}

      <div className={styles.chatArea}>
        {messages.map((m, i) => (
          <Message key={i} msg={m} />
        ))}

        {loading && (
          <div className={`${styles.msgRow}`}>
            <div className={styles.avatar}><SpinIcon size={13} /></div>
            <div className={`${styles.bubble} ${styles.aiBubble} ${styles.thinking}`}>
              Searching…
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {showSuggestions && !noProfiles && (
        <div className={styles.suggestions}>
          {SUGGESTIONS.map((s, i) => (
            <button key={i} className={styles.chip} onClick={() => send(s)}>
              {s}
            </button>
          ))}
        </div>
      )}

      <div className={styles.inputBar}>
        <input
          ref={inputRef}
          className={styles.input}
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !e.shiftKey && send()}
          placeholder="Ask about the scraped content…"
          disabled={noProfiles}
        />
        <button
          className={styles.sendBtn}
          onClick={() => send()}
          disabled={!query.trim() || loading || noProfiles}
        >
          <SendIcon />
        </button>
      </div>
    </div>
  )
}