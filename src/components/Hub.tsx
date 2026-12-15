import { useEffect, useState } from 'react'
import { areas, findPlayable, journalForChallenge } from '../content'
import { STREET_TRIPLES, nextStreetWalk, streetIsComplete } from '../content/links'
import { STORY, townVoice } from '../content/story'
import { LOT_STORY } from '../content/lots'
import { localDateKey } from '../lib/dates'
import { CITY_PLOTS, nextPlotId, type CityPlotId } from '../lib/city'
import {
  appliedTier,
  canUpgrade,
  easyPlotTag,
  lampsBuildGift,
  lotTapWhy,
  nextUpgradeNeed,
  readyUpgradeId,
} from '../lib/cityBuild'
import { EASY, EASY_MATCH_LINE, easyHomeFocus, easyHoldView, easyLineHeld, easyLockInExit, easyLoopLine, easyMatchReady, easyWordsHomeLine, isEasy } from '../lib/easy'
import { storyPlayFor } from '../lib/storyPlay'
import { markLater, readLater, sessionDue } from '../lib/recall'
import { Avatar } from './Avatar'
import { ShareInvite } from './ShareInvite'
import { CityMap } from './CityMap'
import { AbilityMark } from './GemMark'
import { unlockedWatchAbilities } from '../lib/defend'
import { mapIsOpen } from '../nightWatch/maps/chain'
import { TIER_MARK, toolTier, WATCH_TOOLS } from '../lib/watchTools'
import {
  areaGateCopy,
  dailyDoneToday,
  dueCount,
  getNextGoal,
  isAreaComplete,
  isAreaUnlocked,
  nextWalkView,
  rehearseGo,
  useProgress,
} from '../store/progress'
import type { View } from '../types'
import { RecallOffer } from './RecallOffer'
import { StoresComingNotice } from './StoresComingNotice'
import { easyNightWatchOnHome, easyReadIsHomeGold, easyReadMarkedTomorrow, noteEasyOpenDay } from '../content/goldenPath'
import { isPlayBuild } from '../config/playBuild'
import { playtestUrlAllowed } from '../lib/nightWatchDebug'
import { FoundersGiftLine } from './FoundersGift'
import { MatchStars } from './MatchStars'

interface HubProps {
  onNavigate: (view: View) => void
  openPlot?: string
}

