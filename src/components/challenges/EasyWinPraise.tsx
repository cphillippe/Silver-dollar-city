import '../../styles/easyWinPraise.css'
import { useCallback, useEffect, useRef, useState } from 'react'
import { takeEasyWinPraiseLine } from '../../lib/easyWinPraise'
import { WinBurst } from './WinBurst'

const DISMISS_MS = 1500

function easyTrailOn(): boolean {
  if (typeof document === 'undefined') return false
  return document.documentElement.dataset.easy === 'on'
}

export function EasyWinPraise({ play }: { play: boolean }) {
  const armed = useRef(false)
  const [open, setOpen] = useState(false)
  const [line, setLine] = useState('')
  const timer = useRef<number | undefined>(undefined)

  const dismiss = useCallback(() => {
    if (timer.current != null) window.clearTimeout(timer.current)
    setOpen(false)
  }, [])

  useEffect(() => () => {
    if (timer.current != null) window.clearTimeout(timer.current)
  }, [])

  useEffect(() => {
    if (!play) {
      armed.current = false
      setOpen(false)
      return
    }
    if (armed.current || !easyTrailOn()) return
    armed.current = true
    const praise = takeEasyWinPraiseLine()
    setLine(praise)
    setOpen(true)
    timer.current = window.setTimeout(dismiss, DISMISS_MS)
  }, [play, dismiss])

  if (!open || !line) return null

  return (
    <div
      className="easy-win-praise"
      data-easy-win-praise="yes"
      role="status"
      aria-live="polite"
      tabIndex={0}
      onClick={dismiss}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          dismiss()
        }
      }}
    >
      <WinBurst play />
      <p className="easy-win-praise__body">{line}</p>
    </div>
  )
}