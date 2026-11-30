import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { shuffle } from '../../lib/shuffle'
import { plainFor } from '../../content/plain'
import { EASY, easyChromeLine, easyMatchMiss, isEasy } from '../../lib/easy'
import { easyLead } from '../../lib/words'
import { useProgress } from '../../store/progress'
import type { MatchChallenge, MatchSceneId } from '../../types'
import { MatchScene } from '../MatchScene'
import { burstStyle } from '../../lib/juice'
import { PuzzleHint } from './PuzzleHint'
import { PuzzleLead } from './PuzzleLead'
import { EasyWinPraise } from './EasyWinPraise'
import { WinBurst } from './WinBurst'

interface MatchPlayProps {
  challenge: MatchChallenge
  onMiss: () => void
  onSolved: () => void
  onPeek?: () => void
}

type Side = 'left' | 'right'

function pictureOf(pair: { scene?: MatchSceneId; gem?: MatchSceneId }): MatchSceneId | undefined {
  return pair.scene ?? pair.gem
}

function decoyFor(ids: string[], focus: string, locked: string[]) {
  const open = ids.filter((id) => id !== focus && !locked.includes(id))
  const pool = open.length > 0 ? open : ids.filter((id) => id !== focus)
  return shuffle(pool)[0] ?? ids.find((id) => id !== focus) ?? focus
}

