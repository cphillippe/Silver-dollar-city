import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import {
  EASY_CROWN_HIT_R,
  EASY_FACE_HIT_R,
  EASY_WALKER_FACE_PX,
  easyFaceGlows,
  easyTapSoaked,
  nightSpawnLine,
  EASY_WALKER_HIT_PX,
  PATH_WALKER_FACE_DY,
  PATH_WALKER_FACE_U,
  PATH_WALKER_HIT_R,
  dist,
  WATCH_ABILITY_LABEL,
  type WatchAbility,
} from '../lib/defend'
import { BellSprite } from '../nightWatch/bellArt'
import { CrossSprite } from '../nightWatch/crossArt'
import { crossMark, crossPathKey, crossPlateReach, isCross, CROSS_LABEL } from '../nightWatch/cross'
import { IncenseSprite } from '../nightWatch/incenseArt'
import { bellMark, bellPathKey, bellPlateReach, BELL_LABEL, isBell } from '../nightWatch/bell'
import { incenseMark, incensePathKey, incensePlateReach, incenseRank, INCENSE_LABEL, isIncense } from '../nightWatch/incense'
import { CandleSprite } from '../nightWatch/candleArt'
import {
  candleFarBonus,
  candleLinks,
  candlePathKey,
  candlePlateReach,
  candleRowHeads,
  candleRowReachBonus,
  candleRowSize,
  CANDLE_ID,
  CANDLE_LABEL,
  isCandle,
} from '../nightWatch/candle'
import { combatTier, TIER_MARK, WALKER_LABEL } from '../lib/watchTools'
import { easyShotReach, pathBadge, pathsOf, type LampPaths } from '../nightWatch/upgradeTree'
import { LampUpgradeGlyph } from './LampUpgradeGlyph'
import { CITY_PLOTS, type CityPlotId } from '../lib/city'
import { TOWER_TYPE_SRC } from '../lib/towerTypeArt'
import { EASY } from '../lib/easy'
import { clientToMap } from '../lib/lampPlace'
import {
  lampIconBox,
  nightEnemies,
  nightTowers,
  SHOT_JUICE_MS,
  type NightBlast as Blast,
  type NightPhase,
  type NightPoint,
  type NightRaider as Raider,
  type NightShot as Shot,
} from '../nightWatch'
import type { WalkerFaceId } from '../nightWatch/enemies/faces'
import type { ProgressState, WalkerKind } from '../types'

export interface EasyTapJuice {
  key: number
  combo: number
  left: number
  top: number
  kind: WalkerKind
  /** Portrait on the walker that was tapped. Falls back to kind. */
  face?: WalkerFaceId
  /** Last hit — juice lifts heavenward; otherwise squash only. */
  down?: boolean
  /** Armored tap after the chip. A puff, not a +1. */
  shrug?: boolean
  /** Round 10 boss bounced this tap. The word sits on the puff. */
  shrugCue?: boolean
}

/** Easy run-in. Draw only: the sim, lamp aim, and range still read `raiderAt`. */
export interface DefendWalkIn {
  /** Plate rect. Easy walkers are clipped to it. */
  plate: { width: number; height: number }
  drawAt: (raider: Raider) => NightPoint
  entering: (raider: Raider) => boolean
  /** No tap, no glow, and no miss for this walker yet. */
  held: (raider: Raider) => boolean
}

export interface DefendNightActorsProps {
  easyTap: boolean
  pads: CityPlotId[]
  planted: CityPlotId[]
  progress: ProgressState
  raiders: Raider[]
  raiderAt: (raider: Raider) => NightPoint
  /** Easy only. Hard leaves this unset and draws every walker at its sim point. */
  walkIn?: DefendWalkIn
  ability: WatchAbility
  /** Ability planted on each pad. Empty pads use the selected rail type. */
  towerType: Record<string, string>
  unlocked: WatchAbility[]
  flash: readonly CityPlotId[]
  togglePad: (id: CityPlotId) => void
  fire: (id: CityPlotId) => void
  fireAtRaider: (id: number, tap?: { x: number; y: number } | null, pointerType?: string) => void
  fireBest: (point?: { x: number; y: number } | null, pointerType?: string) => void
  /** Dark-face tap. The lead ring pulses for 400ms. */
  cueNudge?: boolean
  shots: Shot[]
  easy: boolean
  blasts: Blast[]
  phase: NightPhase
  tapTarget: Raider | undefined
  tapPos: { left: number; top: number } | null
  tapJuice?: EasyTapJuice | null
  /** Living walkers: kind name + taunt in the left slide-out, not on the path. */
  walkerCalls?: EasyWalkerCall[]
  /** First-meet story, shown once above the side list. */
  loreLine?: string | null
  /** Run tier for lamp range. Combat reads this, not trail mastery. */
  runTier: Record<string, number>
  /** Easy upgrade tree. Hard leaves this empty and keeps Level I–III. */
  runPaths?: Record<string, LampPaths>
  /** Between waves: a planted lamp can open the upgrade card. */
  boosting?: boolean
  onBoostTower?: (plotId: CityPlotId) => void
  /** Planted lamp whose upgrade card is open. */
  upgradeAt?: CityPlotId | null
  /** Tap a planted lamp to open or close its upgrade card. */
  onOpenUpgrade?: (id: CityPlotId) => void
  /** Live round. A shrugged walker loses the glow from this round on. */
  roundIndex?: number
  /** Tough walkers shrug taps from this round. A2 is 7. Maze maps are 6. */
  armorFrom?: number
  /** Lamp that just spent a spark. Brief ring only — peel 4 owns the burst. */
  upFlashId?: CityPlotId | null
  /** Easy plant (#957). Brief shockwave on a new lamp. */
  plantIgniteIds?: ReadonlySet<CityPlotId>
  /** Easy (#968). The only lamp of its type hops from one seat to another. */
  lampHop?: LampMoveHopState | null
  /** Easy round clear (#962). Planted lamps hop once, left to right. */
  clearCheer?: boolean
  /** playtest=1 or nwDebug. Logs each walker's first draw. A normal night stays quiet. */
  spawnLog?: boolean
  /** Soft marks on ground that can take the picked lamp. `live` meets the road now. */
  groundHints?: readonly { x: number; y: number; live?: boolean }[]
  /** Phone camera: the seat that wears the gold first-seat ring, picked from the camera view. Left out, the ring is picked from the page. */
  firstSeatAt?: { x: number; y: number } | null
  /** Planted lamps Begin just called out. They pulse. */
  reachMiss?: readonly string[]
  /**
   * ViewBox units to lift a planted lamp off the clear panel. Negative is up.
   * The clear-panel hit box uses the same distance in CSS pixels.
   */
  lampRise?: Record<string, number>
  /** Tap or drag preview. The ring radius is the combat hit radius. */
  ghost?: {
    at: { x: number; y: number }
    range: number
    blocked: boolean
    reaches: boolean
    road: string
    note?: string
    cover?: '' | 'good' | 'some' | 'far'
    mark?: 'candle' | 'bell' | 'incense' | 'cross'
    row?: string
    rowTo?: { x: number; y: number }[]
  } | null
}

