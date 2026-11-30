import { useEffect, useMemo, useState } from 'react'
import type { LinkChallenge, LinkKind, LinkNode } from '../../types'
import { MATCH_ART } from '../../content/matchArt'
import { linkCaption, linkClue, linkMiss, linkPicture, streetDecoyNodes } from '../../content/links'
import { EASY, isEasy } from '../../lib/easy'
import { shuffle } from '../../lib/shuffle'
import { useProgress } from '../../store/progress'
import { Avatar } from '../Avatar'
import { PlaceGlyph } from '../Landmark'
import { PuzzleHint } from './PuzzleHint'
import { PuzzleLead } from './PuzzleLead'
import { EasyWinPraise } from './EasyWinPraise'
import { WinBurst } from './WinBurst'

interface LinkPlayProps {
  challenge: LinkChallenge
  onMiss: () => void
  onSolved: () => void
  onPeek?: () => void
  onEasyStop?: (dest: 'hold' | 'home') => void
  streetBeat?: { place: string; linkedAfter: number; total: number; left: number }
}

interface Edge {
  a: string
  b: string
  triple: string
}

type WizardStep = 'idea' | 'place' | 'person' | 'linked'
type EasyScreen = 'choose' | 'miss'

function pairKey(a: string, b: string) {
  return a < b ? `${a}:${b}` : `${b}:${a}`
}

function LinkFace({
  node,
  easy,
  challenge,
}: {
  node: LinkNode
  easy: boolean
  challenge: LinkChallenge
}) {
  const pic = linkPicture(node, challenge)
  const picture = Boolean(pic.who || pic.plotId || pic.art)
  return (
    <>
      {pic.art ? (
        <img className="place-glyph link-art" src={MATCH_ART[pic.art]} alt="" draggable={false} />
      ) : null}
      {pic.who ? <Avatar who={pic.who} size="xl" /> : null}
      {pic.plotId ? <PlaceGlyph plotId={pic.plotId} /> : null}
      <span className={picture ? 'link-label' : undefined}>{linkCaption(node, easy)}</span>
    </>
  )
}

function stepLabel(step: Exclude<WizardStep, 'linked'>, easy: boolean) {
  if (step === 'idea') return easy ? 'Sentence' : 'Idea'
  if (step === 'place') return 'Place'
  return 'Person'
}

function wantFor(triple: { ideaId: string; placeId: string; personId: string }, step: WizardStep) {
  if (step === 'idea') return triple.ideaId
  if (step === 'place') return triple.placeId
  if (step === 'person') return triple.personId
  return null
}

