export type ChallengeKind = 'sequence' | 'build-argument' | 'match' | 'sort' | 'link'

/** Candy picture-marks for early boards. Later walks may omit these. */
export type GemId = 'lamp' | 'seed' | 'heart' | 'star' | 'cup' | 'tree' | 'door' | 'coin'

/** Full-tile match pictures. Names are the readable idea, not a gem catalog. */
export type MatchSceneId =
  | GemId
  | 'expand'
  | 'bind'
  | 'tidy'
  | 'dial'
  | 'witnesses'
  | 'reluctant'
  | 'clock'
  | 'judea'
  | 'redness'
  | 'aboutness'
  | 'mindgap'
  | 'truenorth'
  | 'crowd'
  | 'cells'
  | 'band'
  | 'pasture'
  | 'first'
  | 'twelve'
  | 'welcome'
  | 'mindsky'
  | 'mercy-road'

export interface SortTile {
  id: string
  text: string
  bin: 'keep' | 'discard'
  gem?: GemId
  /** Why this Keep can be today’s takeaway — required when several Keeps share a board. */
  why?: string
}

export interface SortChallenge {
  kind: 'sort'
  id: string
  title: string
  idea?: string
  prompt: string
  context?: string
  keepLabel: string
  discardLabel: string
  tiles: SortTile[]
  teachOnWrong: string
  deeper?: string
}

export interface SequenceItem {
  id: string
  text: string
  gem?: GemId
  /** Key in SEQUENCE_ART. Optional — the strip falls back to story art, foundation art, then a GemMark. */
  art?: string
  /** Short slot line while the strip is in play. Tray and Hard win keep `text`. */
  shortCaption?: string
  /** Easy tray line. Hard keeps `text`. */
  easyText?: string
  /** Easy slot line. Hard keeps `shortCaption`. */
  easyShortCaption?: string
  /** Easy win line. Shorter than `text` so the picture stays taller than the caption. */
  winCaption?: string
  /** Word already inside `text` to set in bold, so similar pictures stay distinct. */
  role?: string
  /** Bold word inside `easyText`. Hard keeps `role`. */
  easyRole?: string
}

export interface SequenceChallenge {
  kind: 'sequence'
  id: string
  title: string
  idea?: string
  prompt: string
  context?: string
  items: SequenceItem[]
  teachOnWrong: string
  deeper?: string
}

export interface ArgumentSlot {
  id: string
  role: 'premise' | 'conclusion'
  label: string
  correctCardId: string
}

export interface ArgumentCard {
  id: string
  text: string
  distractor?: boolean
}

export interface BuildArgumentChallenge {
  kind: 'build-argument'
  id: string
  title: string
  idea?: string
  prompt: string
  context?: string
  slots: ArgumentSlot[]
  cards: ArgumentCard[]
  teachOnWrong: string
  deeper?: string
}

export interface MatchPair {
  id: string
  left: string
  right: string
  gem?: GemId
  scene?: MatchSceneId
}

export interface MatchChallenge {
  kind: 'match'
  id: string
  title: string
  idea?: string
  prompt: string
  context?: string
  pairs: MatchPair[]
  teachOnWrong: string
  deeper?: string
}

export type LinkKind = 'idea' | 'place' | 'person'

export interface LinkNode {
  id: string
  kind: LinkKind
  text: string
  /** Person chip — candy portrait. */
  who?: 'river' | 'juniper' | 'mercy' | 'silas' | 'nora' | 'ansel' | 'cosmo' | 'hope'
  /** Place chip — town plot. */
  plotId?: string
  /** Idea chip — existing evidence / walk id. */
  evidenceId?: string
}

export interface LinkTriple {
  id: string
  ideaId: string
  placeId: string
  personId: string
}

export interface LinkChallenge {
  kind: 'link'
  id: string
  title: string
  idea?: string
  prompt: string
  context?: string
  nodes: LinkNode[]
  triples: LinkTriple[]
  teachOnWrong: string
  deeper?: string
}

export type Challenge =
  | SequenceChallenge
  | BuildArgumentChallenge
  | MatchChallenge
  | SortChallenge
  | LinkChallenge