/**
 * Thin HP bar in A2 viewBox units. Width matches the path face so the
 * bar does not stick out past the sprite (Fixes #472).
 */
const HP_TRACK = {
  w: PATH_WALKER_FACE_U,
  h: 10,
  y: Math.round(PATH_WALKER_FACE_U * (14 / 36)),
  rx: 5,
}
const HP_FILL = { inset: 2, h: 6, rx: 3 }

/** Short sparkle offsets from the lamp center, in CSS pixels. */
const LEVEL_SPARKS = [
  { dx: -28, dy: -40, r: 16, delay: '0s' },
  { dx: 4, dy: -56, r: 18, delay: '0.04s' },
  { dx: 32, dy: -36, r: 15, delay: '0.08s' },
  { dx: -40, dy: -8, r: 13, delay: '0.02s' },
  { dx: 40, dy: -4, r: 14, delay: '0.1s' },
  { dx: 10, dy: -20, r: 12, delay: '0.12s' },
] as const
/** One planted type changing seats. The mark's center is the seat point. */
export interface LampMoveHopState {
  key: number
  from: { x: number; y: number }
  to: { x: number; y: number }
  spot: string
  reduced: boolean
}

export const LAMP_MOVE_HOP_MS = 350
const LAMP_MOVE_ARC = 28

function LampMoveHop({
  from,
  to,
  reduced,
}: {
  from: { x: number; y: number }
  to: { x: number; y: number }
  reduced: boolean
}) {
  const flyer = useRef<SVGGElement>(null)
  useLayoutEffect(() => {
    const node = flyer.current
    if (!node) return
    const place = (x: number, y: number) => {
      node.setAttribute('transform', `translate(${x} ${y})`)
    }
    if (reduced) {
      place(to.x, to.y)
      return
    }
    place(from.x, from.y)
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / LAMP_MOVE_HOP_MS)
      const s = t * t * (3 - 2 * t)
      const x = from.x + (to.x - from.x) * s
      const y = from.y + (to.y - from.y) * s - Math.sin(Math.PI * t) * LAMP_MOVE_ARC
      place(x, y)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [from.x, from.y, to.x, to.y, reduced])
  const box = nightTowers.lampImageBox()
  const at = reduced ? to : from
  return (
    <g className="defend-lamp-hop" pointerEvents="none" aria-hidden="true">
      <g className="defend-lamp-hop-puff" transform={`translate(${from.x} ${from.y})`}>
        <circle r="12" />
      </g>
      <g ref={flyer} className="defend-lamp-hop-flyer" transform={`translate(${at.x} ${at.y})`}>
        <circle className="defend-lamp-hop-mark" data-lamp-hop="yes" r="8" />
        {reduced ? null : (
          <image
            className="defend-lamp-hop-art"
            href={nightTowers.lampSrc('idle')}
            x={box.x}
            y={box.y}
            width={box.w}
            height={box.h}
          />
        )}
      </g>
    </g>
  )
}

const FACE_HALF = PATH_WALKER_FACE_U / 2
const FACE_TOP = -PATH_WALKER_FACE_U * (24 / 36)
/** Ring sits on the clipped face (clip radius is 0.36 of the chip). */
const CUE_RING_R = PATH_WALKER_FACE_U * 0.5
/** Downward chevron above the lead face. */
const CUE_ARROW = `M0 ${FACE_TOP - 30} L-28 ${FACE_TOP - 68} L-14 ${FACE_TOP - 62} L0 ${FACE_TOP - 46} L14 ${FACE_TOP - 62} L28 ${FACE_TOP - 68} Z`

