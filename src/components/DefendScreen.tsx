import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { createPortal, flushSync } from 'react-dom'
import { evidenceFor } from '../content/evidence'
import {
  ANGEL_STICKER,
  HARD_PLANT_TIP,
  HARD_WAVE_TIP,
  WATCH_KICKER,
  WATCH_LEAD,
  WATCH_TITLE,
} from '../content/defend'
import { EASY, isEasy, loveHowTo } from '../lib/easy'
import { boundNightPath, lampAnchor, roadById, walkerRoadId } from '../nightWatch/path/data'
import { createWalkInClock, type WalkInClock, type WalkInPlate } from '../nightWatch/maps/walkIn'
import { LAMP_MOVE_HOP_MS, type DefendWalkIn, type LampMoveHopState } from './DefendNightActors'
import { roundMark, easyRound } from '../nightWatch/rounds'
import { pickWalkerFace, WALKER_FACE_POOL } from '../nightWatch/enemies/faces'
import {
  BOSS_PACE,
  easyBossPace,
  easyCrownWalkMul,
  easyShowdownBoss,
  easyBossClearSparks,
  easyClearSparkBonus,
  easyBossHp,
  easyBossRound,
  easyBossSpawnId,
  capJumpPlants,
  easyJumpLoad,
  easyJumpSparkBank,
  easyLatePush,
  easyWalkerHp,
  scaledWalkerHp,
  FAST_PACE,
  gaitForSlot,
  nightTune,
  roundForTune,
  walkerPace,
  walkerSpark,
} from '../nightWatch/walkers'
import { WAVE_COUNT_MS, WAVE_COUNT_STEP_MS, WAVE_SURVIVED_MS } from '../nightWatch/waveCue'
import { localDateKey } from '../lib/dates'
import {
  CROWN_DRAIN_MS,
  CROWN_GATE_LINE,
  CROWN_THROUGH_LINE,
  DEFEND_BRIEF_ID,
  DEFEND_HEARTS,
  nightLength,
  applyBossExitLeak,
  applyEasyPaceLeaks,
  applyGateLeaks,
  crownDrainHearts,
  easyClearHeart,
  holdShowdownCrown,
  easyLiveSpawnT,
  easyPointerTapGate,
  easyGateMissReason,
  easyBoardTapKind,
  easyMissOnSeat,
  easyTapTarget,
  easyTapReadout,
  freshEasyTapScore,
  type EasyCountedMiss,
  nightMissLine,
  nightPointerKind,
  nightStrayLine,
  r10ShrugCue,
  easyRoundHeartCap,
  liveBossClearPhase,
  liveNightDamage,
  WATCH_ABILITY_LABEL,
  dist,
  unlockedWatchAbilities,
  easyTapMode,
  easyCrowdCap,
  noteEasyCrowdRound,
  EASY_MISS_HOLD_MS,
  faceTapStrike,
  PATH_WALKER_FACE_DY,
  waveCombat,
  HEAVEN_POINT,
  type WatchAbility,
} from '../lib/defend'
import { learningForTool } from '../lib/learning'
import { KIT_LABEL, STILL_MS, useStill, unturnedStep, type KitId } from '../lib/nightKits'
import {
  MEND_CROWN_HOLD_MS,
  MEND_SHIELD_MS,
  SKILL_COOLDOWN_MS,
  SKILL_UNLOCK_WAVE,
  mendPower,
  skillUnlockOnWave,
  skillUnlocked,
} from '../lib/nightSkills'
import {
  NIGHT_PACE_FAST,
  PACE_UNLOCK_WAVE,
  paceScale,
  paceUnlocked,
  pacedCooldown,
  pacedDt,
} from '../lib/nightPace'
import {
  nightWatchDebugFrozen,
  nightWatchDebugHolds,
  nightWatchDebugPanel,
  nightWatchJumpAllowed,
  nightWatchLampCap,
  nightWatchMapMissing,
  nightWatchMapQuery,
  nightWatchSkipsMapSheet,
  readNightWatchDebug,
  readNightWatchRoundJump,
} from '../lib/nightWatchDebug'
import {
  bindNightRoll,
  NIGHT_SEED_STEP,
  nightSeedFaceShift,
  nightSeedFirstShotAt,
  nightSeedPlan,
  nightSeedSpawnScale,
  nightSeedSteps,
  nightWatchSeed,
} from '../nightWatch/seed'
import { FarHillsUnlock } from './FarHillsUnlock'
import { NightMapPicker } from './NightMapPicker'
import { activeNightRoadD } from '../nightWatch/path/data'
import { applyNightMap } from '../nightWatch/maps/bind'
import { clearOpensNextMap, mapIsOpen, nextMap, NIGHT_MAP_NAME } from '../nightWatch/maps/chain'
import { playableNightMap } from '../nightWatch/maps/mazeMaps'
import { resolveNightMap, type NightMapId } from '../nightWatch/maps/resolve'
import {
  miniHp,
  minisOnKill,
  splitFeature,
  walkerZone,
  type NightFeature,
} from '../nightWatch/maps/features'
import { waveRound, waveWalkerHp, type NightWave } from '../nightWatch/maps/wave'
import {
  clearPanelFolded,
  clientToMap,
  armedSeatMarks,
  commitLamp,
  dragGhostClient,
  easyDeadSeat,
  fingerPlantPoint,
  hudCoversPoint,
  LAMP_BEGIN_MISS,
  LAMP_CLOSED_TOAST,
  LAMP_DRAG_START_PX,
  LAMP_PLACE_TOAST,
  lampSpotBlocked,
  lampPlaceReach,
  lampUnderFinger,
  magnetCandlePoint,
  overTowerCards,
  pathSpendControl,
  plantedLampsTooFar,
  previewLamp,
  roundStartKind,
  SEAT_TAP_R,
  plantableHints,
  startsNextRound,
  type LampPreview,
} from '../lib/lampPlace'
import {
  EASY_PLANT_PADS,
  lampUpgradeTool,
  nightPlantTypes,
  plantType,
  isTowerType,
  lampPullRefund,
  pullPlant,
  selectUpgradeLamp,
  starterPlants,
  UPGRADE_GHOST_MS,
  UPGRADE_TAP_ECHO_MS,
  upgradeSpendAllowed,
} from '../lib/nightPlants'
import { applyBoost, buyExtraLamp, combatTier, EASY_LAMP_COST, freshRunTier, WATCH_TOOLS } from '../lib/watchTools'
import {
  applyCandleStep,
  CANDLE_COST,
  CANDLE_ID,
  CANDLE_INTRO,
  CANDLE_DOCK_NAME,
  candleFarBonus,
  candleRowSize,
  candlePathKey,
  candlePlateReach,
  candleRowReachBonus,
  candleRoom,
  candleEarlyPace,
  candleStrike,
  candleWalkerDamage,
  candleUnlocked,
  isCandle,
} from '../nightWatch/candle'
import {
  applyBellStep,
  bellPaceFor,
  bellPathKey,
  walkerSlowPace,
  bellRoom,
  bellUnlocked,
  BELL_COST,
  BELL_ID,
  isBell,
} from '../nightWatch/bell'
import {
  applyIncenseStep,
  incenseBonusFor,
  incensePathKey,
  incenseRoom,
  incenseUnlocked,
  INCENSE_COST,
  INCENSE_ID,
  isIncense,
} from '../nightWatch/incense'
import {
  applyCrossStep,
  applyCrossWait,
  crossPaceFor,
  crossPathKey,
  crossRoom,
  crossUnlocked,
  CROSS_COST,
  CROSS_ID,
  isCross,
} from '../nightWatch/cross'
import { lessonAreaFor, samePillarLessons } from '../nightWatch/lampPillar'
import { clearNightReturn, readNightReturn, saveNightReturn } from '../nightWatch/nightReturn'
import {
  applyBright,
  applyPathStep,
  brightRoundOpen,
  easyShotReach,
  freshLampPaths,
  freshRunPaths,
  lampStrike,
  pathSparkSpend,
  pathsOf,
  type TreePath,
} from '../nightWatch/upgradeTree'
import { useJuiceHandoff } from '../lib/juice'
import type { CityPlotId } from '../lib/city'
import {
  CoinRead,
  MoneyBalloon,
  UiShell,
  boardFill,
  boardFillBox,
  boardFillPoint,
  boardPoint as mapBoardPoint,
  boardView,
  boardViewBox,
  NIGHT_MAP,
  nightEnemies,
  nightTowers,
  lampReadyToFire,
  SHOT_JUICE_MS,
  sparkAwardForHit,
  type NightBlast as Blast,
  type NightPhase,
  type NightRaider as Raider,
  type NightShot as Shot,
} from '../nightWatch'
import { insightScore, useProgress } from '../store/progress'
import type { View } from '../types'
import { TownReturn } from './TownReturn'
import { WinBurst } from './challenges/WinBurst'
import { DefendAbilityBar, type LampDragPhase } from './DefendAbilityBar'
import { DefendNightBoard } from './DefendNightBoard'
import {
  camClamp,
  camFirstSeat,
  camMarkerShare,
  camPointArrow,
  camSeatArrow,
  NW_ARROW_R,
  NW_CUE_ARROW_HIDE_SHARE,
  NW_CUE_FACE_R,
  NW_CUE_MIN_SHARE,
  camFrameInsets,
  camPoint,
  camToPlate,
  camRestPan,
  camTransform,
  camWorld,
  focusPan,
  NW_CAMERA_ZOOM_EASY,
  NW_CAM_FOLLOW_EASE,
  NW_CAM_FOLLOW_MAX_STEP_PX,
  NW_CAM_TOUCH_HOLD_MS,
  NW_CAM_ZOOM_RETURN_MS,
  NW_TAP_SLOP,
  nwCamUserZoom,
  nwCameraOn,
} from './nwCamera'
import { NightPaceControl } from './NightPaceControl'
import { NightSkillTray } from './NightSkillTray'
import type { EasyTapJuice, EasyWalkerCall } from './DefendNightActors'

interface DefendScreenProps {
  onNavigate: (view: View) => void
  /** Start the plant step over. Used when Play opens the Far Hills. */
  onFreshNight?: () => void
}

/** 1.4.375: how long the lamp level-up burst, roman bump, and −1✦ stay readable. */
const LEVEL_BURST_MS = 1100
/** Last lamp waits 4×80ms, its last dot 4×70ms, then the 700ms fade. 1400ms keeps that tail. */
const CLEAR_CHEER_MS = 1400
/** Easy: drop grey seat rings the frame cuts in half. Flip to false to bring them back. */
const NW_HIDE_EDGE_SEATS = true
/** Easy: the Wave survived! banner stays up long enough to read. Only the hide timer reads this. */
const SURVIVED_HOLD_MS = Math.max(WAVE_SURVIVED_MS, 2400)

/** Playtest `nwLamps=0..2` trims the jump. A missing cap keeps the full load. */
function jumpedNightLoad(jump: number) {
  const search = typeof window === 'undefined' ? '' : window.location.search
  return capJumpPlants(easyJumpLoad(jump), nightWatchLampCap(search))
}

/** Playtest jump applied on the first paint, so Begin cannot start round 1 under a round 25 label. */
function initialNightJump(easy: boolean) {
  if (!easy || typeof window === 'undefined') return null
  if (readNightReturn()) return null
  const jump = readNightWatchRoundJump(nightLength(true))
  if (jump == null) return null
  return { index: jump, load: jumpedNightLoad(jump) }
}

/** Easy SE chrome (1.4.379). Same cutoff as the phone rules in defend.css. */
const PHONE_SE = '(max-width: 480px)'