export interface Area {
  id: string
  order: number
  title: string
  shortTitle: string
  subtitle: string
  blurb: string
  intro: string[]
  icon: string
  accent: string
  challenges: Challenge[]
}

export interface JournalEntry {
  id: string
  areaId: string
  title: string
  kicker: string
  body: string[]
  sources: string[]
  unlockAfter: string
}

export type StarCount = 1 | 2 | 3

export interface MemoryTrace {
  id: string
  pillar: string
  intervalIndex: number
  nextReviewAt: string
  lastReviewAt?: string
  reviews: number
  cleanRecalls: number
  elaborated: boolean
  lastFormat?: 'A' | 'B' | 'C' | 'F'
}

export interface DefenseState {
  cleared: number
  nights: string[]
  lastNight?: string
  /** Cast ids whose first-meet story has already been shown. */
  met?: string[]
  /** Easy round 25 opened the Far Hills. */
  farHills?: boolean
  /** Map ids whose Easy unlock round has been cleared. The next map in the chain opens. */
  mazeBeat?: string[]
  /**
   * Best Easy round cleared on each map (1-based). Optional on old saves.
   * A best at the unlock round opens the next map on load. Schema stays 1.
   */
  mapBest?: Partial<Record<'a2' | 'far-hills' | 'map03' | 'map04' | 'map05' | 'map06', number>>
  /** Easy map the next night starts on. Missing means A2. Hard ignores this. */
  nightMap?: 'a2' | 'far-hills' | 'map03' | 'map04' | 'map05' | 'map06'
}

export type AppTheme = 'candy' | 'dusk' | 'parchment'

/** Night Watch walker kinds — add rows later; first slice uses these six. */
export type WalkerKind =
  | 'image-bearer'
  | 'skeptic'
  | 'pagan'
  | 'physical'
  | 'metaphysical'
  | 'spiritual'

/** Expandable tool row. Ship four now; later tools are more rows, not new board code. */
export interface WatchTool {
  id: string
  label: string
  gem: GemId
  /** Evidence ids that unlock this tool. Empty = starter (Love). */
  unlockKeys: string[]
  counters: WalkerKind[]
  /** Catalog floor (1). Live tier grows with held/recall mastery, max 3. */
  tier: number
}

/** One saved learning: claim · reason · source · anchor · picture/beat · tool. */
export interface Learning {
  id: string
  claim: string
  reason: string
  source: string
  anchor: string
  picture?: GemId
  /** Dual-code story beat. Optional on old saves; derive via learningBeat. */
  beat?: string
  toolId?: string
  acquiredAt: string
}