/** SVG children: pads, shots, raiders, blasts (must render inside DefendNightSky). */
export function DefendNightActorsSvg({
  easyTap,
  pads,
  planted,
  progress,
  raiders,
  raiderAt,
  walkIn,
  ability,
  towerType,
  unlocked,
  flash,
  togglePad,
  fire,
  fireAtRaider,
  tapTarget,
  shots,
  blasts,
  phase,
  easy,
  runTier,
  runPaths,
  boosting = false,
  upgradeAt = null,
  onOpenUpgrade,
  upFlashId = null,
  plantIgniteIds,
  lampHop = null,
  clearCheer = false,
  ghost = null,
  groundHints = [],
  firstSeatAt,
  reachMiss = [],
  roundIndex = -1,
  armorFrom = 7,
  lampRise = {},
  spawnLog = false,
  cueNudge = false,
  waveSurvivedHold = false,
  waveBannerCueHoldMut = false,
  waveBannerShotHoldMut = false,
  bannerCueProbePlate = null,
  waveBannerCueHoldPlate = null,
  waveBannerShotHoldPlate = null,
}: Omit<DefendNightActorsProps, 'tapPos' | 'fireBest' | 'tapJuice' | 'easy' | 'onBoostTower'> & {
  easy: boolean
  waveSurvivedHold?: boolean
  waveBannerCueHoldMut?: boolean
  waveBannerShotHoldMut?: boolean
  bannerCueProbePlate?: { x: number; y: number } | null
  waveBannerCueHoldPlate?: {
    x: number
    y: number
    gait?: Raider['gait']
    boss?: boolean
    turned?: string | boolean
  } | null
  waveBannerShotHoldPlate?: {
    from: { x: number; y: number }
    to: { x: number; y: number }
  } | null
}) {
  const spawnSeen = useRef(new Set<string>())
  const faceAim = useRef<{ id: number; point: { x: number; y: number } | null; pointerType: string } | null>(null)
  const groundRef = useRef<SVGGElement | null>(null)
  const [seatPick, setSeatPick] = useState<number | null>(null)
  // Ring the first open seat that is fully on screen and clear of the lamp rail, the docks, and the bars.
  useLayoutEffect(() => {
    const ground = groundRef.current
    if (!ground || firstSeatAt !== undefined) {
      setSeatPick(null)
      return
    }
    const choose = () => {
      const wide = window.innerWidth
      const tall = window.innerHeight
      const pad = 4
      const coverQuery =
        '.nw-rail, .nw-balloon-slot, .defend-go, .defend-hud, .nw-docks button, button.defend-new-lamp, button.defend-candle-lamp'
      const circles = [...ground.querySelectorAll('circle')]
      const svg = ground.ownerSVGElement
      const ctm = svg?.getScreenCTM() ?? null
      const point = svg?.createSVGPoint()
      // A seat is covered only when a stroke sample lands on a dock, rail, or bar.
      // A padded box around the Candle chip is wider than the painted ring.
      const strokeCovered = (node: Element) => {
        if (!(node instanceof SVGCircleElement) || !svg || !ctm || !point) return true
        const radius = Number(node.getAttribute('r'))
        const cx = Number(node.getAttribute('cx'))
        const cy = Number(node.getAttribute('cy'))
        for (let i = 0; i < 48; i += 1) {
          const angle = (i / 48) * Math.PI * 2
          point.x = cx + Math.cos(angle) * radius
          point.y = cy + Math.sin(angle) * radius
          const at = point.matrixTransform(ctm)
          if (at.x < 0 || at.y < 0 || at.x > wide || at.y > tall) return true
          const top = document.elementFromPoint(at.x, at.y)
          const cover = top?.closest(coverQuery)
          if (cover && !cover.closest('.defend-board')) return true
        }
        return false
      }
      const open = circles.findIndex((node) => {
        if (!node.classList.contains('is-live')) return false
        const box = node.getBoundingClientRect()
        if (box.width <= 0) return false
        if (box.left < pad || box.top < pad || box.right > wide - pad || box.bottom > tall - pad) return false
        return !strokeCovered(node)
      })
      setSeatPick(open >= 0 ? open : null)
    }
    choose()
    window.addEventListener('resize', choose)
    return () => window.removeEventListener('resize', choose)
  }, [groundHints, firstSeatAt])
  useEffect(() => {
    if (!spawnLog || !easy) return
    for (const raider of raiders) {
      const key = `${roundIndex}:${raider.id}`
      if (spawnSeen.current.has(key)) continue
      spawnSeen.current.add(key)
      const at = raiderAt(raider)
      console.info(nightSpawnLine(raider.id, at.x, at.y, raider.t))
    }
  }, [spawnLog, easy, raiders, roundIndex, raiderAt])
  const ghostBox = nightTowers.lampImageBox()
  const candlePlants: Record<string, string> = {}
  for (const id of planted) {
    if (isCandle(towerType[id])) candlePlants[id] = CANDLE_ID
  }
  const candlePairs = candleLinks(candlePlants)
  const rowHead = new Map(candleRowHeads(candlePlants).map((head) => [head.id, head.mark]))
  const drawAt = (raider: Raider) => (walkIn ? walkIn.drawAt(raider) : raiderAt(raider))
  const holdCueSnap =
    waveSurvivedHold && waveBannerCueHoldMut && waveBannerCueHoldPlate ? waveBannerCueHoldPlate : null
  const holdCueDrawAt = holdCueSnap ? { x: holdCueSnap.x, y: holdCueSnap.y } : null
  const cueAt = tapTarget ? drawAt(tapTarget) : null
  void bannerCueProbePlate
  const walkCueHold = waveSurvivedHold && !waveBannerCueHoldMut
  const shotFxHold = waveSurvivedHold && !waveBannerShotHoldMut
  const holdShotSnap =
    waveSurvivedHold && waveBannerShotHoldMut && waveBannerShotHoldPlate ? waveBannerShotHoldPlate : null
  const walkerCueBody = (walker: { gait?: Raider['gait']; boss?: boolean }) => (
    <>
      <circle className="walker-cue-pad" cy={PATH_WALKER_FACE_DY} r={CUE_RING_R} />
      <circle className="walker-cue-under" cy={PATH_WALKER_FACE_DY} r={CUE_RING_R} />
      <circle
        className={`walker-cue-ring${cueNudge ? ' is-cue-nudge' : ''}`}
        cy={PATH_WALKER_FACE_DY}
        r={CUE_RING_R}
      />
      <circle className="walker-cue-pulse" cy={PATH_WALKER_FACE_DY} r={CUE_RING_R + FACE_HALF * 0.22} />
      {walker.gait === 'fast' ? (
        <g className="walker-cue-streaks" aria-hidden>
          <path d={`M${CUE_RING_R + 16} ${PATH_WALKER_FACE_DY - 14} l34 -8`} />
          <path d={`M${CUE_RING_R + 12} ${PATH_WALKER_FACE_DY + 2} l40 2`} />
          <path d={`M${CUE_RING_R + 18} ${PATH_WALKER_FACE_DY + 16} l28 10`} />
        </g>
      ) : null}
      {walker.gait === 'tough' ? (
        <g aria-hidden>
          <ellipse
            className="walker-cue-shoulders"
            cx={-(CUE_RING_R + 16)}
            cy={PATH_WALKER_FACE_DY}
            rx="16"
            ry="24"
          />
          <ellipse
            className="walker-cue-shoulders"
            cx={CUE_RING_R + 16}
            cy={PATH_WALKER_FACE_DY}
            rx="16"
            ry="24"
          />
        </g>
      ) : null}
      <path className="walker-cue-arrow" d={CUE_ARROW} />
    </>
  )
  const walkers = raiders.map((raider) => {
    const held = walkIn ? walkIn.held(raider) : false
    const entering = walkIn ? walkIn.entering(raider) : false
    const at = drawAt(raider)
    const isTap = easyTap && !raider.turned && !held
    const shrugged = easyTapSoaked(roundIndex, raider, armorFrom)
    const isCue = isTap && !shrugged && easyFaceGlows(raider, raiders, roundIndex, armorFrom)
    const lampHit =
      raider.struckAt != null && performance.now() - raider.struckAt < SHOT_JUICE_MS
    return (
      <g
        key={raider.id}
        data-person-node={isTap ? 'walker' : undefined}
        data-walker-id={isTap ? raider.id : undefined}
        data-walk-in={entering ? 'yes' : undefined}
        data-walk-id={walkIn ? raider.id : undefined}
        data-gait={raider.gait && raider.gait !== 'plain' ? raider.gait : undefined}
        data-face={raider.face ?? raider.kind}
        className={`defend-raider ${raider.mini ? 'is-mini' : ''} ${raider.gait === 'fast' ? 'is-fast' : ''} ${raider.gait === 'tough' ? 'is-tough' : ''} ${raider.boss ? 'is-boss' : ''} ${raider.turned ? 'is-turned' : ''} ${isTap ? 'is-easy-tap-target' : ''} ${isCue ? 'is-easy-cue' : ''} ${lampHit ? 'is-lamp-hit' : ''}${held ? ' is-walk-in' : ''}`}
        data-fog={raider.fog ? 'yes' : undefined}
        data-boss={raider.boss ? 'yes' : undefined}
        data-road-t={raider.boss ? raider.t.toFixed(3) : undefined}
        transform={`translate(${at.x} ${at.y})`}
        pointerEvents={held ? 'none' : undefined}
        role={isTap ? 'button' : undefined}
        tabIndex={isTap ? 0 : undefined}
        aria-label={isTap ? `Walker on the road. ${EASY.nightTap}` : undefined}
        onPointerDown={
          isTap
            ? (event) => {
                const svg = (event.currentTarget as SVGGElement).ownerSVGElement
                const point = svg ? clientToMap(svg, event.clientX, event.clientY) : null
                faceAim.current = {
                  id: raider.id,
                  point,
                  pointerType: event.pointerType || 'none',
                }
              }
            : undefined
        }
        onClick={
          isTap
            ? (event) => {
                event.stopPropagation()
                const host = event.currentTarget as SVGGElement
                const marked = Number(host.getAttribute('data-walker-id'))
                const id = Number.isFinite(marked) ? marked : raider.id
                const aim = faceAim.current
                const mine = aim && aim.id === id ? aim : null
                fireAtRaider(id, mine?.point ?? null, mine?.pointerType)
              }
            : undefined
        }
        onKeyDown={
          isTap
            ? (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  fireAtRaider(raider.id)
                }
              }
            : undefined
        }
      >
        <g className="defend-raider-body">
        {raider.gait === 'fast' && !raider.turned ? (
          <g aria-hidden>
            <g className="defend-fast-streaks">
              <path d={`M${FACE_HALF * 0.2} ${FACE_TOP + 18} l22 10`} />
              <path d={`M${FACE_HALF * 0.05} ${FACE_TOP + 34} l26 8`} />
              <path d={`M${FACE_HALF * 0.35} ${FACE_TOP + 50} l18 12`} />
            </g>
          </g>
        ) : null}
        {raider.gait === 'tough' && !raider.turned ? (
          <ellipse
            className="defend-tough-bulk"
            cy={PATH_WALKER_FACE_DY + 4}
            rx={FACE_HALF * 0.92}
            ry={FACE_HALF * 0.78}
          />
        ) : null}
        {raider.boss && !raider.turned ? (
          <g className="defend-boss-shape" aria-hidden>
            <path
              className="defend-boss-mantle"
              d={`M0 ${PATH_WALKER_FACE_DY + 28} l${-FACE_HALF * 1.35} ${FACE_HALF * 0.15} l${FACE_HALF * 0.35} ${-FACE_HALF * 1.15} l${FACE_HALF * 1.0} ${FACE_HALF * 0.55} l${FACE_HALF * 1.0} ${-FACE_HALF * 0.55} l${FACE_HALF * 0.35} ${FACE_HALF * 1.15} Z`}
            />
            <path
              className="defend-boss-crown"
              d={`M${-FACE_HALF * 0.72} ${PATH_WALKER_FACE_DY - FACE_HALF * 0.72} l${FACE_HALF * 0.22} ${-FACE_HALF * 0.42} l${FACE_HALF * 0.18} ${FACE_HALF * 0.28} l${FACE_HALF * 0.32} ${-FACE_HALF * 0.5} l${FACE_HALF * 0.32} ${FACE_HALF * 0.5} l${FACE_HALF * 0.18} ${-FACE_HALF * 0.28} l${FACE_HALF * 0.22} ${FACE_HALF * 0.42} Z`}
            />
          </g>
        ) : null}
        <ellipse
          className="defend-raider-shadow"
          cy={12 * (PATH_WALKER_FACE_U / 36)}
          rx={(raider.gait === 'tough' ? 18 : 13) * (PATH_WALKER_FACE_U / 36)}
          ry={(raider.gait === 'tough' ? 6.2 : 4.6) * (PATH_WALKER_FACE_U / 36)}
        />
        {easy && !raider.turned ? (
          <g className="defend-raider-face is-dark-face">
            <circle
              className="defend-face-back"
              cx={0}
              cy={PATH_WALKER_FACE_DY}
              r={PATH_WALKER_FACE_U * 0.36}
            />
            <image
              href={nightEnemies.faceSrc(raider.face ?? raider.kind, true)}
              x={-FACE_HALF}
              y={FACE_TOP}
              width={PATH_WALKER_FACE_U}
              height={PATH_WALKER_FACE_U}
              clipPath="url(#defend-face-clip)"
            />
          </g>
        ) : (
          <image
            className="defend-raider-face"
            href={nightEnemies.faceSrc(raider.kind, easy)}
            x={-FACE_HALF}
            y={FACE_TOP}
            width={PATH_WALKER_FACE_U}
            height={PATH_WALKER_FACE_U}
            clipPath="url(#defend-face-clip)"
          />
        )}
        {lampHit ? (
          <circle
            className="defend-face-flash"
            cy={PATH_WALKER_FACE_DY}
            r={FACE_HALF * 0.82}
          />
        ) : null}
        {!raider.turned && (raider.maxHp ?? 0) > 1 ? (
          <g className="defend-hp-bar" aria-hidden>
            <rect
              className="defend-hp-track"
              x={-(raider.boss ? HP_TRACK.w * 1.45 : HP_TRACK.w) / 2}
              y={raider.boss ? HP_TRACK.y - 8 : HP_TRACK.y}
              width={raider.boss ? HP_TRACK.w * 1.45 : HP_TRACK.w}
              height={raider.boss ? HP_TRACK.h + 4 : HP_TRACK.h}
              rx={HP_TRACK.rx}
            />
            <rect
              className="defend-hp-fill"
              x={-(raider.boss ? HP_TRACK.w * 1.45 : HP_TRACK.w) / 2 + HP_FILL.inset}
              y={(raider.boss ? HP_TRACK.y - 8 : HP_TRACK.y) + HP_FILL.inset}
              width={
                (((raider.boss ? HP_TRACK.w * 1.45 : HP_TRACK.w) - HP_FILL.inset * 2) * raider.hp) /
                (raider.maxHp ?? 1)
              }
              height={raider.boss ? HP_FILL.h + 2 : HP_FILL.h}
              rx={HP_FILL.rx}
            />
          </g>
        ) : null}
        {raider.turned ? (
          <g className="defend-heaven-cheer" aria-hidden>
            <circle className="defend-cheer-spark" cx="-10" cy="-18" r="2.2" />
            <circle className="defend-cheer-spark is-2" cx="12" cy="-20" r="1.8" />
            <circle className="defend-cheer-spark is-3" cx="2" cy="-26" r="1.4" />
          </g>
        ) : null}
        </g>
        {raider.gait === 'fast' && !raider.turned ? (
          <g className="defend-fast-mark" aria-hidden>
            <circle
              className="defend-fast-rim"
              cy={PATH_WALKER_FACE_DY}
              r={CUE_RING_R + 14}
            />
            <g className="defend-fast-badge">
              <path d={`M${CUE_RING_R + 22} ${PATH_WALKER_FACE_DY - 16} l26 -8`} />
              <path d={`M${CUE_RING_R + 20} ${PATH_WALKER_FACE_DY} l30 0`} />
              <path d={`M${CUE_RING_R + 22} ${PATH_WALKER_FACE_DY + 16} l24 8`} />
            </g>
          </g>
        ) : null}
        <circle
          className="defend-raider-hit"
          data-face-hit={isTap ? 'easy' : undefined}
          data-boss-hit={raider.boss ? 'yes' : undefined}
          cy={isTap ? PATH_WALKER_FACE_DY : 0}
          r={isTap ? (raider.boss ? EASY_CROWN_HIT_R : EASY_FACE_HIT_R) : PATH_WALKER_HIT_R}
          fill="transparent"
          pointerEvents="all"
        />
      </g>
    )
  })
  const liveSeat = groundHints.findIndex((spot) => spot.live)
  const pinned = firstSeatAt ? groundHints.findIndex((spot) => spot.x === firstSeatAt.x && spot.y === firstSeatAt.y) : -1
  // Camera off has no pinned seat. A dock-covered seat is not a fallback. Camera on keeps its pick.
  const camOffSeat = firstSeatAt === undefined ? (seatPick ?? -1) : (seatPick ?? (liveSeat >= 0 ? liveSeat : 0))
  const firstSeat = firstSeatAt === null ? -1 : pinned >= 0 ? pinned : camOffSeat
  const cheerRank = new Map<string, number>()
  if (clearCheer) {
    const ordered = [...planted].sort((a, b) => {
      const ax = nightTowers.anchor(a).x
      const bx = nightTowers.anchor(b).x
      if (ax !== bx) return ax - bx
      return nightTowers.anchor(a).y - nightTowers.anchor(b).y
    })
    // Five delays, indexes 0..4 (80ms apart). Lamps past that share the last delay.
    ordered.forEach((id, index) => cheerRank.set(id, Math.min(index, 4)))
  }
  return (
    <>
              {groundHints.length > 0 ? (
                <g ref={groundRef} className="defend-plant-ground" data-plant-ground="yes" pointerEvents="none">
                  {groundHints.map((spot, index) => (
                    <circle
                      key={`${spot.x}-${spot.y}`}
                      className={`${spot.live ? 'is-live' : 'is-dead'}${index === firstSeat ? ' is-first-seat' : ''}`}
                      data-seat={spot.live ? 'live' : 'dead'}
                      cx={spot.x}
                      cy={spot.y}
                      r="46"
                    />
                  ))}
                </g>
              ) : null}
              {candlePairs.map(([fromId, toId]) => {
                const from = nightTowers.anchor(fromId)
                const to = nightTowers.anchor(toId)
                return (
                  <g key={`${fromId}-${toId}`} data-candle-link="yes" pointerEvents="none">
                    <line className="nw-candle-link" x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
                    <line className="nw-candle-link-core" x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
                  </g>
                )
              })}
              {(easy || easyTap ? planted : pads).map((id) => {
                const at = nightTowers.anchor(id)
                const on = planted.includes(id)
                const stage = nightTowers.stage(id, progress)
                const plot = CITY_PLOTS.find((item) => item.id === id)
                const placeName = plot?.title ?? 'open ground'
                const plantedType = towerType[id]
                const bell = Boolean(on && isBell(plantedType))
                const incense = Boolean(on && isIncense(plantedType))
                const candle = Boolean(on && isCandle(plantedType))
                const cross = Boolean(on && isCross(plantedType))
                const using = bell || incense || candle || cross
                  ? plantedType
                  : on && plantedType && unlocked.includes(plantedType)
                    ? plantedType
                    : unlocked.includes(ability)
                      ? ability
                      : 'love'
                const typeName = incense
                  ? INCENSE_LABEL
                  : bell
                    ? BELL_LABEL
                    : candle
                      ? CANDLE_LABEL
                      : cross
                        ? CROSS_LABEL
                        : (WATCH_ABILITY_LABEL[using] ?? 'Love')
                const typeSrc = bell || incense || candle || cross ? undefined : TOWER_TYPE_SRC[using]
                const tree = easy
                  ? pathsOf(
                      runPaths,
                      incense
                        ? incensePathKey(id)
                        : bell
                          ? bellPathKey(id)
                          : cross
                            ? crossPathKey(id)
                            : candle
                              ? candlePathKey(id)
                              : using,
                    )
                  : null
                const reachBonus =
                  candle && tree ? candleFarBonus(tree) : tree && !bell && !incense && !cross ? easyShotReach(tree) : 0
                const rowReach =
                  candle && roundIndex >= 6 ? candleRowReachBonus(candleRowSize(id, candlePlants)) : 0
                const reach = incense
                  ? incensePlateReach(id, incenseRank(tree ?? undefined))
                  : bell
                    ? bellPlateReach(id)
                    : cross
                      ? crossPlateReach(id)
                      : candle
                        ? candlePlateReach(id, reachBonus + rowReach)
                        : nightTowers.range(id, using, progress, runTier, reachBonus, easy)
                const tierMark = tree ? pathBadge(tree) : TIER_MARK[combatTier(using, runTier)]
                const hot =
                  phase === 'wave' &&
                  on &&
                  raiders.some((raider) => {
                    if (raider.turned) return false
                    if (bell || incense || candle || cross) return dist(at, raiderAt(raider)) <= reach
                    return nightTowers.inRange(id, using, progress, raiderAt(raider), runTier, reachBonus, easy)
                  })
                const firing = flash.includes(id)
                const pose = nightTowers.lampPose(hot || firing)
                const lampBox = nightTowers.lampImageBox()
                const icon = lampIconBox(incense ? 'incense' : bell ? 'bell' : cross ? 'cross' : candle ? 'candle' : 'tower')
                const lampShift = lampRise[id] ?? 0
                const boostPad = boosting && on
                const scenery = easyTap && !boostPad
                const upgrading = on && upgradeAt === id
                const justUp = on && upFlashId === id
                const activatePad = () => {
                  if (phase === 'plant') {
                    if (on) onOpenUpgrade?.(id)
                    else togglePad(id)
                    return
                  }
                  if (phase === 'boost' && on) {
                    onOpenUpgrade?.(id)
                    return
                  }
                  if (bell || cross) {
                    onOpenUpgrade?.(id)
                    return
                  }
                  if (phase === 'wave') fire(id)
                }
                return (
                  <g
                    key={id}
                    data-person-node={scenery ? undefined : 'pad'}
                    className={`defend-pad is-${stage} ${on ? `is-planted is-${using}` : ''} ${hot ? 'is-hot' : ''} ${firing ? 'is-flash' : ''} ${scenery ? 'is-tower-scenery' : ''} ${boostPad ? 'is-boost-pick' : ''} ${upgrading ? 'is-upgrade-open' : ''} ${justUp ? 'is-up' : ''} ${plantIgniteIds?.has(id) ? 'is-plant-ignite' : ''} ${lampHop && !lampHop.reduced && lampHop.spot === id ? 'is-hop-away' : ''} ${clearCheer && on ? 'is-clear-cheer' : ''} ${reachMiss.includes(id) ? 'is-reach-miss' : ''}`}
                    style={clearCheer && on ? ({ '--cheer-i': cheerRank.get(id) ?? 0 } as CSSProperties) : undefined}
                    data-reach-miss={reachMiss.includes(id) ? 'yes' : undefined}
                    data-tower-type={on ? using : undefined}
                    data-level={on ? (cross && tree ? crossMark(tree) : bell && tree ? bellMark(tree) : tierMark) : undefined}
                    transform={`translate(${at.x} ${at.y})`}
                    role={scenery ? undefined : 'button'}
                    tabIndex={scenery ? undefined : 0}
                    aria-hidden={scenery ? true : undefined}
                    aria-expanded={on && !scenery ? upgrading : undefined}
                    aria-label={
                      scenery
                        ? undefined
                        : phase === 'plant'
                          ? `${on ? 'Upgrade' : 'Plant'} lamp at ${placeName}`
                          : boostPad
                            ? `Upgrade ${typeName} at ${placeName}`
                            : `Fire ${placeName}`
                    }
                    onPointerDown={
                      on
                        ? (event) => {
                            event.stopPropagation()
                          }
                        : undefined
                    }
                    onPointerUp={
                      on
                        ? (event) => {
                            event.stopPropagation()
                          }
                        : undefined
                    }
                    onClick={
                      scenery && on
                        ? (event) => {
                            event.stopPropagation()
                          }
                        : scenery
                          ? undefined
                          : (event) => {
                              event.stopPropagation()
                              activatePad()
                            }
                    }
                    onKeyDown={
                      scenery
                        ? undefined
                        : (event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault()
                              activatePad()
                            }
                          }
                    }
                  >
                    {scenery && on ? (
                      <rect
                        className="defend-hit"
                        data-lamp-wave-hit="yes"
                        data-incense-hit={incense ? 'icon' : undefined}
                        x={icon.x}
                        y={icon.y}
                        width={icon.w}
                        height={icon.h}
                      />
                    ) : scenery ? null : on ? (
                      <rect
                        className="defend-hit"
                        data-candle-hit={candle ? 'yes' : undefined}
                        x={icon.x}
                        y={icon.y}
                        width={icon.w}
                        height={icon.h}
                      />
                    ) : (
                      <circle className="defend-hit" r="52" />
                    )}
                    <ellipse className="defend-earth" cx="0" cy="10" rx="15" ry="6" />
                    {on ? (
                      <g className="defend-lamp-art" transform={lampShift ? `translate(0 ${lampShift})` : undefined}>
                        <ellipse className="defend-pool" cx="0" cy="12" rx={hot ? 30 : 20} ry={hot ? 11 : 7} />
                        <circle className="defend-type-ring" r={candle ? 16 : 34} />
                        {plantIgniteIds?.has(id) ? (
                          <g className="defend-plant-ignite" pointerEvents="none" aria-hidden="true">
                            <circle className="defend-plant-ignite-under" r="34" />
                            <circle className="defend-plant-ignite-ring" r="34" />
                          </g>
                        ) : null}
                        {clearCheer && on ? (
                          <g className="defend-clear-cheer" pointerEvents="none" aria-hidden="true">
                            {[-24, -12, 0, 12, 24].map((x) => (
                              <circle key={x} cx={x} cy={-8} r={3.5} />
                            ))}
                          </g>
                        ) : null}
                        <g className="defend-lamp-sprite">
                          {incense ? (
                            <IncenseSprite />
                          ) : bell ? (
                            <BellSprite />
                          ) : cross ? (
                            <CrossSprite />
                          ) : candle ? (
                            <CandleSprite hot={hot || firing} />
                          ) : (
                            <image
                              className={`defend-tower-lamp is-${pose}`}
                              href={nightTowers.lampSrc(pose)}
                              x={lampBox.x}
                              y={lampBox.y}
                              width={lampBox.w}
                              height={lampBox.h}
                            />
                          )}
                        </g>
                        {rowHead.has(id) ? (
                          <g
                            className="nw-candle-row"
                            data-candle-row={rowHead.get(id)}
                            data-candle-row-head="yes"
                            transform="translate(-46 -96)"
                          >
                            <rect x="-38" y="-13" width="76" height="24" rx="8" />
                            <text y="4" textAnchor="middle">
                              {rowHead.get(id)}
                            </text>
                          </g>
                        ) : null}
                        {typeSrc ? (
                          <image
                            className="defend-type-mark"
                            href={typeSrc}
                            x={-22}
                            y={-78}
                            width={44}
                            height={44}
                          />
                        ) : null}
                        {candle && candleRowSize(id, candlePlants) >= 2 ? null : easy ? (
                          <g data-label-hold="yes">
                            <text className="defend-type-label" x={0} y={candle || bell || incense || cross ? -58 : 30} textAnchor="start">
                              {typeName}
                            </text>
                          </g>
                        ) : (
                          <text className="defend-type-label" y={candle || bell || incense || cross ? -58 : 30} textAnchor="middle">
                            {typeName}
                          </text>
                        )}
                        {hot ? <circle className="defend-hot-halo" r="27" /> : null}
                        {upgrading || justUp ? <circle className="defend-upgrade-ring" r="36" /> : null}
                        {/* Easy keeps the tag mounted so the wave stylesheet can hide it. Hard still omits it during a wave. */}
                        {phase !== 'wave' || easy ? (
                          incense && tree ? (
                            <text className={`defend-level-pip${justUp ? ' is-bump' : ''}`} y="-98" textAnchor="middle" data-level={incenseMark(tree)} aria-hidden="true">
                              {incenseMark(tree)}
                            </text>
                          ) : cross && tree ? (
                            <text className={`defend-level-pip${justUp ? ' is-bump' : ''}`} y="-98" textAnchor="middle" data-level={crossMark(tree)} aria-hidden="true">
                              {crossMark(tree)}
                            </text>
                          ) : bell && tree ? (
                            <text className={`defend-level-pip${justUp ? ' is-bump' : ''}`} y="-98" textAnchor="middle" data-level={bellMark(tree)} aria-hidden="true">
                              {bellMark(tree)}
                            </text>
                          ) : tree ? (
                            <LampUpgradeGlyph paths={tree} variant="map" domId={`lamp-glyph-${id}`} />
                          ) : (
                            <text
                              className={`defend-level-pip${justUp ? ' is-bump' : ''}`}
                              y="-98"
                              textAnchor="middle"
                              data-level={tierMark}
                              aria-hidden="true"
                            >
                              {tierMark}
                            </text>
                          )
                        ) : null}
                        {justUp ? (
                          <g className="defend-level-burst" pointerEvents="none" aria-hidden="true">
                            <circle className="defend-level-flash" cx="0" cy="-28" r="40" />
                            <circle className="defend-burst-ring" cx="0" cy="-28" r="34" />
                            {LEVEL_SPARKS.map((spark) => (
                              <circle
                                key={`${spark.dx}-${spark.dy}`}
                                className="defend-burst-spark"
                                cx="0"
                                cy="-28"
                                r={spark.r}
                                style={{
                                  ['--dx' as string]: `${spark.dx}px`,
                                  ['--dy' as string]: `${spark.dy}px`,
                                  animationDelay: spark.delay,
                                }}
                              />
                            ))}
                          </g>
                        ) : null}
                        {phase === 'wave' ? (
                          <circle
                            className={`defend-range${incense ? ' is-incense-cloud' : bell ? ' is-bell-pulse' : firing ? ' is-firing' : ''}`}
                            data-incense-cloud={incense ? 'yes' : undefined}
                            r={bell || incense || cross ? reach : nightTowers.range(id, using, progress, runTier, reachBonus, easy && !candle)}
                            pointerEvents="none"
                            style={
                              firing
                                ? {
                                    strokeDasharray: '100000',
                                    stroke: '#fff6a8',
                                    strokeWidth: 8,
                                    fill: 'rgba(255, 186, 40, 0.46)',
                                  }
                                : undefined
                            }
                          />
                        ) : null}
                      </g>
                    ) : scenery ? null : (
                      <>
                        <circle className="defend-ring" data-plant-ring="gold" r="42" />
                        <path className="defend-post is-empty" d="M-1.6 8 V-8 H1.6 V8 Z" />
                      </>
                    )}
                  </g>
                )
              })}
              {lampHop ? (
                <LampMoveHop key={lampHop.key} from={lampHop.from} to={lampHop.to} reduced={lampHop.reduced} />
              ) : null}
              {ghost?.road ? (
                <path
                  className={`defend-road-cover${ghost.cover ? ` is-${ghost.cover}` : ''}`}
                  data-road-cover="yes"
                  data-road-rank={ghost.cover || ''}
                  d={ghost.road}
                  pointerEvents="none"
                />
              ) : null}
              {ghost?.mark === 'candle' && ghost.rowTo
                ? ghost.rowTo.map((to, index) => (
                    <g key={`ghost-row-${index}`} data-candle-link="ghost" pointerEvents="none">
                      <line className="nw-candle-link" x1={ghost.at.x} y1={ghost.at.y} x2={to.x} y2={to.y} />
                      <line className="nw-candle-link-core" x1={ghost.at.x} y1={ghost.at.y} x2={to.x} y2={to.y} />
                    </g>
                  ))
                : null}
              {ghost ? (
                <g
                  className={`defend-ghost${ghost.blocked ? ' is-nogo' : ghost.cover === 'good' ? ' is-reaches is-good' : ghost.cover === 'some' ? ' is-some' : ' is-short'}${ghost.reaches ? ' is-live-ring' : ghost.blocked ? '' : ' is-dead'}`}
                  data-lamp-ghost={ghost.blocked ? 'nogo' : 'open'}
                  data-reaches={ghost.reaches ? 'yes' : 'no'}
                  data-road-rank={ghost.cover || ''}
                  data-reach-note={ghost.note ?? ''}
                  data-hit-range={ghost.range}
                  data-candle-row={ghost.row ?? ''}
                  transform={`translate(${ghost.at.x} ${ghost.at.y})`}
                  pointerEvents="none"
                >
                  <circle className="defend-ghost-ring" r={ghost.range} />
                  {ghost.blocked ? null : (
                    <ellipse className="defend-plant-shadow" cx="0" cy="18" rx="20" ry="7" />
                  )}
                  {ghost.mark === 'incense' ? (
                    <IncenseSprite />
                  ) : ghost.mark === 'bell' ? (
                    <BellSprite />
                  ) : ghost.mark === 'cross' ? (
                    <CrossSprite />
                  ) : ghost.mark === 'candle' ? (
                    <CandleSprite />
                  ) : (
                    <image
                      className="defend-ghost-lamp"
                      href={nightTowers.lampSrc('idle')}
                      x={ghostBox.x}
                      y={ghostBox.y}
                      width={ghostBox.w}
                      height={ghostBox.h}
                    />
                  )}
                  {ghost.blocked ? null : (
                    <circle className="defend-plant-dot" data-plant-pin="yes" r="11" />
                  )}
                  {ghost.row ? (
                    <g className="nw-candle-row" data-candle-row={ghost.row} transform="translate(-46 -96)">
                      <rect x="-38" y="-13" width="76" height="24" rx="8" />
                      <text y="4" textAnchor="middle">
                        {ghost.row}
                      </text>
                    </g>
                  ) : null}
                </g>
              ) : null}
              {walkIn ? (
                <g className="nw-walkers" clipPath="url(#nw-walk-clip)" data-walk-clip="plate">
                  <clipPath id="nw-walk-clip">
                    <rect x={0} y={0} width={walkIn.plate.width} height={walkIn.plate.height} />
                  </clipPath>
                  {walkers}
                </g>
              ) : (
                walkers
              )}
              {!shotFxHold
                ? shots.map((shot) => (
                    <g className="defend-shot" key={shot.key}>
                      <line
                        className="defend-beam-halo"
                        x1={shot.from.x}
                        y1={shot.from.y}
                        x2={shot.to.x}
                        y2={shot.to.y}
                      />
                      <line
                        className="defend-beam"
                        x1={shot.from.x}
                        y1={shot.from.y}
                        x2={shot.to.x}
                        y2={shot.to.y}
                      />
                    </g>
                  ))
                : null}
              {((easyTap && tapTarget && cueAt && !tapTarget.turned) ||
                (holdCueSnap && holdCueDrawAt && !holdCueSnap.turned)) && !walkCueHold ? (
                <>
                  {easyTap && tapTarget && cueAt && !tapTarget.turned ? (
                    <g className="nw-walk-cue" clipPath={walkIn ? 'url(#nw-walk-clip)' : undefined}>
                      <g
                        className="walker-target-cue"
                        data-cue="target"
                        data-cue-gait={tapTarget.boss ? 'boss' : tapTarget.gait && tapTarget.gait !== 'plain' ? tapTarget.gait : 'plain'}
                        transform={`translate(${cueAt.x} ${cueAt.y})`}
                        aria-hidden
                        pointerEvents="none"
                      >
                        {walkerCueBody(tapTarget)}
                      </g>
                    </g>
                  ) : null}
                  {holdCueSnap && holdCueDrawAt && !holdCueSnap.turned ? (
                    <g className="nw-walk-cue" clipPath={walkIn ? 'url(#nw-walk-clip)' : undefined}>
                      <g
                        className="walker-target-cue"
                        data-cue="target"
                        data-cue-gait={
                          holdCueSnap.boss
                            ? 'boss'
                            : holdCueSnap.gait && holdCueSnap.gait !== 'plain'
                              ? holdCueSnap.gait
                              : 'plain'
                        }
                        transform={`translate(${holdCueDrawAt.x} ${holdCueDrawAt.y})`}
                        aria-hidden
                        pointerEvents="none"
                      >
                        {walkerCueBody(holdCueSnap)}
                      </g>
                    </g>
                  ) : null}
                </>
              ) : null}
              {blasts.map((blast) => (
                <g key={blast.key} className="defend-blast" transform={`translate(${blast.x} ${blast.y})`}>
                  <circle className="defend-blast-ring" r="26" />
                  <circle className="defend-blast-core" r="10" />
                  <path className="defend-shard" d="M-2 -4 L4 -28 L8 -6 Z" />
                  <path className="defend-shard is-2" d="M4 2 L28 8 L8 8 Z" />
                  <path className="defend-shard is-3" d="M-4 4 L-26 16 L-8 8 Z" />
                  <path className="defend-shard is-4" d="M2 6 L10 26 L-2 10 Z" />
                  {blast.combo > 1 ? (
                    <text className="defend-combo-pop" y="-34" textAnchor="middle">
                      ×{blast.combo}
                    </text>
                  ) : null}
                  <text className="defend-blast-line" y="28" textAnchor="middle">
                    {blast.line}
                  </text>
                  {blast.pop ? (
                    <g className="defend-puff" aria-hidden>
                      <circle cx="-36" cy="-8" r="28" />
                      <circle cx="34" cy="-18" r="34" />
                      <circle cx="12" cy="22" r="22" />
                      <circle cx="-18" cy="18" r="18" />
                    </g>
                  ) : null}
                  {blast.spark ? (
                    <text className="defend-spark-pop" y="-72" textAnchor="middle">
                      +spark
                    </text>
                  ) : null}
                </g>
              ))}
              {!shotFxHold ? (
                <g className="defend-shot-flashes" pointerEvents="none">
                  {shots.map((shot) => (
                    <circle
                      key={`flash-${shot.key}`}
                      className="defend-face-flash"
                      cx={shot.to.x}
                      cy={shot.to.y}
                      r={PATH_WALKER_FACE_U * 0.42}
                    />
                  ))}
                </g>
              ) : null}
              {holdShotSnap && !shotFxHold ? (
                <>
                  <g className="defend-shot" data-nw-shot-hold-probe="yes" aria-hidden pointerEvents="none">
                    <line
                      className="defend-beam-halo"
                      x1={holdShotSnap.from.x}
                      y1={holdShotSnap.from.y}
                      x2={holdShotSnap.to.x}
                      y2={holdShotSnap.to.y}
                    />
                    <line
                      className="defend-beam"
                      x1={holdShotSnap.from.x}
                      y1={holdShotSnap.from.y}
                      x2={holdShotSnap.to.x}
                      y2={holdShotSnap.to.y}
                    />
                  </g>
                  <g className="defend-shot-flashes" pointerEvents="none">
                    <circle
                      className="defend-face-flash"
                      data-nw-shot-hold-probe="yes"
                      cx={holdShotSnap.to.x}
                      cy={holdShotSnap.to.y}
                      r={PATH_WALKER_FACE_U * 0.42}
                    />
                  </g>
                </>
              ) : null}

    </>
  )
}

