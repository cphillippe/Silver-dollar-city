import type { StarCount } from './stars'

/**
 * Easy Match 3-star par: 90 seconds, measured from the first touch on the board
 * to the last word found. Every Easy Match board is 8x8 with 4 words to find,
 * so par is about 22 seconds a word. That leaves time to scan for each word and
 * swipe it, so a calm player with no misses can reach it.
 */
export const MATCH_PAR_MS = 90_000

/** 1 star for finishing, 2 for 2 or fewer misses, 3 for no misses at or under par. */
export function matchStars(misses: number, elapsedMs: number): StarCount {
  if (misses <= 0 && elapsedMs <= MATCH_PAR_MS) return 3
  if (misses <= 2) return 2
  return 1
}
