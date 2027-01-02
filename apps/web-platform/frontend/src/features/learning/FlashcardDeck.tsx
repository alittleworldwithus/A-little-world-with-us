'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, RotateCcw, Sparkles, Trash2, Volume2, X } from 'lucide-react'
import type { KoreanLevel, KoreanVocab } from '@/types/korean'
import { isTTSSupported, speakKorean } from '@/lib/tts'

export type FlashcardRating = 'again' | 'hard' | 'good' | 'easy'

interface SrsState {
  ease: number
  intervalDays: number
  repetitions: number
  dueAt: number
}

interface CustomCard {
  id: string
  front: string
  back: string
  note?: string
  level: KoreanLevel
  createdAt: number
}

interface DisplayCard {
  id: string
  front: string
  subFront?: string
  back: string
  secondaryBack?: string
  example?: string
  exampleTranslation?: string
  isCustom?: boolean
}

const SRS_STORAGE_KEY = 'alw_korean_srs_v1'
const CUSTOM_CARDS_KEY = 'alw_korean_custom_cards_v1'

const DEFAULT_SRS: SrsState = {
  ease: 2.5,
  intervalDays: 0,
  repetitions: 0,
  dueAt: 0,
}

export function computeNextSrs(current: SrsState, rating: FlashcardRating, now = Date.now()): SrsState {
  const ease = Math.max(1.3, current.ease || 2.5)
  if (rating === 'again') {
    return {
      ease: Math.max(1.3, Number((ease - 0.2).toFixed(2))),
      intervalDays: 0,
      repetitions: 0,
      dueAt: now + 60 * 1000, // 1 min
    }
  }
  if (rating === 'hard') {
    const nextInterval = current.repetitions === 0 ? 0.5 : Math.max(1, Math.round(current.intervalDays * 1.2))
    return {
      ease: Math.max(1.3, Number((ease - 0.15).toFixed(2))),
      intervalDays: nextInterval,
      repetitions: Math.max(1, current.repetitions),
      dueAt: now + nextInterval * 24 * 60 * 60 * 1000,
    }
  }
  if (rating === 'good') {
    const nextReps = current.repetitions + 1
    const nextInterval =
      nextReps === 1 ? 1 : nextReps === 2 ? 6 : Math.max(1, Math.round(current.intervalDays * ease))
    return {
      ease: Number(ease.toFixed(2)),
      intervalDays: nextInterval,
      repetitions: nextReps,
      dueAt: now + nextInterval * 24 * 60 * 60 * 1000,
    }
  }
  // easy
  const nextReps = current.repetitions + 1
  const baseInterval =
    nextReps === 1 ? 4 : nextReps === 2 ? 10 : Math.max(4, Math.round(current.intervalDays * ease * 1.3))
  return {
    ease: Number((ease + 0.15).toFixed(2)),
    intervalDays: baseInterval,
    repetitions: nextReps,
    dueAt: now + baseInterval * 24 * 60 * 60 * 1000,
  }
}

function formatInterval(days: number): string {
  if (days <= 0) return '1m'
  if (days < 1) return `${Math.round(days * 24)}h`
  if (days < 30) return `${days}d`
  const months = (days / 30).toFixed(days % 30 === 0 ? 0 : 1)
  return `${months}mo`
}

function loadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function FlashcardDeck({
  level,
  vocabList,
  onClose,
}: {
  level: KoreanLevel
  vocabList: KoreanVocab[]
  onClose: () => void
}) {
  const [srsMap, setSrsMap] = useState<Record<string, SrsState>>(() => loadJson(SRS_STORAGE_KEY, {}))
  const [customCards, setCustomCards] = useState<CustomCard[]>(() => loadJson(CUSTOM_CARDS_KEY, []))
  const [flipped, setFlipped] = useState(false)
  const [showAddForm, setShowAddForm] = useState(false)
  const [newFront, setNewFront] = useState('')
  const [newBack, setNewBack] = useState('')
  const [newNote, setNewNote] = useState('')
  const [sessionReviewed, setSessionReviewed] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [ttsReady, setTtsReady] = useState(false)

  useEffect(() => {
    setTtsReady(isTTSSupported())
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem(SRS_STORAGE_KEY, JSON.stringify(srsMap))
    } catch {
      // Ignore storage quota failures
    }
  }, [srsMap])

  useEffect(() => {
    try {
      window.localStorage.setItem(CUSTOM_CARDS_KEY, JSON.stringify(customCards))
    } catch {
      // Ignore storage quota failures
    }
  }, [customCards])

  const allCards = useMemo<DisplayCard[]>(() => {
    const customForLevel: DisplayCard[] = customCards
      .filter((c) => c.level === level)
      .map((c) => ({
        id: c.id,
        front: c.front,
        back: c.back,
        example: c.note,
        isCustom: true,
      }))
    const vocabCards: DisplayCard[] = vocabList.map((v) => ({
      id: v.id,
      front: v.korean,
      subFront: v.romanization,
      back: v.myanmar,
      secondaryBack: v.english,
      example: v.exampleSentence ?? undefined,
      exampleTranslation: v.exampleTranslation ?? undefined,
    }))
    return [...customForLevel, ...vocabCards]
  }, [customCards, level, vocabList])

  const dueQueue = useMemo(() => {
    return allCards
      .filter((card) => (srsMap[card.id]?.dueAt ?? 0) <= now)
      .sort((a, b) => (srsMap[a.id]?.dueAt ?? 0) - (srsMap[b.id]?.dueAt ?? 0))
  }, [allCards, now, srsMap])

  const masteredCount = useMemo(
    () => allCards.filter((card) => (srsMap[card.id]?.intervalDays ?? 0) >= 6).length,
    [allCards, srsMap]
  )

  const currentCard = dueQueue[0] ?? null
  const currentSrs = currentCard ? srsMap[currentCard.id] ?? DEFAULT_SRS : DEFAULT_SRS

  const handleRate = useCallback(
    (rating: FlashcardRating) => {
      if (!currentCard) return
      const currentTime = Date.now()
      const updated = computeNextSrs(srsMap[currentCard.id] ?? DEFAULT_SRS, rating, currentTime)
      setSrsMap((prev) => ({ ...prev, [currentCard.id]: updated }))
      setFlipped(false)
      setSessionReviewed((count) => count + 1)
      setNow(currentTime)
    },
    [currentCard, srsMap]
  )

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showAddForm) return
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (!currentCard) return
      if (e.code === 'Space') {
        e.preventDefault()
        setFlipped((v) => !v)
      } else if (flipped) {
        if (e.key === '1') handleRate('again')
        else if (e.key === '2') handleRate('hard')
        else if (e.key === '3') handleRate('good')
        else if (e.key === '4') handleRate('easy')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [currentCard, flipped, handleRate, showAddForm])

  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault()
    const front = newFront.trim()
    const back = newBack.trim()
    if (!front || !back) return
    const card: CustomCard = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      front,
      back,
      note: newNote.trim() || undefined,
      level,
      createdAt: Date.now(),
    }
    setCustomCards((prev) => [card, ...prev])
    setNewFront('')
    setNewBack('')
    setNewNote('')
    setShowAddForm(false)
  }

  const handleDeleteCustom = (cardId: string) => {
    setCustomCards((prev) => prev.filter((c) => c.id !== cardId))
    setSrsMap((prev) => {
      const next = { ...prev }
      delete next[cardId]
      return next
    })
    setFlipped(false)
  }

  const handleResetProgress = () => {
    setSrsMap((prev) => {
      const next = { ...prev }
      for (const c of allCards) delete next[c.id]
      return next
    })
    setFlipped(false)
    setSessionReviewed(0)
    setNow(Date.now())
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="flashcard-deck-title"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-panel border border-accent-1/25 bg-card p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-accent-1">
              Anki SRS • Level {level}
            </p>
            <h2 id="flashcard-deck-title" className="text-2xl font-bold text-text-1">
              Flashcards
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-accent-1/25 px-3 py-1.5 text-xs font-medium text-accent-1 transition hover:bg-accent-1/10"
            >
              <Plus size={14} aria-hidden="true" />
              Add Card
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close flashcards"
              className="rounded-full p-2 text-text-2 transition hover:bg-accent-1/10 hover:text-text-1"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-xl border border-accent-1/15 bg-soft-tint p-2.5">
            <p className="text-lg font-bold text-accent-1">{dueQueue.length}</p>
            <p className="text-text-2">Due now</p>
          </div>
          <div className="rounded-xl border border-accent-1/15 bg-soft-tint p-2.5">
            <p className="text-lg font-bold text-text-1">{sessionReviewed}</p>
            <p className="text-text-2">Reviewed</p>
          </div>
          <div className="rounded-xl border border-accent-1/15 bg-soft-tint p-2.5">
            <p className="text-lg font-bold text-success">{masteredCount}</p>
            <p className="text-text-2">Mastered (6d+)</p>
          </div>
        </div>

        {showAddForm && (
          <form onSubmit={handleAddCard} className="mt-4 space-y-3 rounded-xl border border-accent-1/20 bg-soft-tint p-4">
            <p className="text-sm font-semibold text-text-1">Create Custom Flashcard</p>
            <input
              type="text"
              required
              value={newFront}
              onChange={(e) => setNewFront(e.target.value)}
              placeholder="Front (word / question)"
              className="w-full rounded-lg border border-accent-1/20 bg-card px-3 py-2 text-sm text-text-1 outline-none focus:border-accent-1"
            />
            <input
              type="text"
              required
              value={newBack}
              onChange={(e) => setNewBack(e.target.value)}
              placeholder="Back (meaning / answer)"
              className="w-full rounded-lg border border-accent-1/20 bg-card px-3 py-2 text-sm text-text-1 outline-none focus:border-accent-1"
            />
            <input
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Example or note (optional)"
              className="w-full rounded-lg border border-accent-1/20 bg-card px-3 py-2 text-sm text-text-1 outline-none focus:border-accent-1"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-lg px-3 py-1.5 text-xs text-text-2 hover:bg-accent-1/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-accent-1 px-4 py-1.5 text-xs font-semibold text-white hover:bg-accent-1/90"
              >
                Save Card
              </button>
            </div>
          </form>
        )}

        <div className="mt-5">
          {currentCard ? (
            <>
              <div
                role="button"
                tabIndex={0}
                onClick={() => setFlipped((v) => !v)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setFlipped((v) => !v)
                }}
                className="relative flex min-h-[240px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-accent-1/25 bg-gradient-to-br from-soft-tint via-card to-accent-2/10 p-6 text-center shadow-inner transition hover:border-accent-1/45"
              >
                {currentCard.isCustom && (
                  <button
                    type="button"
                    aria-label="Delete custom card"
                    onClick={(e) => {
                      e.stopPropagation()
                      handleDeleteCustom(currentCard.id)
                    }}
                    className="absolute right-3 top-3 rounded-lg p-1.5 text-text-2 hover:bg-red-500/10 hover:text-red-500"
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                )}

                {!flipped ? (
                  <>
                    <p className="text-xs uppercase tracking-wider text-text-2">Front • Tap to flip</p>
                    <p className="mt-3 text-4xl font-bold text-text-1 sm:text-5xl">
                      {currentCard.front}
                    </p>
                    {currentCard.subFront && (
                      <p className="mt-2 text-sm text-accent-1">{currentCard.subFront}</p>
                    )}
                    {ttsReady && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          speakKorean(currentCard.front)
                        }}
                        className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-accent-1/25 bg-card px-3 py-1.5 text-xs text-text-2 transition hover:text-accent-1"
                      >
                        <Volume2 size={14} aria-hidden="true" />
                        Listen
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <p className="text-xs uppercase tracking-wider text-accent-1">Answer</p>
                    <p className="mt-2 text-2xl font-bold text-text-1 sm:text-3xl">
                      {currentCard.back}
                    </p>
                    {currentCard.secondaryBack && (
                      <p className="mt-1 text-base text-text-2">{currentCard.secondaryBack}</p>
                    )}
                    {currentCard.example && (
                      <div className="mt-4 w-full rounded-xl bg-soft-tint p-3 text-left">
                        <p className="text-sm font-medium text-text-1">{currentCard.example}</p>
                        {currentCard.exampleTranslation && (
                          <p className="mt-1 text-xs text-text-2">
                            {currentCard.exampleTranslation}
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              {!flipped ? (
                <button
                  type="button"
                  onClick={() => setFlipped(true)}
                  className="mt-4 min-h-11 w-full rounded-xl bg-accent-1 px-4 py-3 text-sm font-semibold text-white transition hover:bg-accent-1/90 active:scale-[0.99]"
                >
                  Show Answer (Space)
                </button>
              ) : (
                <div className="mt-4 grid grid-cols-4 gap-2">
                  {(
                    [
                      { key: 'again', label: 'Again', sub: '1m', cls: 'border-red-500/30 bg-red-500/10 text-red-500 hover:bg-red-500/20' },
                      {
                        key: 'hard',
                        label: 'Hard',
                        sub: formatInterval(computeNextSrs(currentSrs, 'hard', now).intervalDays),
                        cls: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20',
                      },
                      {
                        key: 'good',
                        label: 'Good',
                        sub: formatInterval(computeNextSrs(currentSrs, 'good', now).intervalDays),
                        cls: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20',
                      },
                      {
                        key: 'easy',
                        label: 'Easy',
                        sub: formatInterval(computeNextSrs(currentSrs, 'easy', now).intervalDays),
                        cls: 'border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400 hover:bg-sky-500/20',
                      },
                    ] as const
                  ).map((btn, idx) => (
                    <button
                      key={btn.key}
                      type="button"
                      onClick={() => handleRate(btn.key)}
                      className={`flex min-h-14 flex-col items-center justify-center rounded-xl border px-2 py-2 text-xs font-semibold transition active:scale-95 ${btn.cls}`}
                    >
                      <span>
                        {idx + 1}. {btn.label}
                      </span>
                      <span className="mt-0.5 text-[11px] font-normal opacity-80">{btn.sub}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-accent-1/30 bg-soft-tint p-8 text-center">
              <Sparkles className="mx-auto h-8 w-8 text-accent-1" aria-hidden="true" />
              <p className="mt-3 text-lg font-bold text-text-1">All caught up for Level {level}!</p>
              <p className="mt-1 text-sm text-text-2">
                You reviewed {sessionReviewed} card(s) this session. Come back when cards are due again.
              </p>
              <button
                type="button"
                onClick={handleResetProgress}
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl border border-accent-1/25 bg-card px-4 py-2 text-xs font-medium text-text-1 transition hover:bg-accent-1/10"
              >
                <RotateCcw size={14} aria-hidden="true" />
                Reset Level {level} Deck
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