export interface ProgressState {
  started: boolean
  completed: string[]
  journal: string[]
  firstTry: string[]
  lastAreaId?: string
  lastChallengeId?: string
  stars: Record<string, StarCount>
  dailyDates: string[]
  lastDailyDate?: string
  streak: number
  bestStreak: number
  /** Evidence briefs successfully retrieved (claim + reason). */
  held: string[]
  memory: Record<string, MemoryTrace>
  elaborations: Record<string, string>
  lastReviewPillar?: string
  /** Night Watch — optional on old saves; normalize fills an empty watch. */
  defense: DefenseState
  /** Visual chrome. Optional on old saves; normalize defaults to candy. */
  theme: AppTheme
  /**
   * Easier words and bigger taps. Optional on old saves; normalize defaults to false.
   * Schema stays 1 — do not wipe.
   */
  easyMode: boolean
  /**
   * Encoded learnings (Acquire→Store). Optional on old saves;
   * normalize fills []. Schema stays 1 — do not wipe.
   */
  learnings: Learning[]
  /**
   * Easy teach-unlocks (story + who + where). Optional on old saves;
   * normalize fills []. Schema stays 1 — do not wipe.
   */
  taught: string[]
  /**
   * Lines taught on Easy (Learn). Optional on old saves; normalize fills [].
   * Easy loop ignores Hard taught / completed / held. Schema stays 1.
   */
  easyTaught: string[]
  /**
   * Lines held on Easy (Hold). Optional on old saves; normalize fills [].
   * Mercy stays first until ph-road is here. Schema stays 1.
   */
  easyHeld: string[]
  /**
   * Applied building looks (0–4) per lot. Optional on old saves;
   * normalize snapshots what learning already earned so the city does not vanish.
   * Schema stays 1 — do not wipe. Further looks are tapped as Upgrade.
   */
  cityBuilt: Record<string, number>
  /**
   * Hard Link-the-street triples finished this walk. Optional on old saves;
   * normalize fills []. Schema stays 1 — do not wipe. All 45 facts stay in
   * the catalog; a sitting only plays tonight’s street chunk.
   */
  streetLinked: string[]
  /**
   * Current Learn→Match→Hold tier per idea (easy / medium / hard).
   * Optional on old saves; normalize fills {}. Schema stays 1 — do not wipe.
   * Hold fail always returns this idea to easy. Best score is kept separately.
   */
  lessonTier: Record<string, 'easy' | 'medium' | 'hard'>
  /**
   * Best-tier journal points per idea (10 / 12 / 15). Optional on old saves;
   * normalize fills {}. Schema stays 1 — do not wipe.
   */
  lessonScore: Record<string, number>
  /**
   * Highest Learn teach finished per idea. Optional on old saves;
   * normalize fills {}. Schema stays 1 — do not wipe.
   */
  tierTaught: Record<string, 'easy' | 'medium' | 'hard'>
  /**
   * Bonus-word points from Easy gem Match (100 each). Not 10/12/15 Hold scores.
   * Optional on old saves; normalize fills {}. Schema stays 1 — do not wipe.
   */
  matchBonus: Record<string, number>
  /**
   * Extra Match tries banked from bonus words. Optional on old saves;
   * normalize fills {}. Schema stays 1 — do not wipe.
   */
  matchExtra: Record<string, number>
  /**
   * Gem Jar: every positive Match point ever earned. Only goes up; a miss never drains it.
   * Optional on old saves; normalize backfills from the matchBonus sum. Schema stays 1 — do not wipe.
   */
  matchLifetime: number
  /**
   * Highest Gem Jar step whose reveal card has played (0..3), so each skill reveal plays once.
   * Optional on old saves; normalize fills 0. Schema stays 1 — do not wipe.
   */
  matchSkillSeen: number
  /**
   * First local day this save was opened (YYYY-MM-DD). Optional on old
   * saves; the first boot fills it. Schema stays 1 — do not wipe.
   */
  firstSeen?: string
  /**
   * Home lamp look. Absent means Classic. Optional; schema stays 1.
   */
  lampStyle?: 'classic' | 'founders'
  /**
   * The Home Founder's Lamp line has already been shown. Optional;
   * absent means not yet. Schema stays 1.
   */
  foundersGiftSeen?: boolean
  /**
   * The once-only Bonus Sight hint line on the Match board has played.
   * Optional; absent means not yet. Schema stays 1.
   */
  matchSightCueSeen?: boolean
  /**
   * Best Easy Match finish per lesson, 1 to 3 stars. Only ever goes up. Separate from
   * `stars`, which is the Journal memory mark. Optional; absent means none. Schema stays 1.
   */
  matchStars?: Record<string, StarCount>
}

export type View =
  | { name: 'welcome' }
  | { name: 'hub'; mindPlot?: string; afterScene?: boolean }
  | { name: 'daily'; forceId?: string; debugStrip?: boolean }
  | { name: 'area'; areaId: string }
  | { name: 'challenge'; areaId: string; challengeId: string; debugStrip?: boolean }
  | {
      name: 'journal'
      focusId?: string
      autoQuiz?: boolean
      sceneRecap?: boolean
      lockInEmpty?: boolean
      debugLockIn?: boolean
    }
  | { name: 'vista' }
  | { name: 'settings' }
  | { name: 'defend' }
  | { name: 'link'; debugLine?: string }
  | { name: 'learn' }
  | { name: 'profile' }
  | { name: 'shop' }
  | { name: 'pack-street'; packId: string }
  | {
      name: 'quick-review'
      lineId: string
      skipWrite?: boolean
      /** Home Read queue — up to 3 line ids, walked in order. */
      queue?: string[]
      from?: 'home' | 'settings'
    }
