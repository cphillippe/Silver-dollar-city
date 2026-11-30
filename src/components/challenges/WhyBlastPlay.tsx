import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { EASY, easyFacingLine, easyReasonHint, easyWhyLine } from '../../lib/easy'
import { GEM_BURST, playGemPop, prefersReducedMotion } from '../../lib/juice'
import { holdSuccessBeat } from '../../lib/successBeat'
import {
  applyHoldMiss,
  HOLD_BLAST_START,
  HOLD_LOCKED_STAMP,
  HOLD_MISS_FACE,
  lockInWhyBoard,
  whyBlastChoices,
  whyBlastExtras,
} from '../../lib/whyBlast'
import { MatchTakeaway } from '../HeldTriad'
import { EasyWinPraise } from './EasyWinPraise'
import { WinBurst } from './WinBurst'

interface WhyBlastPlayProps {
  id: string
  claim: string
  reason: string
  source: string
  packMisses: readonly string[]
  onDone: (result: { clean: boolean }) => void
}

/**
 * Easy Hold why-step: claim stays center, four why-chips sit with it.
 * Easy Lock In 1.4.353: phone why chips stay still — idle float is off so a thumb hits a fixed target.
 * Easy Lock In 1.4.361: phone LOCKED! sits above the card stack so the badge does not cover Main idea or the why.
 * Correct → blast + LOCKED!. Wrong → shake + Miss −25, then Main idea · why-true · From
 * teach sheet with Try again so the kid learns before the next tap.
 * Easy Clear: miss badge lives on the sheet only (no HUD dup); claim gets Main idea label
 * on miss teach (1.4.139) and live arena (1.4.141).
 * Easy Clear 1.4.156: ≤720px arena-first chrome thin so chips + claim keep the phone (#193).
 * Easy Clear 1.4.161: miss teach omits PlainTalk stack — triad + Try again only (#207).
 * Easy Clear 1.4.170: ≤720 peels outer eyebrow + quiet From in sortHold.css so arena stays above fold.
 * Easy Clear 1.4.190: ≤720 fills purple void in sortHold.css (invent Fun/Clear).
 * Easy Clear 1.4.202: ≤720 zeros cta-dock margin-top so chips→CTA close (fill 190 stays).
 * Easy Clear 1.4.210: ≤720 closes hud→arena purple gap — tighten why-blast gaps (fill 190 / dock 202 stay; Shot wake).
 * Easy Clear 1.4.217: phone portrait extends fill+dock+hud so Hold hud→arena closes (invent Fun/Clear).
 * Easy Clear 1.4.242: phone portrait extends HUD peel 170 so eyebrow + quiet From hide on tall phones (invent Fun/Clear).
 * Easy Fun 1.4.268: tall-phone Hold dock arcade punch — HUD compress 156 climbs past 720, dock CTA + score/miss/LOCKED juice go loud on cream, claim stays readable (invent Fun/Clear).
 * Easy Fun 1.4.270: tall-phone one-more win-end dock — win claim stays readable; continue button stays the 268 punch (invent Fun/Clear · Shot wake).
 * Easy Clear 1.4.194: ≤720 grows journal quiz shell so Lock In card fills purple void (Fixes #251).
 * Easy Clear 1.4.195: ≤720 grows journal miss-teach shell so feedback card fills purple void (Fixes #252).
 */

