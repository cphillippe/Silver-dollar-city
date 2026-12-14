import '../styles/matchStars.css'
import { useEffect, useState } from 'react'
import { playGemPop, prefersReducedMotion } from '../lib/juice'
import type { StarCount } from '../lib/stars'

const STAR_PATH = 'M12 2.4l2.9 6.1 6.7.9-4.9 4.6 1.2 6.6L12 17.4l-5.9 3.2 1.2-6.6L2.4 9.4l6.7-.9z'
const REVEAL_FIRST_MS = 420
const REVEAL_STEP_MS = 340

interface MatchStarsProps {
  count: StarCount | 0
  /** Pop the lit stars in one at a time. Without it every lit star shows at once. */
  reveal?: boolean
  small?: boolean
}

/** Icon-only 1-3 star row for Easy Match. Silver, never gold; hidden from screen readers. */
export function MatchStars({ count, reveal = false, small = false }: MatchStarsProps) {
  const [shown, setShown] = useState<number>(() => (reveal ? 0 : count))

  useEffect(() => {
    if (!reveal) {
      setShown(count)
      return
    }
    if (prefersReducedMotion()) {
      setShown(count)
      return
    }
    setShown(0)
    const timers: number[] = []
    for (let n = 1; n <= count; n += 1) {
      timers.push(
        window.setTimeout(() => {
          setShown(n)
          playGemPop('find')
        }, REVEAL_FIRST_MS + (n - 1) * REVEAL_STEP_MS),
      )
    }
    return () => timers.forEach((id) => window.clearTimeout(id))
  }, [count, reveal])

  return (
    <span
      className={`match-stars${small ? ' is-small' : ''}${reveal ? ' is-reveal' : ''}`}
      data-match-stars={count}
      data-lit={shown}
      aria-hidden="true"
    >
      {[1, 2, 3].map((n) => (
        <svg
          key={n}
          className={`match-star${n <= shown ? ' is-lit' : ''}`}
          data-match-star={n <= shown ? 'lit' : 'empty'}
          viewBox="0 0 24 24"
          focusable="false"
        >
          <path d={STAR_PATH} />
        </svg>
      ))}
    </span>
  )
}
