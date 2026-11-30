import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { goldButtonClass } from '../../content/goldenPath'
import { EASY, easyWhoWhere } from '../../lib/easy'
import { fatherWinBeat } from '../../lib/successBeat'
import { MatchTakeaway } from '../../components/HeldTriad'
import {
  applyDash,
  beatsOpened,
  DASH_WINDOW_MS,
  dashPhase,
  EASY_RUN_TUNE,
  fatherStartProgress,
  FATHER_RUN_AGAIN,
  FATHER_RUN_CLAIM,
  FATHER_RUN_DASH_SCORE,
  FATHER_RUN_HINT,
  FATHER_RUN_HUG_SCORE,
  FATHER_RUN_WIN,
  HIRED_HAND_SPEECH,
  holdStep,
  hugBeforeSpeech,
  MIN_DASHES_TO_HUG,
  runOutcome,
  speechDurationMs,
  speechIndexAt,
  speechPhraseAt,
  stepEasyHold,
  stumbleIfHeldThrough,
} from './fatherRun'
import { GEM_BURST, playGemPop, prefersReducedMotion } from '../../lib/juice'
import { storyPanelsFor, type StoryPanel } from '../../lib/storyPanels'
import { StoryPanelArt } from '../../components/StoryPanelArt'
import { FATHER_HUG_MEDIA, FATHER_RUN_FACE, FATHER_SON_FACE } from '../../content/panelBlast'
import { EasyWinPraise } from '../../components/challenges/EasyWinPraise'
import { WinBurst } from '../../components/challenges/WinBurst'

interface FatherRunPlayProps {
  lineId: string
  beats?: StoryPanel[]
  onMiss: () => void
  onClear?: () => void
  onEasyStop?: (dest: 'hold' | 'home') => void
}

const DUST = [0, 1, 2, 3, 4]
const DASH_SHARDS = [0, 1, 2, 3, 4]

