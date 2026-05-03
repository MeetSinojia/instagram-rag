import { useState, useEffect } from 'react'
import { TrashIcon, SpinIcon } from '../icons.jsx'
import { getProfiles, deleteProfile } from '../api.js'
import styles from './LibraryView.module.css'

function timeAgo(isoString) {
  if (!isoString) return '—'
  const diff = Date.now() - new Date(isoString).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 2)  return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24)  return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

function ProfileCard({ profile, onDelete }) {
  const [deleting, setDeleting] = useState(false)

  const handleDelete = async () => {
    if (!confirm(`Remove @${profile.handle ?? profile.username} and all its data?`)) return
    setDeleting(true)
    try {
      await deleteProfile(profile.handle ?? profile.username)
      onDelete(profile.handle ?? profile.username)
    } catch {
      alert('Delete failed — check the backend.')
      setDeleting(false)
    }
  }

  const handle = profile.handle ?? profile.username ?? '?'
  const initials = handle.slice(0, 2).toUpperCase()

  return (
    <div className={styles.card}>
      <div className={styles.avatar}>{initials}</div>

      <div className={styles.info}>
        <p className={styles.handle}>@{handle}</p>
        <p className={styles.sub}>Scraped {timeAgo(profile.scraped_at ?? profile.scraped)}</p>
      </div>

      <div className={styles.stats}>
        <div className={styles.stat}>
          <span className={styles.statNum}>{profile.post_count ?? profile.posts ?? '—'}</span>
          <span className={styles.statLabel}>posts</span>
        </div>
        <div className={`${styles.stat} ${styles.statBlue}`}>
          <span className={styles.statNum}>{profile.chunk_count ?? profile.chunks ?? '—'}</span>
          <span className={styles.statLabel}>chunks</span>
        </div>
      </div>

      <button className={styles.deleteBtn} onClick={handleDelete} disabled={deleting} title="Remove profile">
        {deleting ? <SpinIcon size={12} /> : <TrashIcon size={12} />}
      </button>
    </div>
  )
}

export default function LibraryView({ localProfiles, onDelete }) {
  const [remote, setRemote] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getProfiles()
      .then(data => setRemote(data.profiles ?? data))
      .catch(() => setRemote(null))
      .finally(() => setLoading(false))
  }, [])

  // Merge: remote (truth) + any newly scraped in this session that haven't refreshed yet
  const profiles = remote !== null
    ? remote
    : localProfiles

  const handleDelete = (handle) => {
    if (remote !== null) setRemote(prev => prev.filter(p => (p.handle ?? p.username) !== handle))
    onDelete?.(handle)
  }

  if (loading) return (
    <div className={styles.center}>
      <SpinIcon size={18} />
      <span>Loading profiles…</span>
    </div>
  )

  if (!profiles || profiles.length === 0) return (
    <div className={styles.empty}>
      <p className={styles.emptyTitle}>No profiles indexed yet</p>
      <p className={styles.emptySub}>Go to the Scrape tab to add one.</p>
    </div>
  )

  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <span className={styles.count}>{profiles.length} profile{profiles.length !== 1 ? 's' : ''} indexed</span>
        {remote === null && (
          <span className={styles.offlineNote}>Showing local session data · backend offline</span>
        )}
      </div>
      <div className={styles.list}>
        {profiles.map((p, i) => (
          <ProfileCard key={p.handle ?? p.username ?? i} profile={p} onDelete={handleDelete} />
        ))}
      </div>
    </div>
  )
}