export function LinkPlay({ challenge, onMiss, onSolved, onPeek, onEasyStop, streetBeat }: LinkPlayProps) {
  const { progress } = useProgress()
  const easy = isEasy(progress)
  const [edges, setEdges] = useState<Edge[]>([])
  const [step, setStep] = useState<WizardStep>('idea')
  const [flash, setFlash] = useState<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'wrong' | 'ok'>('idle')
  const [shake, setShake] = useState(false)
  const [misses, setMisses] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [streetDone, setStreetDone] = useState(false)
  const [screen, setScreen] = useState<EasyScreen>('choose')

  function needed(tripleId: string) {
    const triple = challenge.triples.find((item) => item.id === tripleId)
    if (!triple) return []
    return [
      pairKey(triple.ideaId, triple.placeId),
      pairKey(triple.placeId, triple.personId),
    ]
  }

  const currentTriple = challenge.triples.find((item) => {
    const have = new Set(
      edges
        .filter((edge) => edge.triple === item.id)
        .map((edge) => pairKey(edge.a, edge.b)),
    )
    return !needed(item.id).every((need) => have.has(need))
  })
  const wantId = currentTriple ? wantFor(currentTriple, step) : null
  const focusIds =
    currentTriple
      ? new Set([currentTriple.ideaId, currentTriple.placeId, currentTriple.personId])
      : null

  const marks = {
    idea:
      Boolean(
        currentTriple &&
          edges.some(
            (edge) =>
              edge.triple === currentTriple.id &&
              (edge.a === currentTriple.ideaId || edge.b === currentTriple.ideaId),
          ),
      ) ||
      step === 'place' ||
      step === 'person' ||
      step === 'linked',
    place:
      Boolean(
        currentTriple &&
          edges.some(
            (edge) =>
              edge.triple === currentTriple.id &&
              pairKey(edge.a, edge.b) === pairKey(currentTriple.ideaId, currentTriple.placeId),
          ),
      ) ||
      step === 'person' ||
      step === 'linked',
    person:
      step === 'linked' ||
      Boolean(
        currentTriple &&
          needed(currentTriple.id).every((need) =>
            edges.some((edge) => edge.triple === currentTriple.id && pairKey(edge.a, edge.b) === need),
          ),
      ),
  }

  const stepOptions = useMemo(() => {
    if (!currentTriple || step === 'linked') return []
    const kind = step as LinkKind
    const want = wantFor(currentTriple, step)
    const pool = challenge.nodes.filter((node) => node.kind === kind)
    const hit = pool.find((node) => node.id === want)
    const decoys = shuffle(streetDecoyNodes(pool, want ?? ''))
    const take = easy ? decoys.slice(0, 1) : kind === 'idea' ? decoys.slice(0, 3) : decoys
    return shuffle([hit, ...take].filter((node): node is LinkNode => Boolean(node)))
  }, [challenge.nodes, currentTriple?.id, step, easy])

  function recover() {
    setFlash(null)
    setShake(false)
    setStatus('idle')
    setPicked(null)
    setScreen('choose')
  }

  function finishTriple(triple: NonNullable<typeof currentTriple>) {
    const next = [
      ...edges,
      { a: triple.ideaId, b: triple.placeId, triple: triple.id },
      { a: triple.placeId, b: triple.personId, triple: triple.id },
    ]
    setEdges(next)
    setPicked(null)
    setFlash(triple.personId)
    window.setTimeout(() => setFlash(null), 380)
    const done = challenge.triples.every((item) => {
      const have = new Set(
        next
          .filter((edge) => edge.triple === item.id)
          .map((edge) => pairKey(edge.a, edge.b)),
      )
      return needed(item.id).every((need) => have.has(need))
    })
    if (easy || done) {
      setStep('linked')
      setStatus('ok')
      return
    }
    setStep('linked')
  }

  function goNextStep() {
    if (!currentTriple) return
    setScreen('choose')
    setPicked(null)
    setFlash(null)
    if (step === 'idea') setStep('place')
    else if (step === 'place') setStep('person')
    else finishTriple(currentTriple)
  }

  function choose(id: string) {
    if (status === 'ok' || step === 'linked' || !currentTriple || !wantId) return
    if (!easy && shake) recover()
    if (id === wantId) {
      setPicked(id)
      setFlash(id)
      setStatus('idle')
      setMisses(0)
      if (easy) {
        goNextStep()
        return
      }
      window.setTimeout(() => setFlash(null), 380)
      if (step === 'idea') setStep('place')
      else if (step === 'place') setStep('person')
      else finishTriple(currentTriple)
      return
    }
    setPicked(id)
    setFlash(id)
    setStatus('wrong')
    setShake(true)
    setMisses((count) => count + 1)
    if (easy) setScreen('miss')
    onMiss()
  }

  function finishStreet() {
    if (streetDone) return
    setStreetDone(true)
    onSolved()
  }

  function nextLink() {
    recover()
    setStep('idea')
  }

  const nextTap =
    status === 'ok'
      ? easy
        ? 'All 3 matches complete'
        : streetBeat
          ? 'Tonight’s street is done'
          : 'All 3 links complete'
      : step === 'linked'
        ? easy
          ? 'This match is complete. Tap Next.'
          : 'This link is complete. Tap Next.'
        : easy
          ? EASY.connectLink
          : 'Tap idea → place → person'

  const missStep = step === 'linked' ? 'idea' : step
  const missNeed =
    easy && currentTriple
      ? linkMiss(currentTriple.id, missStep)
      : step === 'place'
        ? 'Wrong lot. Snap the idea to the place that keeps it.'
        : step === 'person'
          ? 'Wrong keeper. The person who lives on that lot is the match.'
          : 'Wrong idea. Pick the claim, then its place, then its person.'

  const wizardCue =
    easy || step === 'linked' || status === 'ok'
      ? null
      : step === 'idea'
        ? '1 of 3 — pick the idea.'
        : step === 'place'
          ? '2 of 3 — pick the place.'
          : '3 of 3 — pick the person.'

  const easyNow =
    step === 'place' ? 'place' : step === 'person' ? 'person' : 'idea'

  const shownOptions = stepOptions

  useEffect(() => {
    if (!easy || screen !== 'miss' || !wantId) return
    const card = document.querySelector('.link-block.is-need')
    if (card instanceof HTMLElement) {
      card.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
  }, [easy, screen, wantId, step])

  if (status === 'ok') {
    const hardStamp = streetBeat
      ? streetBeat.left > 0
        ? 'Tonight’s street'
        : 'Street linked'
      : 'All 3 links complete'
    return (
      <div className="play is-link is-wizard is-finale">
        <WinBurst play stamp={easy ? EASY.matchWin : hardStamp} />
        {easy ? <EasyWinPraise play /> : null}
        <p className="link-complete" role="status">
          {easy
            ? EASY.matchDone
            : streetBeat
              ? streetBeat.left > 0
                ? `${streetBeat.place} is lit`
                : 'The whole street is linked'
              : 'All 3 links complete'}
        </p>
        {easy || !streetBeat ? null : (
          <p className="quiet">
            {streetBeat.linkedAfter} of {streetBeat.total} facts
            {streetBeat.left > 0 ? ` · ${streetBeat.left} still wait` : ''}
          </p>
        )}
        <ol className="link-checks" aria-label={easy ? 'This match' : 'Tonight’s links'}>
          <li className="is-done">✓ {easy ? 'Sentence' : 'Idea'}</li>
          <li className="is-done">✓ Place</li>
          <li className="is-done">✓ Person</li>
        </ol>
        <div className="link-dock">
          {easy ? (
            <>
              <button
                type="button"
                className="btn primary xl link-next"
                onClick={() => (onEasyStop ? onEasyStop('hold') : finishStreet())}
              >
                {EASY.holdNext}
              </button>
              <button
                type="button"
                className="btn xl link-next"
                onClick={() => (onEasyStop ? onEasyStop('home') : finishStreet())}
              >
                {EASY.home}
              </button>
            </>
          ) : (
            <button type="button" className="btn primary xl link-next" onClick={finishStreet}>
              Done
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      className={`play is-link is-wizard ${easy ? `is-easy-link is-screen-${screen}` : ''} ${shake ? 'is-shake' : ''}`}
    >
      {/* Easy Clear 1.4.188: ≤720 fills purple void in index.css (invent Fun/Clear). */}
      {/* Easy Clear 1.4.199: ≤720 zeros link-dock margin-top so choices→CTA close (fill 188 stays). */}
      {/* Easy Clear 1.4.219: phone portrait extends fill+dock so choices→CTA close purple void (invent Fun/Clear). */}
      {easy || step === 'linked' ? null : <PuzzleLead challenge={challenge} />}
      {easy || step === 'linked' ? null : (
        <PuzzleHint text={challenge.context} id={challenge.id} onPeek={onPeek} />
      )}
      {easy ? null : <p className="next-tap">{nextTap}</p>}
      {wizardCue ? <p className="quiet wizard-step">{wizardCue}</p> : null}

      {easy ? (
        <div className="easy-teach">
          <p className="easy-steps" aria-label="Match steps">
            <span className={easyNow === 'idea' ? 'is-now' : marks.idea ? 'is-done' : ''}>
              1 · Sentence
            </span>
            <span className="easy-steps-arrow" aria-hidden>
              →
            </span>
            <span className={easyNow === 'place' ? 'is-now' : marks.place ? 'is-done' : ''}>
              2 · Place
            </span>
            <span className="easy-steps-arrow" aria-hidden>
              →
            </span>
            <span className={easyNow === 'person' ? 'is-now' : marks.person ? 'is-done' : ''}>
              3 · Person
            </span>
          </p>
          {screen === 'miss' ? (
            <p className="match-toast" role="status">
              {missNeed}
            </p>
          ) : null}
        </div>
      ) : (
        <ol className="link-checks" aria-label="Link steps">
          <li className={marks.idea ? 'is-done' : step === 'idea' ? 'is-now' : ''}>
            {marks.idea ? '✓' : '1'} Idea
          </li>
          <li className={marks.place ? 'is-done' : step === 'place' ? 'is-now' : ''}>
            {marks.place ? '✓' : '2'} Place
          </li>
          <li className={marks.person ? 'is-done' : step === 'person' ? 'is-now' : ''}>
            {marks.person ? '✓' : '3'} Person
          </li>
        </ol>
      )}

      {!easy && (status === 'wrong' || misses > 0) ? (
        <p className="match-toast" role="status">
          {missNeed}
        </p>
      ) : null}

      {!easy && misses > 0 && step !== 'linked' ? (
        <button type="button" className="btn tiny match-recover" onClick={recover}>
          Try again
        </button>
      ) : null}

      {easy ? null : (
        <p className="match-score">
          {streetBeat
            ? `${challenge.triples.length * 2 - edges.length} links left tonight · ${streetBeat.linkedAfter - challenge.triples.length + edges.length / 2} of ${streetBeat.total} facts`
            : `${challenge.triples.length * 2 - edges.length} links left · ${edges.length} / ${challenge.triples.length * 2} snapped`}
        </p>
      )}

      {step === 'linked' ? (
        <div className="link-dock">
          <button type="button" className="btn primary xl link-next" onClick={nextLink}>
            Next
          </button>
        </div>
      ) : (
        <div className="link-grid is-wizard">
          <div className={`link-col is-${step}`}>
            {easy && currentTriple && screen === 'choose' ? (
              <p className="link-clue">{linkClue(currentTriple.id, step)}</p>
            ) : null}
            {easy ? null : <p className="match-col-label">{stepLabel(step, easy)}</p>}
            {shownOptions.map((node) => {
              const pic = linkPicture(node, challenge)
              const need = node.id === wantId
              const dimDecoy = easy && screen === 'miss' && !need
              const teach = easy && screen === 'miss' && need
              return (
                <button
                  key={node.id}
                  type="button"
                  className={`link-block is-${node.kind} ${pic.who || pic.plotId || pic.art ? 'is-picture' : ''} ${picked === node.id ? 'is-selected' : ''} ${flash === node.id ? 'is-flash' : ''} ${!easy && focusIds?.has(node.id) ? 'is-focus' : ''} ${teach ? 'is-need' : ''} ${dimDecoy ? 'is-not' : ''}`}
                  onClick={() => choose(node.id)}
                >
                  {teach ? <span className="need-chip">This one</span> : null}
                  <LinkFace node={node} easy={easy} challenge={challenge} />
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