export function Hub({ onNavigate, openPlot }: HubProps) {
  const { progress, snoozeReviews, upgradeBuilding } = useProgress()
  const today = localDateKey()
  const doneToday = dailyDoneToday(progress, today)
  const waiting = dueCount(progress, today)
  const [later, setLater] = useState(() => readLater(today))
  const recallItems = sessionDue(progress, today, later)
  const goal = getNextGoal(progress, today)
  const nextId = nextPlotId(progress, doneToday)
  const watchOpen = unlockedWatchAbilities(progress)
  const easy = isEasy(progress)
  const streetDone = streetIsComplete(progress)
  const streetLinked = progress.streetLinked ?? []
  const tonight = nextStreetWalk(streetLinked)
  const midStreet = !streetDone && streetLinked.length > 0
  const requested =
    openPlot && CITY_PLOTS.some((plot) => plot.id === openPlot)
      ? (openPlot as CityPlotId)
      : null
  const [mindPlot, setMindPlot] = useState<CityPlotId | null>(requested)
  const [selectedPlot, setSelectedPlot] = useState<CityPlotId | null>(null)
  const [openedFromMap, setOpenedFromMap] = useState(false)

  useEffect(() => {
    setMindPlot(requested)
    if (requested) {
      setOpenedFromMap(false)
      setSelectedPlot(null)
    }
  }, [requested])

  useEffect(() => {
    if (!easy) return
    noteEasyOpenDay(today, progress.easyHeld?.length ?? 0)
  }, [easy, today, progress.easyHeld])

  function setPlot(id: CityPlotId | null) {
    setMindPlot(id)
    if (id) setOpenedFromMap(true)
    if (!id && openPlot) onNavigate({ name: 'hub' })
  }

  if (easy) {
    const matchReady = easyMatchReady(progress)
    const focus = easyHomeFocus(progress)
    const loopId = easyLoopLine(progress)
    const loopStars = progress.matchStars?.[loopId] ?? 0
    const roadDone =
      easyLineHeld(progress, loopId) ||
      (progress.easyTaught ?? []).includes(loopId) ||
      (progress.completed ?? []).includes(loopId)
    const coldMercy = loopId === EASY_MATCH_LINE && !easyLineHeld(progress, EASY_MATCH_LINE)
    const upgradeReadyId = readyUpgradeId(progress, nextId)
    const buildNeed = nextUpgradeNeed(nextId, progress, true)
    const lampsGift = lampsBuildGift(progress, doneToday, upgradeReadyId)
    const selectedReady = Boolean(selectedPlot && canUpgrade(selectedPlot, progress))
    const selectedName = selectedPlot
      ? selectedPlot === 'journal'
        ? 'River’s pages'
        : easyPlotTag(selectedPlot)
      : ''
    // 1.4.503: first session gold is the Easy line. Read is gold only on a later day.
    const readNow = easyReadIsHomeGold(progress, today) && focus !== 'hold'
    const playNow = matchReady && !readNow && focus !== 'hold'
    const lockNow = focus === 'hold'
    const playLater = !playNow && !lockNow
    const readTomorrow = easyReadMarkedTomorrow(progress, today)

    function easyBuildThis() {
      const readyId = selectedPlot && canUpgrade(selectedPlot, progress) ? selectedPlot : null
      if (readyId) upgradeBuilding(readyId)
    }
    // Easy Clear 1.4.157: Home whisper = short next-step (maze/run/merge/dig/snap Home), not full hunt how — Fixes #203 (completes #192 family)
    const homeWhisper = readNow
      ? 'First, read today’s story.'
      : focus === 'hold'
        ? 'The story is open. Lock in the line.'
        : storyPlayFor(loopId) === 'father-run'
          ? EASY.runHome
          : storyPlayFor(loopId) === 'road-maze'
            ? roadDone
              ? EASY.mazeHome
              : EASY.mazeFirst
            : storyPlayFor(loopId) === 'claim-merge'
              ? EASY.mergeHome
              : storyPlayFor(loopId) === 'source-dig'
                ? EASY.digHome
                : storyPlayFor(loopId) === 'story-snap'
                  ? EASY.snapHome
                  : coldMercy
                    ? 'Find Mercy’s story at Story Creek.'
                    : easyWordsHomeLine(loopId)

    const readyLine = upgradeReadyId ? 'A building is ready. Tap it, then Build this.' : !doneToday ? 'Finish today’s story once. Then you can raise the building — no pay.' : buildNeed.line
    const trailGold = playNow || lockNow || readNow
    const idleGift = trailGold ? homeWhisper : (lampsGift ?? readyLine)
    let dockEyebrow = 'Build It'
    let dockGift = idleGift
    if (selectedPlot && selectedReady) {
      dockEyebrow = selectedName
      dockGift = lampsBuildGift(progress, doneToday, selectedPlot) ?? 'Ready to raise. Tap Build this.'
    } else if (selectedPlot) {
      dockEyebrow = selectedName
      const plot = CITY_PLOTS.find((item) => item.id === selectedPlot)
      const why =
        lotTapWhy(
          selectedPlot,
          progress,
          true,
          plot?.areaId ? isAreaUnlocked(plot.areaId, progress.completed) : true,
          plot?.areaId ? areaGateCopy(plot.areaId, progress.completed, true) : '',
          doneToday,
        ) ?? nextUpgradeNeed(selectedPlot, progress, true).line
      dockGift = `${why} Tap it again to open.`
    }

    return (
      <main
        className={`hub is-easy-home${mindPlot ? ' is-manage-open' : ''}${mindPlot && appliedTier(mindPlot, progress) === 0 ? ' is-empty-lot' : ''}`}
        aria-label="Home"
      >
        <section className="easy-home-map" aria-label="Your city">
          <CityMap
            onNavigate={onNavigate}
            mindPlot={mindPlot}
            onMindPlot={setPlot}
            fillStage
            selectedPlot={selectedPlot}
            onSelectPlot={setSelectedPlot}
            allowBuild={openedFromMap}
          />
        </section>

        <div className="easy-home-dock">
          <FoundersGiftLine />
          {homeWhisper !== dockGift ? <p className="easy-home-whisper quiet">{homeWhisper}</p> : null}
          <section className="easy-build-it" aria-label="Build It">
            <div className="easy-build-meta">
              <p className="eyebrow">{dockEyebrow}</p>
              <p className="easy-build-gift" aria-live="polite">
                {dockGift}
              </p>
            </div>
            {selectedReady ? (
              <button
                type="button"
                className="btn easy-dock-build"
                aria-label={`Build this, ${selectedName}`}
                onClick={easyBuildThis}
              >
                Build this
              </button>
            ) : null}
          </section>
          {/* Easy Clear 1.4.251: parchment coach labels — Learn/Lock In contrast (Fixes #343). */}
          {/* 1.4.357: numbered Read → Match/Learn → Lock In. One gold step. */}
          <ol className="easy-coach easy-home-steps" aria-label="Next step: Read, then Match, then Lock In">
            <li className={readNow ? 'is-now' : readTomorrow ? 'is-tomorrow' : 'is-quiet'}>
              <button
                type="button"
                className="easy-coach-step easy-dock-walk"
                disabled={readTomorrow}
                aria-disabled={readTomorrow ? true : undefined}
                onClick={() => {
                  if (readTomorrow) return
                  const playtestReview =
                    !isPlayBuild() &&
                    playtestUrlAllowed(
                      typeof window !== 'undefined' ? window.location.search : '',
                    )
                  if (playtestReview && recallItems.length > 0) {
                    const queue = recallItems.slice(0, 3).map((item) => item.id)
                    onNavigate({
                      name: 'quick-review',
                      lineId: queue[0],
                      queue,
                      from: 'home',
                      skipWrite: false,
                    })
                    return
                  }
                  onNavigate({ name: 'daily' })
                }}
              >
                <span className="easy-step-num">1</span>
                <span>Read</span>
                {readTomorrow ? <span className="easy-step-later">tomorrow</span> : null}
              </button>
            </li>
            <li className={playNow ? 'is-now' : playLater ? 'is-later' : 'is-quiet'}>
              <button
                type="button"
                className={`easy-coach-step ${focus === 'match' ? 'is-dock-now' : ''}`}
                disabled={playLater || (!matchReady && !lockNow)}
                title={playLater ? EASY.readStoryFirst : undefined}
                onClick={() => onNavigate({ name: 'link' })}
              >
                <span className="easy-step-num">2</span>
                {storyPlayFor(loopId) === 'father-run'
                  ? EASY.runMatch
                  : storyPlayFor(loopId) === 'road-maze'
                    ? EASY.mazeMatch
                    : storyPlayFor(loopId) === 'claim-merge'
                      ? EASY.mergeMatch
                      : storyPlayFor(loopId) === 'source-dig'
                        ? EASY.digMatch
                        : storyPlayFor(loopId) === 'story-snap'
                          ? EASY.snapMatch
                          : storyPlayFor(loopId) === 'panel-blast'
                            ? EASY.findWords
                            : EASY.matchCta}
                {loopStars ? <MatchStars count={loopStars} small /> : null}
              </button>
              <button
                type="button"
                className="easy-learn-aside"
                hidden={!playNow}
                onClick={() => onNavigate({ name: 'learn' })}
              >
                Learn
              </button>
            </li>
            <li className={lockNow ? 'is-now' : 'is-later'}>
              <button
                type="button"
                className="easy-coach-step"
                disabled={!lockNow}
                title={!lockNow ? (readNow ? EASY.readStoryFirst : 'Match first.') : undefined}
                onClick={() =>
                  onNavigate(
                    easyHomeFocus(progress) === 'hold' ? easyHoldView(progress) : easyLockInExit(progress),
                  )
                }
              >
                <span className="easy-step-num">3</span>
                {EASY.saved}
              </button>
            </li>
          </ol>
          {easyNightWatchOnHome(progress, today) ? (
          <section className="night-watch easy-night-watch" aria-label="Night Watch">
            <p className="eyebrow">
              Night Watch
              {mapIsOpen('far-hills', progress.defense) ? <span className="nw-area-badge">Far Hills</span> : null}
            </p>
            <p className="quiet">{EASY.nightLead}</p>
            <button
              type="button"
              className="btn xl easy-nw-quiet"
              onClick={() => onNavigate({ name: 'defend' })}
            >
              {EASY.nightDo}
            </button>
          </section>
          ) : null}
        </div>

        {/* Parked Extra streets / stacked core — CSS-hidden on Easy Home */}
        <nav className="easy-core" aria-hidden="true" hidden>
          <button type="button" tabIndex={-1} className="btn xl" onClick={() => onNavigate({ name: 'link' })}>
            {EASY.matchCta}
          </button>
        </nav>
        <section className="easy-extra-streets" aria-hidden="true" hidden />
      </main>
    )

  }

  const nextCta =
    goal.kind === 'daily'
      ? easy
        ? EASY.readStory
        : 'Walk today’s trail'
      : goal.kind === 'vista'
        ? 'Stand at the lookout'
        : goal.kind === 'challenge'
          ? 'Open this walk'
          : 'Do this next'

  function goNext() {
    if (goal.kind === 'daily') {
      onNavigate({ name: 'daily' })
      return
    }
    if (goal.kind === 'welcome') {
      onNavigate({ name: 'welcome' })
      return
    }
    if (goal.kind === 'vista') {
      onNavigate({ name: 'vista' })
      return
    }
    if (goal.challengeId && goal.areaId) {
      onNavigate({
        name: 'challenge',
        areaId: goal.areaId,
        challengeId: goal.challengeId,
      })
      return
    }
    if (goal.areaId) {
      onNavigate(nextWalkView(goal.areaId, progress.completed))
    }
  }

  const nextTitle = easy && goal.kind === 'daily' ? EASY.readStory : goal.title
  const nextDetail = easy
    ? goal.detail
        .replace(/\bparable\b/gi, EASY.parable)
        .replace(/\bcreed\b/gi, `creed (${EASY.creed})`)
    : goal.detail

  function openRecall(id: string) {
    onNavigate({
      name: 'journal',
      focusId: journalForChallenge(id)?.id ?? id,
      autoQuiz: true,
    })
  }

  function skipLater() {
    setLater(markLater(today, recallItems.map((item) => item.id), true))
  }

  function skipNotToday() {
    snoozeReviews(
      recallItems.map((item) => item.id),
      today,
    )
    setLater(markLater(today, recallItems.map((item) => item.id), true))
  }

  return (
    <main
      className={`hub is-town is-inhabited${mindPlot ? ' is-manage-open' : ''}${mindPlot && appliedTier(mindPlot, progress) === 0 ? ' is-empty-lot' : ''}`}
      aria-label="The town"
    >
      <FoundersGiftLine />
      {easy ? null : midStreet ? (
      <section className="next-card do-next" aria-label="Do this next">
        <p className="eyebrow">Do this next</p>
        <h2>Tonight’s street</h2>
        <p className="do-next-detail">
          {streetLinked.length} of {STREET_TRIPLES.length} facts · {tonight?.placeTitle ?? 'next place'} tonight
        </p>
        <p className="quiet">
          {STREET_TRIPLES.length - streetLinked.length} facts still wait. One more round, then stop.
        </p>
        <button type="button" className="btn primary xl" onClick={() => onNavigate({ name: 'link' })}>
          {EASY.continueStreet}
        </button>
        <button type="button" className="btn xl" onClick={goNext}>
          {nextCta}
        </button>
      </section>
      ) : (
      <section className="next-card do-next" aria-label="Do this next">
        <p className="eyebrow">Do this next</p>
        <h2>{nextTitle}</h2>
        <p className="do-next-detail">{nextDetail}</p>
        {waiting > 0 ? (
          <p className="quiet">
            {waiting} pages due — offered below, not forced.
          </p>
        ) : null}
        <button type="button" className="btn primary xl" onClick={goNext}>
          {nextCta}
        </button>
      </section>
      )}

      {!easy && !streetDone && !midStreet ? (
        <section className="street-link" aria-label="Link the street">
          <div className="card-lead">
            <Avatar who="mercy" size="sm" />
            <div>
              <p className="eyebrow">Match idea · place · person.</p>
              <h2>Link the street</h2>
              <p className="quiet">Idea · place · person · one place per sitting</p>
              <p className="town-line">
                Snap a claim to its lot and keeper. A sitting is tonight’s street — not all 45 facts at once.
              </p>
              <p className="street-lot-why">
                Mercy’s pictures at the creek. Silas’s ledger at the square. Juniper’s lamp on the porch — meant to be seen.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn gold xl"
            onClick={() => onNavigate({ name: 'link' })}
          >
            Link the street
          </button>
        </section>
      ) : null}

      <CityMap
        onNavigate={onNavigate}
        mindPlot={mindPlot}
        onMindPlot={setPlot}
      />

      <RecallOffer
        items={recallItems.map((trace) => ({
          id: trace.id,
          title:
            journalForChallenge(trace.id)?.title ??
            findPlayable(trace.id)?.challenge.title ??
            (easy ? 'A sentence you kept' : 'A held line'),
        }))}
        onOpen={openRecall}
        onLater={skipLater}
        onNotToday={skipNotToday}
      />

      <nav className="town-tools" aria-label="Town actions">
        <button type="button" className="btn tiny" onClick={() => setPlot(nextId)}>
          {easy ? EASY.manage : 'Manage'}
        </button>
        <button
          type="button"
          className={`btn tiny ${easy ? '' : 'gold'}`}
          aria-label={easy ? EASY.connectLink : 'Link the street'}
          onClick={() => onNavigate({ name: 'link' })}
        >
          {easy ? EASY.matchCta : 'Link the street'}
        </button>
        {easy ? null : (
        <>
        <button
          type="button"
          className="btn tiny"
          onClick={() => onNavigate({ name: 'profile' })}
        >
          Profile
        </button>
        <button
          type="button"
          className="btn tiny"
          onClick={() => onNavigate({ name: 'settings' })}
        >
          Support the trail
        </button>
        </>
        )}
      </nav>

      {easy ? null : (
      <section
        className={`night-watch ${progress.defense.cleared ? 'is-held' : ''}`}
        aria-label="Night Watch"
      >
        <div className="night-watch-glow" aria-hidden />
        <div className="card-lead">
          <Avatar who="juniper" size="sm" />
          <div>
            <p className="eyebrow">{progress.defense.cleared ? 'Still watched' : 'Night Watch'}</p>
            <h2>Hold the night</h2>
            <p className="quiet">Learn · hold · deploy</p>
            <p className="town-line">
              Held lines turn the night toward heaven
              {progress.defense.cleared
                ? ` · ${progress.defense.cleared} night${progress.defense.cleared === 1 ? '' : 's'} held.`
                : '.'}
            </p>
            <p className="night-watch-gems" aria-label="Night abilities">
              {WATCH_TOOLS.map((tool) => (
                <span
                  key={tool.id}
                  className={watchOpen.includes(tool.id) ? 'is-ready' : 'is-locked'}
                  title={`${tool.label} ${TIER_MARK[toolTier(tool, progress)]}`}
                >
                  <AbilityMark ability={tool.id} size="sm" />
                </span>
              ))}
            </p>
          </div>
        </div>
        <button
          type="button"
          className="btn gold xl"
          onClick={() => onNavigate({ name: 'defend' })}
        >
          Hold the night
        </button>
      </section>
      )}

      {easy ? null : (
      <details className="street-drawer">
        <summary>Homes on the street</summary>
        <ol className="city-streets">
        {CITY_PLOTS.filter((plot) => plot.areaId || plot.id === 'porch').map((plot) => {
          const area = plot.areaId
            ? areas.find((item) => item.id === plot.areaId)
            : undefined
          const unlocked = plot.id === 'porch'
            ? true
            : area
              ? isAreaUnlocked(area.id, progress.completed)
              : false
          const complete = area
            ? isAreaComplete(area, progress.completed)
            : doneToday
          const current = plot.id === nextId
          const streetVoice = townVoice(plot.id)

          return (
            <li
              key={plot.id}
              className={`${unlocked ? '' : 'is-locked'} ${current ? 'is-next' : ''}`}
            >
              <div className="street-name">
                <Avatar who={streetVoice.who} size="sm" />
                <div>
                  <strong>{plot.title}</strong>
                  <em className="lot-path">{LOT_STORY[plot.id].path}</em>
                  {current ? <span className="street-next">Next</span> : null}
                </div>
              </div>
              {unlocked ? null : (
                <p className="street-lock">
                  {lotTapWhy(
                    plot.id,
                    progress,
                    easy,
                    unlocked,
                    plot.areaId
                      ? areaGateCopy(plot.areaId, progress.completed, easy)
                      : '',
                    doneToday,
                  ) ??
                    (easy
                      ? 'This street is locked. Finish the walk before it first.'
                      : 'This gate is still closed.')}
                </p>
              )}
              <button
                type="button"
                className="btn tiny"
                onClick={() => setPlot(plot.id)}
              >
                {easy ? EASY.manage : 'Manage'}
              </button>
              <button
                type="button"
                className={`btn tiny ${complete && unlocked ? 'street-rehearse' : ''} ${current && unlocked && !complete ? 'gold' : ''}`}
                aria-label={complete && unlocked ? STORY.takeaway : undefined}
                onClick={() => {
                  if (!unlocked) {
                    setPlot(plot.id)
                    return
                  }
                  if (complete) {
                    onNavigate(
                      rehearseGo(
                        progress,
                        plot.id === 'porch' ? 'porch' : plot.areaId,
                      ),
                    )
                    return
                  }
                  onNavigate(
                    plot.id === 'porch'
                      ? { name: 'daily' }
                      : nextWalkView(plot.areaId ?? 'parable-hollow', progress.completed),
                  )
                }}
              >
                {!unlocked
                  ? 'Why locked'
                  : complete
                    ? 'Lock in the line'
                    : current
                      ? plot.id === 'porch'
                        ? 'Walk next'
                        : 'Build next'
                      : 'Enter'}
              </button>
            </li>
          )
        })}
      </ol>
        {(progress.completed.length > 0 || doneToday) && <ShareInvite compact />}
      </details>
      )}

      {easy || goal.kind !== 'vista' ? null : (
        <button
          type="button"
          className="btn gold"
          onClick={() => onNavigate({ name: 'vista' })}
        >
          Stand at the lookout
        </button>
      )}

      <StoresComingNotice />
    </main>
  )
}