export interface EasyWalkerCall {
  id: number
  kind: WalkerKind
  text: string
  /** Climb name when it differs from the shared face. */
  label?: string
  /** First meeting this night — highlight the row. The story sits above the list. */
  fresh?: boolean
}

export function DefendNightWalkerCue({
  easyTap,
  tapTarget,
  tapPos,
  tapJuice,
  walkerCalls = [],
  loreLine = null,
}: Pick<DefendNightActorsProps, 'easyTap' | 'tapTarget' | 'tapPos' | 'tapJuice'> & {
  walkerCalls?: EasyWalkerCall[]
  /** First-meet story. One line above the side list, not on the road. */
  loreLine?: string | null
}) {
  const [juiceHeaven, setJuiceHeaven] = useState(false)
  useEffect(() => {
    if (!tapJuice) {
      setJuiceHeaven(false)
      return
    }
    setJuiceHeaven(false)
    if (tapJuice.down === false) return
    const heavenAt = window.setTimeout(() => setJuiceHeaven(true), 280)
    return () => window.clearTimeout(heavenAt)
  }, [tapJuice?.key])

  return (
    <>
            {walkerCalls.length > 0 || loreLine ? (
              <aside className="nw-walker-slide easy-walker-roster" aria-label="Walkers on the road">
                {loreLine ? <span className="easy-walker-lore is-new">{loreLine}</span> : null}
                {walkerCalls.map((call) => (
                  <span
                    key={call.id}
                    className={`easy-walker-call${tapTarget?.id === call.id ? ' is-cue' : ''}${call.fresh ? ' is-new' : ''}`}
                  >
                    <span className="easy-walker-kind">{call.label ?? WALKER_LABEL[call.kind]}</span>
                    <span className="easy-walker-taunt">{call.text}</span>
                  </span>
                ))}
              </aside>
            ) : null}
            {tapJuice ? (
              <div className="easy-walkers easy-walkers-juice" aria-hidden>
                <div
                  className={`easy-walker is-easy-walker is-juice${tapJuice.shrug ? ' is-shrug' : juiceHeaven ? ' is-heaven' : ' is-squash'}`}
                  style={{
                    left: tapJuice.left,
                    top: tapJuice.top,
                    width: EASY_WALKER_HIT_PX,
                    height: EASY_WALKER_HIT_PX,
                  }}
                >
                  <span className="easy-hit-flash" />
                  {tapJuice.shrug ? (
                    <span className="easy-tap-puff" />
                  ) : (
                    <span className="easy-tap-plus">+</span>
                  )}
                  {tapJuice.shrugCue ? (
                    <span className="easy-shrug-cue" data-shrug-cue="yes">
                      Shrugs!
                    </span>
                  ) : null}
                  {tapJuice.combo > 1 ? (
                    <span className="easy-tap-combo">×{tapJuice.combo}</span>
                  ) : null}
                  <span className="easy-juice-head">
                    <img
                      className="walker-face easy-walker-face"
                      src={nightEnemies.faceSrc(tapJuice.face ?? tapJuice.kind, true)}
                      alt=""
                      draggable={false}
                      aria-hidden
                      style={{
                        width: EASY_WALKER_FACE_PX,
                        height: EASY_WALKER_FACE_PX,
                        margin: 0,
                        boxShadow: 'none',
                        background: 'transparent',
                      }}
                    />
                  </span>
                </div>
              </div>
            ) : null}
            {easyTap && tapTarget && tapPos ? (
              <div className="easy-walkers easy-walkers-path-cue" aria-hidden>
                <span
                  className="easy-walker-cue-label is-path-cue"
                  style={{
                    left: tapPos.left,
                    top: tapPos.top + EASY_WALKER_FACE_PX,
                  }}
                >
                  {EASY.nightTap}
                </span>
              </div>
            ) : null}
    </>
  )
}