// Easy Clear 1.4.212: ≤720 mid-question quiz packs residual lower-third padding (Fixes #274).
// Easy Clear 1.4.226: phone portrait extends fill 194 + pad-zero 212 so Lock In quiz closes bottom-half void (Fixes #298).
// Easy Clear 1.4.237: tall-phone strengthens fill 226 (height 100% · flex 1 1 0 · arena absorb · cta-dock static) so Lock In quiz closes bottom-half void (Fixes #316).
// Easy Clear 1.4.247: tall-phone cream-card fill — paint parchment recall-gate · dark ink · denser arena · dock pin — closes Shot 240 purple residual (Fixes #333).
// Easy Clear 1.4.254: tall-phone cream shell fill — opaque app-body + journal live-quiz cream plate · solid recall-gate (no purple-gold gradient) · cream dock floor pin — closes Shot 250 purple residual after 247 (Fixes #346).
// Easy Clear 1.4.263: tall residual cream floor — opaque cream app-body + journal live-quiz shell + solid recall-gate (no purple-gold gradient) · dark ink on claim and gold-outline options — covers layout viewports above the 920 cap so leftover under the quiz is cream after 254 (Fixes #363).
// Easy Clear 1.4.213: ≤720 feedback packs residual bottom padding (Fixes #275).
// Easy Clear 1.4.227: phone portrait extends fill 195 + pad-zero 213 so Lock In feedback closes bottom-half void (Fixes #299).
// Easy Clear 1.4.238: tall-phone strengthens fill 227 (height 100% · flex 1 1 0 · why-miss-teach absorb · cta-dock static) so Lock In feedback closes bottom-half void (Fixes #317).
// Easy Clear 1.4.248: tall-phone cream-card fill — paint parchment recall-gate · transparent why-miss-teach · dark ink · dock pin — closes Shot 240 purple residual (Fixes #334).
// Easy Clear 1.4.255: tall-phone cream shell fill — opaque app-body + journal miss-teach cream plate · solid recall-gate (no purple-gold gradient) · cream dock floor pin · horizontal overflow pin (no left clip) — closes Shot 250 purple residual after 248 (Fixes #347).
// Easy Clear 1.4.264: tall residual cream floor — opaque cream app-body + journal miss-teach shell + solid recall-gate feedback plate (no purple-gold gradient) · dark ink on claim and reason · Try again pinned · horizontal overflow pin — covers layout viewports above the 920 cap so leftover under miss feedback is cream after 255 (Fixes #364).
// Easy Clear 1.4.277: miss-teach nested framing — collapse duplicate LOCK IN + inner borders + stretch void in sortHold.css / welcome.css (Fixes #380).
export function WhyBlastPlay({ id, claim, reason, source, packMisses, onDone }: WhyBlastPlayProps) {
  const chips = useMemo(
    () => lockInWhyBoard(id, reason) ?? whyBlastChoices(reason, packMisses, whyBlastExtras(id), easyWhyLine),
    [id, reason, packMisses.join('\0')],
  )
  const [gone, setGone] = useState<string[]>([])
  const [locked, setLocked] = useState(false)
  const [score, setScore] = useState(HOLD_BLAST_START)
  const [misses, setMisses] = useState(0)
  const [shake, setShake] = useState(false)
  const [missFlash, setMissFlash] = useState(false)
  const [missTeach, setMissTeach] = useState(false)
  const [retryJuice, setRetryJuice] = useState(false)
  const [pressing, setPressing] = useState<string | null>(null)
  const board = chips.filter((line) => !gone.includes(line))
  const beat = holdSuccessBeat(claim, easyWhyLine(reason), source)
  const ctaRef = useRef<HTMLDivElement | null>(null)
  const missesRef = useRef(0)
  const doneRef = useRef(false)
  /** Set in the pick handler itself, so a second tap in the same tick cannot slip through. */
  const busyRef = useRef(false)
  const shakeTimer = useRef<number | undefined>(undefined)
  const dragRef = useRef<{ id: number; x: number; y: number; line: string; moved: boolean } | null>(null)
  const suppressClick = useRef(false)
  const reduced = prefersReducedMotion()

  useEffect(() => () => window.clearTimeout(shakeTimer.current), [])

  useEffect(() => {
    if (!locked) return
    const frame = window.requestAnimationFrame(() => {
      const page = ctaRef.current?.closest('.daily-page, .challenge-page')
      if (page?.querySelector('.is-story-strip')) return
      ctaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    })
    return () => {
      window.cancelAnimationFrame(frame)
    }
  }, [locked])

  function finish() {
    if (doneRef.current) return
    doneRef.current = true
    onDone({ clean: missesRef.current === 0 })
  }

  function miss(line: string) {
    if (busyRef.current) return
    busyRef.current = true
    missesRef.current += 1
    setMisses(missesRef.current)
    setGone((current) => [...current, line])
    setShake(true)
    setMissFlash(true)
    setMissTeach(true)
    playGemPop('miss')
    setScore((current) => applyHoldMiss(current))
    window.clearTimeout(shakeTimer.current)
    shakeTimer.current = window.setTimeout(() => setShake(false), reduced ? 180 : 420)
  }

  function retryAfterTeach() {
    if (locked || !missTeach) return
    setMissTeach(false)
    setMissFlash(false)
    setRetryJuice(true)
    playGemPop('bonus')
    busyRef.current = false
    window.setTimeout(() => setRetryJuice(false), reduced ? 280 : 650)
  }

  function hit() {
    if (busyRef.current || doneRef.current) return
    busyRef.current = true
    setMissFlash(false)
    setMissTeach(false)
    setLocked(true)
    playGemPop('win')
  }

  function pick(line: string) {
    if (busyRef.current || gone.includes(line)) return
    if (line === reason) hit()
    else miss(line)
  }

  function onChipPointerDown(event: ReactPointerEvent<HTMLButtonElement>, line: string) {
    if (busyRef.current || gone.includes(line)) return
    dragRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY, line, moved: false }
    setPressing(line)
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      /* pointer already released */
    }
  }

  function onChipPointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current
    if (!drag || drag.id !== event.pointerId || drag.moved) return
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    if (dx * dx + dy * dy < 144) return
    drag.moved = true
    suppressClick.current = true
    setPressing(null)
    pick(drag.line)
  }

  function onChipPointerUp(event: ReactPointerEvent<HTMLButtonElement>) {
    if (dragRef.current?.id === event.pointerId) dragRef.current = null
    setPressing(null)
  }

  function onChipClick(line: string) {
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }
    pick(line)
  }

  return (
    <div
      className={`why-blast ${shake ? 'is-shake' : ''} ${locked ? 'is-yes is-win' : ''} ${missFlash ? 'is-miss' : ''} ${missTeach ? 'is-miss-teach' : ''} ${retryJuice ? 'is-retry-juice' : ''}`}
    >
      <WinBurst play={locked} stamp={HOLD_LOCKED_STAMP} />
      <EasyWinPraise play={locked} />
      <div className="why-blast-hud">
        {/* Easy Clear 1.4.139: miss teach sheet already prints .why-miss-badge — skip HUD dup. */}
        {missTeach || locked ? null : (
          <p className="next-tap">
            {retryJuice ? EASY.oneMoreTry : EASY.dragWhy}
          </p>
        )}
        <p className="why-score" aria-live="polite">
          {score}
        </p>
      </div>
      {missFlash && !missTeach ? (
        <p className="miss-banner" role="status">
          <strong className="miss-plus">{HOLD_MISS_FACE}</strong>
        </p>
      ) : null}
      {missTeach ? (
        <article className="why-miss-teach pop-in" role="status" aria-live="polite">
          <p className="why-miss-badge">{EASY.missTeachBadge}</p>
          {misses >= 2 ? (
            <p className="why-miss-answer">
              {easyFacingLine(id, claim)} — {easyWhyLine(reason)}
            </p>
          ) : (
            <p className="why-miss-hint">{easyReasonHint(reason)}</p>
          )}
          {/* Easy Clear 1.4.161: miss sheet = triad + Try again — PlainTalk teach stays on Learn / first claim (#207). */}
          <div className="cta-dock" ref={ctaRef}>
            {misses >= 2 ? (
              <button type="button" className="btn primary xl why-miss-continue" onClick={finish}>
                {EASY.continueOn}
              </button>
            ) : (
              <button type="button" className="btn primary xl why-miss-retry" onClick={retryAfterTeach}>
                {EASY.tryAgain}
              </button>
            )}
          </div>
        </article>
      ) : (
        <>
        <div className="why-arena">
          {/* Easy Clear 1.4.190/194/195: ≤720 fills purple void in sortHold.css (invent Fun/Clear · Fixes #251/#252). */}
          {locked
            ? null
            : board.map((line, index) => (
                <button
                  key={line}
                  type="button"
                  className={`why-chip match-card recall-card slot-${index} float-${index} ${retryJuice ? 'is-retry-pulse' : 'is-entry'} ${pressing === line ? 'is-pressed' : ''}`}
                  onPointerDown={(event) => onChipPointerDown(event, line)}
                  onPointerMove={onChipPointerMove}
                  onPointerUp={onChipPointerUp}
                  onPointerCancel={onChipPointerUp}
                  onClick={() => onChipClick(line)}
                >
                  {easyWhyLine(line)}
                </button>
              ))}
          {locked ? null : (
            <p className="why-claim recall-line rehearse-stem">
              {/* Easy Clear 1.4.141: live arena names Main idea — same family as miss teach 139 + Learn 140. */}
              {!pressing ? (
                <span className="why-slide-cue" data-gold-cue="slide" aria-hidden="true" />
              ) : null}
              <span className="why-miss-label">{EASY.mainIdea}</span>
              {easyFacingLine(id, claim)}
            </p>
          )}
          {locked ? null : (
            <p className="held-from quiet">
              {EASY.sayFrom} {source}
            </p>
          )}
          {locked
            ? GEM_BURST.slice(0, 6).map((i) => (
                <span key={i} className="why-pop" style={{ ['--i' as string]: i }} aria-hidden />
              ))
            : null}
        </div>
        </>
      )}
      {locked ? (
        <>
          <article className="why-keep-card">
            <MatchTakeaway lineId={id} title={beat.title} />
            <p className="why-got-it" role="status">
              {EASY.gotIt}
            </p>
            <p>{EASY.keepThis}</p>
          </article>
          <div className="cta-dock" ref={ctaRef}>
            <button
              type="button"
              className="btn primary xl recall-done"
              onClick={finish}
            >
              {EASY.continueOn}
            </button>
          </div>
        </>
      ) : null}
    </div>
  )
}