export function FatherRunPlay({
  lineId,
  beats,
  onMiss,
  onClear,
  onEasyStop,
}: FatherRunPlayProps) {
  const panels = useMemo(() => beats ?? storyPanelsFor(lineId), [beats, lineId])
  const home = easyWhoWhere(lineId)
  const reduced = prefersReducedMotion()
  const [attempt, setAttempt] = useState(0)
  const [progress, setProgress] = useState(0)
  const [holding, setHolding] = useState(false)
  const [phase, setPhase] = useState<'ready' | 'run' | 'hug' | 'miss'>('ready')
  const [elapsed, setElapsed] = useState(0)
  const [toast, setToast] = useState('')
  const [dashFlash, setDashFlash] = useState(false)
  const [winStamp, setWinStamp] = useState(false)
  const [flipping, setFlipping] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const [plusFlash, setPlusFlash] = useState('')
  const [comboFlash, setComboFlash] = useState(0)
  const dashCount = useRef(0)
  const holdingRef = useRef(false)
  const heldMsRef = useRef(0)
  const inWindowRef = useRef(false)
  const dashedWindowRef = useRef(false)
  const progressRef = useRef(0)
  const elapsedRef = useRef(0)
  const clockOn = useRef(false)
  const lastTick = useRef(0)
  const phaseRef = useRef<'ready' | 'run' | 'hug' | 'miss'>('ready')
  const cleared = useRef(false)
  const openedRef = useRef(1)
  const frame = useRef(0)
  const playRef = useRef<HTMLDivElement>(null)
  const padRef = useRef<HTMLButtonElement>(null)
  const padPointer = useRef<number | null>(null)
  const assistRef = useRef(false)
  const missAtRef = useRef(0)
  const armTimer = useRef(0)
  const [arming, setArming] = useState(false)
  const easy = typeof document !== 'undefined' && document.documentElement.dataset.easy === 'on'
  const easyRef = useRef(easy)
  easyRef.current = easy

  const opened = beatsOpened(progress, panels.length)
  const phrase = clockOn.current || elapsed > 0 ? speechPhraseAt(elapsed) : HIRED_HAND_SPEECH[0]
  const spoken = clockOn.current || elapsed > 0 ? Math.min(HIRED_HAND_SPEECH.length, speechIndexAt(elapsed) + 1) : 0
  const dash = dashPhase(elapsed, easy ? EASY_RUN_TUNE.dashWindowMs : DASH_WINDOW_MS)
  const latest = panels[Math.min(opened, panels.length) - 1]
  const caption =
    phase === 'hug'
      ? FATHER_RUN_CLAIM
      : latest?.text ?? 'He is still a long way off.'

  function writeProgress(next: number) {
    progressRef.current = next
    setProgress(next)
  }

  function flashToast(line: string) {
    setToast(line)
    window.setTimeout(() => setToast((current) => (current === line ? '' : current)), 1400)
  }

  function dashWindowMs() {
    return easyRef.current ? EASY_RUN_TUNE.dashWindowMs : DASH_WINDOW_MS
  }

  function releasePadPointer() {
    const node = padRef.current
    const pointerId = padPointer.current
    if (node && pointerId !== null) {
      try {
        if (node.hasPointerCapture(pointerId)) node.releasePointerCapture(pointerId)
      } catch {
        /* pointer already released */
      }
    }
    padPointer.current = null
    holdingRef.current = false
  }

  /** A finger still down when the pad unmounts must not click Home, Night Watch, or the shell. */
  function swallowStrayPointer() {
    if (padPointer.current === null) return
    const stop = (event: Event) => {
      event.preventDefault()
      event.stopPropagation()
    }
    window.addEventListener('pointerup', stop, true)
    window.addEventListener('pointercancel', stop, true)
    window.addEventListener('click', stop, true)
    window.setTimeout(() => {
      window.removeEventListener('pointerup', stop, true)
      window.removeEventListener('pointercancel', stop, true)
      window.removeEventListener('click', stop, true)
    }, 450)
  }

  function resetRound(nextAttempt: number, startAt?: number) {
    const assisted = startAt !== undefined
    assistRef.current = assisted && easyRef.current
    const start = assisted ? startAt : fatherStartProgress(nextAttempt)
    holdingRef.current = false
    clockOn.current = false
    lastTick.current = 0
    elapsedRef.current = 0
    openedRef.current = beatsOpened(start, panels.length)
    phaseRef.current = 'ready'
    cleared.current = false
    writeProgress(start)
    setAttempt(nextAttempt)
    setHolding(false)
    setElapsed(0)
    setPhase('ready')
    setWinStamp(false)
    setDashFlash(false)
    setFlipping(null)
    setScore(0)
    setPlusFlash('')
    setComboFlash(0)
    dashCount.current = 0
    heldMsRef.current = 0
    inWindowRef.current = false
    dashedWindowRef.current = false
    padPointer.current = null
    missAtRef.current = 0
    window.clearTimeout(armTimer.current)
    setArming(false)
    const closer = easyRef.current
      ? 'Closer this time. Hold to run!'
      : 'Closer this time. Hold — then press the glow.'
    flashToast(nextAttempt > 0 ? closer : '')
  }

  function replay() {
    assistRef.current = false
    resetRound(0)
    flashToast(easyRef.current ? 'One more run. Hold to run!' : 'One more run. Hold — then press the glow.')
  }

  useEffect(() => {
    resetRound(0)
    return () => window.cancelAnimationFrame(frame.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lineId])

  useEffect(() => {
    if (opened !== openedRef.current && opened > openedRef.current) {
      const index = opened - 1
      openedRef.current = opened
      setFlipping(index)
      window.setTimeout(() => setFlipping((current) => (current === index ? null : current)), 480)
    }
  }, [opened])

  useEffect(() => {
    function tick(now: number) {
      frame.current = window.requestAnimationFrame(tick)
      const live = phaseRef.current
      if (live === 'hug' || live === 'miss') return
      if (!clockOn.current) return
      if (easyRef.current) {
        const prevEasy = lastTick.current || now
        lastTick.current = now
        const easyDt = Math.min(0.05, (now - prevEasy) / 1000)
        const stepped = stepEasyHold(
          {
            progress: progressRef.current,
            elapsedMs: elapsedRef.current,
            dashes: dashCount.current,
            heldMs: heldMsRef.current,
            wasInWindow: inWindowRef.current,
            dashedThisWindow: dashedWindowRef.current,
            holding: holdingRef.current,
          },
          easyDt,
          assistRef.current,
        )
        progressRef.current = stepped.progress
        elapsedRef.current = stepped.elapsedMs
        dashCount.current = stepped.dashes
        heldMsRef.current = stepped.heldMs
        inWindowRef.current = stepped.wasInWindow
        dashedWindowRef.current = stepped.dashedThisWindow
        setElapsed(stepped.elapsedMs)
        setProgress(stepped.progress)
        if (stepped.dashedNow) {
          setDashFlash(true)
          playGemPop('find')
          setScore((pts) => pts + FATHER_RUN_DASH_SCORE)
          setPlusFlash(`+${FATHER_RUN_DASH_SCORE}`)
          if (stepped.dashes >= MIN_DASHES_TO_HUG) {
            setComboFlash(stepped.dashes)
            window.setTimeout(() => setComboFlash(0), 700)
          }
          flashToast('Mercy!')
          window.setTimeout(() => setDashFlash(false), 320)
          window.setTimeout(() => setPlusFlash(''), 800)
        }
        if (stepped.outcome === 'hug') {
          winRound()
          return
        }
        if (stepped.outcome === 'miss') missRound()
        return
      }
      const prev = lastTick.current || now
      lastTick.current = now
      const dt = Math.min(0.05, (now - prev) / 1000)
      const nextElapsed = elapsedRef.current + dt * 1000
      elapsedRef.current = nextElapsed
      if (holdingRef.current) heldMsRef.current += dt * 1000
      else heldMsRef.current = 0
      const windowNow = dashPhase(nextElapsed, dashWindowMs()).inWindow
      let nextProgress = holdStep(
        progressRef.current,
        dt,
        holdingRef.current,
        reduced,
        heldMsRef.current,
        easyRef.current ? EASY_RUN_TUNE.holdSpeed : undefined,
      )
      nextProgress = stumbleIfHeldThrough(
        nextProgress,
        inWindowRef.current,
        windowNow,
        holdingRef.current,
        dashedWindowRef.current,
        easyRef.current ? EASY_RUN_TUNE.stumble : undefined,
      )
      if (inWindowRef.current && !windowNow) dashedWindowRef.current = false
      inWindowRef.current = windowNow
      progressRef.current = nextProgress
      setElapsed(nextElapsed)
      setProgress(nextProgress)
      const outcome = runOutcome(nextProgress, nextElapsed, dashCount.current)
      if (outcome === 'hug') {
        winRound()
        return
      }
      if (outcome === 'miss') {
        missRound()
      }
    }
    frame.current = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame.current)
  }, [reduced])

  function winRound() {
    if (phaseRef.current === 'hug') return
    releasePadPointer()
    phaseRef.current = 'hug'
    holdingRef.current = false
    clockOn.current = false
    setHolding(false)
    setPhase('hug')
    writeProgress(1)
    playGemPop('win')
    setScore((pts) => pts + FATHER_RUN_HUG_SCORE)
    setPlusFlash(`+${FATHER_RUN_HUG_SCORE}`)
    window.setTimeout(() => setPlusFlash(''), 800)
    if (!cleared.current) {
      cleared.current = true
      onClear?.()
    }
    window.setTimeout(() => setWinStamp(true), reduced ? 40 : 280)
  }

  function missLocked() {
    return easyRef.current && performance.now() - missAtRef.current < EASY_RUN_TUNE.missArmMs
  }

  function missRound() {
    if (phaseRef.current === 'miss' || phaseRef.current === 'hug') return
    swallowStrayPointer()
    releasePadPointer()
    phaseRef.current = 'miss'
    holdingRef.current = false
    clockOn.current = false
    setHolding(false)
    setPhase('miss')
    playGemPop('miss')
    onMiss()
    if (easyRef.current) {
      missAtRef.current = performance.now()
      setArming(true)
      window.clearTimeout(armTimer.current)
      armTimer.current = window.setTimeout(() => setArming(false), EASY_RUN_TUNE.missArmMs)
    }
  }

  function beginHold(fromPad?: HTMLButtonElement, pointerId?: number) {
    if (phaseRef.current === 'hug' || phaseRef.current === 'miss') return
    // Capture already held means this down is the same finger, not a new press.
    const stillCaptured = Boolean(
      fromPad &&
        pointerId !== undefined &&
        fromPad.hasPointerCapture(pointerId) &&
        holdingRef.current,
    )
    if (fromPad && pointerId !== undefined) {
      try {
        fromPad.setPointerCapture(pointerId)
      } catch {
        /* pointer already released */
      }
      padPointer.current = pointerId
    }
    const wasHolding = holdingRef.current
    if (!clockOn.current) {
      clockOn.current = true
      lastTick.current = 0
      elapsedRef.current = 0
      phaseRef.current = 'run'
      setPhase('run')
      setElapsed(0)
    }
    const windowOpen = dashPhase(elapsedRef.current, dashWindowMs()).inWindow
    // Hard: one dash per glow, on the press. Easy dashes from the hold clock instead.
    if (!easyRef.current && windowOpen && !dashedWindowRef.current && !stillCaptured && (!wasHolding || pointerId !== undefined)) {
      const next = applyDash(progressRef.current)
      writeProgress(next)
      dashedWindowRef.current = true
      heldMsRef.current = 0
      setDashFlash(true)
      playGemPop('find')
      dashCount.current += 1
      setScore((pts) => pts + FATHER_RUN_DASH_SCORE)
      setPlusFlash(`+${FATHER_RUN_DASH_SCORE}`)
      if (dashCount.current >= MIN_DASHES_TO_HUG) {
        setComboFlash(dashCount.current)
        window.setTimeout(() => setComboFlash(0), 700)
      }
      flashToast('Mercy!')
      window.setTimeout(() => setDashFlash(false), 320)
      window.setTimeout(() => setPlusFlash(''), 800)
      if (hugBeforeSpeech(next, elapsedRef.current, dashCount.current)) {
        winRound()
        return
      }
    }
    holdingRef.current = true
    setHolding(true)
  }

  function onPadDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (phaseRef.current === 'hug' || phaseRef.current === 'miss') return
    event.preventDefault()
    beginHold(event.currentTarget, event.pointerId)
  }

  // Phone long-press must start the run. Block the browser menu and text selection.
  function blockHoldMenu(event: { preventDefault: () => void }) {
    event.preventDefault()
  }

  useEffect(() => {
    const node = playRef.current
    if (!node) return
    const blockSelect = (event: Event) => event.preventDefault()
    node.addEventListener('selectstart', blockSelect)
    return () => node.removeEventListener('selectstart', blockSelect)
  }, [])

  function onPadUp(event?: ReactPointerEvent<HTMLButtonElement>) {
    const node = event?.currentTarget ?? padRef.current
    const pointerId = event?.pointerId
    if (node && pointerId !== undefined && node.hasPointerCapture(pointerId)) {
      try {
        node.releasePointerCapture(pointerId)
      } catch {
        /* pointer already released */
      }
    }
    padPointer.current = null
    holdingRef.current = false
    setHolding(false)
  }

  function onPadCancel(event: ReactPointerEvent<HTMLButtonElement>) {
    // The glow retint must not drop a finger that still owns the pad.
    if (event.currentTarget.hasPointerCapture(event.pointerId)) return
    onPadUp(event)
  }

  function onPadKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (event.code !== 'Space' && event.key !== ' ') return
    event.preventDefault()
    if (!holdingRef.current) beginHold()
  }

  function onPadKeyUp(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (event.code !== 'Space' && event.key !== ' ') return
    event.preventDefault()
    onPadUp()
  }

  const easyCue = 'Hold'
  const fatherLeft = 8 + progress * 64
  const sonLeft = 88 - progress * 6
  const speechMs = speechDurationMs(easy ? EASY_RUN_TUNE.graceMs : 0)
  const speechPct = Math.min(100, (elapsed / speechMs) * 100)
  const showRunHow = easy && attempt === 0 && phase === 'ready'
  const lastLine = easy && phase === 'run' && spoken >= HIRED_HAND_SPEECH.length
  const countText =
    easy && phase === 'miss'
      ? EASY.runAlmost
      : lastLine
        ? `${HIRED_HAND_SPEECH.length} / ${HIRED_HAND_SPEECH.length} · ${EASY.runLastLine}`
        : `${Math.min(spoken, HIRED_HAND_SPEECH.length)} / ${HIRED_HAND_SPEECH.length}`

  return (
    <div
      ref={playRef}
      className={`play is-father-run ${holding ? 'is-running' : ''} ${!easy && dash.inWindow && phase === 'run' ? 'is-glow' : ''} ${dashFlash ? 'is-dash' : ''} ${phase === 'hug' ? 'is-win is-hug' : ''} ${phase === 'miss' ? 'is-miss' : ''}`}
      onContextMenu={blockHoldMenu}
    >
      {/* Easy Clear 1.4.144: omit runHunt .sort-how — run-pad + toast + story-caption already teach Hold / glow. */}
      <p className="story-kicker">
        {home.who} · {home.place}
      </p>
      <div className="run-scene" aria-hidden>
        <WinBurst play={winStamp} stamp={FATHER_RUN_WIN} />
        <EasyWinPraise play={winStamp} />
        <div className="run-sky" />
        <div className="run-haze" />
        <div className="run-house" />
        <div className="run-road">
          <span className="run-road-line" />
          <span className="run-road-line is-far" />
        </div>
        {holding
          ? DUST.map((i) => <span key={i} className="run-dust" style={{ ['--i' as string]: i }} />)
          : null}
        <div className="run-actor is-father" style={{ left: `${fatherLeft}%` }}>
          <img src={FATHER_RUN_FACE} alt="" draggable={false} />
        </div>
        <div className="run-actor is-son" style={{ left: `${sonLeft}%` }}>
          <img src={FATHER_SON_FACE} alt="" draggable={false} />
        </div>
        {dashFlash
          ? DASH_SHARDS.map((i) => (
              <i key={i} className="run-shard" style={{ ['--i' as string]: i, left: `${fatherLeft}%` }} />
            ))
          : null}
        {dashFlash
          ? GEM_BURST.slice(0, 4).map((i) => (
              <b key={`p-${i}`} className="run-burst" style={{ ['--i' as string]: i, left: `${fatherLeft}%` }} />
            ))
          : null}
        {phase === 'hug' ? (
          <div className="run-hug-art" aria-hidden>
            <StoryPanelArt scene="hug" media={FATHER_HUG_MEDIA} size="hero" />
          </div>
        ) : null}
        {phase === 'hug' ? <span className="run-hearts" /> : null}
        {plusFlash ? (
          <p className="bonus-plus" aria-hidden>
            {plusFlash}!
          </p>
        ) : null}
        {comboFlash > 1 ? (
          <p className="run-combo" role="status">
            Combo ×{comboFlash}
          </p>
        ) : null}
      </div>
      <p className={`match-score ${plusFlash ? 'is-juice' : ''}`}>{score}</p>
      <ol className="run-thumbs" aria-label="Story beats" style={{ ['--story-n' as string]: panels.length }}>
        {panels.map((panel, index) => {
          const open = index < opened || phase === 'hug'
          return (
            <li
              key={panel.id}
              data-beat={panel.beatId}
              className={`run-thumb ${open ? 'is-open' : ''} ${index === opened - 1 ? 'is-now' : ''} ${flipping === index ? 'is-flip' : ''}`}
            >
              <StoryPanelArt scene={panel.scene} media={panel.media} size="thumb" />
            </li>
          )
        })}
      </ol>
      <p className="story-caption" role="status">
        {caption}
      </p>
      {/* Easy Clear 1.4.154: keep speech + timer; short-height CSS compresses chrome — Fixes #191 */}
      {/* Easy Clear 1.4.173: ≤720 peels HUD (kicker · thumbs · caption) in index.css — pad/scene stay above fold. */}
      {/* Easy Clear 1.4.189: ≤720 fills purple void in index.css (invent Fun/Clear). */}
      {/* Easy Clear 1.4.196: ≤720 zeros cta-dock margin-top so slider→CTA gap closes (Fixes #253). */}
      {/* Easy Clear 1.4.204: ≤720 closes speech→rail purple gap (fill 189 / dock 196 stay). */}
      {/* Easy Clear 1.4.214: phone portrait extends fill+dock so slider→HOLD closes (Fixes #272). */}
      {/* Easy Clear 1.4.216: phone portrait extends speech→rail+pad so Dash rail→CTA closes (Fixes #283). */}
      {/* Easy Clear 1.4.229: phone portrait strengthens fill — overflow hidden · run-scene flex 1 1 0 · dock static so rail→CTA closes (Fixes #301). */}
      {/* Easy Clear 1.4.240: tall-phone strengthens fill 229 — ancestor height chain · run-scene flex 1 1 0 · dock static + clear sticky blur so rail→CTA closes (Fixes #319). */}
      {/* Easy Clear 1.4.250: tall-phone cream plate fill — paint parchment play · warm run-scene · dark ink · dock pin — closes Shot 240 purple residual (Fixes #336). */}
      {/* Easy Clear 1.4.257: tall-phone cream shell fill — opaque cream app-body + play shell · solid cream run plate · warm run-scene · cream HOLD TO RUN dock floor — closes Shot 250 purple void after 250 (Fixes #349). */}
      {/* Easy Clear 1.4.266: tall residual cream floor (opaque cream play + app-body · HOLD TO RUN pinned to cream floor above the 920 cap) so leftover between the timing rail and the button is cream, not a purple void after 257 (Fixes #366). */}
      <div
        className={`run-speech ${phase === 'miss' ? 'is-done' : ''} ${lastLine ? 'is-last' : ''} ${easy && phase === 'miss' ? 'is-late' : ''}`}
        aria-live="polite"
      >
        <p className="run-speech-kicker">Hired-hand speech</p>
        <p className="run-speech-line">{phrase}</p>
        <span className="run-speech-bar" style={{ width: `${speechPct}%` }} />
        <p className="run-speech-count">{countText}</p>
      </div>
      {phase === 'hug' || phase === 'miss' ? null : (
        <div className={`run-rail ${dash.inWindow ? 'is-hot' : ''}`} aria-hidden>
          <span className="run-rail-track" />
          <span className="run-rail-notch" />
          <span className="run-rail-gem" style={{ left: `${6 + dash.travel * 78}%` }} />
        </div>
      )}
      {toast && phase !== 'hug' ? (
        <p className="match-toast gem-toast" role="status">
          <strong>{toast}</strong>
        </p>
      ) : null}
      {phase === 'miss' ? (
        <div className={`run-miss${arming ? ' is-arming' : ''}`} role="status">
          <p className="run-miss-hint">{FATHER_RUN_HINT}</p>
          <p className="quiet">Try again — you start closer.</p>
          <div className="cta-dock run-dock">
            {easy && attempt + 1 >= EASY_RUN_TUNE.missesBeforeKeep ? (
              <>
                <button
                  type="button"
                  className={goldButtonClass('run-fail', 'runRetry')}
                  data-run-keep="yes"
                  onClick={() => {
                    if (missLocked()) return
                    resetRound(attempt + 1, EASY_RUN_TUNE.assistStart)
                  }}
                >
                  {EASY.runKeepGoing}
                </button>
                <button
                  type="button"
                  className="btn xl"
                  data-run-again
                  onClick={() => {
                    if (missLocked()) return
                    resetRound(attempt + 1)
                  }}
                >
                  Run again
                </button>
              </>
            ) : (
              <button
                type="button"
                className={easy ? goldButtonClass('run-fail', 'runRetry') : 'btn gold xl'}
                data-run-retry="yes"
                onClick={() => {
                  if (missLocked()) return
                  resetRound(attempt + 1)
                }}
              >
                Run again
              </button>
            )}
          </div>
        </div>
      ) : phase === 'hug' ? (
        <>
        <MatchTakeaway lineId={lineId} title={fatherWinBeat().title} />
        <div className="cta-dock">
          <button
            type="button"
            className={goldButtonClass('run-win', 'lockInNext', 'snap-bins')}
            onClick={() => onEasyStop?.('hold')}
          >
            {EASY.holdNext}
          </button>
          <button type="button" className="btn xl" data-run-again onClick={replay}>
            {FATHER_RUN_AGAIN}
          </button>
          <button type="button" className="btn xl" onClick={() => onEasyStop?.('home')}>
            {EASY.home}
          </button>
        </div>
        </>
      ) : (
        <div key="father-run-dock" className="cta-dock run-dock">
          {showRunHow ? (
            <p className="run-how" data-run-how>
              {EASY.runHow}
            </p>
          ) : null}
          <button
            key="father-run-pad"
            data-run-pad="hold"
            ref={padRef}
            type="button"
            className={`run-pad ${holding ? 'is-held' : ''} ${!easy && dash.inWindow && phase === 'run' ? 'is-glow' : ''}`}
            aria-pressed={holding}
            aria-label={easy ? easyCue : dash.inWindow && phase === 'run' ? 'Let go — press now!' : 'Hold to run'}
            onPointerDown={onPadDown}
            onPointerUp={onPadUp}
            onPointerCancel={onPadCancel}
            onContextMenu={blockHoldMenu}
            onKeyDown={onPadKeyDown}
            onKeyUp={onPadKeyUp}
          >
            {easy ? (
              <span className="run-pad-face">{easyCue}</span>
            ) : (
              <>
                <span className={`run-pad-face ${dash.inWindow && phase === 'run' ? 'is-quiet' : ''}`} aria-hidden>
                  Hold to run
                </span>
                <span className={`run-pad-face ${dash.inWindow && phase === 'run' ? '' : 'is-quiet'}`} aria-hidden>
                  Let go — press now!
                </span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  )
}
