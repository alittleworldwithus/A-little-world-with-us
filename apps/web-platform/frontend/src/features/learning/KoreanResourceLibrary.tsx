'use client'

import { useEffect, useMemo, useState } from 'react'
import { Bookmark, Check, ExternalLink, Search, Video, BookOpen } from 'lucide-react'

type ResourceCategory = 'all' | 'hangul' | 'eps' | 'topik' | 'kiip' | 'saved'

interface StudyResource {
  id: string
  title: string
  titleMy: string
  description: string
  category: Exclude<ResourceCategory, 'all' | 'saved'>
  type: 'guide' | 'library' | 'video' | 'exam'
  url: string
  source: string
}

const STORAGE_KEY = 'alw_korean_resources_state_v1'

interface ResourceState {
  savedIds: string[]
  doneIds: string[]
}

const STUDY_RESOURCES: StudyResource[] = [
  {
    id: 'epic21-home-my',
    title: 'Free Burmese Korean Textbooks (54 Books)',
    titleMy: 'မြန်မာဘာသာဖြင့် အခမဲ့ ကိုရီးယားစာ ဖတ်စာအုပ် ၅၄ အုပ်',
    description: 'Official EPIC21 Burmese hub (CC BY-NC-ND 4.0) with free textbooks for Hangul, EPS-TOPIK, TOPIK I & II, and KIIP.',
    category: 'topik',
    type: 'library',
    url: 'https://epic21korean.github.io/epic21/my/',
    source: 'EPIC21 (External)',
  },
  {
    id: 'epic21-map-my',
    title: 'All 54 Books Master Map',
    titleMy: 'စာအုပ် ၅၄ အုပ်လုံး တစ်နေရာတည်း ကြည့်ရန်',
    description: 'Quick index with direct links to videos, mock exams, and free PDF downloads.',
    category: 'topik',
    type: 'library',
    url: 'https://epic21korean.github.io/epic21/my/map/',
    source: 'EPIC21 (External)',
  },
  {
    id: 'epic21-hangul-start',
    title: 'Hangul First Step',
    titleMy: 'ဟန်ဂူးလ် အခြေခံ ပထမခြေလှမ်း',
    description: 'Beginner-friendly Hangul starter book with pronunciation video links.',
    category: 'hangul',
    type: 'guide',
    url: 'https://epic21korean.github.io/epic21/my/hangul/',
    source: 'EPIC21 (External)',
  },
  {
    id: 'epic21-eps-guide',
    title: 'EPS-TOPIK Study Guide',
    titleMy: 'EPS-TOPIK စာမေးပွဲ လမ်းညွှန်',
    description: 'Burmese overview of the EPS-TOPIK exam track for working in Korea.',
    category: 'eps',
    type: 'guide',
    url: 'https://epic21korean.github.io/epic21/my/guide/eps/',
    source: 'EPIC21 (External)',
  },
  {
    id: 'epic21-eps-mock01',
    title: 'EPS-TOPIK Mock Test 01',
    titleMy: 'EPS-TOPIK စမ်းသပ်စာမေးပွဲ (Set 01)',
    description: 'Timed interactive practice test (40 questions, 50 min) with instant scoring.',
    category: 'eps',
    type: 'exam',
    url: 'https://epic21korean.github.io/epic21/eps/set01.html?lang=my',
    source: 'EPIC21 (External)',
  },
  {
    id: 'epic21-topik-guide',
    title: 'TOPIK I & II Guide',
    titleMy: 'TOPIK I & II စာမေးပွဲ လမ်းညွှန်',
    description: 'Complete Burmese roadmap for TOPIK levels 1–6 (study & career).',
    category: 'topik',
    type: 'guide',
    url: 'https://epic21korean.github.io/epic21/my/guide/topik/',
    source: 'EPIC21 (External)',
  },
  {
    id: 'epic21-kiip-guide',
    title: 'KIIP Social Integration Guide',
    titleMy: 'KIIP လူမှုပေါင်းစည်းရေး အစီအစဉ် လမ်းညွှန်',
    description: 'Burmese guide for the Korea Immigration & Integration Program.',
    category: 'kiip',
    type: 'guide',
    url: 'https://epic21korean.github.io/epic21/my/guide/kiip/',
    source: 'EPIC21 (External)',
  },
  {
    id: 'epic21-youtube',
    title: 'EPIC21 Korean Video Lessons',
    titleMy: 'EPIC21 YouTube ဗီဒီယို သင်ခန်းစာများ',
    description: 'Companion video lessons with subtitles for listening and speaking practice.',
    category: 'hangul',
    type: 'video',
    url: 'https://www.youtube.com/@EPIC21korean',
    source: 'YouTube (External)',
  },
]

const CATEGORIES: { id: ResourceCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'hangul', label: 'Hangul' },
  { id: 'eps', label: 'EPS-TOPIK' },
  { id: 'topik', label: 'TOPIK I · II' },
  { id: 'kiip', label: 'KIIP' },
  { id: 'saved', label: 'Saved ♥' },
]

