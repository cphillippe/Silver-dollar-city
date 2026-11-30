import type { CSSProperties } from 'react'
import { BURST_SPARKS, GEM_BURST } from '../../lib/juice'

export function WinBurst({
  play,
  stamp = 'Locked!',
  frame,
  showStamp = true,
}: {
  play: boolean
  stamp?: string
  frame?: string
  showStamp?: boolean
}) {
  if (!play) return null
  return (
    <div className="win-burst" aria-hidden>
      <span className="win-flash" />
      <span className="win-ring" />
      <span className="win-stamp-wrap">
        {frame ? (
          <img className="win-stamp-frame" src={frame} alt="" draggable={false} />
        ) : null}
        {showStamp ? <strong className="win-stamp is-badge">{stamp}</strong> : null}
      </span>
      {BURST_SPARKS.map((i) => (
        <span
          key={i}
          className={`win-spark ${i % 3 === 0 ? 'is-shard' : ''}`}
          style={{ ['--i' as string]: i } as CSSProperties}
        />
      ))}
      {GEM_BURST.map((i) => (
        <span
          key={`gem-${i}`}
          className="win-gem"
          style={{ ['--i' as string]: i } as CSSProperties}
        />
      ))}
    </div>
  )
}