function usePhoneSe() {
  const [phone, setPhone] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(PHONE_SE).matches,
  )
  useEffect(() => {
    const media = window.matchMedia(PHONE_SE)
    const sync = () => setPhone(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  return phone
}

function rectsOverlap(a: DOMRect, b: DOMRect, pad = 0): boolean {
  if (a.width < 1 || a.height < 1 || b.width < 1 || b.height < 1) return false
  return a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad
}

/** Layout box, ignoring a shift transform so the dock slot stays the home. */
function readoutHomeRect(node: HTMLElement): DOMRect {
  const parent = node.offsetParent instanceof HTMLElement ? node.offsetParent : null
  const origin = parent ? parent.getBoundingClientRect() : new DOMRect()
  return new DOMRect(origin.left + node.offsetLeft, origin.top + node.offsetTop, node.offsetWidth, node.offsetHeight)
}

/** Move the playtest pill off the cue ring and off the clear-bar chrome. The ring stays put. */
function keepReadoutClear() {
  const node = document.querySelector('.nw-tap-readout')
  if (!(node instanceof HTMLElement)) return
  const frameEl = node.closest('.defend-frame')
  if (!(frameEl instanceof HTMLElement)) return
  const frame = frameEl.getBoundingClientRect()
  // The ring is drawn in g.walker-target-cue, beside the walkers, not inside .defend-raider.
  const rings = ['.walker-target-cue .walker-cue-ring', '.walker-target-cue .walker-cue-pulse'].flatMap((sel) =>
    [...document.querySelectorAll(sel)].map((el) => el.getBoundingClientRect()),
  )
  const blocks = [
    '.defend-boost.is-clear-bar',
    '.defend-clear-row',
    '.defend-clear-row .btn',
    '.defend-continue',
    '.nw-rail .defend-abilities',
    '.nw-skill-tray',
    '.defend-hearts',
    '.nw-miss-toast',
    '.nw-balloon',
    '.defend-wave',
    '.nw-pace',
    '.nw-skill-hint',
    '.nw-skill-toast',
    '.defend-clear-lamp',
    '.defend-pad.is-planted',
    '.nw-skill-tray .btn',
  ].flatMap((sel) => [...document.querySelectorAll(sel)].map((el) => el.getBoundingClientRect()))
  const hits = (box: DOMRect) =>
    rings.some((rect) => rectsOverlap(box, rect, 8)) || blocks.some((rect) => rectsOverlap(box, rect, 1))
  const inside = (box: DOMRect) =>
    box.width > 8 &&
    box.height > 8 &&
    box.left >= Math.max(0, frame.left) - 1 &&
    box.top >= Math.max(0, frame.top) - 1 &&
    box.right <= Math.min(window.innerWidth, frame.right) + 1 &&
    box.bottom <= Math.min(window.innerHeight, frame.bottom) + 1
  const home = readoutHomeRect(node)
  const collapsed = node.clientWidth < 8 || node.clientHeight < 8
  if (!collapsed && inside(home) && !hits(home)) {
    node.classList.remove('is-shifted')
    node.style.transform = ''
    return
  }
  const width = Math.max(home.width, 120)
  const height = Math.max(home.height, 28)
  const lefts = [frame.left + 8, frame.left + Math.max(8, (frame.width - width) / 2), frame.right - width - 8]
  const tops = [
    frame.top + 12,
    frame.top + 56,
    frame.top + frame.height * 0.42,
    frame.bottom - height - 88,
    frame.bottom - height - 148,
  ]
  for (const y of tops) {
    for (const x of lefts) {
      const moved = new DOMRect(x, y, width, height)
      if (!inside(moved) || hits(moved)) continue
      node.classList.add('is-shifted')
      node.style.transform = `translate(${x - home.left}px, ${y - home.top}px)`
      return
    }
  }
}

/** #818 C: how far inside the screen edge the first-seat ring's stroke stays, in screen px. */
const NW_SEAT_RING_EDGE_PAD = 4
/** #818 C: the ring never slides more than this many plate units, so it stays over its SEAT_TAP_R (46) tap circle. */
const NW_SEAT_RING_SLIDE_MAX = 16

/**
 * #818 C Easy camera on, draw only: slide the gold first-seat ring sideways so its stroke sits inside the screen.
 * The tap seat stays at its plate point (lampPlace SEAT_TAP_R); only the circle's transform moves.
 */
function keepSeatRingInView() {
  for (const node of document.querySelectorAll('.defend-plant-ground circle[data-ring-slide]')) {
    node.removeAttribute('transform')
    node.removeAttribute('data-ring-slide')
  }
  const cam = document.querySelector('.nw-cam[data-nw-cam="on"]')
  const ring = document.querySelector('.defend-plant-ground circle.is-first-seat')
  if (!cam || !ring) return
  const box = ring.getBoundingClientRect()
  if (box.width <= 0) return
  const k = box.width / (2 * SEAT_TAP_R)
  const pad = NW_SEAT_RING_EDGE_PAD + (parseFloat(getComputedStyle(ring).strokeWidth) / 2) * k
  const frame = cam.getBoundingClientRect()
  const left = Math.max(frame.left, 0) + pad
  const right = Math.min(frame.right, window.innerWidth) - pad
  let dx = 0
  if (box.left < left) dx = left - box.left
  else if (box.right > right) dx = right - box.right
  if (Math.abs(dx) < 0.5) return
  const units = Math.max(-NW_SEAT_RING_SLIDE_MAX, Math.min(NW_SEAT_RING_SLIDE_MAX, dx / k))
  ring.setAttribute('transform', `translate(${units.toFixed(2)} 0)`)
  ring.setAttribute('data-ring-slide', 'yes')
}

/** #792 Easy: camera off: slide left; camera on: hide while touching. Sim keeps HEAVEN_POINT. */
function keepHeavenClear() {
  const sign = document.querySelector('.defend-board g.defend-heaven')
  const rail = document.querySelector('.nw-rail .defend-abilities')
  const svg = sign?.closest('svg')
  if (!(sign instanceof SVGGElement) || !(rail instanceof HTMLElement) || !(svg instanceof SVGSVGElement)) return
  sign.style.transform = ''
  sign.removeAttribute('data-heaven-tuck')
  const ctm = svg.getScreenCTM()
  if (!ctm || ctm.a <= 0) return
  const a = sign.getBoundingClientRect()
  const b = rail.getBoundingClientRect()
  if (!rectsOverlap(a, b, 6)) return
  const camOn = !!document.querySelector('.nw-cam[data-nw-cam="on"]')
  const markers = () => [...document.querySelectorAll('.nw-spawn-marker')].map((el) => el.getBoundingClientRect())
  const shiftPx = a.right - b.left + 8
  const units = Math.min(160, shiftPx / ctm.a)
  sign.style.transform = `translate(${HEAVEN_POINT.x - units}px, ${HEAVEN_POINT.y}px)`
  const moved = sign.getBoundingClientRect()
  if (camOn) {
    // #818 / #1020: slide first at rest zoom; hide only if the rail still covers the sign.
    if (rectsOverlap(moved, b, 6)) sign.setAttribute('data-heaven-tuck', 'hide')
    return
  }
  if (rectsOverlap(moved, b, 6) || markers().some((rect) => rectsOverlap(moved, rect, 0))) {
    sign.setAttribute('data-heaven-tuck', 'yes')
  }
}

/** Centered under the round strip, or 12px above the skill tray when that spot is taken. */
function placeMissToast() {
  const toast = document.querySelector('.nw-miss-toast')
  if (!(toast instanceof HTMLElement)) return
  toast.classList.remove('is-low')
  toast.style.removeProperty('--nw-miss-top')
  const blocked = ['.nw-rail .defend-abilities', '.nw-tap-readout', '.defend-hearts', '.nw-skill-tray'].some((sel) =>
    [...document.querySelectorAll(sel)].some((node) =>
      rectsOverlap(toast.getBoundingClientRect(), node.getBoundingClientRect(), 1),
    ),
  )
  if (!blocked) return
  const tray = document.querySelector('.nw-skill-tray')
  const frame = toast.closest('.defend-frame')
  if (!(tray instanceof HTMLElement) || !(frame instanceof HTMLElement)) return
  const trayBox = tray.getBoundingClientRect()
  const frameBox = frame.getBoundingClientRect()
  const height = toast.getBoundingClientRect().height
  const top = Math.max(12, trayBox.top - frameBox.top - height - 12)
  toast.classList.add('is-low')
  toast.style.setProperty('--nw-miss-top', `${top}px`)
}

export function DefendScreen({ onNavigate, onFreshNight }: DefendScreenProps) {
  const { progress, recordNight, markMet, markMiss, chooseNightMap, recordMazeBeat, recordMapBest } = useProgress()
  const easy = isEasy(progress)
  const phoneSe = usePhoneSe()
  const plateFill = easy && phoneSe
  const today = localDateKey()
  const brief = evidenceFor(DEFEND_BRIEF_ID)
  const trailOpen = unlockedWatchAbilities(progress)
  const unlocked = nightPlantTypes(easy, trailOpen)
  const pads: CityPlotId[] = easy ? [...EASY_PLANT_PADS] : nightTowers.pads(progress)
  const [ability, setAbility] = useState<WatchAbility>(() => unlocked[0] ?? 'love')
  const taught = true
  const boardRef = useRef<SVGSVGElement>(null)
  const camRef = useRef<HTMLDivElement>(null)
  const panRef = useRef<HTMLDivElement>(null)
  const camOn = nwCameraOn(easy, phoneSe, typeof window === 'undefined' ? '' : window.location.search)
  const [boardBox, setBoardBox] = useState({ w: 0, h: 0 })
  const [toolLock, setToolLock] = useState<string | null>(null)
  const darkMissLine = easy && toolLock === EASY.nightMiss
  const [missCue, setMissCue] = useState<'off' | 'in' | 'out'>('off')
  const arming = false
  const [phase, setPhase] = useState<NightPhase>('plant')
  const [sessionMap, setSessionMap] = useState<NightMapId | null>(null)
  const [mapChosen, setMapChosen] = useState(
    () => typeof window !== 'undefined' && nightWatchSkipsMapSheet(window.location.search, readNightWatchDebug()),
  )
  const [waveIndex, setWaveIndex] = useState(() => initialNightJump(easy)?.index ?? 0)
  const [runTier, setRunTier] = useState<Record<string, number>>(freshRunTier)
  const [runPaths, setRunPaths] = useState(() => initialNightJump(easy)?.load.paths ?? freshRunPaths())
  const [runSparks, setRunSparks] = useState(() => initialNightJump(easy)?.load.sparks ?? 0)
  const [skillReady, setSkillReady] = useState<Record<KitId, number>>({ still: 0, mend: 0 })
  const [skillNow, setSkillNow] = useState(0)
  const [skillNote, setSkillNote] = useState<KitId | null>(null)
  const [candleNote, setCandleNote] = useState(false)
  const seenCandle = useRef(false)
  const [fastOn, setFastOn] = useState(false)
  const [pulseId, setPulseId] = useState<KitId | null>(null)
  const [stillOn, setStillOn] = useState(false)
  const [mendOn, setMendOn] = useState(false)
  const [mendShield, setMendShield] = useState(false)
  const [crownHold, setCrownHold] = useState(false)
  const [powerBanner, setPowerBanner] = useState<string | null>(null)
  const [nwDebug, setNwDebug] = useState(() => readNightWatchDebug())
  const [tapHits, setTapHits] = useState(0)
  const [tapMisses, setTapMisses] = useState(0)
  const [tapDamage, setTapDamage] = useState(0)
  const tapScoreRef = useRef(freshEasyTapScore())
  const [tapWhy, setTapWhy] = useState(freshEasyTapScore().why)
  const [tapStray, setTapStray] = useState(0)
  const [cueNudge, setCueNudge] = useState(false)
  const cueNudgeTimer = useRef(0)
  const leadIdRef = useRef<number | null>(null)
  const leadChangedAt = useRef(0)
  const walkPlateRef = useRef<WalkInPlate>(NIGHT_MAP)
  const walkInRef = useRef<WalkInClock | null>(null)
  const tapClaim = useRef(0)
  const missLock = useRef<string | null>(null)
  const missUntil = useRef(0)
  const missShown = useRef<string | null>(null)
  const lampHurtRef = useRef(0)
  const hudRef = useRef<HTMLParagraphElement>(null)
  const [debugPaused, setDebugPaused] = useState(false)
  const [plantPulse, setPlantPulse] = useState(false)
  const plantPulseTimer = useRef(0)
  const nwDebugRef = useRef(nwDebug)
  const debugPausedRef = useRef(debugPaused)
  const debugPanelRef = useRef(false)
  nwDebugRef.current = nwDebug
  debugPausedRef.current = debugPaused
  const [boostNote, setBoostNote] = useState<string | null>(null)
  const [bossBonus, setBossBonus] = useState(0)
  const [clearSpark, setClearSpark] = useState(0)
  const [upgradeAt, setUpgradeAt] = useState<CityPlotId | null>(null)
  const [returnPlot, setReturnPlot] = useState<CityPlotId | null>(null)
  const [spendOpen, setSpendOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const upgradeAtRef = useRef<CityPlotId | null>(null)
  const upgradeTapRef = useRef<{ id: CityPlotId; at: number }>({ id: 'porch', at: -1e9 })
  /**
   * A touch plant's click lands on the lamp button that just appeared.
   * Easy ignores that same tap. A later tap still opens the card. Hard does not set this.
   */
  const plantCardEcho = useRef<{ id: CityPlotId; at: number } | null>(null)
  /** Pointer is down on a path pip. Begin and Continue must not take that gesture. */
  const armedPathBuy = useRef<{ plotId: CityPlotId; path: TreePath } | null>(null)
  const pathBuyAt = useRef(0)
  const pathBuyStamp = useRef(0)
  const boostPathRef = useRef<(plotId: CityPlotId, path: TreePath, fromPip: boolean) => void>(() => {})
  const [upFlash, setUpFlash] = useState<CityPlotId | null>(null)
  const [plantIgniteIds, setPlantIgniteIds] = useState<ReadonlySet<CityPlotId>>(() => new Set())
  const [lampHop, setLampHop] = useState<LampMoveHopState | null>(null)
  const [emptyShake, setEmptyShake] = useState<string | null>(null)
  const lampHopTimer = useRef(0)
  const plantIgniteTimers = useRef<Partial<Record<CityPlotId, number>>>({})
  /** Easy #957: one shockwave ring for the whole run, on the first plant only. */
  const plantIgniteRunDone = useRef(false)
  const [clearCheer, setClearCheer] = useState(false)
  const clearCheerPending = useRef(false)
  const clearCheerTimer = useRef(0)
  const [levelBurst, setLevelBurst] = useState<{ plotId: CityPlotId; from: number; to: number } | null>(null)
  const [sparkSpend, setSparkSpend] = useState(false)
  const [sparkSpent, setSparkSpent] = useState(1)
  const [placeArm, setPlaceArm] = useState<WatchAbility | null>(null)
  /** Easy: the kid chose a lamp this plant step. Draw-only; no sim or placement code reads it. */
  const [lampPicked, setLampPicked] = useState(false)
  const placeArmRef = useRef<WatchAbility | null>(null)
  const plantOpenGroundRef = useRef<(clientX: number, clientY: number) => boolean>(() => false)
  placeArmRef.current = placeArm
  /** A card press at a clear must not also hit Continue. */
  const clearCardAt = useRef(0)
  const newLampStop = useRef<(() => void) | null>(null)
  const swallowNewLampClick = useRef(false)
  const swallowWaveTap = useRef(false)
  /** Easy 3-2-1. The live clock stays at 0 until this time. Hard leaves it at 0. */
  const countUntilRef = useRef(0)
  const countTimersRef = useRef<number[]>([])
  const [countDigit, setCountDigit] = useState<3 | 2 | 1 | null>(null)
  const [survivedRound, setSurvivedRound] = useState<number | null>(null)
  const [loreMeet, setLoreMeet] = useState<{ id: string; line: string } | null>(null)
  const runTierRef = useRef(runTier)
  runTierRef.current = runTier
  const runPathsRef = useRef(runPaths)
  runPathsRef.current = runPaths
  const waveIndexRef = useRef(waveIndex)
  waveIndexRef.current = waveIndex
  const skillReadyRef = useRef(skillReady)
  skillReadyRef.current = skillReady
  const skillHoldRef = useRef(false)
  const fastOnRef = useRef(false)
  fastOnRef.current = fastOn
  const seenSkill = useRef<Record<KitId, boolean>>({ still: false, mend: false })
  const mendShieldUntilRef = useRef(0)
  const crownHoldUntilRef = useRef(0)
  const crownHoldArmedRef = useRef(false)
  const sparksRef = useRef(runSparks)
  sparksRef.current = runSparks
  const hpMulRef = useRef(1)
  const tuneRef = useRef(nightTune())
  const mapIdRef = useRef<NightMapId>('a2')
  const mazeBeatRef = useRef(recordMazeBeat)
  mazeBeatRef.current = recordMazeBeat
  const recordMapBestRef = useRef(recordMapBest)
  recordMapBestRef.current = recordMapBest
  const mazeBeatListRef = useRef<readonly string[]>([])
  mazeBeatListRef.current = progress.defense.mazeBeat ?? []
  const waveRef = useRef<NightWave | null>(null)
  const featuresRef = useRef<NightFeature[]>([])
  const sparkFracRef = useRef(0)
  const [unlockNote, setUnlockNote] = useState<string | null>(null)
  const [pops, setPops] = useState<{ key: number; x: number; y: number }[]>([])
  const paidTypes = useRef<Set<string>>(new Set())
  const prevSparks = useRef(runSparks)
  const [sparkPop, setSparkPop] = useState(false)
  const burstTimer = useRef(0)
  const stillTimer = useRef(0)
  const mendTimer = useRef(0)
  const shieldTimer = useRef(0)
  const crownHoldTimer = useRef(0)
  const bannerTimer = useRef(0)
  const crownDrainTimer = useRef(0)
  const crownDrainGen = useRef(0)
  const pulseTimer = useRef(0)
  const metRef = useRef<string[]>([...(progress.defense.met ?? [])])
  const markMetRef = useRef(markMet)
  markMetRef.current = markMet
  const [plants, setPlants] = useState<Record<string, string>>(() => {
    if (!easy) return starterPlants(pads, unlocked)
    return initialNightJump(true)?.load.plants ?? {}
  })
  const [ghost, setGhost] = useState<LampPreview | null>(null)
  const [placeToast, setPlaceToast] = useState<string | null>(null)
  const [reachMiss, setReachMiss] = useState<string[]>([])
  const placeToastTimer = useRef(0)
  const reachPulseTimer = useRef(0)
  const lampDragLive = useRef(false)
  const plantsRef = useRef(plants)
  plantsRef.current = plants
  const planted = useMemo(() => Object.keys(plants) as CityPlotId[], [plants])
  const [hearts, setHearts] = useState(DEFEND_HEARTS)
  const [heartDrop, setHeartDrop] = useState<{ at: number; count: number } | null>(null)
  const [crownLive, setCrownLive] = useState<string | null>(null)
  const [crownLoss, setCrownLoss] = useState(false)
  const [heartPop, setHeartPop] = useState(false)
  const [raiders, setRaiders] = useState<Raider[]>([])
  const [downed, setDowned] = useState(0)
  const [flash, setFlash] = useState<CityPlotId[]>([])
  const [shots, setShots] = useState<Shot[]>([])
  const [blasts, setBlasts] = useState<Blast[]>([])
  const [tapJuice, setTapJuice] = useState<EasyTapJuice | null>(null)
  const [combo, setCombo] = useState(0)
  const [shake, setShake] = useState(false)
  const [leakFlash, setLeakFlash] = useState(false)
  const [won, setWon] = useState(false)
  const [firing, setFiring] = useState(false)
  const [firingId, setFiringId] = useState<string | null>(null)
  const comboRef = useRef(0)
  const fxKeySeq = useRef(0)
  const fxRef = useRef({
    shots: [] as (Shot & { until: number })[],
    blasts: [] as (Blast & { until: number })[],
    juice: null as (EasyTapJuice & { until: number }) | null,
    flash: [] as { id: CityPlotId; until: number }[],
    firingUntil: 0,
    firingId: null as string | null,
    firingOn: false,
    shakeUntil: 0,
    shakeOn: false,
    combo: 0,
    downed: 0,
    dirty: false,
  })
  const publishFxRef = useRef<() => void>(() => {})
  publishFxRef.current = () => {
    const fx = fxRef.current
    const nowMs = performance.now()
    if (missLock.current && nowMs >= missUntil.current) {
      missLock.current = null
      fx.dirty = true
    }
    const shotN = fx.shots.length
    const blastN = fx.blasts.length
    const flashN = fx.flash.length
    fx.shots = fx.shots.filter((shot) => shot.until > nowMs)
    fx.blasts = fx.blasts.filter((blast) => blast.until > nowMs)
    fx.flash = fx.flash.filter((item) => item.until > nowMs)
    if (fx.juice && fx.juice.until <= nowMs) {
      fx.juice = null
      fx.dirty = true
    }
    if (fx.shots.length !== shotN || fx.blasts.length !== blastN || fx.flash.length !== flashN) fx.dirty = true
    const shaking = nowMs < fx.shakeUntil
    const firingNow = nowMs < fx.firingUntil
    if (shaking !== fx.shakeOn || firingNow !== fx.firingOn) fx.dirty = true
    if (!fx.dirty) return
    fx.dirty = false
    fx.shakeOn = shaking
    fx.firingOn = firingNow
    const score = tapScoreRef.current
    setTapHits(score.hits)
    setTapMisses(score.misses)
    setTapDamage(score.damage)
    setTapWhy({ ...score.why })
    setTapStray(score.stray)
    setShots(fx.shots.map(({ until: _until, ...shot }) => shot))
    setBlasts(fx.blasts.map(({ until: _until, ...blast }) => blast))
    setFlash(fx.flash.map((item) => item.id))
    setTapJuice(
      fx.juice
        ? {
            key: fx.juice.key,
            combo: fx.juice.combo,
            left: fx.juice.left,
            top: fx.juice.top,
            kind: fx.juice.kind,
            face: fx.juice.face,
            down: fx.juice.down,
            shrug: fx.juice.shrug,
            shrugCue: fx.juice.shrugCue,
          }
        : null,
    )
    setCombo(fx.combo)
    setShake(shaking)
    setFiring(firingNow)
    setFiringId(firingNow ? fx.firingId : null)
    setDowned(fx.downed)
    if (missShown.current !== missLock.current) {
      missShown.current = missLock.current
      setToolLock(missLock.current)
    }
  }
  const { juiceDone, afterJuice } = useJuiceHandoff()
  const saved = useRef(false)
  const afterJuiceRef = useRef(afterJuice)
  const markMissRef = useRef(markMiss)
  afterJuiceRef.current = afterJuice
  markMissRef.current = markMiss

  const live = useRef({
    raiders: [] as Raider[],
    spawned: 0,
    downed: 0,
    hearts: DEFEND_HEARTS,
    planted,
    plants,
    cool: {} as Record<string, number>,
    /** Easy lamp clock, in ms. It advances with `pacedDt`, same as the walkers. */
    clock: 0,
    playing: false,
    spawnNow: false,
    leakGraceUntil: 0,
    heartsLostRound: 0,
    /** Easy boss was turned this round. A leak does not set this. */
    bossDown: false,
    /** This round's showdown crown already took its one Mend hold. */
    crownHeld: false,
    freezeUntil: 0,
    /** Minis still owed before a downed count can clear the round. */
    extras: 0,
    nextId: 100000,
  })
  const autoFireRef = useRef<(now: number, frozen: boolean) => void>(() => {})
  const shotSeq = useRef(0)

  useEffect(() => {
    live.current.planted = planted
    live.current.plants = plants
  }, [planted, plants])

  function towerAbility(id: CityPlotId): WatchAbility {
    const plantedType = plants[id]
    if (plantedType && (isBell(plantedType) || isIncense(plantedType) || isCandle(plantedType) || isCross(plantedType) || unlocked.includes(plantedType))) return plantedType
    return unlocked.includes(ability) ? ability : 'love'
  }

  useEffect(() => {
    const finish = (ev: PointerEvent) => {
      const armed = armedPathBuy.current
      if (!armed) return
      const node = ev.target as Element | null
      const hit = node?.closest?.('.defend-ability, .defend-path-buy, .defend-path-pip')
      // A planted card opens its tree. Releasing on it must not spend the armed step.
      if (hit && !pathSpendControl(hit.className)) {
        armedPathBuy.current = null
        return
      }
      armedPathBuy.current = null
      boostPathRef.current(armed.plotId, armed.path, true)
    }
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
    return () => {
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
    }
  }, [])

  useEffect(() => {
    upgradeAtRef.current = null
    upgradeTapRef.current = { id: 'porch', at: -1e9 }
    setUpgradeAt(null)
    setUpFlash(null)
    setLevelBurst(null)
    setSparkSpend(false)
    setGhost(null)
    setPlantIgniteIds(new Set())
    for (const id of Object.keys(plantIgniteTimers.current)) {
      window.clearTimeout(plantIgniteTimers.current[id as CityPlotId]!)
    }
    plantIgniteTimers.current = {}
    window.clearTimeout(burstTimer.current)
    if (!(phase === 'boost' && clearCheerPending.current)) {
      setClearCheer(false)
      window.clearTimeout(clearCheerTimer.current)
      clearCheerTimer.current = 0
    }
    if (phase !== 'boost') clearCheerPending.current = false
  }, [phase])

  useEffect(() => {
    if (phase !== 'boost' || !easy || !clearCheerPending.current) return
    setClearCheer(true)
    window.clearTimeout(clearCheerTimer.current)
    clearCheerTimer.current = window.setTimeout(() => {
      clearCheerPending.current = false
      setClearCheer(false)
      clearCheerTimer.current = 0
    }, CLEAR_CHEER_MS)
  }, [phase, easy])

  useEffect(() => {
    if (!returnPlot) return
    if (phase !== 'plant' && phase !== 'boost') return
    upgradeAtRef.current = returnPlot
    setUpgradeAt(returnPlot)
    setReturnPlot(null)
  }, [returnPlot, phase])

  useEffect(() => {
    if (runSparks > prevSparks.current) {
      setSparkPop(true)
      const timer = window.setTimeout(() => setSparkPop(false), 700)
      prevSparks.current = runSparks
      return () => window.clearTimeout(timer)
    }
    prevSparks.current = runSparks
  }, [runSparks])

  const nightSearch = typeof window === 'undefined' ? '' : window.location.search
  const nightPlaytest = nightWatchJumpAllowed(nightSearch, nwDebug)
  const tapReadoutOn = easy && nightPlaytest
  const nightSeed = nightWatchSeed(nightSearch)
  const seedPlanRef = useRef(nightSeed == null ? null : nightSeedPlan(nightSeed))
  seedPlanRef.current = nightSeed == null ? null : nightSeedPlan(nightSeed)
  const faceShiftRef = useRef(
    nightSeed == null ? 0 : nightSeedFaceShift(nightSeed, WALKER_FACE_POOL.length),
  )
  faceShiftRef.current = nightSeed == null ? 0 : nightSeedFaceShift(nightSeed, WALKER_FACE_POOL.length)
  useEffect(() => {
    bindNightRoll(nightSeed)
    return () => bindNightRoll(null)
  }, [nightSeed])
  const mapMissing = nightWatchMapMissing(nightSearch, nightPlaytest)
  const mapId = resolveNightMap({
    easy,
    unlocked: progress.defense.farHills === true,
    mazeBeat: progress.defense.mazeBeat,
    saved: progress.defense.nightMap,
    playtest: nightPlaytest,
    query: nightWatchMapQuery(nightSearch, nightPlaytest),
    session: sessionMap,
  })
  const playingMap = playableNightMap(mapId)
  walkPlateRef.current = playingMap?.plate ?? NIGHT_MAP
  mapIdRef.current = mapId
  const camUserZRef = useRef(NW_CAMERA_ZOOM_EASY)
  const [camUserZ, setCamUserZ] = useState(NW_CAMERA_ZOOM_EASY)
  camUserZRef.current = camUserZ
  const camZ = camOn ? camUserZ : NW_CAMERA_ZOOM_EASY
  const camS0 = camWorld(boardBox.w, boardBox.h, 1).s0
  const camPinchRef = useRef<{ dist: number; z: number } | null>(null)
  const camPointersRef = useRef(new Map<number, { x: number; y: number }>())
  const camZoomReturnStart = useRef<{ from: number; at: number } | null>(null)
  const camZoomHoldRef = useRef(false)
  const camPlaytestCueRef = useRef<{ x: number; y: number } | null>(null)
  const camPanRef = useRef<[number, number]>([0, 0])
  const [camPan, setCamPan] = useState<[number, number]>([0, 0])
  const camRaf = useRef(0)
  const camStart = useRef<{ x: number; y: number; id: number; tx: number; ty: number } | null>(null)
  const camPanning = useRef(false)
  const suppressClickUntil = useRef(0)
  const camSeen = useRef<{ node: HTMLElement | null; key: string }>({ node: null, key: '' })
  const camPointerAt = useRef(-Infinity)
  const beginPress = useRef<{ id: number; x: number; y: number } | null>(null)
  const beginClickSeen = useRef(false)
  const beginFiredAt = useRef(-Infinity)
  const arrowPress = useRef<{ id: number; x: number; y: number } | null>(null)
  const arrowClickSeen = useRef(false)
  const arrowFiredAt = useRef(-Infinity)
  const recenterPress = useRef<{ id: number; x: number; y: number } | null>(null)
  const recenterClickSeen = useRef(false)
  const recenterFiredAt = useRef(-Infinity)
  const arrowTargetRef = useRef<{ x: number; y: number } | null>(null)
  const arrowCaptureRef = useRef<{ id: number; node: HTMLButtonElement } | null>(null)
  const hadMapArrowRef = useRef(false)
  const camFirstRef = useRef<{ x: number; y: number } | null>(null)
  const camCuePlateRef = useRef<{ x: number; y: number } | null>(null)
  const lastCuePlateRef = useRef<{ x: number; y: number } | null>(null)
  const lastWaveCueSnapRef = useRef<{
    x: number
    y: number
    gait?: Raider['gait']
    boss?: boolean
    turned?: string | boolean
  } | null>(null)
  const camLastTouchAt = useRef(-Infinity)
  const camPointerDown = useRef(0)
  const [camDims, setCamDims] = useState<{ W: number; H: number; top: number } | null>(null)

  function stampCamTouch() {
    camLastTouchAt.current = performance.now()
  }

  function camFollowPaused() {
    if (camPointerDown.current > 0) return true
    return performance.now() - camLastTouchAt.current < NW_CAM_TOUCH_HOLD_MS
  }

  function releaseArrowPointerCapture() {
    const cap = arrowCaptureRef.current
    if (cap) {
      try {
        if (cap.node.hasPointerCapture(cap.id)) cap.node.releasePointerCapture(cap.id)
      } catch {
        /* The pointer is already gone. */
      }
      arrowCaptureRef.current = null
    }
  }

  /** Clears the pointer-down count and touch hold so auto-follow can run again. */
  function resetCamTouchFollowGate() {
    camPointerDown.current = 0
    camLastTouchAt.current = -Infinity
  }

  /** Cancel, lost capture, window pointer-up, or the arrow hiding mid-press. */
  function abortArrowPointer() {
    arrowPress.current = null
    releaseArrowPointerCapture()
    resetCamTouchFollowGate()
  }

  function finishArrowPointer() {
    arrowPress.current = null
    releaseArrowPointerCapture()
    camPointerDown.current = Math.max(0, camPointerDown.current - 1)
  }

  /** Wave start: clear stuck pointer/pan state without opening auto-follow (B1 abort still clears the full gate). */
  function resetCamWavePointerState() {
    arrowPress.current = null
    releaseArrowPointerCapture()
    camPointerDown.current = 0
    camPanning.current = false
    camStart.current = null
  }

  function camFrame() {
    const node = camRef.current
    if (!node) return null
    const W = node.clientWidth
    const H = node.clientHeight
    if (W < 1 || H < 1) return null
    const box = node.getBoundingClientRect()
    return { W, H, left: box.left, top: box.top, world: camWorld(W, H, camZ), insets: camFrameInsets(box.top) }
  }

  function camWrite() {
    const node = panRef.current
    if (node) node.style.transform = camTransform(camPanRef.current[0], camPanRef.current[1])
    if (easy) {
      keepHeavenClear()
      keepSeatRingInView()
    }
  }

  /** Drags write in rAF. Keys, Recenter and focus commit at once so the card follows. */
  function camApply(tx: number, ty: number, commit: boolean) {
    const f = camFrame()
    if (!f) return
    const [cx, cy] = camClamp(tx, ty, f.W, f.H, f.world)
    camPanRef.current = [cx, cy]
    if (commit) {
      window.cancelAnimationFrame(camRaf.current)
      camRaf.current = 0
      camWrite()
      setCamPan((prev) => (prev[0] === cx && prev[1] === cy ? prev : [cx, cy]))
    } else if (!camRaf.current) {
      camRaf.current = window.requestAnimationFrame(() => {
        camRaf.current = 0
        camWrite()
      })
    }
  }

  function recenter() {
    const f = camFrame()
    if (!f) return
    stampCamTouch()
    camUserZRef.current = NW_CAMERA_ZOOM_EASY
    setCamUserZ(NW_CAMERA_ZOOM_EASY)
    const [tx, ty] = camRestPan(f.W, f.H, f.world.s0, NW_CAMERA_ZOOM_EASY, f.insets)
    camApply(tx, ty, true)
  }

  /** One Recenter per tap: the click and the pointer-up fallback never both fire. */
  function pressRecenter() {
    const stamp = performance.now()
    if (stamp - recenterFiredAt.current < 800) return
    recenterFiredAt.current = stamp
    recenter()
  }

  function recenterDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary) return
    recenterClickSeen.current = false
    recenterPress.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
  }

  /** Same pointer-up fallback as Begin: a tap still recenters when the browser skips click. */
  function recenterUp(event: ReactPointerEvent<HTMLButtonElement>) {
    const press = recenterPress.current
    recenterPress.current = null
    if (!press || press.id !== event.pointerId) return
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) >= NW_TAP_SLOP) return
    const button = event.currentTarget
    const box = button.getBoundingClientRect()
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) return
    window.setTimeout(() => {
      if (recenterClickSeen.current || !button.isConnected) return
      pressRecenter()
    }, 120)
  }

  useLayoutEffect(() => {
    const node = camRef.current
    if (!camOn || !node) {
      camSeen.current = { node: null, key: '' }
      return
    }
    camWrite()
    const dims = camFrame()
    if (dims) {
      setCamDims((prev) => (prev && prev.W === dims.W && prev.H === dims.H && prev.top === dims.top ? prev : { W: dims.W, H: dims.H, top: dims.top }))
    }
    if (!(boardBox.w > 0)) return
    const key = `${mapId}:${boardBox.w}x${boardBox.h}`
    if (camSeen.current.node === node && camSeen.current.key === key) return
    camSeen.current = { node, key }
    recenter()
  })

  useEffect(() => () => window.cancelAnimationFrame(camRaf.current), [])

  // #818 C: the first-seat ring can move to another seat on any render, so recheck its edge slide after each one.
  useLayoutEffect(() => {
    if (easy) keepSeatRingInView()
  })

  // #818: a fast drag that the clamp eats is still a native fling to the browser, and the next tap's click is dropped.
  // Consume touchmove once our pan is live (past NW_TAP_SLOP). Taps and lamp drags never set camPanning.
  useEffect(() => {
    const node = camRef.current
    if (!camOn || !node) return
    const stop = (event: TouchEvent) => {
      if (camPanning.current && event.cancelable) event.preventDefault()
    }
    node.addEventListener('touchmove', stop, { passive: false })
    return () => node.removeEventListener('touchmove', stop)
  }, [camOn])

  useEffect(() => {
    if (!camOn) return
    const onWindowPointerEnd = (event: PointerEvent) => {
      const press = arrowPress.current
      if (!press || event.pointerId !== press.id) return
      abortArrowPointer()
    }
    window.addEventListener('pointerup', onWindowPointerEnd)
    window.addEventListener('pointercancel', onWindowPointerEnd)
    return () => {
      window.removeEventListener('pointerup', onWindowPointerEnd)
      window.removeEventListener('pointercancel', onWindowPointerEnd)
    }
  }, [camOn])

  useEffect(() => {
    if (!camOn || phase !== 'wave' || won) return
    let frame = 0
    const followCue = () => {
      const point = camCuePlateRef.current
      if (
        point &&
        !camPanning.current &&
        !camFollowPaused() &&
        camUserZRef.current > NW_CAMERA_ZOOM_EASY + 1e-3
      ) {
        const f = camFrame()
        if (f) {
          const view = {
            W: f.W,
            H: f.H,
            s0: f.world.s0,
            z: camUserZRef.current,
            tx: camPanRef.current[0],
            ty: camPanRef.current[1],
          }
          if (camMarkerShare(point, NW_CUE_FACE_R, view, f.insets) + 1e-6 < NW_CUE_MIN_SHARE) {
            const [tx, ty] = focusPan(point, f.W, f.H, f.world.s0, camUserZRef.current, f.insets)
            const [cx, cy] = camPanRef.current
            const dx = tx - cx
            const dy = ty - cy
            const dist = Math.hypot(dx, dy)
            const alpha =
              dist > 1e-3 ? Math.min(NW_CAM_FOLLOW_EASE, NW_CAM_FOLLOW_MAX_STEP_PX / dist) : 0
            camApply(cx + dx * alpha, cy + dy * alpha, false)
          }
        }
      }
      frame = window.requestAnimationFrame(followCue)
    }
    frame = window.requestAnimationFrame(followCue)
    return () => window.cancelAnimationFrame(frame)
  }, [camOn, phase, won, mapId, boardBox.w, boardBox.h, camUserZ])

  useEffect(() => {
    if (!camOn) return
    let frame = 0
    const easeZoomHome = () => {
      const now = performance.now()
      const idle = now - camLastTouchAt.current >= NW_CAM_TOUCH_HOLD_MS
      if (!idle || camPointerDown.current > 0 || camZoomHoldRef.current) {
        camZoomReturnStart.current = null
      } else if (camUserZRef.current > NW_CAMERA_ZOOM_EASY + 1e-4) {
        if (!camZoomReturnStart.current) {
          camZoomReturnStart.current = { from: camUserZRef.current, at: now }
        }
        const elapsed = now - camZoomReturnStart.current.at
        const t = Math.min(1, elapsed / NW_CAM_ZOOM_RETURN_MS)
        const eased =
          camZoomReturnStart.current.from + (NW_CAMERA_ZOOM_EASY - camZoomReturnStart.current.from) * t
        const next = nwCamUserZoom(eased, mapId)
        if (Math.abs(next - camUserZRef.current) > 1e-5) {
          camUserZRef.current = next
          setCamUserZ(next)
        }
        if (t >= 1) camZoomReturnStart.current = null
      } else {
        camZoomReturnStart.current = null
      }
      if (idle && camPointerDown.current < 1 && camUserZRef.current <= NW_CAMERA_ZOOM_EASY + 1e-3) {
        const f = camFrame()
        if (f) {
          const [rx, ry] = camRestPan(f.W, f.H, f.world.s0, NW_CAMERA_ZOOM_EASY, f.insets)
          const [cx, cy] = camPanRef.current
          const rdx = rx - cx
          const rdy = ry - cy
          const rdist = Math.hypot(rdx, rdy)
          if (rdist > 0.6) {
            const alpha = Math.min(0.12, NW_CAM_FOLLOW_MAX_STEP_PX / rdist)
            camApply(cx + rdx * alpha, cy + rdy * alpha, false)
          }
        }
      }
      frame = window.requestAnimationFrame(easeZoomHome)
    }
    frame = window.requestAnimationFrame(easeZoomHome)
    return () => window.cancelAnimationFrame(frame)
  }, [camOn, mapId, boardBox.w, boardBox.h])

  useEffect(() => {
    if (!camOn || phase !== 'plant') return
    if (camUserZRef.current <= NW_CAMERA_ZOOM_EASY + 1e-3) return
    camUserZRef.current = NW_CAMERA_ZOOM_EASY
    setCamUserZ(NW_CAMERA_ZOOM_EASY)
    const f = camFrame()
    if (f) {
      const [tx, ty] = camRestPan(f.W, f.H, f.world.s0, NW_CAMERA_ZOOM_EASY, f.insets)
      camApply(tx, ty, true)
    }
  }, [camOn, phase, mapId, boardBox.w, boardBox.h, waveIndex])

  useEffect(() => {
    const node = camRef.current
    if (!camOn || !node) return
    const pinchDist = () => {
      const pts = [...camPointersRef.current.values()]
      if (pts.length < 2) return 0
      return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
    }
    const onPinchDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      camPointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
      if (camPointersRef.current.size === 2) {
        stampCamTouch()
        camPinchRef.current = { dist: pinchDist(), z: camUserZRef.current }
      }
    }
    const onPinchMove = (event: PointerEvent) => {
      const prev = camPointersRef.current.get(event.pointerId)
      if (!prev) return
      camPointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
      const start = camPinchRef.current
      if (!start || camPointersRef.current.size < 2) return
      const dist = pinchDist()
      if (!(dist > 1 && start.dist > 1)) return
      stampCamTouch()
      const next = nwCamUserZoom((start.z * dist) / start.dist, mapId)
      camUserZRef.current = next
      setCamUserZ(next)
    }
    const onPinchUp = (event: PointerEvent) => {
      camPointersRef.current.delete(event.pointerId)
      if (camPointersRef.current.size < 2) camPinchRef.current = null
    }
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return
      event.preventDefault()
      stampCamTouch()
      const factor = Math.exp(-event.deltaY * 0.002)
      const next = nwCamUserZoom(camUserZRef.current * factor, mapId)
      camUserZRef.current = next
      setCamUserZ(next)
    }
    node.addEventListener('pointerdown', onPinchDown)
    node.addEventListener('pointermove', onPinchMove)
    node.addEventListener('pointerup', onPinchUp)
    node.addEventListener('pointercancel', onPinchUp)
    node.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      node.removeEventListener('pointerdown', onPinchDown)
      node.removeEventListener('pointermove', onPinchMove)
      node.removeEventListener('pointerup', onPinchUp)
      node.removeEventListener('pointercancel', onPinchUp)
      node.removeEventListener('wheel', onWheel)
    }
  }, [camOn, mapId])

  useEffect(() => {
    if (!nightPlaytest || !camOn) return
    const onPlaytestZoom = (event: Event) => {
      const detail = (event as CustomEvent<{
        z?: number
        touchAgo?: number
        tx?: number
        ty?: number
        holdZoom?: boolean
        cue?: { x: number; y: number }
      }>).detail
      if (!detail) return
      if (typeof detail.holdZoom === 'boolean') camZoomHoldRef.current = detail.holdZoom
      if (detail.cue && typeof detail.cue.x === 'number' && typeof detail.cue.y === 'number') {
        camPlaytestCueRef.current = { x: detail.cue.x, y: detail.cue.y }
        camCuePlateRef.current = camPlaytestCueRef.current
      }
      if (typeof detail.touchAgo === 'number') {
        camLastTouchAt.current = performance.now() - detail.touchAgo
        camZoomReturnStart.current = null
      }
      if (typeof detail.z === 'number') {
        const next = nwCamUserZoom(detail.z, mapId)
        camUserZRef.current = next
        setCamUserZ(next)
        if (typeof detail.touchAgo !== 'number') stampCamTouch()
      }
      if (typeof detail.tx === 'number' && typeof detail.ty === 'number') {
        camApply(detail.tx, detail.ty, true)
      }
    }
    window.addEventListener('silver-city-nw-cam-user', onPlaytestZoom)
    return () => window.removeEventListener('silver-city-nw-cam-user', onPlaytestZoom)
  }, [nightPlaytest, camOn, mapId])

  const CAM_CHROME = '.nw-hud,.nw-rail,.nw-docks,.nw-balloon-slot,.nw-map-overlay,.defend-tower-card,.nw-cam-recenter,.nw-seat-arrow,.nw-pace'

  function camDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return
    if (!camOn && !easy) return
    if (camOn) {
      stampCamTouch()
      camPointerAt.current = performance.now()
    }
    suppressClickUntil.current = 0
    camPanning.current = false
    camStart.current = null
    const target = event.target as Element | null
    if (lampDragLive.current || target?.closest?.(CAM_CHROME)) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    camStart.current = {
      x: event.clientX,
      y: event.clientY,
      id: event.pointerId,
      tx: camPanRef.current[0],
      ty: camPanRef.current[1],
    }
    if (camOn) camPointerDown.current += 1
  }

  function camMove(event: ReactPointerEvent<HTMLDivElement>) {
    const start = camStart.current
    if (!start || event.pointerId !== start.id) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (!camOn) {
      if (!easy) return
      if (!camPanning.current) {
        if (Math.hypot(dx, dy) < NW_TAP_SLOP) return
        camPanning.current = true
        closeUpgrade(true)
        setGhost(null)
      }
      return
    }
    if (!camPanning.current) {
      if (Math.hypot(dx, dy) < NW_TAP_SLOP) return
      camPanning.current = true
      try {
        camRef.current?.setPointerCapture(start.id)
      } catch {
        /* A pan that cannot capture still follows the pointer over the map. */
      }
      closeUpgrade(true)
      setGhost(null)
    }
    camApply(start.tx + dx, start.ty + dy, false)
  }

  function camUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (!camOn) {
      if (!easy) return
      const startOff = camStart.current
      if (!startOff || event.pointerId !== startOff.id) return
      if (camPanning.current) {
        suppressClickUntil.current = performance.now() + 400
        event.stopPropagation()
        camPanning.current = false
      }
      camStart.current = null
      return
    }
    stampCamTouch()
    const start = camStart.current
    if (!start || event.pointerId !== start.id) return
    camPointerDown.current = Math.max(0, camPointerDown.current - 1)
    camStart.current = null
    try {
      if (camRef.current?.hasPointerCapture(event.pointerId)) camRef.current.releasePointerCapture(event.pointerId)
    } catch {
      /* The pointer is already gone. */
    }
    if (!camPanning.current) return
    suppressClickUntil.current = performance.now() + 400
    event.stopPropagation()
    camApply(camPanRef.current[0], camPanRef.current[1], true)
    camPanning.current = false
    keepReadoutClear()
  }

  function camEatClick(event: ReactMouseEvent<HTMLDivElement>) {
    if ((!camOn && !easy) || performance.now() >= suppressClickUntil.current) return
    suppressClickUntil.current = 0
    event.stopPropagation()
    event.preventDefault()
  }

  function camKey(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (!camOn || event.target !== event.currentTarget) return
    const step = event.shiftKey ? 120 : 40
    const [tx, ty] = camPanRef.current
    if (event.key === 'ArrowLeft') camApply(tx + step, ty, true)
    else if (event.key === 'ArrowRight') camApply(tx - step, ty, true)
    else if (event.key === 'ArrowUp') camApply(tx, ty + step, true)
    else if (event.key === 'ArrowDown') camApply(tx, ty - step, true)
    else if (event.key === 'Home') recenter()
    else return
    event.preventDefault()
  }

  function camScroll(event: { currentTarget: HTMLElement }) {
    event.currentTarget.scrollLeft = 0
    event.currentTarget.scrollTop = 0
  }

  /** One Begin press. The click and the pointerup fallback both come here, and one press starts the night once. */
  function focusPlatePoint(point: { x: number; y: number }) {
    const f = camFrame()
    if (!f) return
    const [tx, ty] = focusPan(point, f.W, f.H, f.world.s0, camZ, f.insets)
    camApply(tx, ty, true)
  }

  function pressSeatArrow() {
    const stamp = performance.now()
    if (stamp - arrowFiredAt.current < 800) return
    const target = arrowTargetRef.current
    if (!target) return
    arrowFiredAt.current = stamp
    focusPlatePoint(target)
  }

  function arrowDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary) return
    stampCamTouch()
    camPointerDown.current += 1
    arrowClickSeen.current = false
    arrowPress.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
      arrowCaptureRef.current = { id: event.pointerId, node: event.currentTarget }
    } catch {
      /* A tap still works when capture is unavailable. */
    }
  }

  /** Same pointer-up fallback as Begin: a tap still recenters when the browser skips click. */
  function arrowUp(event: ReactPointerEvent<HTMLButtonElement>) {
    const press = arrowPress.current
    stampCamTouch()
    if (!press || press.id !== event.pointerId) {
      abortArrowPointer()
      return
    }
    finishArrowPointer()
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) >= NW_TAP_SLOP) return
    const button = event.currentTarget
    const box = button.getBoundingClientRect()
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) return
    window.setTimeout(() => {
      if (arrowClickSeen.current || !button.isConnected) return
      pressSeatArrow()
    }, 120)
  }

  function pressBegin(className: string) {
    const stamp = performance.now()
    if (stamp - beginFiredAt.current < 800) return
    if (easy && awaitingLamp && phase === 'plant' && !arming) {
      beginFiredAt.current = stamp
      setPlantPulse(true)
      window.clearTimeout(plantPulseTimer.current)
      plantPulseTimer.current = window.setTimeout(() => setPlantPulse(false), 900)
      return
    }
    if (!startsNextRound(roundStartKind(className))) return
    if (awaitingLamp || phase !== 'plant') return
    if (roundChangeBlocked()) return
    if (easy) {
      const missed = plantedLampsTooFar(plantsRef.current, progress, runTier, (id) => placeBonus(id))
      if (missed.length) {
        beginFiredAt.current = stamp
        warnDeadLamps(missed)
        return
      }
    }
    beginFiredAt.current = stamp
    setGhost(null)
    startWave()
  }

  function beginDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary) return
    beginClickSeen.current = false
    beginPress.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
  }

  /** A press that began and ended on Begin within the tap slop is a tap. If the browser sends no click, the tap still counts. */
  function beginUp(event: ReactPointerEvent<HTMLButtonElement>) {
    const press = beginPress.current
    beginPress.current = null
    if (!press || press.id !== event.pointerId) return
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) >= NW_TAP_SLOP) return
    const button = event.currentTarget
    const box = button.getBoundingClientRect()
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) return
    window.setTimeout(() => {
      if (beginClickSeen.current || !button.isConnected) return
      pressBegin(button.className)
    }, 120)
  }

  function camFocus(event: ReactFocusEvent<HTMLDivElement>) {
    if (!camOn) return
    camScroll(event)
    const target = event.target as Element
    if (!target.matches?.('.defend-clear-lamp, .defend-walker-tap')) return
    // A finger or mouse that lands on a lamp focuses it. Only a key focus pans, or the tap would miss.
    if (performance.now() - camPointerAt.current < 500 && !target.matches(':focus-visible')) return
    const f = camFrame()
    if (!f) return
    const r = target.getBoundingClientRect()
    const inBand = r.top - f.top <= f.insets.rightBand[1] && r.bottom - f.top >= f.insets.rightBand[0]
    const clear =
      r.left >= f.left &&
      r.right <= f.left + f.W - (inBand ? f.insets.right : 0) &&
      r.top >= f.top + f.insets.top &&
      r.bottom <= f.top + f.H - f.insets.bottom
    if (clear) return
    const at = camToPlate(
      r.left + r.width / 2,
      r.top + r.height / 2,
      f,
      camPanRef.current[0],
      camPanRef.current[1],
      f.world.s0,
      camZ,
    )
    const [tx, ty] = focusPan(at, f.W, f.H, f.world.s0, camZ, f.insets)
    camApply(tx, ty, true)
  }
  tuneRef.current = nightTune(playingMap?.rules)
  hpMulRef.current = playingMap?.hpMul ?? 1
  waveRef.current = playingMap?.wave ?? null
  featuresRef.current = playingMap?.mapFeatures ?? []
  const candleOpen = candleUnlocked(easy, waveIndex, playingMap != null, phase)
  const bellOpen = bellUnlocked(easy, waveIndex, phase)
  const incenseOpen = incenseUnlocked(easy, waveIndex, phase)
  const crossOpen = crossUnlocked(easy, waveIndex, phase)

  useEffect(() => {
    if (!candleOpen || seenCandle.current) return
    seenCandle.current = true
    setCandleNote(true)
    const timer = window.setTimeout(() => setCandleNote(false), 2800)
    return () => window.clearTimeout(timer)
  }, [candleOpen])

  const [roadD, setRoadD] = useState(activeNightRoadD)
  useLayoutEffect(() => {
    applyNightMap(mapId)
    setRoadD(activeNightRoadD())
    setGhost(null)
    return () => {
      applyNightMap('a2')
    }
  }, [mapId])

  useEffect(() => {
    const sync = () => setNwDebug(readNightWatchDebug())
    window.addEventListener('silver-city-nw-debug', sync)
    return () => window.removeEventListener('silver-city-nw-debug', sync)
  }, [])

  useEffect(() => {
    const search = typeof window === 'undefined' ? '' : window.location.search
    if (!easy || !nightWatchDebugPanel(search, nwDebug)) {
      setDebugPaused(false)
      return
    }
    if (phase === 'wave' && nightWatchDebugHolds(search, nwDebug)) setDebugPaused(true)
  }, [phase, waveIndex, nwDebug, easy])

  useEffect(() => {
    if (!(easy && phase === 'plant')) return
    const onDown = (event: PointerEvent) => {
      const target = event.target as Element | null
      if (!target?.closest) return
      if (target.closest('.defend-go, .defend-ability, .defend-new-lamp, .nw-cam-recenter, .nw-seat-arrow')) return
      if (!target.closest('.nw-docks')) return
      if (!plantOpenGroundRef.current(event.clientX, event.clientY)) return
      event.preventDefault()
      event.stopPropagation()
      const swallow = (follow: Event) => {
        follow.preventDefault()
        follow.stopPropagation()
      }
      window.addEventListener('pointerup', swallow, true)
      window.addEventListener('click', swallow, true)
      window.setTimeout(() => {
        window.removeEventListener('pointerup', swallow, true)
        window.removeEventListener('click', swallow, true)
      }, 400)
    }
    window.addEventListener('pointerdown', onDown, true)
    return () => window.removeEventListener('pointerdown', onDown, true)
  }, [easy, phase])

  useEffect(() => {
    if (phase !== 'wave' && phase !== 'boost') return
    setSkillNow(performance.now())
    const timer = window.setInterval(() => setSkillNow(performance.now()), 200)
    return () => window.clearInterval(timer)
  }, [phase])

  useEffect(() => {
    if (!juiceDone || saved.current || !brief) return
    saved.current = true
    recordNight(today, easy && mapId === 'a2')
  }, [juiceDone, brief, recordNight, today, easy, mapId])

  const roundJumpOnce = useRef(false)
  useEffect(() => {
    if (!easy || roundJumpOnce.current) return
    if (readNightReturn()) return
    const jump = readNightWatchRoundJump(nightLength(true))
    if (jump == null) return
    roundJumpOnce.current = true
    const bank = easyJumpSparkBank(jump)
    const planted = easyJumpLoad(jump)
    sparksRef.current = bank
    setRunSparks(bank)
    setWaveIndex(jump)
    const shown = capJumpPlants(planted, nightWatchLampCap(window.location.search))
    runPathsRef.current = shown.paths
    setRunPaths(shown.paths)
    plantsRef.current = shown.plants
    setPlants(shown.plants)
    if (Object.keys(shown.plants).length > 0) plantIgniteRunDone.current = true
  }, [easy])

  useEffect(() => {
    if (easy && Object.keys(plantsRef.current).length > 0) plantIgniteRunDone.current = true
  }, [easy])

  useEffect(
    () => () => {
      for (const id of Object.keys(plantIgniteTimers.current)) {
        window.clearTimeout(plantIgniteTimers.current[id as CityPlotId]!)
      }
      window.clearTimeout(clearCheerTimer.current)
    },
    [],
  )

  useEffect(() => {
    const saved = progress.defense.met ?? []
    for (const id of saved) {
      if (!metRef.current.includes(id)) metRef.current = [...metRef.current, id]
    }
  }, [progress.defense.met])

  useEffect(() => {
    if (phase !== 'wave') {
      skillHoldRef.current = false
      setSkillNote(null)
      return
    }
    const wave = waveIndexRef.current
    tapScoreRef.current = freshEasyTapScore()
    setTapHits(0)
    setTapMisses(0)
    setTapDamage(0)
    setTapWhy(freshEasyTapScore().why)
    setTapStray(0)
    leadIdRef.current = null
    leadChangedAt.current = 0
    window.clearTimeout(cueNudgeTimer.current)
    setCueNudge(false)
    lampHurtRef.current = 0
    if (nightPlaytest) hudRef.current?.setAttribute('data-lamp-damage', '0')
    const intro = skillUnlockOnWave(wave)
    if (intro === 'still') {
      seenSkill.current.still = true
    } else if (intro && !seenSkill.current[intro]) {
      seenSkill.current[intro] = true
      setSkillNote(intro)
      setPulseId(intro)
      window.clearTimeout(pulseTimer.current)
      pulseTimer.current = window.setTimeout(() => {
        setPulseId((current) => (current === intro ? null : current))
      }, 2600)
    }
    const tune = waveCombat(wave, easy)
    const spec = easy ? waveRef.current : null
    const shaped = spec
      ? waveRound(roundForTune(easyRound(wave), wave, tuneRef.current), wave, spec)
      : null
    const liveTune =
      spec && shaped
        ? {
            ...tune,
            size: shaped.count + (easyBossRound(wave) ? 1 : 0),
            spawnScale: tune.spawnScale * spec.spawnMul,
          }
        : tune
    const cleared = progress.defense.cleared
    live.current.playing = true
    live.current.raiders = []
    live.current.spawned = 0
    live.current.downed = 0
    live.current.extras = 0
    live.current.nextId = 100000
    sparkFracRef.current = 0
    live.current.bossDown = false
    // Easy keeps hearts across rounds. A new night (round 1) fills them again.
    if (!easy || waveIndexRef.current === 0) {
      live.current.hearts = DEFEND_HEARTS
      setHearts(DEFEND_HEARTS)
      setHeartDrop(null)
    }
    live.current.cool = {}
    live.current.clock = 0
    live.current.spawnNow = false
    live.current.leakGraceUntil = 0
    live.current.heartsLostRound = 0
    live.current.crownHeld = false
    live.current.freezeUntil = 0
    mendShieldUntilRef.current = 0
    crownHoldUntilRef.current = 0
    crownHoldArmedRef.current = false
    window.clearTimeout(crownHoldTimer.current)
    setCrownHold(false)
    crownDrainGen.current += 1
    window.clearTimeout(crownDrainTimer.current)
    setCrownLive(null)
    setCrownLoss(false)
    window.clearTimeout(shieldTimer.current)
    setMendShield(false)
    setToolLock(null)
    walkInRef.current?.reset()
    setRaiders([])
    setDowned(0)
    let last = performance.now()
    let spawnAt = 0
    let seedCarry = 0
    let frame = 0

    const tick = (now: number) => {
      if (!live.current.playing) return
      // Easy count holds the clock. The first step after 1 is still t = 0.
      if (countUntilRef.current > now) {
        last = now
        frame = requestAnimationFrame(tick)
        return
      }
      if (skillHoldRef.current) {
        last = now
        frame = requestAnimationFrame(tick)
        return
      }
      const wallDt = Math.max(0, (now - last) / 1000)
      const pace = easy
        ? paceScale(paceUnlocked(waveIndexRef.current), fastOnRef.current)
        : 1
      // 3× is three steps of the 1× clock, so a clump of leaks is not one cheaper heart.
      const gameDt = pacedDt(wallDt, pace)
      const slices = pace === NIGHT_PACE_FAST ? NIGHT_PACE_FAST : 1
      const seedPlan = seedPlanRef.current
      let seededSteps = slices
      if (seedPlan) {
        const stepped = nightSeedSteps(seedCarry, gameDt)
        seedCarry = stepped.carry
        seededSteps = stepped.steps
      }
      last = now
      if (seedPlan && seededSteps < 1) {
        frame = requestAnimationFrame(tick)
        return
      }
      const dt = gameDt / slices
      const clockDt = seedPlan ? NIGHT_SEED_STEP : dt
      const frozen = nightWatchDebugFrozen(
        easy,
        debugPanelRef.current,
        debugPausedRef.current,
        now,
        live.current.freezeUntil,
      )
      for (let slice = 0; slice < (seedPlan ? seededSteps : slices); slice += 1) {
      if (!frozen) {
        spawnAt += dt
        if (easy) live.current.clock += dt * 1000
        // A playtest seed spends fixed steps. These two lines stay the unseeded clock.
        if (seedPlan) {
          spawnAt += clockDt - dt
          if (easy) live.current.clock += (clockDt - dt) * 1000
        }
      }
      const next = live.current.raiders.map((item) => {
        if (item.turned) {
          const tier = combatTier(item.turned, runTierRef.current)
          return { ...item, heavenT: (item.heavenT ?? 0) + nightEnemies.heavenSpeed(tier, easy) * (seedPlan ? clockDt : dt) }
        }
        const gaitPace = item.boss ? easyBossPace(waveIndexRef.current) : walkerPace(easy ? item.gait : undefined)
        const paceMul = item.paceScale ?? 1
        let step = nightEnemies.speed(easy) * tune.speedScale * gaitPace * paceMul * (seedPlan ? clockDt : dt)
        let fog = item.fog
        let mapPace = 1
        if (easy && featuresRef.current.length > 0) {
          const zone = walkerZone(item.t, item.pathId, featuresRef.current)
          mapPace = zone.speed
          fog = zone.fog
        }
        // Round 7 and later. Rounds 1–6 do not read the bell.
        // One multiply for this slice. A second bell does not stack, and the
        // next frame starts from the new t, so the slow does not compound.
        let bellPace = 1
        if (easy && waveIndexRef.current >= 6) {
          bellPace = bellPaceFor(plantsRef.current, runPathsRef.current, nightEnemies.at(item))
        }
        step *= walkerSlowPace(mapPace, bellPace)
        if (easy && item.boss) step *= easyCrownWalkMul(waveIndexRef.current, item.t, true)
        return {
          ...item,
          fog,
          t: unturnedStep(item.t, step, frozen),
        }
      })
      let leaked = 0
      let bossThrough = false
      const walking = next.filter((item) => {
        if (item.turned) {
          if (easy) return false
          if ((item.heavenT ?? 0) >= 1) return false
          return true
        }
        if (item.t < 1) return true
        if (easy && item.boss) bossThrough = true
        else leaked += 1
        return false
      })
      let shielded = false
      if (leaked && now < mendShieldUntilRef.current) {
        shielded = true
        setPowerBanner('Held')
        window.clearTimeout(bannerTimer.current)
        bannerTimer.current = window.setTimeout(() => setPowerBanner(null), 2800)
      }
      if (easy && bossThrough && easyShowdownBoss(waveIndexRef.current)) {
        const boss = next.find((item) => item.boss && !item.turned && item.t >= 1)
        const held = boss
          ? holdShowdownCrown({
              easy: true,
              roundIndex: waveIndexRef.current,
              t: boss.t,
              hp: boss.hp,
              hearts: live.current.hearts,
              shieldUp: now < crownHoldUntilRef.current,
              alreadyHeld: live.current.crownHeld,
            })
          : null
        if (held?.held && boss) {
          live.current.crownHeld = true
          bossThrough = false
          walking.push({ ...boss, t: held.t, hp: held.hp })
          setPowerBanner('Held!')
          window.clearTimeout(bannerTimer.current)
          bannerTimer.current = window.setTimeout(() => {
            setPowerBanner((current) => (current === 'Held!' ? null : current))
          }, 2800)
        }
      }
      let gate
      if (easy && bossThrough) {
        gate = applyBossExitLeak(live.current.hearts)
      } else if (easy) {
        const paced = applyEasyPaceLeaks(
          live.current.hearts,
          leaked,
          live.current.clock,
          live.current.leakGraceUntil,
          live.current.heartsLostRound,
          shielded,
          easyRoundHeartCap(waveIndexRef.current),
        )
        live.current.leakGraceUntil = paced.graceUntil
        live.current.heartsLostRound = paced.lostThisRound
        gate = paced
      } else {
        gate = applyGateLeaks(live.current.hearts, leaked, shielded)
      }
      if (easy && bossThrough && easyShowdownBoss(waveIndexRef.current) && gate.failed) {
        live.current.playing = false
        const from = live.current.hearts
        const steps = crownDrainHearts(from)
        const gen = crownDrainGen.current
        setCrownLive(CROWN_THROUGH_LINE)
        setLeakFlash(true)
        let step = 0
        const drop = () => {
          if (gen !== crownDrainGen.current) return
          const left = steps[step]
          step += 1
          live.current.hearts = left
          setHearts(left)
          setHeartDrop({ at: left, count: 1 })
          window.setTimeout(() => {
            if (gen !== crownDrainGen.current) return
            setHeartDrop((current) => (current && current.at === left ? null : current))
          }, Math.min(400, CROWN_DRAIN_MS))
          if (step >= steps.length) {
            crownDrainTimer.current = window.setTimeout(() => {
              if (gen !== crownDrainGen.current) return
              setLeakFlash(false)
              setHeartDrop(null)
              setCrownLive(null)
              setPowerBanner(null)
              setCrownLoss(true)
              setPhase('lost')
            }, CROWN_DRAIN_MS)
            return
          }
          crownDrainTimer.current = window.setTimeout(drop, CROWN_DRAIN_MS)
        }
        crownDrainTimer.current = window.setTimeout(drop, CROWN_DRAIN_MS)
        return
      }
      if (gate.lostHearts > 0) {
        live.current.hearts = gate.hearts
        setHearts(gate.hearts)
        setHeartDrop({ at: gate.hearts, count: gate.lostHearts })
        comboRef.current = 0
        setCombo(0)
        setLeakFlash(true)
        window.setTimeout(() => setLeakFlash(false), 900)
        const through = bossThrough
          ? 'The boss got through!'
          : gate.lostHearts === 1
            ? 'One got through!'
            : `${gate.lostHearts} got through!`
        setPowerBanner(through)
        window.clearTimeout(bannerTimer.current)
        bannerTimer.current = window.setTimeout(() => setPowerBanner(null), 1600)
        window.setTimeout(() => {
          setHeartDrop((current) => (current && current.at === gate.hearts ? null : current))
        }, 900)
        markMissRef.current(DEFEND_BRIEF_ID)
      }
      const unturnedLive = walking.filter((item) => !item.turned).length
      const spawnRound = shaped ?? roundForTune(easyRound(wave), wave, tuneRef.current)
      const bossWaiting =
        easy && wave > 5 && live.current.spawned === easyBossSpawnId(spawnRound.count, wave)
      if (easy) noteEasyCrowdRound(wave)
      const holdSpawn = easy && nightEnemies.holdSpawn(unturnedLive) && !bossWaiting
      if (
        !frozen &&
        live.current.spawned < liveTune.size &&
        !holdSpawn &&
        (live.current.spawnNow ||
          spawnAt >=
            nightEnemies.spawnEvery(easy) *
              liveTune.spawnScale *
              (seedPlan ? nightSeedSpawnScale(seedPlan.spawnFrac) : 1) ||
          (easy && live.current.spawned === 0))
      ) {
        live.current.spawnNow = false
        spawnAt = 0
        let packLeft = spec?.pack ?? 1
        while (
          packLeft > 0 &&
          live.current.spawned < liveTune.size &&
          (walking.filter((item) => !item.turned).length <
            (spec?.liveCap ?? (easy ? easyCrowdCap(wave) : 3)) ||
            (easy && wave > 5 && live.current.spawned === easyBossSpawnId(spawnRound.count, wave)))
        ) {
        packLeft -= 1
        const id = live.current.spawned
        const cast = nightEnemies.cast(cleared, id, wave, easy)
        const round = spawnRound
        const boss = easy && id === easyBossSpawnId(round.count, wave)
        const gait = easy && !boss ? gaitForSlot(round, id) : undefined
        const hp = boss
          ? easyBossHp(wave)
          : easy
            ? spec
              ? waveWalkerHp(
                  nightEnemies.maxHp(cast.kind, easy),
                  tune.hpBonus + easyLatePush(wave),
                  gait,
                  wave,
                  tuneRef.current,
                  hpMulRef.current,
                  spec,
                )
              : scaledWalkerHp(
                  easyWalkerHp(
                    nightEnemies.maxHp(cast.kind, easy),
                    tune.hpBonus + easyLatePush(wave),
                    gait,
                    wave,
                    tuneRef.current,
                  ),
                  hpMulRef.current,
                )
            : nightEnemies.maxHp(cast.kind, easy) + tune.hpBonus
        if (boss) {
          setPowerBanner('Boss!')
          window.clearTimeout(bannerTimer.current)
          bannerTimer.current = window.setTimeout(() => setPowerBanner(null), 1800)
        }
        if (!metRef.current.includes(cast.id)) {
          metRef.current = [...metRef.current, cast.id]
          markMetRef.current(cast.id)
          const line = `${cast.label}: ${cast.lore}`
          setLoreMeet({ id: cast.id, line })
          window.setTimeout(() => {
            setLoreMeet((current) => (current?.id === cast.id ? null : current))
          }, 2200)
        }
        const face = easy
          ? pickWalkerFace(
              wave,
              id,
              walking.flatMap((item) => (item.face ? [item.face] : [])),
              faceShiftRef.current,
            )
          : undefined
        walking.push({
          id,
          t: easy
            ? easyLiveSpawnT(tune.speedScale * (boss ? BOSS_PACE : walkerPace(gait)))
            : nightEnemies.spawnT(id),
          text: cast.text,
          kind: cast.kind,
          label: cast.label,
          castId: cast.id,
          face,
          hp,
          maxHp: hp,
          gait,
          boss,
          spark: walkerSpark(gait),
          pathId: easy ? walkerRoadId(id) : undefined,
          fog: false,
        })
        live.current.spawned += 1
        }
      }
      live.current.raiders = walking
      const debugHold = easy && debugPanelRef.current && debugPausedRef.current
      autoFireRef.current(now, debugHold)
      const alive = live.current.raiders
      publishFxRef.current()
      setRaiders(alive)
      if (easy) {
        const lead = easyTapTarget(alive, waveIndexRef.current, tuneRef.current.armorFrom)
        const nextId = lead ? lead.id : null
        if (nextId !== leadIdRef.current) {
          leadIdRef.current = nextId
          leadChangedAt.current = now
        }
      }
      if (gate.failed || live.current.hearts <= 0) {
        live.current.playing = false
        setPhase('lost')
        return
      }
      const grantClearHeart = () => {
        const next = easyClearHeart(live.current.hearts)
        if (next === live.current.hearts) {
          setHeartPop(false)
          return
        }
        live.current.hearts = next
        setHearts(next)
        setHeartPop(true)
        window.setTimeout(() => setHeartPop(false), 1200)
      }
      const grantBossSparks = () => {
        if (!easy) {
          setBossBonus(0)
          return
        }
        if (easyBossRound(wave) && !live.current.bossDown) {
          setBossBonus(0)
          return
        }
        const bonus = easyBossClearSparks(wave)
        setBossBonus(bonus)
        if (bonus <= 0) return
        sparksRef.current += bonus
        setRunSparks((count) => count + bonus)
      }
      const grantClearSpark = () => {
        if (!easy) {
          setClearSpark(0)
          return
        }
        const bonus = easyClearSparkBonus(wave)
        setClearSpark(bonus)
        if (bonus <= 0) return
        sparksRef.current += bonus
        setRunSparks((count) => count + bonus)
      }
      const endNight = () => {
        const exit = applyBossExitLeak(live.current.hearts)
        live.current.hearts = exit.hearts
        setHearts(exit.hearts)
        live.current.playing = false
        setPhase('lost')
      }
      const roadClear =
        nightEnemies.isClear(
          easy,
          live.current.downed,
          live.current.spawned,
          alive.length,
          liveTune.size + live.current.extras,
        ) ||
        (easy &&
          live.current.spawned >= liveTune.size &&
          alive.filter((item) => !item.turned).length === 0 &&
          live.current.hearts > 0)
      const fate = liveBossClearPhase({
        easy,
        bossRound: easyBossRound(wave),
        bossDown: live.current.bossDown,
        roadClear,
      })
      if (fate === 'lost') {
        endNight()
        return
      }
      if (fate === 'clear') {
        if (easy) recordMapBestRef.current(mapIdRef.current, wave + 1)
        if (clearOpensNextMap(easy, wave + 1)) {
          const id = mapIdRef.current
          const known = mazeBeatListRef.current.includes(id)
          const opened = nextMap(id)
          mazeBeatRef.current(id)
          if (!known && opened) {
            const line = `New map unlocked: ${NIGHT_MAP_NAME[opened]}!`
            setUnlockNote(line)
            window.setTimeout(() => {
              setUnlockNote((current) => (current === line ? null : current))
            }, 4200)
          }
        }
        if (easy) grantClearHeart()
        grantBossSparks()
        grantClearSpark()
        live.current.playing = false
        setToolLock(null)
        if (easy) clearCheerPending.current = true
        setPhase('boost')
        return
      }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      live.current.playing = false
      crownDrainGen.current += 1
      window.clearTimeout(crownDrainTimer.current)
      cancelAnimationFrame(frame)
    }
  }, [phase, easy, progress.defense.cleared, waveIndex])

  useEffect(() => {
    if (phase === 'wave') return
    window.clearTimeout(stillTimer.current)
    setStillOn(false)
    for (const id of countTimersRef.current) window.clearTimeout(id)
    countTimersRef.current = []
    countUntilRef.current = 0
    setCountDigit(null)
  }, [phase])

  useEffect(() => {
    if (phase === 'plant') setLampPicked(false)
  }, [phase])

  useEffect(() => {
    if (!easy || phase !== 'boost' || won) {
      setSurvivedRound(null)
      return
    }
    setSurvivedRound(waveIndexRef.current + 1)
    const id = window.setTimeout(() => setSurvivedRound(null), SURVIVED_HOLD_MS)
    return () => window.clearTimeout(id)
  }, [easy, phase, won])

  useEffect(() => {
    if (phase === 'boost') return
    setSpendOpen(false)
    setHelpOpen(false)
  }, [phase])

  useEffect(() => () => newLampStop.current?.(), [])

  useEffect(() => () => window.clearTimeout(lampHopTimer.current), [])

  useLayoutEffect(() => {
    const node = camOn ? camRef.current : boardRef.current
    if (!node) return
    const sync = () => {
      // The camera frame is measured by layout size, never by a transformed rect.
      const rect = camOn ? { width: node.clientWidth, height: node.clientHeight } : node.getBoundingClientRect()
      if (rect.width < 1 || rect.height < 1) return
      if (!camOn) {
        setBoardBox({ w: rect.width, h: rect.height })
        return
      }
      setBoardBox((prev) => (prev.w === rect.width && prev.h === rect.height ? prev : { w: rect.width, h: rect.height }))
    }
    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(node)
    return () => observer.disconnect()
  }, [phase, taught, easy, camOn])

  useEffect(() => {
    if (!easy) {
      setMissCue('off')
      return
    }
    if (darkMissLine) {
      setMissCue('in')
      return
    }
    setMissCue((cur) => (cur === 'off' ? 'off' : 'out'))
  }, [easy, darkMissLine])

  useEffect(() => {
    if (missCue !== 'out') return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const id = window.setTimeout(() => setMissCue('off'), reduce ? 0 : 200)
    return () => window.clearTimeout(id)
  }, [missCue])

  useLayoutEffect(() => {
    if (!easy) return
    if (!(tapReadoutOn || missCue !== 'off')) {
      keepReadoutClear()
      return
    }
    let frame = 0
    const sync = () => {
      keepReadoutClear()
      if (missCue !== 'off') placeMissToast()
      frame = window.requestAnimationFrame(sync)
    }
    sync()
    return () => window.cancelAnimationFrame(frame)
  }, [easy, tapReadoutOn, missCue, phase])

  useLayoutEffect(() => {
    if (!easy) return
    const sync = () => keepHeavenClear()
    sync()
    const settle = window.requestAnimationFrame(() => window.requestAnimationFrame(sync))
    const frame = document.querySelector('.defend-frame')
    const railNode = document.querySelector('.nw-rail')
    const observer = typeof ResizeObserver === 'undefined' || !frame ? null : new ResizeObserver(sync)
    if (frame) observer?.observe(frame)
    if (railNode) observer?.observe(railNode)
    window.addEventListener('resize', sync)
    return () => {
      window.cancelAnimationFrame(settle)
      observer?.disconnect()
      window.removeEventListener('resize', sync)
    }
  }, [easy, phase, mapId, camOn])

  function noteSpend(cost: number) {
    setSparkSpent(cost)
    setSparkSpend(true)
    window.clearTimeout(burstTimer.current)
    burstTimer.current = window.setTimeout(() => setSparkSpend(false), LEVEL_BURST_MS)
  }

  function clearPlaceArm() {
    placeArmRef.current = null
    setPlaceArm(null)
    setGhost(null)
  }

  function armPlace(id: WatchAbility) {
    if (!easy || won) return
    const bell = isBell(id)
    const incense = isIncense(id)
    const candle = isCandle(id)
    const cross = isCross(id)
    if (bell) {
      if (phase !== 'wave' && phase !== 'boost' && phase !== 'plant') return
      if (!bellRoom(plantsRef.current)) {
        clearPlaceArm()
        return
      }
    } else if (incense) {
      if (phase !== 'wave' && phase !== 'boost' && phase !== 'plant') return
      if (!incenseRoom(plantsRef.current)) {
        clearPlaceArm()
        return
      }
    } else if (candle) {
      if (phase !== 'wave' && phase !== 'boost' && phase !== 'plant') return
      if (!candleRoom(plantsRef.current)) {
        clearPlaceArm()
        return
      }
    } else if (cross) {
      if (phase !== 'wave' && phase !== 'boost' && phase !== 'plant') return
      if (!crossRoom(plantsRef.current)) {
        clearPlaceArm()
        return
      }
    } else if (phase !== 'wave' && phase !== 'boost') {
      return
    } else if (Object.values(plantsRef.current).includes(id)) {
      clearPlaceArm()
      return
    }
    if (phase === 'boost') clearCardAt.current = performance.now()
    placeArmRef.current = id
    flushSync(() => {
      setSpendOpen(false)
      setHelpOpen(false)
      setLampPicked(true)
      setPlaceArm(id)
      if (!candle && !bell && !incense && !cross) setAbility(id)
      closeUpgrade(true)
    })
  }

  function armBell() {
    if (!easy || won) return
    if (!bellUnlocked(easy, waveIndexRef.current, phase)) return
    if (isBell(placeArmRef.current)) {
      clearPlaceArm()
      return
    }
    if (!bellRoom(plantsRef.current)) {
      flashKit('One bell')
      return
    }
    if (sparksRef.current < BELL_COST) {
      flashKit(`Need ${BELL_COST} sparks`)
      return
    }
    armPlace(BELL_ID)
  }

  function armIncense() {
    if (!easy || won) return
    if (!incenseUnlocked(easy, waveIndexRef.current, phase)) return
    if (isIncense(placeArmRef.current)) {
      clearPlaceArm()
      return
    }
    if (!incenseRoom(plantsRef.current)) {
      flashKit('One incense')
      return
    }
    if (sparksRef.current < INCENSE_COST) {
      flashKit(`Need ${INCENSE_COST} sparks`)
      return
    }
    armPlace(INCENSE_ID)
  }

  function armCross() {
    if (!easy || won) return
    if (!crossUnlocked(easy, waveIndexRef.current, phase)) return
    if (isCross(placeArmRef.current)) {
      clearPlaceArm()
      return
    }
    if (!crossRoom(plantsRef.current)) {
      flashKit('One cross')
      return
    }
    if (sparksRef.current < CROSS_COST) {
      flashKit(`Need ${CROSS_COST} sparks`)
      return
    }
    armPlace(CROSS_ID)
  }

  function armCandle() {
    if (!easy || won) return
    if (!candleUnlocked(easy, waveIndexRef.current, mapIdRef.current !== 'a2', phase)) return
    if (isCandle(placeArmRef.current)) {
      clearPlaceArm()
      return
    }
    if (!candleRoom(plantsRef.current)) {
      flashKit('Six candles')
      return
    }
    if (sparksRef.current < CANDLE_COST) {
      flashKit(`Need ${CANDLE_COST} sparks`)
      return
    }
    armPlace(CANDLE_ID)
  }

  function unplantedLampId(): WatchAbility | null {
    const standing = Object.values(plantsRef.current)
    const open = WATCH_TOOLS.map((tool) => tool.id).filter((id) => !standing.includes(id))
    if (open.length < 1) return null
    return (open.includes(ability) ? ability : open[0]) as WatchAbility
  }

  function armUnplantedLamp() {
    if (!easy || won || phase !== 'boost') return
    clearCardAt.current = performance.now()
    const pick = unplantedLampId()
    if (!pick) {
      flashKit('Every lamp is planted')
      return
    }
    if (sparksRef.current < EASY_LAMP_COST) {
      flashKit(`Need ${EASY_LAMP_COST} sparks`)
      return
    }
    armPlace(pick)
  }

  /** Tap arms a ground plant. A slide drops the lamp where the finger lifts. */
  function trackNewLamp(event: {
    pointerId: number
    pointerType: string
    button: number
    clientX: number
    clientY: number
    stopPropagation: () => void
  }) {
    if (!easy || won || phase !== 'boost') return
    event.stopPropagation()
    clearCardAt.current = performance.now()
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const pick = unplantedLampId()
    if (!pick) {
      flashKit('Every lamp is planted')
      return
    }
    if (sparksRef.current < EASY_LAMP_COST) {
      flashKit(`Need ${EASY_LAMP_COST} sparks`)
      return
    }
    newLampStop.current?.()
    const start = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: false,
    }
    let last = { x: event.clientX, y: event.clientY }
    let done = false
    onCardPress(true)
    const finish = (ev: PointerEvent, drop: boolean) => {
      if (done || ev.pointerId !== start.pointerId) return
      done = true
      newLampStop.current?.()
      newLampStop.current = null
      onCardPress(false)
      clearCardAt.current = performance.now()
      if (!start.moved) {
        flushSync(() => armPlace(pick))
        return
      }
      swallowNewLampClick.current = true
      if (ev.cancelable) ev.preventDefault()
      ev.stopPropagation()
      const point = drop ? last : { x: ev.clientX, y: ev.clientY }
      onLampDrag(drop ? 'drop' : 'cancel', pick, point.x, point.y)
    }
    const move = (ev: PointerEvent) => {
      if (done || ev.pointerId !== start.pointerId) return
      const dx = ev.clientX - start.x
      const dy = ev.clientY - start.y
      if (!start.moved && dx * dx + dy * dy < LAMP_DRAG_START_PX * LAMP_DRAG_START_PX) return
      if (!start.moved) {
        start.moved = true
        flushSync(() => armPlace(pick))
      }
      last = { x: ev.clientX, y: ev.clientY }
      if (ev.cancelable) ev.preventDefault()
      onLampDrag('move', pick, ev.clientX, ev.clientY)
    }
    const up = (ev: PointerEvent) => {
      last = { x: ev.clientX, y: ev.clientY }
      finish(ev, true)
    }
    const cancel = (ev: PointerEvent) => finish(ev, start.moved)
    const opts: AddEventListenerOptions = { capture: true, passive: false }
    window.addEventListener('pointermove', move, opts)
    window.addEventListener('pointerup', up, opts)
    window.addEventListener('pointercancel', cancel, opts)
    newLampStop.current = () => {
      window.removeEventListener('pointermove', move, opts)
      window.removeEventListener('pointerup', up, opts)
      window.removeEventListener('pointercancel', cancel, opts)
    }
  }

  function placeHitsActor(target: EventTarget | null): boolean {
    const node = target as Element | null
    return Boolean(node?.closest?.('.defend-raider, .defend-pad, .defend-tower-card'))
  }

  const PLANT_IGNITE_MS = 900
  /** Same gesture as the plant. Longer than a frame, shorter than a second tap. */
  const PLANT_CARD_ECHO_MS = 80

  function notePlantCardEcho(id: CityPlotId) {
    if (!easy) return
    const at = performance.now()
    plantCardEcho.current = { id, at }
    // The retargeted click is still this turn. A later tap is a new turn.
    window.setTimeout(() => {
      const echo = plantCardEcho.current
      if (echo && echo.id === id && echo.at === at) plantCardEcho.current = null
    }, 0)
  }

  function resetPlantIgniteForRun() {
    plantIgniteRunDone.current = false
    setPlantIgniteIds(new Set())
    for (const id of Object.keys(plantIgniteTimers.current)) {
      window.clearTimeout(plantIgniteTimers.current[id as CityPlotId]!)
    }
    plantIgniteTimers.current = {}
  }

  function flashPlantIgnite(spot: CityPlotId) {
    if (!easy) return
    if (plantIgniteRunDone.current) return
    plantIgniteRunDone.current = true
    setPlantIgniteIds((current) => {
      if (current.has(spot)) return current
      const next = new Set(current)
      next.add(spot)
      return next
    })
    if (plantIgniteTimers.current[spot]) return
    plantIgniteTimers.current[spot] = window.setTimeout(() => {
      setPlantIgniteIds((current) => {
        if (!current.has(spot)) return current
        const next = new Set(current)
        next.delete(spot)
        return next
      })
      delete plantIgniteTimers.current[spot]
    }, PLANT_IGNITE_MS)
  }

  /**
   * Easy only. A type already on the road moves when it is planted again.
   * Hard keeps plantType's own move, with no hop.
   */
  function easyLampMove(
    plantsNow: Record<string, string>,
    using: string,
    spot: string,
  ): { from: { x: number; y: number }; to: { x: number; y: number } } | null {
    if (!easy || !isTowerType(using)) return null
    let fromId = ''
    for (const [id, type] of Object.entries(plantsNow)) {
      if (type !== using) continue
      fromId = id
      break
    }
    if (!fromId || fromId === spot) return null
    return { from: lampAnchor(fromId), to: lampAnchor(spot) }
  }

  function scheduleLampHop(key: number, ability: string, spot: CityPlotId, reduced: boolean) {
    window.clearTimeout(lampHopTimer.current)
    if (reduced) flashPlantIgnite(spot)
    lampHopTimer.current = window.setTimeout(() => {
      setLampHop((cur) => (cur && cur.key === key ? null : cur))
      setEmptyShake((cur) => (cur === ability ? null : cur))
      if (!reduced) flashPlantIgnite(spot)
    }, LAMP_MOVE_HOP_MS + 40)
  }

  /** Free before Begin. After Begin, a new type spends EASY_LAMP_COST. */
  function finishPlace(
    plantsNow: Record<string, string>,
    point: { x: number; y: number },
    using: string,
    hud: boolean,
    paid: boolean,
  ): boolean {
    const bell = isBell(using)
    const incense = isIncense(using)
    const candle = isCandle(using)
    const cross = isCross(using)
    if (paid && bell && !bellRoom(plantsNow)) return false
    if (paid && incense && !incenseRoom(plantsNow)) return false
    if (paid && candle && !candleRoom(plantsNow)) return false
    if (paid && cross && !crossRoom(plantsNow)) return false
    if (paid && !bell && !incense && !candle && !cross && Object.values(plantsNow).includes(using)) return false
    const next = commitLamp(
      plantsNow,
      point,
      using,
      progress,
      runTier,
      hud,
      easy,
      placeBonus(using),
    )
    if (!next.ok) {
      flushSync(() => {
        setGhost(next.preview)
        if (easy) notePlaceRefusal(next.preview)
      })
      return false
    }
    if (paid) {
      const bought = bell
        ? buyExtraLamp(sparksRef.current, BELL_COST)
        : incense
          ? buyExtraLamp(sparksRef.current, INCENSE_COST)
          : candle
            ? buyExtraLamp(sparksRef.current, CANDLE_COST)
            : cross
              ? buyExtraLamp(sparksRef.current, CROSS_COST)
              : buyExtraLamp(sparksRef.current)
      if (!bought.ok) {
        setGhost(null)
        flashKit(`Need ${bought.cost} sparks`)
        return false
      }
      sparksRef.current = bought.sparks
      setRunSparks(bought.sparks)
      noteSpend(bought.cost)
      placeArmRef.current = null
      setPlaceArm(null)
    }
    const move = easyLampMove(plantsNow, using, next.preview.spot)
    const hopKey = move ? performance.now() : 0
    const hopReduced = move ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false
    window.clearTimeout(placeToastTimer.current)
    flushSync(() => {
      setPlants(next.plants)
      setLampPicked(true)
      setPlaceToast(null)
      setReachMiss([])
      setGhost(null)
      if (move) {
        setLampHop({
          key: hopKey,
          from: move.from,
          to: move.to,
          spot: next.preview.spot,
          reduced: hopReduced,
        })
        setEmptyShake(using)
      }
    })
    if (paid) {
      if (bell || incense || candle || cross) paidTypes.current.add(next.preview.spot)
      else paidTypes.current.add(using)
    }
    if (move) scheduleLampHop(hopKey, using, next.preview.spot as CityPlotId, hopReduced)
    else flashPlantIgnite(next.preview.spot as CityPlotId)
    notePlantCardEcho(next.preview.spot as CityPlotId)
    closeUpgrade(true)
    return true
  }

  /** The seat the tint drew, when this fingertip is that ring. */
  function plantPoint(raw: { x: number; y: number }, using: string, hud: boolean): { x: number; y: number } {
    const candle = isCandle(using)
    const special = candle || isBell(using) || isIncense(using) || isCross(using)
    if (special) {
      const snapped = candle
        ? magnetCandlePoint(raw, plantsRef.current, progress, runTier, hud, placeBonus(using))
        : null
      return snapped ?? lampUnderFinger(raw)
    }
    const plantsNow = plantsRef.current
    const extra = placeBonus(using)
    const marks = armedSeatMarks(using, progress, runTier, plantsNow, extra)
    return fingerPlantPoint(raw, marks, (at) =>
      lampPlaceReach(at, using, progress, runTier, plantsNow, hud, easy, extra),
    )
  }

  plantOpenGroundRef.current = (clientX, clientY) => {
    if (phase !== 'plant') return false
    const svg = boardRef.current
    if (!svg) return false
    const point = clientToMap(svg, clientX, clientY)
    if (!point) return false
    const using = unlocked.includes(ability) ? ability : 'love'
    const finger = plantPoint(point, using, false)
    if (lampSpotBlocked(finger, plantsRef.current)) return false
    return finishPlace(plantsRef.current, finger, using, false, false)
  }

  function togglePad(id: CityPlotId) {
    if (phase !== 'plant') return
    if (plants[id]) return
    const using = unlocked.includes(ability) ? ability : 'love'
    const move = easyLampMove(plantsRef.current, using, id)
    const hopKey = move ? performance.now() : 0
    const hopReduced = move ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false
    let plantedNew = false
    flushSync(() => {
      setPlants((current) => {
        if (current[id]) return current
        plantedNew = true
        return plantType(current, id, using)
      })
      if (move) {
        setLampHop({ key: hopKey, from: move.from, to: move.to, spot: id, reduced: hopReduced })
        setEmptyShake(using)
      }
    })
    if (plantedNew) {
      if (move) scheduleLampHop(hopKey, using, id, hopReduced)
      else flashPlantIgnite(id)
      notePlantCardEcho(id)
    } else if (move) {
      setLampHop(null)
      setEmptyShake(null)
    }
    closeUpgrade(true)
  }

  function onPlacePointer(event: {
    type: string
    clientX: number
    clientY: number
    pointerId: number
    currentTarget: EventTarget
    target: EventTarget | null
  }) {
    if (camPanning.current) {
      setGhost(null)
      return
    }
    if (lampDragLive.current) return
    if (placeHitsActor(event.target)) {
      if (event.type === 'pointerdown') setGhost(null)
      return
    }
    const armed = placeArmRef.current
    const bellArm = isBell(armed)
    const incenseArm = isIncense(armed)
    const candleArm = isCandle(armed)
    const crossArm = isCross(armed)
    const opening = easy && phase === 'plant' && !candleArm && !bellArm && !incenseArm && !crossArm
    const typeFree = armed
      ? bellArm
        ? bellRoom(plantsRef.current)
        : incenseArm
          ? incenseRoom(plantsRef.current)
          : candleArm
            ? candleRoom(plantsRef.current)
            : crossArm
              ? crossRoom(plantsRef.current)
              : !Object.values(plantsRef.current).includes(armed)
      : false
    const paid = Boolean(
      armed && typeFree && easy && !opening && (bellArm || incenseArm || candleArm || crossArm || phase === 'wave' || phase === 'boost'),
    )
    if (!opening && !paid) return
    const svg = boardRef.current
    if (!svg) return
    const point = clientToMap(svg, event.clientX, event.clientY)
    if (!point) return
    if (event.type === 'pointerdown') {
      try {
        svg.setPointerCapture(event.pointerId)
      } catch {
        /* A tap that cannot capture still places on pointerup. */
      }
    }
    const using = paid ? (armed as WatchAbility) : unlocked.includes(ability) ? ability : 'love'
    const hud = hudCoversPoint(event.clientX, event.clientY, svg.ownerDocument)
    const seat = plantPoint(point, using, hud)
    const look = previewLamp(
      seat,
      using,
      progress,
      runTier,
      plantsRef.current,
      hud,
      easy,
      placeBonus(using),
    )
    if (event.type === 'pointercancel') {
      setGhost(null)
      return
    }
    if (event.type === 'pointerup') {
      if (phase === 'wave') swallowWaveTap.current = true
      finishPlace(plantsRef.current, seat, using, hud, paid)
      return
    }
    setGhost(look)
  }

  function onCardPress(down: boolean) {
    lampDragLive.current = down
  }

  function onLampDrag(kind: LampDragPhase, using: WatchAbility, clientX: number, clientY: number) {
    const bellArm = isBell(using)
    const incenseArm = isIncense(using)
    const candleArm = isCandle(using)
    const crossArm = isCross(using)
    const opening = easy && phase === 'plant' && !candleArm && !bellArm && !incenseArm && !crossArm
    const typeFree = bellArm
      ? bellRoom(plantsRef.current)
      : incenseArm
        ? incenseRoom(plantsRef.current)
        : candleArm
          ? candleRoom(plantsRef.current)
          : crossArm
            ? crossRoom(plantsRef.current)
            : !Object.values(plantsRef.current).includes(using)
    const paid = typeFree && easy && (bellArm || incenseArm || candleArm || crossArm || phase === 'wave' || phase === 'boost')
    if (kind === 'cancel' || (!opening && !paid)) {
      setGhost(null)
      return
    }
    const svg = boardRef.current
    const doc = svg?.ownerDocument
    if (!svg || !doc) {
      setGhost(null)
      return
    }
    if (kind === 'drop' && overTowerCards(clientX, clientY, doc)) {
      setGhost(null)
      return
    }
    const lifted = dragGhostClient(clientX, clientY)
    const raw = clientToMap(svg, lifted.x, lifted.y)
    if (!raw) {
      setGhost(null)
      return
    }
    const hud = overTowerCards(clientX, clientY, doc) || hudCoversPoint(lifted.x, lifted.y, doc)
    const point = plantPoint(raw, using, hud)
    if (kind === 'move') {
      setGhost(
        previewLamp(point, using, progress, runTier, plantsRef.current, hud, easy, placeBonus(using)),
      )
      return
    }
    finishPlace(plantsRef.current, point, using, hud, paid)
  }

  /** Far steps this type already owns. The ghost ring uses the same bonus as a shot. */
  function placeBonus(using: string): number {
    if (!easy) return 0
    return easyShotReach(pathsOf(runPathsRef.current, using))
  }

  function openUpgrade(id: CityPlotId) {
    const echo = plantCardEcho.current
    if (easy && echo && echo.id === id && performance.now() - echo.at < PLANT_CARD_ECHO_MS) return
    setSpendOpen(false)
    setHelpOpen(false)
    if (placeArmRef.current) clearPlaceArm()
    const now = performance.now()
    const prev = upgradeTapRef.current
    const echoed = prev.id === id && now - prev.at < UPGRADE_TAP_ECHO_MS
    upgradeTapRef.current = { id, at: echoed ? prev.at : now }
    const next = selectUpgradeLamp(upgradeAtRef.current, id, echoed) as CityPlotId | null
    upgradeAtRef.current = next
    setUpgradeAt(next)
  }

  function closeUpgrade(force = false) {
    if (!force && armedPathBuy.current) return
    if (!force && performance.now() - upgradeTapRef.current.at < UPGRADE_GHOST_MS) return
    upgradeAtRef.current = null
    upgradeTapRef.current = { id: 'porch', at: -1e9 }
    setUpgradeAt(null)
  }

  function pullSparksFor(id: string): number {
    const type = plantsRef.current[id]
    if (!type) return 0
    if (isBell(type)) {
      const paid = lampPullRefund(paidTypes.current.has(id), BELL_COST)
      return paid + pathSparkSpend(pathsOf(runPathsRef.current, bellPathKey(id)))
    }
    if (isIncense(type)) {
      const paid = lampPullRefund(paidTypes.current.has(id), INCENSE_COST)
      return paid + pathSparkSpend(pathsOf(runPathsRef.current, incensePathKey(id)))
    }
    if (isCandle(type)) {
      const paid = lampPullRefund(paidTypes.current.has(id), CANDLE_COST)
      return paid + pathSparkSpend(pathsOf(runPathsRef.current, candlePathKey(id)))
    }
    if (isCross(type)) {
      const paid = lampPullRefund(paidTypes.current.has(id), CROSS_COST)
      return paid + pathSparkSpend(pathsOf(runPathsRef.current, crossPathKey(id)))
    }
    const paid = lampPullRefund(paidTypes.current.has(type), EASY_LAMP_COST)
    return paid + pathSparkSpend(pathsOf(runPathsRef.current, type))
  }

  function pullUpgradeLamp() {
    if (!upgradeAt) return
    if (phase !== 'plant' && phase !== 'boost') return
    const id = upgradeAt
    const type = plants[id]
    const refund = pullSparksFor(id)
    const next = pullPlant(plants, id, pads)
    if (!next) {
      if (planted.length <= 1) {
        flashKit(easy ? EASY.nightKeepLamp : 'Keep at least one lamp.')
      }
      return
    }
    if (type && (isBell(type) || isIncense(type) || isCandle(type) || isCross(type))) {
      paidTypes.current.delete(id)
      const cleared = { ...runPathsRef.current }
      delete cleared[isBell(type) ? bellPathKey(id) : isIncense(type) ? incensePathKey(id) : isCross(type) ? crossPathKey(id) : candlePathKey(id)]
      runPathsRef.current = cleared
      setRunPaths(cleared)
    } else if (type) {
      paidTypes.current.delete(type)
      const cleared = { ...runPathsRef.current, [type]: freshLampPaths() }
      runPathsRef.current = cleared
      setRunPaths(cleared)
    }
    if (refund > 0) {
      sparksRef.current += refund
      setRunSparks(sparksRef.current)
    }
    flushSync(() => {
      setPlants(next)
    })
    closeUpgrade(true)
  }

  function raiderAt(raider: Raider) {
    return nightEnemies.at(raider)
  }

  function walkInClock(): WalkInClock {
    if (!walkInRef.current) {
      walkInRef.current = createWalkInClock(
        (pathId) => roadById(pathId) ?? boundNightPath(),
        () => walkPlateRef.current,
      )
    }
    return walkInRef.current
  }

  /** Easy only. A walker still walking in takes no tap, no glow, and no miss. Game ms, so the debug freeze holds it. */
  function walkInHeld(raider: Raider, now = live.current.clock): boolean {
    return easy && walkInClock().tapLocked(raider, now)
  }

  /** Where the walker is drawn. Lamps, range, and the sim keep `raiderAt`. */
  function walkerDrawAt(raider: Raider, now = live.current.clock) {
    return easy ? walkInClock().drawAt(raider, raiderAt(raider), now) : raiderAt(raider)
  }

  function lampCombat(toolId: string, plotId?: string) {
    if (easy && isCandle(toolId) && plotId) {
      const paths = pathsOf(runPathsRef.current, candlePathKey(plotId))
      const strike = candleStrike(paths, candleRowSize(plotId, plantsRef.current))
      return { damage: strike.damage, rangeBonus: strike.rangeBonus, strike }
    }
    if (!easy) {
      return {
        damage: combatTier(toolId, runTierRef.current),
        rangeBonus: 0,
        strike: null as ReturnType<typeof lampStrike> | null,
      }
    }
    const strike = lampStrike(pathsOf(runPathsRef.current, toolId))
    return {
      damage: strike.damage,
      rangeBonus: strike.rangeBonus,
      strike,
    }
  }

  function hitRange(id: CityPlotId, toolId: string) {
    if (easy && isCandle(toolId)) {
      const rowReach =
        waveIndexRef.current >= 6 ? candleRowReachBonus(candleRowSize(id, plantsRef.current)) : 0
      return candlePlateReach(
        id,
        candleFarBonus(pathsOf(runPathsRef.current, candlePathKey(id))) + rowReach,
      )
    }
    const combat = lampCombat(toolId)
    const extra = easy ? easyShotReach(pathsOf(runPathsRef.current, toolId)) : combat.rangeBonus
    return nightTowers.range(id, toolId, progress, runTierRef.current, extra, easy)
  }

  function grantSparks(pay: number) {
    const mul = waveRef.current?.sparkMul ?? 1
    if (!(pay > 0) || !(mul > 0)) return
    sparkFracRef.current += pay * mul
    const whole = Math.floor(sparkFracRef.current)
    if (whole <= 0) return
    sparkFracRef.current -= whole
    sparksRef.current += whole
    setRunSparks((count) => count + whole)
  }

  function releaseMinis(parent: Raider) {
    const split = splitFeature(featuresRef.current)
    const born = minisOnKill(split, waveIndexRef.current, parent.gait, !!parent.boss, !!parent.mini)
    if (!split || born < 1) return
    const at = raiderAt(parent)
    const taken = live.current.raiders.flatMap((item) => (item.face ? [item.face] : []))
    for (let q = 0; q < born; q += 1) {
      const hp = miniHp(parent.maxHp ?? parent.hp, split)
      const id = live.current.nextId
      live.current.nextId += 1
      live.current.extras += 1
      const face = easy
        ? pickWalkerFace(waveIndexRef.current, id, taken, faceShiftRef.current)
        : parent.face
      if (face) taken.push(face)
      live.current.raiders.push({
        id,
        t: Math.max(0, parent.t - 0.02 * q),
        text: parent.text,
        kind: parent.kind,
        label: parent.label,
        face,
        castId: parent.castId,
        hp,
        maxHp: hp,
        gait: 'plain',
        boss: false,
        spark: 0,
        pathId: parent.pathId,
        paceScale: FAST_PACE * 0.8,
        mini: true,
      })
    }
    fxKeySeq.current += 1
    const key = fxKeySeq.current
    setPops((current) => [...current, { key, x: at.x, y: at.y }])
    window.setTimeout(() => {
      setPops((current) => current.filter((pop) => pop.key !== key))
    }, 300)
  }

  function fire(id: CityPlotId, forceRaiderId?: number, manual = false) {
    if (phase !== 'wave' || won) return false
    const now = performance.now()
    const at = nightTowers.anchor(id)
    const using = towerAbility(id)
    if (isBell(using)) return false
    if (isIncense(using)) return false
    if (isCross(using)) return false
    const combat = lampCombat(using, id)
    const rawCd = combat.strike ? combat.strike.cooldownMs : nightTowers.cooldown(id, progress)
    // Easy: the clock already runs at 1× or 3×, so the cooldown stays in game ms.
    // Hard keeps the wall clock. A face tap is its own hit and does not wait.
    const wait = easy ? rawCd : pacedCooldown(nightTowers.cooldown(id, progress), combatPace())
    const rowPace =
      easy && isCandle(using)
        ? candleEarlyPace(candleRowSize(id, plantsRef.current), waveIndexRef.current)
        : undefined
    const crossPace = easy ? crossPaceFor(plantsRef.current, runPathsRef.current, at) : 1
    const gate = applyCrossWait(wait * (rowPace ?? 1), crossPace)
    const shotAt = easy ? live.current.clock : now
    if (!manual) {
      const last = easy ? live.current.cool[id] : (live.current.cool[id] ?? 0)
      if (last != null && last + gate > shotAt) return false
    }
    const tier = combat.damage
    const range = hitRange(id, using)
    let best: Raider | null = null
    if (forceRaiderId !== undefined) {
      const forced = live.current.raiders.find((item) => item.id === forceRaiderId && !item.turned)
      // Easy face taps land even when the lamp cannot reach the road.
      if (forced && (manual || dist(at, raiderAt(forced)) <= range)) best = forced
    } else {
      let bestD = range
      for (const raider of live.current.raiders) {
        if (raider.turned) continue
        const d = dist(at, raiderAt(raider))
        if (d <= bestD) {
          best = raider
          bestD = d
        }
      }
    }
    if (!manual) live.current.cool[id] = shotAt
    lightPad(id)
    const fx = fxRef.current
    fx.firingUntil = performance.now() + SHOT_JUICE_MS
    fx.firingId = using
    fx.dirty = true
    if (!best) return false
    const to = raiderAt(best)
    const drawn = walkerDrawAt(best)
    const aim = { x: drawn.x, y: drawn.y + PATH_WALKER_FACE_DY }
    const fit = nightEnemies.fit(easy, using, best.kind)
    const heldLine = learningForTool(progress, using)
    comboRef.current += 1
    const nextCombo = comboRef.current
    fx.combo = nextCombo
    fx.shakeUntil = performance.now() + 160
    fx.dirty = true
    fxKeySeq.current += 1
    const blast: Blast = {
      key: fxKeySeq.current,
      x: drawn.x,
      y: drawn.y,
      line: easy
        ? fit === 'match'
          ? '+'
          : 'Try Love'
        : fit === 'match'
          ? (heldLine
              ? heldLine.claim
              : `${WATCH_ABILITY_LABEL[using]} matches`)
          : `${WATCH_ABILITY_LABEL[using]} is weak here`,
      combo: nextCombo,
    }
    if (fit === 'match') {
      const cloud =
        easy && manual
          ? incenseBonusFor(plantsRef.current, runPathsRef.current, to)
          : 0
      const sized = liveNightDamage(best, {
        easy,
        manual,
        roundIndex: waveIndexRef.current,
        lampDamage: tier,
        armorFrom: tuneRef.current.armorFrom,
        tapBonus: cloud,
      })
      if (isCandle(using) && !manual) {
        sized.damage = candleWalkerDamage(
          sized.damage,
          candleRowSize(id, plantsRef.current),
          waveIndexRef.current,
          Boolean(best.boss),
        )
      }
      const struck = nightEnemies.hit(best, sized.damage)
      if (easy && !manual && nightPlaytest) {
        const applied = Math.max(0, best.hp - struck.raider.hp)
        if (applied > 0) {
          lampHurtRef.current += applied
          hudRef.current?.setAttribute('data-lamp-damage', String(lampHurtRef.current))
        }
      }
      const tapDmg = sized.damage
      const armored = sized.armored
      const nextChip = sized.nextChip
      const sparks = sparkAwardForHit(struck.down, best.spark ?? 1)
      blast.pop = struck.down
      blast.spark = sparks
      if (easy) {
        const juiceAt = boardPoint(aim.x, aim.y)
        fxKeySeq.current += 1
        fx.juice = {
          key: fxKeySeq.current,
          combo: nextCombo,
          left: juiceAt.left,
          top: juiceAt.top,
          kind: best.kind,
          face: best.face,
          down: struck.down,
          shrug: manual && armored && tapDmg <= 0,
          shrugCue: r10ShrugCue(
            waveIndexRef.current,
            !!best.boss,
            tapDmg,
            armored,
            tuneRef.current.armorFrom,
          ),
          until: now + 620,
        }
        fx.dirty = true
      }
      live.current.raiders = live.current.raiders.map((item) =>
        item.id !== best.id
          ? item
          : struck.down
            ? {
                ...struck.raider,
                tapChip: nextChip,
                turned: using,
                from: to,
                heavenT: 0,
                struckAt: now,
                text: 'Toward heaven',
              }
            : { ...struck.raider, tapChip: nextChip, struckAt: now },
      )
      if (struck.down) {
        if (best.boss) live.current.bossDown = true
        live.current.downed += 1
        const sparks = best.spark ?? walkerSpark(best.gait)
        if (waveRef.current) grantSparks(sparks)
        else setRunSparks((count) => count + sparks)
        releaseMinis(best)
        // Lamp kills keep the spawn cadence. A face tap must not pull the next walker in early.
        if (easy && !manual) live.current.spawnNow = true
      }
      // Easy autofire only. A face tap stays one walker. Strong nicks inside the ring.
      // Far step 1 nicks just past it. Neither changes the main shot, so round 6 still
      // needs a second step.
      if (easy && !manual && combat.strike) {
        const nickOne = (minDist: number, maxDist: number, amount: number) => {
          if (amount <= 0) return
          let pick: Raider | null = null
          let pickD = maxDist
          for (const raider of live.current.raiders) {
            if (raider.turned || raider.id === best.id || raider.hp <= 0) continue
            const distance = dist(at, raiderAt(raider))
            if (distance > minDist && distance <= pickD) {
              pick = raider
              pickD = distance
            }
          }
          if (!pick) return
          const beforeHp = pick.hp
          const nick = nightEnemies.hit(
            pick,
            isCandle(using)
              ? candleWalkerDamage(
                  amount,
                  candleRowSize(id, plantsRef.current),
                  waveIndexRef.current,
                  Boolean(pick.boss),
                )
              : amount,
          )
          const nicked = Math.max(0, beforeHp - nick.raider.hp)
          if (nicked > 0 && nightPlaytest) {
            lampHurtRef.current += nicked
            hudRef.current?.setAttribute('data-lamp-damage', String(lampHurtRef.current))
          }
          const spot = raiderAt(pick)
          live.current.raiders = live.current.raiders.map((item) =>
            item.id !== pick.id
              ? item
              : nick.down
                ? { ...nick.raider, turned: using, from: spot, heavenT: 0, struckAt: now, text: 'Toward heaven' }
                : { ...nick.raider, struckAt: now },
          )
          if (nick.down) {
            if (pick.boss) live.current.bossDown = true
            live.current.downed += 1
            if (waveRef.current) grantSparks(pick.spark ?? walkerSpark(pick.gait))
            else setRunSparks((count) => count + walkerSpark(pick.gait))
            releaseMinis(pick)
            live.current.spawnNow = true
          }
        }
        nickOne(-1, range * combat.strike.splashFrac, combat.strike.splash)
        nickOne(range, range * (1 + combat.strike.outerFrac), combat.strike.outer)
      }
    } else {
      live.current.raiders = live.current.raiders.map((item) =>
        item.id === best.id
          ? { ...item, struckAt: now, t: Math.max(0, item.t - 0.22), text: `${WATCH_ABILITY_LABEL[using]} is weak` }
          : item,
      )
    }
    shotSeq.current += 1
    const shotKey = shotSeq.current
    const muzzle = isCandle(using) ? { x: at.x, y: at.y - 36 } : nightTowers.muzzle(id)
    fx.shots = [
      ...fx.shots.filter((shot) => shot.until > now).slice(-3),
      { key: shotKey, from: muzzle, to: aim, until: now + SHOT_JUICE_MS },
    ]
    fx.blasts = [...fx.blasts.filter((item) => item.until > now).slice(-3), { ...blast, until: now + 620 }]
    fx.downed = live.current.downed
    fx.dirty = true
    return true
  }

  function lightPad(id: CityPlotId) {
    const until = performance.now() + SHOT_JUICE_MS
    const fx = fxRef.current
    fx.flash = [...fx.flash.filter((item) => item.id !== id && item.until > performance.now()), { id, until }]
    fx.dirty = true
  }

  autoFireRef.current = (now: number, frozen: boolean) => {
    for (const id of live.current.planted) {
      const using = towerAbility(id)
      if (isBell(using)) continue
      if (isIncense(using)) continue
      if (isCross(using)) continue
      const rawCd = easy
        ? lampCombat(using, id).strike!.cooldownMs
        : nightTowers.cooldown(id, progress)
      const wait = easy ? rawCd : pacedCooldown(nightTowers.cooldown(id, progress), combatPace())
      const rowPace =
        easy && isCandle(using)
          ? candleEarlyPace(candleRowSize(id, plantsRef.current), waveIndexRef.current)
          : undefined
      const at = nightTowers.anchor(id)
      const crossPace = easy ? crossPaceFor(plantsRef.current, runPathsRef.current, at) : 1
      const gate = applyCrossWait(wait * (rowPace ?? 1), crossPace)
      const shotAt = easy ? live.current.clock : now
      const shotFrac = seedPlanRef.current?.shotFrac ?? null
      let last = live.current.cool[id]
      if (easy && last == null) {
        last = nightSeedFirstShotAt(shotFrac, shotAt, gate)
        if (shotFrac != null) live.current.cool[id] = last
      } else if (!easy && last == null) {
        last = 0
      }
      if (!lampReadyToFire(last, shotAt, gate, frozen)) continue
      const range = hitRange(id, using)
      const aimed = live.current.raiders.some(
        (raider) => !raider.turned && dist(at, raiderAt(raider)) <= range,
      )
      if (aimed) fire(id)
    }
  }

  function claimTap(): boolean {
    if (tapClaim.current) return false
    tapClaim.current = 1
    queueMicrotask(() => {
      tapClaim.current = 0
    })
    return true
  }

  function paintTapReadout() {
    const score = tapScoreRef.current
    const node = hudRef.current?.ownerDocument.querySelector('.nw-tap-readout')
    if (!node) return
    node.setAttribute('data-tap-hits', String(score.hits))
    node.setAttribute('data-tap-misses', String(score.misses))
    node.setAttribute('data-tap-damage', String(score.damage))
    node.setAttribute('data-miss-dark', String(score.why.dark))
    node.setAttribute('data-miss-fog', String(score.why.fog))
    node.setAttribute('data-miss-soaked', String(score.why.soaked))
    node.setAttribute('data-miss-board-near', String(score.why['board-near']))
    node.setAttribute('data-miss-late', String(score.why.late))
    node.setAttribute('data-stray', String(score.stray))
    const boss = node.getAttribute('data-boss-hp')
    const max = node.getAttribute('data-boss-max')
    node.textContent = easyTapReadout(score, boss ? `${boss}/${max}` : '—')
  }

  function noteFaceTap(hit: boolean, damage: number, reason?: EasyCountedMiss) {
    if (!easy) return
    const score = tapScoreRef.current
    if (hit) {
      score.hits += 1
      score.damage += damage
    } else if (reason) {
      score.misses += 1
      score.why[reason] += 1
    }
    paintTapReadout()
    fxRef.current.dirty = true
  }

  function noteStray() {
    if (!easy) return
    tapScoreRef.current.stray += 1
    paintTapReadout()
    fxRef.current.dirty = true
  }

  function logMiss(reason: string, at: { x: number; y: number }, pointerType?: string) {
    if (!(easy && debugPanelRef.current)) return
    const lead = easyTapTarget(live.current.raiders, waveIndexRef.current, tuneRef.current.armorFrom)
    const ago = leadChangedAt.current ? performance.now() - leadChangedAt.current : 0
    const seat = easyMissOnSeat(at, plantableHints(plantsRef.current), SEAT_TAP_R)
    let nearest: { x: number; y: number } | null = null
    let best = Infinity
    for (const raider of live.current.raiders) {
      if (raider.turned) continue
      const spot = raiderAt(raider)
      const face = { x: spot.x, y: spot.y + PATH_WALKER_FACE_DY }
      const gap = dist(at, face)
      if (gap < best) {
        best = gap
        nearest = face
      }
    }
    const dx = nearest ? at.x - nearest.x : 0
    const dy = nearest ? at.y - nearest.y : 0
    console.info(
      nightMissLine(
        reason,
        at.x,
        at.y,
        waveIndexRef.current + 1,
        lead?.id ?? 'none',
        ago,
        seat,
        dx,
        dy,
        nightPointerKind(pointerType),
      ),
    )
  }

  function nudgeLead() {
    setCueNudge(true)
    window.clearTimeout(cueNudgeTimer.current)
    cueNudgeTimer.current = window.setTimeout(() => setCueNudge(false), 400)
  }

  function showMiss(reason?: EasyCountedMiss) {
    missLock.current = easy && reason === 'fog' ? EASY.nightFog : EASY.nightMiss
    missUntil.current = performance.now() + EASY_MISS_HOLD_MS
    fxRef.current.dirty = true
  }

  function dismissMiss() {
    if (missLock.current == null) return
    missLock.current = null
    missUntil.current = 0
    fxRef.current.dirty = true
  }

  function fireAtRaider(
    raiderId: number,
    tap?: { x: number; y: number } | null,
    pointerType?: string,
  ) {
    stampCamTouch()
    if (phase !== 'wave' || won) return
    if (countUntilRef.current > performance.now()) return
    const raider = live.current.raiders.find((item) => item.id === raiderId && !item.turned)
    if (raider && walkInHeld(raider)) return
    if (!claimTap()) return
    if (!raider) return
    const gate = easyPointerTapGate(easy, raider, live.current.raiders, waveIndexRef.current, tuneRef.current.armorFrom)
    if (gate === 'miss') {
      const reason =
        easyGateMissReason(raider, live.current.raiders, waveIndexRef.current, tuneRef.current.armorFrom) ??
        'dark'
      const at = raiderAt(raider)
      const face = { x: at.x, y: at.y + PATH_WALKER_FACE_DY }
      noteFaceTap(false, 0, reason)
      if (reason === 'fog') showMiss('fog')
      else showMiss()
      if (easy && reason === 'dark') nudgeLead()
      logMiss(reason, tap ?? face, pointerType)
      return
    }
    const point = raiderAt(raider)
    let nearest: CityPlotId | null = null
    let nearestD = Infinity
    let inRange: CityPlotId | null = null
    let inRangeD = Infinity
    for (const id of live.current.planted) {
      const using = towerAbility(id)
      if (isBell(using) || isIncense(using)) continue
      if (isCross(using)) continue
      const at = nightTowers.anchor(id)
      const range = hitRange(id, using)
      const d = dist(at, point)
      if (d < nearestD) {
        nearestD = d
        nearest = id
      }
      if (d <= range && d < inRangeD) {
        inRangeD = d
        inRange = id
      }
    }
    if (faceTapStrike(easy, true, inRange !== null) === 'hit') {
      const lamp = easy ? nearest : inRange
      const sized = easy
        ? liveNightDamage(raider, {
            easy: true,
            manual: true,
            roundIndex: waveIndexRef.current,
            lampDamage: 0,
            armorFrom: tuneRef.current.armorFrom,
            tapBonus: incenseBonusFor(plantsRef.current, runPathsRef.current, point),
          })
        : null
      const damage = sized?.damage ?? 0
      if (lamp && fire(lamp, raiderId, easy)) {
        if (easy) {
          dismissMiss()
          noteFaceTap(true, damage)
        }
        return
      }
      if (easy && sized && !lamp) {
        const struck = nightEnemies.hit(raider, sized.damage)
        const now = performance.now()
        live.current.raiders = live.current.raiders.map((item) =>
          item.id !== raider.id
            ? item
            : struck.down
              ? {
                  ...struck.raider,
                  tapChip: sized.nextChip,
                  turned: 'love',
                  from: point,
                  heavenT: 0,
                  struckAt: now,
                  text: 'Toward heaven',
                }
              : { ...struck.raider, tapChip: sized.nextChip, struckAt: now },
        )
        if (struck.down) {
          if (raider.boss) live.current.bossDown = true
          live.current.downed += 1
          const sparks = raider.spark ?? walkerSpark(raider.gait)
          if (waveRef.current) grantSparks(sparks)
          else setRunSparks((count) => count + sparks)
          releaseMinis(raider)
        }
        dismissMiss()
        noteFaceTap(true, sized.damage)
        fxRef.current.dirty = true
        return
      }
    }
    if (easy) {
      noteFaceTap(false, 0, 'late')
      showMiss()
      logMiss('late', tap ?? { x: point.x, y: point.y + PATH_WALKER_FACE_DY }, pointerType)
    }
  }

  function fireBest(point?: { x: number; y: number } | null, pointerType?: string) {
    if (swallowWaveTap.current) {
      swallowWaveTap.current = false
      return
    }
    if (phase !== 'wave' || won) return
    if (countUntilRef.current > performance.now()) return
    if (!claimTap()) return
    if (faceTapStrike(easy, false, false) === 'miss' && easy) {
      const faces = live.current.raiders
        .filter((raider) => !raider.turned && !walkInHeld(raider))
        .map((raider) => {
          const at = walkerDrawAt(raider)
          return { x: at.x, y: at.y + PATH_WALKER_FACE_DY }
        })
      const kind = point ? easyBoardTapKind(point, faces) : 'stray'
      if (kind === 'stray') {
        noteStray()
        if (point && debugPanelRef.current) console.info(nightStrayLine(point.x, point.y))
        return
      }
      noteFaceTap(false, 0, 'board-near')
      showMiss()
      if (point) logMiss('board-near', point, pointerType)
      return
    }
    let pick: CityPlotId | null = null
    let bestD = Infinity
    for (const id of live.current.planted) {
      const using = towerAbility(id)
      if (isBell(using) || isIncense(using)) continue
      if (isCross(using)) continue
      const at = nightTowers.anchor(id)
      const range = hitRange(id, using)
      for (const raider of live.current.raiders) {
        if (raider.turned) continue
        const d = dist(at, raiderAt(raider))
        if (d <= range && d < bestD) {
          bestD = d
          pick = id
        }
      }
    }
    if (pick) fire(pick)
  }

  function retry() {
    if (easy) resetPlantIgniteForRun()
    setPhase('plant')
    setWon(false)
    walkInRef.current?.reset()
    setRaiders([])
    setDowned(0)
    setHearts(DEFEND_HEARTS)
    setHeartDrop(null)
    crownDrainGen.current += 1
    window.clearTimeout(crownDrainTimer.current)
    setCrownLive(null)
    setCrownLoss(false)
    live.current.crownHeld = false
    comboRef.current = 0
    setCombo(0)
    setShots([])
    setBlasts([])
    setFlash([])
    setTapJuice(null)
    tapScoreRef.current = freshEasyTapScore()
    fxRef.current.shots = []
    fxRef.current.blasts = []
    fxRef.current.juice = null
    fxRef.current.flash = []
    fxRef.current.dirty = false
    setTapHits(0)
    setTapMisses(0)
    setTapDamage(0)
    setTapWhy(freshEasyTapScore().why)
    setTapStray(0)
    leadIdRef.current = null
    leadChangedAt.current = 0
    window.clearTimeout(cueNudgeTimer.current)
    setCueNudge(false)
    lampHurtRef.current = 0
    setRunTier(freshRunTier())
    setRunPaths(freshRunPaths())
    runPathsRef.current = freshRunPaths()
    paidTypes.current = new Set()
    setPlants(easy ? {} : starterPlants(pads, unlocked))
    clearPlaceArm()
    setRunSparks(0)
    sparksRef.current = 0
    setBossBonus(0)
    setClearSpark(0)
    const ready = { still: 0, mend: 0 }
    skillReadyRef.current = ready
    setSkillReady(ready)
    seenSkill.current = { still: false, mend: false }
    skillHoldRef.current = false
    setSkillNote(null)
    setPulseId(null)
    mendShieldUntilRef.current = 0
    crownHoldUntilRef.current = 0
    crownHoldArmedRef.current = false
    window.clearTimeout(crownHoldTimer.current)
    setMendShield(false)
    setCrownHold(false)
    setMendOn(false)
    setPowerBanner(null)
    setStillOn(false)
    setDebugPaused(false)
    fastOnRef.current = false
    setFastOn(false)
    live.current.freezeUntil = 0
    live.current.hearts = DEFEND_HEARTS
    setBoostNote(null)
    setWaveIndex(0)
    setLoreMeet(null)
    saved.current = false
  }

  function boostTool(id: WatchAbility, lampId?: CityPlotId | null) {
    if (easy) return
    if (placeArmRef.current) {
      placeArmRef.current = null
      setPlaceArm(null)
      setGhost(null)
    }
    const before = combatTier(id, runTierRef.current)
    const beforeSparks = sparksRef.current
    const next = applyBoost(id, runTierRef.current, sparksRef.current, false)
    setBoostNote(next.note)
    if (!next.ok) return
    const after = combatTier(id, next.runTier)
    runTierRef.current = next.runTier
    sparksRef.current = next.sparks
    setRunTier(next.runTier)
    setRunSparks(next.sparks)
    setSparkSpent(Math.max(1, beforeSparks - next.sparks))
    setToolLock(null)
    const lamp = lampId !== undefined ? lampId : upgradeAtRef.current
    const plantedType = lamp ? plantsRef.current[lamp] : undefined
    window.clearTimeout(burstTimer.current)
    setSparkSpend(true)
    if (lamp && plantedType === id) {
      setLevelBurst({ plotId: lamp, from: before, to: after })
      setUpFlash(lamp)
    }
    burstTimer.current = window.setTimeout(() => {
      setSparkSpend(false)
      setUpFlash((current) => (current === lamp ? null : current))
      setLevelBurst((current) => (current?.plotId === lamp ? null : current))
    }, LEVEL_BURST_MS)
  }

  function bonusGateFor(id: string) {
    return {
      lessons: samePillarLessons(id, progress.held),
      playtest: nightWatchJumpAllowed(
        typeof window === 'undefined' ? '' : window.location.search,
        nwDebugRef.current,
      ),
      roundIndex: waveIndexRef.current,
      cleared: phase === 'boost',
    }
  }

  function openLockInLessons() {
    if (phase !== 'plant' && phase !== 'boost') return
    const plotId = upgradeAtRef.current
    const tool = plotId ? plantsRef.current[plotId] : ''
    if (!plotId || !tool) return
    if (typeof history !== 'undefined') history.pushState({ nwNight: true }, '')
    saveNightReturn({
      phase: phase === 'boost' ? 'boost' : 'plant',
      waveIndex,
      plants: { ...plantsRef.current },
      paths: { ...runPathsRef.current },
      sparks: sparksRef.current,
      hearts,
      paid: [...paidTypes.current],
      upgradePlot: plotId,
    })
    onNavigate({ name: 'area', areaId: lessonAreaFor(tool, progress.held) })
  }

  useEffect(() => {
    if (!easy || roundJumpOnce.current) return
    const snap = readNightReturn()
    if (!snap) return
    roundJumpOnce.current = true
    clearNightReturn()
    sparksRef.current = snap.sparks
    setRunSparks(snap.sparks)
    setWaveIndex(snap.waveIndex)
    runPathsRef.current = snap.paths
    setRunPaths(snap.paths)
    plantsRef.current = snap.plants
    setPlants(snap.plants)
    paidTypes.current = new Set(snap.paid)
    live.current.hearts = snap.hearts
    setHearts(snap.hearts)
    if (snap.upgradePlot) setReturnPlot(snap.upgradePlot as CityPlotId)
    setPhase(snap.phase)
  }, [easy])

  function boostPath(id: WatchAbility, path: TreePath, lampId?: CityPlotId | null) {
    if (!easy) return
    if (placeArmRef.current) {
      placeArmRef.current = null
      setPlaceArm(null)
      setGhost(null)
    }
    const beforeSparks = sparksRef.current
    const next = applyPathStep(id, runPathsRef.current, sparksRef.current, path, bonusGateFor(id))
    setBoostNote(next.note)
    if (!next.ok) return
    runPathsRef.current = next.paths
    sparksRef.current = next.sparks
    setRunPaths(next.paths)
    setRunSparks(next.sparks)
    setSparkSpent(Math.max(1, beforeSparks - next.sparks))
    setToolLock(null)
    const lamp = lampId !== undefined ? lampId : upgradeAtRef.current
    const plantedType = lamp ? plantsRef.current[lamp] : undefined
    window.clearTimeout(burstTimer.current)
    setSparkSpend(true)
    if (lamp && plantedType === id) setUpFlash(lamp)
    burstTimer.current = window.setTimeout(() => {
      setSparkSpend(false)
      setUpFlash((current) => (current === lamp ? null : current))
    }, LEVEL_BURST_MS)
  }

  function openPlantedTree(id: WatchAbility) {
    armedPathBuy.current = null
    const plot = Object.entries(plantsRef.current).find(([, type]) => type === id)?.[0]
    if (plot) openUpgrade(plot as CityPlotId)
  }

  function boostSelectedTool(plotId: CityPlotId) {
    const now = performance.now()
    if (
      !upgradeSpendAllowed(
        upgradeAtRef.current,
        plotId,
        upgradeTapRef.current.at,
        now,
      )
    ) {
      return
    }
    const tool = lampUpgradeTool(plotId, plantsRef.current)
    if (!tool || !unlocked.includes(tool as WatchAbility)) return
    boostTool(tool as WatchAbility, plotId)
  }

  function armPathBuy(path: TreePath) {
    const plotId = upgradeAtRef.current
    if (!plotId) return
    armedPathBuy.current = { plotId, path }
    pathBuyAt.current = performance.now()
  }

  function roundChangeBlocked() {
    if (armedPathBuy.current) return true
    return performance.now() - pathBuyAt.current < 450
  }

  function boostIncense(plotId: CityPlotId) {
    if (!easy || !incenseUnlocked(easy, waveIndexRef.current, phase)) return
    if (placeArmRef.current) {
      placeArmRef.current = null
      setPlaceArm(null)
      setGhost(null)
    }
    const beforeSparks = sparksRef.current
    const next = applyIncenseStep(plotId, runPathsRef.current, sparksRef.current)
    setBoostNote(next.note)
    if (!next.ok) return
    runPathsRef.current = next.paths
    sparksRef.current = next.sparks
    setRunPaths(next.paths)
    setRunSparks(next.sparks)
    setSparkSpent(Math.max(1, beforeSparks - next.sparks))
    setToolLock(null)
    window.clearTimeout(burstTimer.current)
    setSparkSpend(true)
    setUpFlash(plotId)
    burstTimer.current = window.setTimeout(() => {
      setSparkSpend(false)
      setUpFlash((current) => (current === plotId ? null : current))
    }, LEVEL_BURST_MS)
  }

  function boostCross(plotId: CityPlotId) {
    if (!easy || !crossUnlocked(easy, waveIndexRef.current, phase)) return
    if (placeArmRef.current) {
      placeArmRef.current = null
      setPlaceArm(null)
      setGhost(null)
    }
    const beforeSparks = sparksRef.current
    const next = applyCrossStep(plotId, runPathsRef.current, sparksRef.current)
    setBoostNote(next.note)
    if (!next.ok) return
    runPathsRef.current = next.paths
    sparksRef.current = next.sparks
    setRunPaths(next.paths)
    setRunSparks(next.sparks)
    setSparkSpent(Math.max(1, beforeSparks - next.sparks))
    setToolLock(null)
    window.clearTimeout(burstTimer.current)
    setSparkSpend(true)
    setUpFlash(plotId)
    burstTimer.current = window.setTimeout(() => {
      setSparkSpend(false)
      setUpFlash((current) => (current === plotId ? null : current))
    }, LEVEL_BURST_MS)
  }

  function boostBell(plotId: CityPlotId) {
    if (!easy || !bellUnlocked(easy, waveIndexRef.current, phase)) return
    if (placeArmRef.current) {
      placeArmRef.current = null
      setPlaceArm(null)
      setGhost(null)
    }
    const beforeSparks = sparksRef.current
    const next = applyBellStep(plotId, runPathsRef.current, sparksRef.current)
    setBoostNote(next.note)
    if (!next.ok) return
    runPathsRef.current = next.paths
    sparksRef.current = next.sparks
    setRunPaths(next.paths)
    setRunSparks(next.sparks)
    setSparkSpent(Math.max(1, beforeSparks - next.sparks))
    setToolLock(null)
    window.clearTimeout(burstTimer.current)
    setSparkSpend(true)
    setUpFlash(plotId)
    burstTimer.current = window.setTimeout(() => {
      setSparkSpend(false)
      setUpFlash((current) => (current === plotId ? null : current))
    }, LEVEL_BURST_MS)
  }

  function boostCandle(plotId: CityPlotId, path: TreePath) {
    if (!easy) return
    if (placeArmRef.current) {
      placeArmRef.current = null
      setPlaceArm(null)
      setGhost(null)
    }
    const beforeSparks = sparksRef.current
    const next = applyCandleStep(plotId, runPathsRef.current, sparksRef.current, path)
    setBoostNote(next.note)
    if (!next.ok) return
    runPathsRef.current = next.paths
    sparksRef.current = next.sparks
    setRunPaths(next.paths)
    setRunSparks(next.sparks)
    setSparkSpent(Math.max(1, beforeSparks - next.sparks))
    setToolLock(null)
    window.clearTimeout(burstTimer.current)
    setSparkSpend(true)
    setUpFlash(plotId)
    burstTimer.current = window.setTimeout(() => {
      setSparkSpend(false)
      setUpFlash((current) => (current === plotId ? null : current))
    }, LEVEL_BURST_MS)
  }

  function boostSelectedPath(plotId: CityPlotId, path: TreePath, fromPip = false) {
    const now = performance.now()
    if (fromPip) {
      if (now - pathBuyStamp.current < 350) return
      pathBuyStamp.current = now
      pathBuyAt.current = now
      armedPathBuy.current = null
    } else if (
      !upgradeSpendAllowed(
        upgradeAtRef.current,
        plotId,
        upgradeTapRef.current.at,
        now,
      )
    ) {
      return
    }
    if (isBell(plantsRef.current[plotId])) {
      boostBell(plotId)
      return
    }
    if (isCross(plantsRef.current[plotId])) {
      boostCross(plotId)
      return
    }
    if (isIncense(plantsRef.current[plotId])) {
      boostIncense(plotId)
      return
    }
    if (isCandle(plantsRef.current[plotId])) {
      boostCandle(plotId, path)
      return
    }
    const tool = lampUpgradeTool(plotId, plantsRef.current)
    if (!tool || !unlocked.includes(tool as WatchAbility)) return
    boostPath(tool as WatchAbility, path, plotId)
  }
  boostPathRef.current = boostSelectedPath

  function buyBright(plotId: CityPlotId) {
    if (!easy || !brightRoundOpen(waveIndexRef.current)) return
    const tool = lampUpgradeTool(plotId, plantsRef.current)
    if (!tool || !unlocked.includes(tool as WatchAbility)) return
    const beforeSparks = sparksRef.current
    const next = applyBright(tool, runPathsRef.current, sparksRef.current)
    setBoostNote(next.note)
    if (!next.ok) return
    runPathsRef.current = next.paths
    sparksRef.current = next.sparks
    setRunPaths(next.paths)
    setRunSparks(next.sparks)
    setSparkSpent(Math.max(1, beforeSparks - next.sparks))
    setToolLock(null)
    window.clearTimeout(burstTimer.current)
    setSparkSpend(true)
    setUpFlash(plotId)
    burstTimer.current = window.setTimeout(() => {
      setSparkSpend(false)
      setUpFlash((current) => (current === plotId ? null : current))
    }, LEVEL_BURST_MS)
  }

  function flashKit(note: string) {
    setToolLock(note)
    window.setTimeout(() => {
      setToolLock((current) => (current === note ? null : current))
    }, 900)
  }

  /** Visible Easy reason. The clipped skill toast stays for skills. */
  function flashPlace(note: string) {
    setPlaceToast(note)
    window.clearTimeout(placeToastTimer.current)
    placeToastTimer.current = window.setTimeout(() => {
      setPlaceToast((current) => (current === note ? null : current))
    }, 3200)
  }

  function notePlaceRefusal(preview: LampPreview) {
    if (easyDeadSeat(preview)) flashPlace(LAMP_PLACE_TOAST)
    else flashPlace(LAMP_CLOSED_TOAST)
  }

  function warnDeadLamps(ids: string[]) {
    setReachMiss(ids)
    flashPlace(LAMP_BEGIN_MISS)
    window.clearTimeout(reachPulseTimer.current)
    reachPulseTimer.current = window.setTimeout(() => setReachMiss([]), 1200)
  }

  function showPower(note: string) {
    setPowerBanner(note)
    window.clearTimeout(bannerTimer.current)
    bannerTimer.current = window.setTimeout(() => setPowerBanner(null), 2800)
  }

  function armSkill(id: KitId, now: number) {
    const next = { ...skillReadyRef.current, [id]: now + SKILL_COOLDOWN_MS[id] }
    skillReadyRef.current = next
    setSkillReady(next)
    setSkillNow(now)
  }

  function spendStill() {
    live.current.freezeUntil = useStill(performance.now())
    window.clearTimeout(stillTimer.current)
    setStillOn(true)
    stillTimer.current = window.setTimeout(() => setStillOn(false), Math.max(STILL_MS, 2800))
    showPower('Still')
  }

  function spendMend() {
    const now = performance.now()
    const powered = mendPower(live.current.hearts)
    live.current.hearts = powered.hearts
    setHearts(powered.hearts)
    mendShieldUntilRef.current = now + MEND_SHIELD_MS
    setMendShield(true)
    setMendOn(true)
    window.clearTimeout(shieldTimer.current)
    shieldTimer.current = window.setTimeout(() => {
      mendShieldUntilRef.current = 0
      setMendShield(false)
    }, MEND_SHIELD_MS)
    if (easy && !crownHoldArmedRef.current) {
      crownHoldArmedRef.current = true
      crownHoldUntilRef.current = now + MEND_CROWN_HOLD_MS
      setCrownHold(true)
      window.clearTimeout(crownHoldTimer.current)
      crownHoldTimer.current = window.setTimeout(() => {
        crownHoldUntilRef.current = 0
        setCrownHold(false)
      }, MEND_CROWN_HOLD_MS)
    }
    window.clearTimeout(mendTimer.current)
    mendTimer.current = window.setTimeout(() => setMendOn(false), 980)
    showPower(powered.note)
  }

  function combatPace(): number {
    if (!easy) return 1
    return paceScale(paceUnlocked(waveIndexRef.current), fastOnRef.current)
  }

  function togglePace() {
    if (!easy || won) return
    if (!paceUnlocked(waveIndexRef.current)) {
      flashKit(`3× unlocks on wave ${PACE_UNLOCK_WAVE + 1}`)
      return
    }
    const next = !fastOnRef.current
    fastOnRef.current = next
    setFastOn(next)
  }

  function castSkill(id: KitId) {
    const label = KIT_LABEL[id]
    if (won) return
    if (!skillUnlocked(id, waveIndex)) {
      flashKit(`${label} unlocks on wave ${SKILL_UNLOCK_WAVE[id] + 1}`)
      return
    }
    if (phase !== 'wave') {
      flashKit(`Tap ${label} during the wave`)
      return
    }
    const now = performance.now()
    if (now < skillReadyRef.current[id]) {
      flashKit(`${label} is recharging`)
      return
    }
    if (id === 'still') spendStill()
    else spendMend()
    armSkill(id, performance.now())
  }

  function clearCountTimers() {
    for (const id of countTimersRef.current) window.clearTimeout(id)
    countTimersRef.current = []
  }

  function armWaveCount() {
    clearCountTimers()
    if (!easy) {
      countUntilRef.current = 0
      setCountDigit(null)
      return
    }
    countUntilRef.current = performance.now() + WAVE_COUNT_MS
    setCountDigit(3)
    countTimersRef.current = [
      window.setTimeout(() => setCountDigit(2), WAVE_COUNT_STEP_MS),
      window.setTimeout(() => setCountDigit(1), WAVE_COUNT_STEP_MS * 2),
      window.setTimeout(() => {
        countUntilRef.current = 0
        setCountDigit(null)
      }, WAVE_COUNT_MS),
    ]
  }

  function startWave() {
    resetCamWavePointerState()
    armWaveCount()
    setPhase('wave')
  }

  function continueFromBoost(event: { currentTarget: HTMLButtonElement }) {
    if (!startsNextRound(roundStartKind(event.currentTarget.className))) return
    if (performance.now() - clearCardAt.current < 450) return
    if (won || phase !== 'boost' || roundChangeBlocked()) return
    clearPlaceArm()
    setBoostNote(null)
    setBossBonus(0)
    setLoreMeet(null)
    if (waveIndex + 1 < nightLength(easy)) {
      resetCamWavePointerState()
      setWaveIndex((i) => i + 1)
      armWaveCount()
      setPhase('wave')
      return
    }
    setWon(true)
    afterJuice()
  }

  if (!brief) {
    return (
      <main className="page">
        <p>The night road is still being staked.</p>
      </main>
    )
  }

  function boardPoint(x: number, y: number) {
    if (camOn && boardBox.w > 0) return camPoint(camS0)(boardBox, { x, y })
    if (!plateFill) return mapBoardPoint(boardBox, { x, y })
    return boardFillPoint(boardBox, { x, y })
  }

  const after = juiceDone && won
  const easyTap = easyTapMode(easy, phase, won)
  const walkNow = live.current.clock
  const walkIn: DefendWalkIn | undefined = easy
    ? {
        plate: walkPlateRef.current,
        drawAt: (raider) => walkerDrawAt(raider, walkNow),
        entering: (raider) => walkInClock().entering(raider, walkNow),
        held: (raider) => walkInHeld(raider, walkNow),
      }
    : undefined
  const cueRaider = easyTap
    ? nightEnemies.cueTarget(raiders, waveIndex, tuneRef.current.armorFrom)
    : undefined
  const tapTarget = cueRaider && !walkInHeld(cueRaider, walkNow) ? cueRaider : undefined
  const tapAt = tapTarget ? walkerDrawAt(tapTarget, walkNow) : null
  const midWave = phase === 'wave' && !won
  camCuePlateRef.current =
    nightPlaytest && camPlaytestCueRef.current && midWave
      ? camPlaytestCueRef.current
      : camOn && tapAt && midWave && easyTap && tapTarget && !walkInHeld(tapTarget, walkNow)
        ? { x: tapAt.x, y: tapAt.y }
        : null
  const tapPos = tapAt && boardBox.w > 0 ? boardPoint(tapAt.x, tapAt.y) : null
  const upgradePoint =
    upgradeAt && boardBox.w > 0
      ? boardPoint(nightTowers.anchor(upgradeAt).x, nightTowers.anchor(upgradeAt).y)
      : null
  const debugPanel = nightWatchDebugPanel(nightSearch, nwDebug)
  debugPanelRef.current = debugPanel
  const debugHarness = easy && debugPanel && midWave
  const debugFrozen = debugHarness && debugPaused
  const cardOn = Boolean(easy && phase === 'plant' && ability)
  const groundPick = Boolean(easy && !won && (placeArm || cardOn))
  const seatAbility = placeArm ?? ability
  const groundHints = useMemo(
    () => {
      const hints = groundPick
        ? armedSeatMarks(
            seatAbility,
            progress,
            runTier,
            plants,
            easy ? easyShotReach(pathsOf(runPaths, seatAbility)) : 0,
          )
        : []
      if (!NW_HIDE_EDGE_SEATS || !(boardBox.w > 0)) return hints
      if (camOn) {
        const r = 46 * camS0
        return hints.filter((seat) => {
          if (seat.live) return true
          const left = seat.x * camS0
          const top = seat.y * camS0
          return left - r >= 0 && left + r <= 798 * camS0 && top - r >= 0 && top + r <= 1134 * camS0
        })
      }
      // Draw-only: a grey ring the frame cuts in half is dropped. Live rings and seat data stay.
      const view = plateFill ? boardFill(boardBox) : boardView(boardBox)
      const r = 46 * view.scale
      return hints.filter((seat) => {
        if (seat.live) return true
        const p = plateFill ? boardFillPoint(boardBox, seat) : mapBoardPoint(boardBox, seat)
        return p.left - r >= 0 && p.left + r <= boardBox.w && p.top - r >= 0 && p.top + r <= boardBox.h
      })
    },
    // roadD changes after the map bind, and the seat tint reads that same road.
    [groundPick, seatAbility, progress, runTier, plants, runPaths, easy, roadD, boardBox, plateFill, camOn, camS0],
  )
  const camSeatView =
    camOn && camDims && boardBox.w > 0
      ? { W: camDims.W, H: camDims.H, s0: camS0, z: camZ, tx: camPan[0], ty: camPan[1] }
      : null
  const firstSeatPick =
    camSeatView && groundHints.length > 0
      ? camFirstSeat(groundHints, camSeatView, camFrameInsets(camDims?.top ?? 0), camFirstRef.current)
      : null
  camFirstRef.current = firstSeatPick ? { x: firstSeatPick.x, y: firstSeatPick.y } : null
  const bossLive = raiders.find((raider) => raider.boss && !raider.turned)
  const walkerCalls: EasyWalkerCall[] = midWave
    ? raiders
        .filter((raider) => !raider.turned)
        .map((raider) => ({
          id: raider.id,
          kind: raider.kind,
          text: raider.text,
          label: raider.label,
          fresh: raider.castId !== undefined && raider.castId === loreMeet?.id,
        }))
    : []

  const rounds = nightLength(easy)
  const waveSize = waveCombat(waveIndex, easy).size
  const roundLabel = roundMark(waveIndex, rounds, easy)
  const remaining = waveSize - downed
  const boosting = phase === 'boost' && !won

  const showPace = easy && (phase === 'wave' || phase === 'boost') && !won
  const clearSpendOpen = easy && boosting && spendOpen && !upgradeAt && !placeArm
  const clearHelpOpen = easy && boosting && helpOpen && !upgradeAt && !placeArm

  const heartShown = Math.min(DEFEND_HEARTS, Math.max(0, Math.floor(hearts) || 0))
  const hud = (
    <>
    <p
      ref={hudRef}
      className="defend-hud"
      aria-live="polite"
      data-nw-seed={nightSeed ?? undefined}
    >
      {phase === 'wave' ? (
        <span className="defend-wave">{roundLabel}</span>
      ) : null}
      {phase === 'lost' ? null : (
        <span
          className={`defend-hearts${mendShield ? ' is-mend-shield' : ''}${mendOn ? ' is-mend-pop' : ''}`}
          data-hearts={heartShown}
          data-heart-cap={DEFEND_HEARTS}
        >
          {Array.from({ length: DEFEND_HEARTS }, (_, index) => {
            const full = index < heartShown
            const dropped = heartDrop && index >= heartDrop.at && index < heartDrop.at + heartDrop.count
            return (
              <span
                key={index}
                className={`defend-heart-slot${full ? ' is-on' : ' is-empty'}${dropped ? ' is-drop' : ''}`}
                data-heart-slot={full ? 'full' : 'empty'}
              >
                {full ? '♥' : '♡'}
              </span>
            )
          })}
          {mendShield ? <span className="nw-mend-hold">Gate</span> : null}
          {powerBanner ? <span className="nw-power-chip">{powerBanner}</span> : null}
        </span>
      )}
      {heartPop ? (
        <span className="defend-heart-gain" data-heart-gain="+1">
          +1
        </span>
      ) : null}
      <span className={`defend-count ${combo > 1 ? 'is-combo' : ''}`}>
        {phase === 'boost'
          ? runSparks > 0
            ? `Level up · ${runSparks} spark${runSparks === 1 ? '' : 's'}`
            : 'Level up'
          : phase === 'wave'
            ? easy
              ? combo > 1
                ? `×${combo}  ${remaining} left`
                : `TAP ${remaining} left`
              : combo > 1
                ? `×${combo}  ${remaining} left`
                : `${remaining} left · TAP`
            : `${planted.length} planted`}
      </span>
    </p>
    {showPace ? (
      <NightPaceControl waveIndex={waveIndex} fastOn={fastOn} onToggle={togglePace} />
    ) : null}
    </>
  )

  // Pale Begin and the plant line follow how many lamps are standing, not ring slots.
  const jumpSearch = typeof window === 'undefined' ? '' : window.location.search
  const nwPlaytestJump = nightWatchJumpAllowed(jumpSearch, readNightWatchDebug())
  const nwWaveBannerCueProbe =
    typeof window !== 'undefined' &&
    new URLSearchParams(jumpSearch).get('nwWaveBannerCueProbe') === '1' &&
    nwPlaytestJump
  const nwWaveBannerCueHoldMut =
    typeof window !== 'undefined' &&
    new URLSearchParams(jumpSearch).get('nwWaveBannerCueHoldMut') === '1' &&
    nwPlaytestJump
  const nwWaveBannerShotHoldMut =
    typeof window !== 'undefined' &&
    new URLSearchParams(jumpSearch).get('nwWaveBannerShotHoldMut') === '1' &&
    nwPlaytestJump
  if (midWave && easyTap && tapAt && tapTarget && !walkInHeld(tapTarget, walkNow)) {
    const snap = {
      x: tapAt.x,
      y: tapAt.y,
      gait: tapTarget.gait,
      boss: tapTarget.boss,
      turned: tapTarget.turned,
    }
    lastWaveCueSnapRef.current = snap
    if (nwWaveBannerCueProbe) lastCuePlateRef.current = { x: tapAt.x, y: tapAt.y }
  }
  const bannerCueProbePlate =
    nwWaveBannerCueProbe && phase === 'boost' && survivedRound != null ? lastCuePlateRef.current : null
  const waveBannerCueHoldPlate =
    nwWaveBannerCueHoldMut && phase === 'boost' && survivedRound != null ? lastWaveCueSnapRef.current : null
  const playtestBare =
    easy &&
    nightWatchLampCap(jumpSearch) === 0 &&
    nightWatchJumpAllowed(jumpSearch, readNightWatchDebug())
  const awaitingLamp = planted.length < 1 && !playtestBare
  // One gold cue: the edge arrow shows only while no ring is in view.
  const seatArrow =
    camSeatView && !firstSeatPick && groundHints.length > 0 && easy && phase === 'plant' && awaitingLamp
      ? camSeatArrow(groundHints, camSeatView, camFrameInsets(camDims?.top ?? 0))
      : null
  const walkerArrow =
    camSeatView && camCuePlateRef.current && midWave && easyTap
      ? (() => {
          const share = camMarkerShare(
            camCuePlateRef.current,
            NW_CUE_FACE_R,
            camSeatView,
            camFrameInsets(camDims?.top ?? 0),
          )
          return share + 1e-6 < NW_CUE_ARROW_HIDE_SHARE
            ? camPointArrow(camCuePlateRef.current, camSeatView, camFrameInsets(camDims?.top ?? 0))
            : null
        })()
      : null
  const mapArrow = seatArrow ?? walkerArrow
  arrowTargetRef.current = seatArrow ? { x: seatArrow.seat.x, y: seatArrow.seat.y } : camCuePlateRef.current
  if (hadMapArrowRef.current && !mapArrow && (arrowPress.current !== null || camPointerDown.current > 0)) {
    abortArrowPointer()
  }
  hadMapArrowRef.current = !!mapArrow

  const tip =
    phase === 'wave'
      ? easy
        ? null
        : HARD_WAVE_TIP
      : phase === 'plant'
        ? easy
          ? EASY.nightPlant
          : HARD_PLANT_TIP
        : phase === 'boost' && !won
          ? easy
            ? null
            : 'Tap a planted lamp or a tool on the right to spend sparks.'
          : null

  const skillTray = (
    <NightSkillTray
      waveIndex={waveIndex}
      now={skillNow}
      readyAt={skillReady}
      pulseId={pulseId}
      onCast={castSkill}
    />
  )

  // A normal Easy night shows the list before the first lamp. A seed, a real nwMap, or a round jump skips it.
  const showMapSheet = easy && phase === 'plant' && planted.length < 1 && !won && !mapChosen
  const mapSheet = showMapSheet ? (
    <div className="nw-map-overlay" role="dialog" aria-label="Choose a map" data-map-overlay="yes">
      <NightMapPicker
        mapId={mapId}
        isOpen={(id) => mapIsOpen(id, progress.defense)}
        onPick={(id) => {
          setSessionMap(id)
          if (mapIsOpen(id, progress.defense)) chooseNightMap(id)
          setMapChosen(true)
        }}
      />
    </div>
  ) : null

  const docks = (
    <>
      {camOn ? (
        <button
          type="button"
          className="nw-cam-recenter"
          aria-label="Recenter map"
          onPointerDown={recenterDown}
          onPointerUp={recenterUp}
          onPointerCancel={() => {
            recenterPress.current = null
          }}
          onClick={() => {
            recenterClickSeen.current = true
            pressRecenter()
          }}
        />
      ) : null}
      {mapArrow && camDims && camUserZ <= NW_CAMERA_ZOOM_EASY + 1e-3 ? (
        <button
          type="button"
          className="nw-seat-arrow"
          aria-label={seatArrow ? 'Show the open seat' : 'Show the glowing walker'}
          data-seat-arrow={seatArrow ? 'yes' : undefined}
          data-walker-arrow={walkerArrow ? 'yes' : undefined}
          style={{
            left: mapArrow.x - NW_ARROW_R,
            top: camDims.top + mapArrow.y - NW_ARROW_R,
            transform: `rotate(${mapArrow.angle}deg)`,
          }}
          onPointerDown={arrowDown}
          onPointerUp={arrowUp}
          onPointerCancel={abortArrowPointer}
          onLostPointerCapture={() => {
            if (arrowPress.current) abortArrowPointer()
          }}
          onClick={() => {
            arrowClickSeen.current = true
            pressSeatArrow()
          }}
        />
      ) : null}
      {tapReadoutOn && (phase === 'wave' || phase === 'boost' || phase === 'lost') ? (
        <p
          className="nw-tap-readout"
          role="status"
          data-tap-hits={tapHits}
          data-tap-misses={tapMisses}
          data-tap-damage={tapDamage}
          data-miss-dark={tapWhy.dark}
          data-miss-fog={tapWhy.fog}
          data-miss-soaked={tapWhy.soaked}
          data-miss-board-near={tapWhy['board-near']}
          data-miss-late={tapWhy.late}
          data-stray={tapStray}
          data-boss-hp={bossLive ? bossLive.hp : ''}
          data-boss-max={bossLive ? bossLive.maxHp : ''}
        >
          {easyTapReadout(
            { hits: tapHits, misses: tapMisses, damage: tapDamage, why: tapWhy, stray: tapStray },
            bossLive ? `${bossLive.hp}/${bossLive.maxHp ?? bossLive.hp}` : '—',
          )}
        </p>
      ) : null}
      {debugHarness ? (
        <div className="defend-nw-debug" role="group" aria-label="Night Watch debug playtest">
          <p className="defend-nw-debug-label">Debug · test only</p>
          <button
            type="button"
            className={`btn defend-nw-debug-toggle${debugPaused ? ' is-paused' : ''}`}
            onClick={() => setDebugPaused((on) => !on)}
          >
            {debugPaused ? 'Resume walkers' : 'Pause walkers'}
          </button>
          {debugPaused ? (
            <p className="defend-nw-debug-hint">Walkers frozen — read the cue, tap the glowing face.</p>
          ) : null}
        </div>
      ) : null}
      {phase === 'wave' && !won ? (
        <div className="defend-kits nw-skill-tray" role="group" aria-label="Skills">
          {candleOpen ? (
            <button
              type="button"
              className="btn defend-new-lamp defend-candle-lamp"
              data-candle-lamp="yes"
              data-candle-cost={CANDLE_COST}
              aria-label={`Candle, ${CANDLE_COST} sparks`}
              aria-pressed={isCandle(placeArm) ? true : undefined}
              onClick={(event) => {
                event.stopPropagation()
                armCandle()
              }}
            >
              {`Candle ${CANDLE_COST}✦`}
            </button>
          ) : null}
          {bellOpen ? (
            <button
              type="button"
              className="btn defend-new-lamp defend-bell-lamp"
              data-bell-lamp="yes"
              data-bell-cost={BELL_COST}
              aria-label={`Bell, ${BELL_COST} sparks`}
              aria-pressed={isBell(placeArm) ? true : undefined}
              onClick={(event) => {
                event.stopPropagation()
                armBell()
              }}
            >
              {`Bell ${BELL_COST}✦`}
            </button>
          ) : null}
          {incenseOpen ? (
            <button
              type="button"
              className="btn defend-new-lamp defend-incense-lamp"
              data-incense-lamp="yes"
              data-incense-cost={INCENSE_COST}
              aria-label={`Incense, ${INCENSE_COST} sparks`}
              aria-pressed={isIncense(placeArm) ? true : undefined}
              onClick={(event) => {
                event.stopPropagation()
                armIncense()
              }}
            >
              {`Incense ${INCENSE_COST}✦`}
            </button>
          ) : null}
          {crossOpen ? (
            <button
              type="button"
              className="btn defend-new-lamp defend-cross-lamp"
              data-cross-lamp="yes"
              data-cross-cost={CROSS_COST}
              aria-label={`Cross, ${CROSS_COST} sparks`}
              aria-pressed={isCross(placeArm) ? true : undefined}
              onClick={(event) => {
                event.stopPropagation()
                armCross()
              }}
            >
              {`Cross ${CROSS_COST}✦`}
            </button>
          ) : null}
          {skillTray}
        </div>
      ) : null}
      {phase === 'lost' ? (
        <div className="defend-lost">
          <p>
            {easy
              ? `The night won this time. You reached round ${waveIndex + 1}.`
              : 'Porch flickered. Turn them again.'}
          </p>
          {easy && crownLoss ? (
            <p className="defend-crown-loss" role="status" aria-live="assertive" data-crown-loss="yes">
              {CROWN_GATE_LINE}
            </p>
          ) : null}
          {easy ? (
            <>
              <p
                className="defend-hearts"
                data-hearts={0}
                data-heart-cap={DEFEND_HEARTS}
                data-heart-slots={DEFEND_HEARTS}
              >
                {Array.from({ length: DEFEND_HEARTS }, (_, index) => (
                  <span key={index} className="defend-heart-slot is-empty" data-heart-slot="empty">
                    ♡
                  </span>
                ))}
              </p>
              <p className="defend-hearts-left" data-hearts-left={0}>
                Hearts left: 0
              </p>
            </>
          ) : null}
          <button type="button" className="btn primary" onClick={retry}>
            Try again
          </button>
        </div>
      ) : null}
      {phase === 'boost' && !won ? (
        <div
          className={`defend-boost${easy ? ' is-clear-bar' : ''}${clearSpendOpen ? ' is-spend-open' : ''}${clearHelpOpen ? ' is-help-open' : ''}`}
        >
          {easy ? (
            <p className="defend-clear-note" data-clear-note={toolLock ? 'yes' : 'no'} role="status">
              {toolLock ?? ''}
            </p>
          ) : null}
          <p className="defend-boost-status" role="status">
            {easy ? `Round ${waveIndex + 1} clear` : `Wave ${waveIndex + 1} clear`}
            {easy && bossBonus > 0 ? (
              <span className="defend-boss-bonus" data-boss-bonus={bossBonus}>
                {` · Boss down +${bossBonus} sparks`}
              </span>
            ) : null}
            {easy && clearSpark > 0 ? (
              <span className="defend-clear-spark" data-clear-spark={clearSpark}>
                {' +1 spark'}
              </span>
            ) : null}
            {` · spend sparks`}
            {boostNote ? ` · ${boostNote}` : ''}
          </p>
          {easy ? (
            <div className="defend-clear-row">
              <button type="button" className="btn primary defend-continue" onClick={continueFromBoost}>
                Continue
              </button>
              <button
                type="button"
                className="btn defend-new-lamp"
                data-lamp-cost={EASY_LAMP_COST}
                data-new-lamp="yes"
                aria-label={`New lamp, ${EASY_LAMP_COST} sparks`}
                aria-pressed={placeArm && !isCandle(placeArm) && !isBell(placeArm) && !isIncense(placeArm) && !isCross(placeArm) ? true : undefined}
                onPointerDown={trackNewLamp}
                onClick={() => {
                  if (swallowNewLampClick.current) {
                    swallowNewLampClick.current = false
                    return
                  }
                  armUnplantedLamp()
                }}
              >
                {`New lamp ${EASY_LAMP_COST}✦`}
              </button>
              {candleOpen && !Object.values(plants).some((type) => isCandle(type)) ? (
                <p className="defend-candle-name" data-candle-name="yes">
                  {CANDLE_DOCK_NAME}
                </p>
              ) : null}
              {candleOpen ? (
                <button
                  type="button"
                  className="btn defend-new-lamp defend-candle-lamp"
                  data-candle-lamp="yes"
                  data-candle-cost={CANDLE_COST}
                  aria-label={`Candle, ${CANDLE_COST} sparks`}
                  aria-pressed={isCandle(placeArm) ? true : undefined}
                  onClick={(event) => {
                    event.stopPropagation()
                    armCandle()
                  }}
                >
                  {`Candle ${CANDLE_COST}✦`}
                </button>
              ) : null}
              {bellOpen ? (
                <button
                  type="button"
                  className="btn defend-new-lamp defend-bell-lamp"
                  data-bell-lamp="yes"
                  data-bell-cost={BELL_COST}
                  aria-label={`Bell, ${BELL_COST} sparks`}
                  aria-pressed={isBell(placeArm) ? true : undefined}
                  onClick={(event) => {
                    event.stopPropagation()
                    armBell()
                  }}
                >
                  {`Bell ${BELL_COST}✦`}
                </button>
              ) : null}
              {incenseOpen ? (
                <button
                  type="button"
                  className="btn defend-new-lamp defend-incense-lamp"
                  data-incense-lamp="yes"
                  data-incense-cost={INCENSE_COST}
                  aria-label={`Incense, ${INCENSE_COST} sparks`}
                  aria-pressed={isIncense(placeArm) ? true : undefined}
                  onClick={(event) => {
                    event.stopPropagation()
                    armIncense()
                  }}
                >
                  {`Incense ${INCENSE_COST}✦`}
                </button>
              ) : null}
              {crossOpen ? (
                <button
                  type="button"
                  className="btn defend-new-lamp defend-cross-lamp"
                  data-cross-lamp="yes"
                  data-cross-cost={CROSS_COST}
                  aria-label={`Cross, ${CROSS_COST} sparks`}
                  aria-pressed={isCross(placeArm) ? true : undefined}
                  onClick={(event) => {
                    event.stopPropagation()
                    armCross()
                  }}
                >
                  {`Cross ${CROSS_COST}✦`}
                </button>
              ) : null}
              <button
                type="button"
                className="btn defend-clear-spend"
                aria-expanded={clearSpendOpen}
                onClick={() => {
                  setHelpOpen(false)
                  const hadCard = Boolean(upgradeAtRef.current)
                  if (hadCard) closeUpgrade(true)
                  setSpendOpen((open) => (hadCard ? true : !open))
                }}
              >
                {clearSpendOpen ? 'Hide' : 'Spend'}
              </button>
              <button
                type="button"
                className="btn defend-clear-help"
                aria-expanded={clearHelpOpen}
                aria-label="How to spend sparks"
                onClick={() => {
                  setSpendOpen(false)
                  const hadCard = Boolean(upgradeAtRef.current)
                  if (hadCard) closeUpgrade(true)
                  setHelpOpen((open) => (hadCard ? true : !open))
                }}
              >
                ?
              </button>
            </div>
          ) : null}
          {!easy || clearSpendOpen ? (
            <div className="defend-spark-choices" role="group" aria-labelledby="defend-spark-pick">
              <p id="defend-spark-pick" className="defend-spark-choices-label">
                {easy ? EASY.nightBoostPick : 'Skills'}
              </p>
              {skillTray}
            </div>
          ) : null}
          {clearHelpOpen ? <p className="defend-tip">{EASY.nightBoost}</p> : null}
          {easy ? null : (
            <button type="button" className="btn primary defend-continue" onClick={continueFromBoost}>
              Continue
            </button>
          )}
        </div>
      ) : null}
      {(phase === 'plant' || planted.length < 1) &&
      !showMapSheet &&
      phase !== 'lost' &&
      phase !== 'boost' &&
      !won ? (
        <>
          <button
            type="button"
            className={`btn primary xl defend-go${awaitingLamp ? ' is-awaiting-plant' : ' is-after-plant'}`}
            onPointerDown={beginDown}
            onPointerUp={beginUp}
            onPointerCancel={() => {
              beginPress.current = null
            }}
            onClick={(event) => {
              beginClickSeen.current = true
              pressBegin(event.currentTarget.className)
            }}
            disabled={(awaitingLamp || arming || phase !== 'plant') && !(easy && awaitingLamp && phase === 'plant' && !arming)}
            aria-disabled={awaitingLamp || arming || phase !== 'plant' ? true : undefined}
            aria-describedby={
              easy && placeToast === LAMP_BEGIN_MISS
                ? 'nw-place-toast'
                : easy && awaitingLamp
                  ? 'defend-plant-first'
                  : undefined
            }
          >
            {easy ? EASY.nightDo : 'The road is coming'}
          </button>
          {easy && awaitingLamp ? (
            <p
              className={`defend-plant-first${plantPulse ? ' is-pulse' : ''}`}
              id="defend-plant-first"
              data-plant-pulse={plantPulse ? 'yes' : undefined}
            >
              {EASY.nightPlantFirst}
            </p>
          ) : null}
          {candleOpen && phase === 'plant' ? (
            <button
              type="button"
              className="btn defend-new-lamp defend-candle-lamp"
              data-candle-lamp="yes"
              data-candle-cost={CANDLE_COST}
              aria-label={`Candle, ${CANDLE_COST} sparks`}
              aria-pressed={isCandle(placeArm) ? true : undefined}
              onClick={(event) => {
                event.stopPropagation()
                armCandle()
              }}
            >
              {`Candle ${CANDLE_COST}✦`}
            </button>
          ) : null}
          {bellOpen && phase === 'plant' ? (
            <button
              type="button"
              className="btn defend-new-lamp defend-bell-lamp"
              data-bell-lamp="yes"
              data-bell-cost={BELL_COST}
              aria-label={`Bell, ${BELL_COST} sparks`}
              aria-pressed={isBell(placeArm) ? true : undefined}
              onClick={(event) => {
                event.stopPropagation()
                armBell()
              }}
            >
              {`Bell ${BELL_COST}✦`}
            </button>
          ) : null}
          {incenseOpen && phase === 'plant' ? (
            <button
              type="button"
              className="btn defend-new-lamp defend-incense-lamp"
              data-incense-lamp="yes"
              data-incense-cost={INCENSE_COST}
              aria-label={`Incense, ${INCENSE_COST} sparks`}
              aria-pressed={isIncense(placeArm) ? true : undefined}
              onClick={(event) => {
                event.stopPropagation()
                armIncense()
              }}
            >
              {`Incense ${INCENSE_COST}✦`}
            </button>
          ) : null}
          {crossOpen && phase === 'plant' ? (
            <button
              type="button"
              className="btn defend-new-lamp defend-cross-lamp"
              data-cross-lamp="yes"
              data-cross-cost={CROSS_COST}
              aria-label={`Cross, ${CROSS_COST} sparks`}
              aria-pressed={isCross(placeArm) ? true : undefined}
              onClick={(event) => {
                event.stopPropagation()
                armCross()
              }}
            >
              {`Cross ${CROSS_COST}✦`}
            </button>
          ) : null}
        </>
      ) : null}
      {toolLock && !(easy && phase === 'boost') ? (
        <p className="match-toast" role="status">
          {toolLock}
        </p>
      ) : null}
      {tip ? <p className="defend-tip">{tip}</p> : null}
      {easy && boosting ? null : (
        <p className="defend-angel-help" aria-hidden="true">
          {ANGEL_STICKER}
        </p>
      )}
    </>
  )

  const rail = (
    <DefendAbilityBar
      progress={progress}
      easy={easy}
      ability={ability}
      setAbility={(id) => {
        flushSync(() => {
          setAbility(id)
          setLampPicked(true)
        })
      }}
      setToolLock={setToolLock}
      firing={firing}
      firingId={firingId}
      plantedTypes={Object.values(plants)}
      unlocked={unlocked}
      runTier={runTier}
      runPaths={runPaths}
      sparks={runSparks}
      boosting={boosting}
      placing={easy && !won && phase !== 'lost'}
      paidPlace={easy && !won && (phase === 'wave' || phase === 'boost')}
      lampArmed={placeArm}
      onArmPlace={armPlace}
      onLampDrag={onLampDrag}
      onCardPress={onCardPress}
      onBoostCardPointer={() => {
        if (easy && phase === 'boost') clearCardAt.current = performance.now()
      }}
      playtestSteps={tapReadoutOn}
      roundIndex={waveIndex}
      onBoost={boostTool}
      onOpenTree={openPlantedTree}
      emptyShake={emptyShake}
    />
  )

  return (
    <main
      className={`defend-page ${taught ? 'is-puzzle' : 'is-teach'} ${arming ? 'is-arming' : ''} ${won ? 'is-win' : ''} ${shake ? 'is-shake' : ''} ${leakFlash ? 'is-leak' : ''} ${firing ? 'is-firing' : ''} ${stillOn ? 'is-still' : ''} ${mendOn ? 'is-mend' : ''} ${mendShield ? 'is-mend-shield' : ''} ${debugFrozen ? 'is-nw-debug-freeze' : ''} ${easy ? 'is-easy-watch' : ''} ${easyTap ? 'is-easy-tap' : ''} ${boosting ? 'is-boost' : ''} ${clearPanelFolded(boosting, placeArm) ? 'is-clear-fold' : ''} ${phase === 'lost' ? 'is-lost' : ''} ${boosting && runSparks < 1 ? 'is-spark-broke' : ''} ${showMapSheet ? 'is-map-sheet' : ''} ${easy && phase === 'plant' && awaitingLamp ? 'is-need-lamp' : ''} ${cardOn ? 'is-card-on' : ''} ${easy && (phase === 'plant' || placeArm) ? 'is-placing' : ''} ${easy && !won && (phase === 'wave' || phase === 'boost') ? 'is-shop' : ''}`}
      data-lamp-picked={easy && lampPicked ? 'yes' : undefined}
      aria-label={WATCH_TITLE}
      data-night-map={mapId}
    >
      {after ? (
        easy && mapId === 'a2' ? (
          <FarHillsUnlock
            held={`The night held after round ${rounds}.`}
            home={EASY.home}
            onHome={() => onNavigate({ name: 'hub' })}
            onPlay={() => {
              chooseNightMap('far-hills')
              onFreshNight?.()
            }}
          />
        ) : easy ? (
          <section className="nw-far-hills" aria-label="Night held">
            <h1 className="nw-far-hills-title">Night held</h1>
            <p className="nw-far-hills-held">{`The night held after round ${rounds}.`}</p>
            <button type="button" className="btn primary xl nw-far-hills-home" onClick={() => onNavigate({ name: 'hub' })}>
              {EASY.home}
            </button>
          </section>
        ) : (
          <>
            <article className="stored-line" aria-label="Love tip">
              <p className="eyebrow">Love tip</p>
              <p className="stored-claim">{loveHowTo(easy)}</p>
            </article>
            <TownReturn
              who="juniper"
              line="Night held. The road turned toward heaven."
              action="See the town"
              onGo={() => onNavigate({ name: 'hub' })}
            />
          </>
        )
      ) : (
        <>
          {easy ? (
            <h1 className="nw-sr-only">{EASY.nightLead}</h1>
          ) : (
            <>
              <p className="eyebrow">{WATCH_KICKER}</p>
              <h1 className="defend-title">
                {phase === 'wave'
                  ? 'Turn them toward heaven.'
                  : phase === 'boost'
                    ? 'Spend sparks. Tap a tool.'
                    : WATCH_LEAD}
              </h1>
            </>
          )}
          <UiShell
            shake={shake}
            won={won}
            hud={hud}
            coin={
              // 1.4.387: Easy hides Insight. Plant, Pull, and waves never change that journal tally, so a fresh diamond stays 0. Rail 1s are the plant slots. Sparks stay on the star.
              easy ? null : <CoinRead count={insightScore(progress)} label="Insight" />
            }
            balloon={<MoneyBalloon count={runSparks} label="Sparks" gain={sparkPop} spend={sparkSpend} spent={sparkSpent} />}
            rail={rail}
            docks={docks}
            sheet={mapSheet}
          >
            {easy && missCue !== 'off' ? (
              <p className={`nw-miss-toast${missCue === 'out' ? ' is-leaving' : ''}`} aria-hidden="true">
                {EASY.nightMiss}
              </p>
            ) : null}
            <div
              className="nw-cam"
              data-nw-cam={camOn ? 'on' : 'off'}
              ref={camRef}
              tabIndex={camOn ? 0 : -1}
              role={camOn ? 'group' : undefined}
              aria-label={camOn ? 'Map view. Use the arrow keys to look around.' : undefined}
              onPointerDownCapture={camDown}
              onPointerMoveCapture={camMove}
              onPointerUpCapture={camUp}
              onPointerCancelCapture={camUp}
              onClickCapture={camEatClick}
              onKeyDown={camKey}
              onFocusCapture={camFocus}
              onScroll={camOn ? camScroll : undefined}
              onDragStart={camOn ? (event) => event.preventDefault() : undefined}
            >
              <div className="nw-pan" ref={panRef}>
                <div
                  className="nw-zoom"
                  style={camOn ? { transform: `scale(${camZ})`, width: (798 * camS0), height: (1134 * camS0) } : undefined}
                >
                <DefendNightBoard
                  boardRef={boardRef}
                  viewBox={camOn ? '0 0 798 1134' : plateFill ? boardFillBox(boardBox) : boardViewBox(boardBox)}
                  shake={shake}
                  won={won}
                  phase={phase}
                  waveSurvivedHold={easy && survivedRound != null}
                  waveBannerCueHoldMut={nwWaveBannerCueHoldMut}
                  waveBannerShotHoldMut={nwWaveBannerShotHoldMut}
                  bannerCueProbePlate={bannerCueProbePlate}
                  waveBannerCueHoldPlate={waveBannerCueHoldPlate}
                  fireBest={fireBest}
                  fireAtRaider={fireAtRaider}
                  easyTap={easyTap}
                  pads={pads}
                  planted={planted}
                  progress={progress}
                  raiders={raiders}
                  raiderAt={raiderAt}
                  walkIn={walkIn}
                  ability={ability}
                  towerType={plants}
                  unlocked={unlocked}
                  flash={flash}
                  togglePad={togglePad}
                  fire={fire}
                  shots={shots}
                  easy={easy}
                  blasts={blasts}
                  tapTarget={tapTarget}
                  tapPos={tapPos}
                  tapJuice={tapJuice}
                  walkerCalls={easy ? [] : walkerCalls}
                  loreLine={easy ? null : (loreMeet?.line ?? null)}
                  runTier={runTier}
                  runPaths={runPaths}
                  boosting={boosting}
                  onBoostTower={boostSelectedTool}
                  onUpgradePath={boostSelectedPath}
                  onArmPathBuy={armPathBuy}
                  onBuyBright={buyBright}
                  showBright={brightRoundOpen(waveIndex)}
                  upgradeAt={upgradeAt}
                  onOpenUpgrade={openUpgrade}
                  roundIndex={waveIndex}
                  spawnLog={easy && debugPanel}
                  upFlashId={upFlash}
                  plantIgniteIds={plantIgniteIds}
                  lampHop={lampHop}
                  clearCheer={clearCheer}
                  levelBurst={
                    levelBurst && upgradeAt === levelBurst.plotId
                      ? { from: levelBurst.from, to: levelBurst.to }
                      : null
                  }
                  upgradePoint={upgradePoint}
                  boardBox={boardBox}
                  runSparks={runSparks}
                  onPullLamp={
                    phase === 'plant' || phase === 'boost' ? pullUpgradeLamp : undefined
                  }
                  pullSparks={upgradeAt ? pullSparksFor(upgradeAt) : 0}
                  onCloseUpgrade={closeUpgrade}
                  heldLessons={progress.held}
                  playtestSteps={tapReadoutOn}
                  onOpenLessons={openLockInLessons}
                  onBoardTap={closeUpgrade}
                  onPlacePointer={onPlacePointer}
                  ghost={ghost}
                  groundHints={groundHints}
                  firstSeatAt={camOn ? firstSeatPick : undefined}
                  reachMiss={reachMiss}
                  plateFill={plateFill}
                  cam={camOn && boardBox.w > 0 ? { s0: camS0, z: camZ, tx: camPan[0], ty: camPan[1] } : undefined}
                  map={playingMap?.plate}
                  roadD={roadD}
                  porchCandy={!playingMap}
                  roadLabel={
                    playingMap
                      ? `Night road through ${playingMap.name}`
                      : 'Night road through Silver City'
                  }
                  armorFrom={tuneRef.current.armorFrom}
                  cueNudge={cueNudge}
                  mapFeatures={playingMap?.mapFeatures}
                  pops={pops}
                  mapId={mapId}
                />
                </div>
              </div>
            </div>
            {phase === 'wave' ? (
              <div className="nw-wave-overlay">
                <span className="defend-wave">{roundLabel}</span>
              </div>
            ) : null}
            {easy && crownHold ? (
              <p className="nw-crown-hold" data-crown-hold="armed" aria-hidden="true">
                Crown
              </p>
            ) : null}
            {crownLive ? (
              <p
                className={`nw-crown-live${crownLive === 'Held!' ? ' is-hold' : ''}`}
                role="status"
                aria-live="assertive"
                data-crown-live={crownLive}
                data-crown-t={bossLive ? bossLive.t.toFixed(3) : ''}
                data-crown-hp={bossLive ? String(bossLive.hp) : ''}
                data-hearts={heartShown}
              >
                {crownLive}
              </p>
            ) : null}
            {easy && countDigit != null ? (
              <p className="nw-wave-count" data-wave-count={countDigit} aria-hidden="true">
                {countDigit}
              </p>
            ) : null}
            {easy && survivedRound != null ? (
              <p className="nw-wave-survived" data-wave-survived={survivedRound} role="status">
                <span className="nw-wave-survived-title">Wave survived!</span>
                <span className="nw-wave-survived-round">{`Round ${survivedRound}`}</span>
              </p>
            ) : null}
            {easy && placeToast ? (
              <p className="nw-place-toast" id="nw-place-toast" role="status" data-place-toast="yes">
                {placeToast}
              </p>
            ) : null}
            {easy && phase === 'plant' ? (
              <p className="nw-skill-toast" role="status">
                New skill · Still
              </p>
            ) : null}
            {easy && phase === 'plant' && waveIndex === 0 && playingMap?.featureNote ? (
              <p className="nw-skill-toast is-feature" role="status">
                {playingMap.featureNote}
              </p>
            ) : null}
            {mapMissing ? (
              <p className="nw-skill-toast nw-map-toast" role="status" data-map-missing="yes">
                Map not found
              </p>
            ) : null}
            {unlockNote ? (
              <p
                className="nw-skill-toast nw-map-toast"
                role="status"
                data-nw-unlock-toast={
                  easy && survivedRound != null && unlockNote && waveIndex >= 17 ? 'yes' : undefined
                }
                data-nw-wave-stack={easy && survivedRound != null && unlockNote && waveIndex >= 23 ? 'yes' : undefined}
              >
                {unlockNote}
              </p>
            ) : null}
            {skillNote ? (
              <p className="nw-skill-toast is-mid" role="status">
                {`New skill · ${KIT_LABEL[skillNote]}`}
              </p>
            ) : null}
            {candleNote ? (
              <p className="nw-skill-toast is-candle" role="status">
                {CANDLE_INTRO}
              </p>
            ) : null}
            {createPortal(
              <>
                {stillOn ? <div className="nw-still-veil" aria-hidden="true" /> : null}
                {mendShield ? <div className="nw-mend-shield" aria-hidden="true" /> : null}
                {powerBanner ? (
                  <p
                    className={`nw-power-banner${powerBanner === 'Boss!' ? ' is-boss' : powerBanner === CROWN_THROUGH_LINE ? ' is-boss' : powerBanner.startsWith('Mend') || powerBanner === 'Held' || powerBanner === 'Held!' ? ' is-mend' : ' is-still'}`}
                    role="status"
                  >
                    {powerBanner}
                  </p>
                ) : null}
              </>,
              document.body,
            )}
          </UiShell>
        </>
      )}
      <WinBurst play={won && !juiceDone} stamp="Night held!" />
    </main>
  )
}
