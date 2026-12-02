export const WIN_PRAISE_EASY_LINES = ['Good job!', 'Great work!', 'You did it!'] as const

export const EASY_WIN_PRAISE_KEY = 'silver-city-easy-win-praise-v1'

const LINE_COUNT = WIN_PRAISE_EASY_LINES.length

function readIndex(): number {
  if (typeof localStorage === 'undefined') return 0
  try {
    const raw = localStorage.getItem(EASY_WIN_PRAISE_KEY)
    if (raw == null) return 0
    const n = Number.parseInt(raw, 10)
    if (!Number.isFinite(n)) return 0
    return ((n % LINE_COUNT) + LINE_COUNT) % LINE_COUNT
  } catch {
    return 0
  }
}

function writeIndex(next: number): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(EASY_WIN_PRAISE_KEY, String(((next % LINE_COUNT) + LINE_COUNT) % LINE_COUNT))
  } catch {
    /* quota / private mode */
  }
}

/** Next praise line for an Easy win; advances the stored index so back-to-back wins differ. */
export function takeEasyWinPraiseLine(): (typeof WIN_PRAISE_EASY_LINES)[number] {
  const index = readIndex()
  const line = WIN_PRAISE_EASY_LINES[index]!
  writeIndex(index + 1)
  return line
}

/** Test helper: read index without advancing. */
export function peekEasyWinPraiseIndex(): number {
  return readIndex()
}