export function MatchPlay({ challenge, onMiss, onSolved, onPeek }: MatchPlayProps) {
  const { progress } = useProgress()
  const guided = isEasy(progress) || challenge.id.startsWith('ob-')
  const left = challenge.pairs
  const right = useMemo(
    () => shuffle(challenge.pairs.map((pair) => ({ id: pair.id, text: pair.right }))),
    [challenge.pairs],
  )
  const [locked, setLocked] = useState<string[]>([])
  const [picked, setPicked] = useState<{ side: Side; id: string } | null>(null)
  const [flash, setFlash] = useState<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'wrong' | 'ok'>('idle')
  const [shake, setShake] = useState(false)
  const [misses, setMisses] = useState(0)
  const [ready, setReady] = useState(false)
  const easy = isEasy(progress)
  const focusId = left.find((pair) => !locked.includes(pair.id))?.id
  const [decoyId, setDecoyId] = useState(() =>
    focusId ? decoyFor(left.map((pair) => pair.id), focusId, []) : '',
  )
  const lockedRef = useRef<string[]>([])
  const locking = useRef(false)
  const dragFrom = useRef<{ id: string; x: number; y: number } | null>(null)
  const dragMoved = useRef(false)

  useEffect(() => {
    if (!guided || !focusId) return
    setDecoyId((current) =>
      current && current !== focusId && !locked.includes(current)
        ? current
        : decoyFor(
            left.map((pair) => pair.id),
            focusId,
            locked,
          ),
    )
    setPicked({ side: 'left', id: focusId })
  }, [guided, focusId, locked, left])

  function recover() {
    setFlash(null)
    setShake(false)
    setStatus('idle')
    if (guided && focusId) setPicked({ side: 'left', id: focusId })
  }

  function lockPair(id: string) {
    if (status === 'ok' || locking.current || lockedRef.current.includes(id)) return
    locking.current = true
    const next = [...lockedRef.current, id]
    lockedRef.current = next
    setLocked(next)
    setPicked(null)
    setFlash(id)
    queueMicrotask(() => {
      locking.current = false
    })
    window.setTimeout(() => setFlash(null), 380)
    if (next.length === challenge.pairs.length) {
      setStatus('ok')
      if (easy) setReady(true)
      else onSolved()
    }
  }

  function missPair(id: string) {
    setFlash(id)
    setStatus('wrong')
    setShake(true)
    setMisses((count) => count + 1)
    onMiss()
    const keep = picked
    window.setTimeout(() => {
      setFlash(null)
      setShake(false)
      setStatus('idle')
      setPicked(guided && focusId ? { side: 'left', id: focusId } : keep)
    }, 880)
  }

  function choose(side: Side, id: string) {
    if (status === 'ok') return
    // Easy deal: the focus picture stays selected, and the matching line locks
    // whether or not that picture was tapped first.
    if (easy && guided && focusId) {
      if (side === 'left') {
        setPicked({ side: 'left', id: focusId })
        setStatus('idle')
        return
      }
      if (id === focusId) {
        lockPair(focusId)
        return
      }
      missPair(focusId)
      return
    }
    if ((shake || locked.includes(id)) && !guided) return
    if (locked.includes(id) && !(side === 'right' && picked?.side === 'left')) return
    if (!picked || picked.side === side) {
      setPicked((current) =>
        current?.side === side && current.id === id ? null : { side, id },
      )
      setStatus('idle')
      return
    }
    if (picked.id === id) {
      lockPair(id)
      return
    }
    missPair(picked.id)
  }

  function onPictureDown(event: ReactPointerEvent<HTMLButtonElement>, id: string) {
    if (!easy || !guided || status === 'ok') return
    dragMoved.current = false
    dragFrom.current = { id, x: event.clientX, y: event.clientY }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  function onPictureUp(event: ReactPointerEvent<HTMLButtonElement>) {
    const start = dragFrom.current
    dragFrom.current = null
    if (!easy || !guided || !start || !focusId || status === 'ok') return
    const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y)
    if (moved < 10) return
    dragMoved.current = true
    const hit = document.elementFromPoint(event.clientX, event.clientY)
    const lineId = hit?.closest('[data-match-line]')?.getAttribute('data-match-line')
    if (!lineId) return
    if (lineId === focusId) lockPair(focusId)
    else missPair(focusId)
  }

  const picture = (pair: (typeof left)[number]) => pictureOf(pair)
  const shownLeft = guided ? left.filter((pair) => pair.id === focusId) : left
  const shownRight = guided
    ? right.filter((item) => item.id === focusId || item.id === decoyId)
    : right
  const needPair = left.find((pair) => pair.id === (picked?.id ?? focusId))
  const missCard = picked?.side === 'left' ? needPair?.right : needPair?.left
  // Easy Match chrome already prints EASY.matchHow as .sort-how — skip identical PuzzleHint.
  // Easy Clear 1.4.184: ≤720 fills empty purple card in match.css (Fixes #238).
  // Easy Clear 1.4.207: ≤720 zeros cta-dock margin-top so score→CTA close (fill 184 stays).
  // Easy Clear 1.4.232: phone portrait extends fill 184 + score→CTA 207 so match-grid·score·CTA close purple void (invent Fun/Clear).
  // Easy Clear 1.4.236: tall-phone strengthens fill 232 (height 100% · grid flex 1 1 0 · cta-dock position static) so picture-deal closes bottom-half purple void (Fixes #315).
  // Easy Clear 1.4.246: tall-phone cream-card fill (match-grid parchment plate · denser card stretch) so leftover is cream-inside-card, not purple void (Fixes #332).
  // Easy Clear 1.4.253: tall-phone cream shell fill (opaque cream play + solid match-grid · cream score/dock floor) so leftover is cream floor, not purple void after 246 (Fixes #345).
  // Easy Fun 1.4.270: tall-phone one-more win-end dock — Lock In next punches gold on the win dock; board art stays (invent Fun/Clear · Shot wake).
  const easyPlainHint = easy
    ? easyChromeLine(plainFor(challenge.id)?.hint ?? challenge.context ?? '')
    : ''
  const showEasyPuzzleHint = Boolean(easyPlainHint) && easyPlainHint !== EASY.matchHow

  return (
    <div
      className={`play is-match ${guided ? 'is-deal' : ''} ${shake ? 'is-shake' : ''} ${status === 'ok' ? 'is-win' : ''}`}
      style={{ ['--match-rows' as string]: guided ? 2 : left.length }}
    >
      <WinBurst play={status === 'ok'} stamp={easy ? EASY.matchWin : 'Locked!'} />
      {easy ? <EasyWinPraise play={status === 'ok'} /> : null}
      <PuzzleLead challenge={challenge} />
      {easy ? (
        showEasyPuzzleHint ? (
          <PuzzleHint text={challenge.context} id={challenge.id} onPeek={onPeek} />
        ) : null
      ) : (
        <PuzzleHint text={challenge.context} id={challenge.id} onPeek={onPeek} />
      )}
      <p className="sort-how">
        {easy ? (
          easyLead(challenge.id, challenge.prompt)
        ) : (
          <>
            <strong>Tap a picture</strong>, then the claim that belongs
            {guided ? ' · two choices' : ''}
          </>
        )}
      </p>

      {status !== 'ok' && (status === 'wrong' || misses > 0) ? (
        <p className="match-toast" role="status">
          {easy ? (
            <strong>{easyMatchMiss(missCard ?? 'the other line')}</strong>
          ) : (
            <>
              <strong>
                {status === 'wrong'
                  ? misses >= 2
                    ? 'One more look.'
                    : 'Those don’t snap.'
                  : 'Try the other claim.'}
              </strong>{' '}
              {misses >= 2 ? challenge.teachOnWrong : 'Pick a new pair.'}
            </>
          )}
        </p>
      ) : null}

      {misses > 0 && status !== 'ok' ? (
        <button type="button" className="btn tiny match-recover" onClick={recover}>
          Try again
        </button>
      ) : null}

      <div className="match-grid">
        <div className="match-col is-pictures">
          <p className="match-col-label">Picture</p>
          {shownLeft.map((pair, index) => {
            const scene = picture(pair)
            return (
              <button
                key={pair.id}
                type="button"
                className={`match-card is-picture ${scene ? 'is-gem' : ''} ${picked?.side === 'left' && picked.id === pair.id ? 'is-selected' : ''} ${locked.includes(pair.id) ? 'is-locked' : ''} ${flash === pair.id && !locked.includes(pair.id) ? 'is-flash' : ''} ${picked && picked.side === 'right' && !locked.includes(pair.id) ? 'awaiting' : ''}`}
                style={status === 'ok' ? burstStyle(index, 'keep') : undefined}
                aria-label={pair.left}
                data-match-picture={pair.id}
                onPointerDown={(event) => onPictureDown(event, pair.id)}
                onPointerUp={onPictureUp}
                onClick={(event) => {
                  event.stopPropagation()
                  if (dragMoved.current) {
                    dragMoved.current = false
                    return
                  }
                  choose('left', pair.id)
                }}
              >
                {scene ? (
                  <>
                    <MatchScene scene={scene} />
                    <span className="match-caption">{pair.left}</span>
                  </>
                ) : (
                  pair.left
                )}
              </button>
            )
          })}
        </div>
        <div className="match-col is-claims">
          <p className="match-col-label">{easy ? 'Lines' : 'Claim'}</p>
          {shownRight.map((item, index) => (
            <button
              key={item.id}
              type="button"
              className={`match-card right ${picked?.side === 'right' && picked.id === item.id ? 'is-selected' : ''} ${locked.includes(item.id) ? 'is-locked' : ''} ${flash === item.id ? 'is-flash' : ''} ${picked && picked.side === 'left' && !locked.includes(item.id) ? 'awaiting' : ''}`}
              style={status === 'ok' ? burstStyle(index, 'discard') : undefined}
              data-match-line={item.id}
              onClick={(event) => {
                event.stopPropagation()
                choose('right', item.id)
              }}
            >
              {item.text}
            </button>
          ))}
        </div>
      </div>

      <p className="match-score">
        {easy
          ? `${locked.length} of ${challenge.pairs.length} matched`
          : `${challenge.pairs.length - locked.length} left · ${locked.length} / ${challenge.pairs.length} snapped`}
      </p>
      {easy && ready ? (
        <div className="cta-dock">
          <button
            type="button"
            className="btn gold xl snap-bins"
            onClick={onSolved}
          >
            {EASY.holdNext}
          </button>
        </div>
      ) : null}
    </div>
  )
}