function loadState(): ResourceState {
  if (typeof window === 'undefined') return { savedIds: [], doneIds: [] }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { savedIds: [], doneIds: [] }
    const parsed = JSON.parse(raw) as Partial<ResourceState>
    return {
      savedIds: Array.isArray(parsed.savedIds) ? parsed.savedIds : [],
      doneIds: Array.isArray(parsed.doneIds) ? parsed.doneIds : [],
    }
  } catch {
    return { savedIds: [], doneIds: [] }
  }
}

export function KoreanResourceLibrary() {
  const [category, setCategory] = useState<ResourceCategory>('all')
  const [query, setQuery] = useState('')
  const [state, setState] = useState<ResourceState>(() => loadState())

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignore storage quota failures
    }
  }, [state])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return STUDY_RESOURCES.filter((item) => {
      if (category === 'saved' && !state.savedIds.includes(item.id)) return false
      if (category !== 'all' && category !== 'saved' && item.category !== category) return false
      if (!q) return true
      return (
        item.title.toLowerCase().includes(q) ||
        item.titleMy.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      )
    })
  }, [category, query, state.savedIds])

  const toggleSaved = (id: string) => {
    setState((prev) => ({
      ...prev,
      savedIds: prev.savedIds.includes(id)
        ? prev.savedIds.filter((x) => x !== id)
        : [...prev.savedIds, id],
    }))
  }

  const toggleDone = (id: string) => {
    setState((prev) => ({
      ...prev,
      doneIds: prev.doneIds.includes(id)
        ? prev.doneIds.filter((x) => x !== id)
        : [...prev.doneIds, id],
    }))
  }

  return (
    <section className="space-y-4 pt-2" aria-labelledby="resource-library-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="resource-library-heading" className="flex items-center gap-2 text-2xl font-bold text-text-1">
            <BookOpen className="h-6 w-6 text-accent-1" aria-hidden="true" />
            Free Study Library (External Links)
          </h2>
          <p className="mt-1 text-sm text-text-2">
            Official Burmese guides, mock exams, and video lessons — bookmarked locally in your browser.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-2" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search guides, EPS, TOPIK…"
            className="w-full rounded-full border border-accent-1/20 bg-card py-2 pl-9 pr-4 text-sm text-text-1 outline-none transition focus:border-accent-1"
          />
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Resource categories">
        {CATEGORIES.map((cat) => {
          const active = category === cat.id
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(cat.id)}
              className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-medium transition ${
                active
                  ? 'border-accent-1 bg-accent-1 text-white'
                  : 'border-accent-1/20 bg-card text-text-2 hover:border-accent-1/40 hover:text-text-1'
              }`}
            >
              {cat.label}
              {cat.id === 'saved' && state.savedIds.length > 0 ? ` (${state.savedIds.length})` : ''}
            </button>
          )
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-panel border border-dashed border-accent-1/25 bg-card p-8 text-center text-sm text-text-2">
          No resources match this filter yet.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((item) => {
            const isSaved = state.savedIds.includes(item.id)
            const isDone = state.doneIds.includes(item.id)
            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-panel border border-accent-1/20 bg-card p-5 shadow-sm transition hover:border-accent-1/40"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-soft-tint px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-accent-1">
                      {item.type === 'video' && <Video size={12} aria-hidden="true" />}
                      {item.category} • {item.type}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleDone(item.id)}
                        aria-label={isDone ? 'Mark as not studied' : 'Mark as studied'}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                          isDone
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'border-accent-1/20 text-text-2 hover:bg-accent-1/10'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1">
                          <Check size={12} aria-hidden="true" />
                          {isDone ? 'Done' : 'Mark'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSaved(item.id)}
                        aria-label={isSaved ? 'Remove bookmark' : 'Save bookmark'}
                        className={`rounded-lg border p-1.5 transition ${
                          isSaved
                            ? 'border-rose-500/30 bg-rose-500/10 text-rose-500'
                            : 'border-accent-1/20 text-text-2 hover:bg-accent-1/10'
                        }`}
                      >
                        <Bookmark size={14} className={isSaved ? 'fill-current' : ''} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <h3 className="mt-3 text-lg font-semibold text-text-1">{item.title}</h3>
                  <p className="mt-1 text-sm text-accent-1">{item.titleMy}</p>
                  <p className="mt-2 text-xs leading-relaxed text-text-2">{item.description}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-accent-1/10 pt-3">
                  <span className="text-[11px] text-text-2">{item.source}</span>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-accent-1/10 px-3 py-1.5 text-xs font-semibold text-accent-1 transition hover:bg-accent-1 hover:text-white"
                  >
                    Open
                    <ExternalLink size={13} aria-hidden="true" />
                  </a>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
