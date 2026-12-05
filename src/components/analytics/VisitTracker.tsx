import { useEffect } from 'react'
import {
  hasVisitBeenRecorded,
  type VisitSessionStorage,
} from '../../lib/visit-session'
import { isHumanVisitEnvironment } from '../../lib/visit-human'
import { registerVisitIfNeeded } from '../../services/visits'

const HUMAN_DELAY_MS = 3000

function sessionStorageOrNull(): VisitSessionStorage | null {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

export function VisitTracker() {
  useEffect(() => {
    if (window.location.pathname.startsWith('/admin')) {
      return
    }

    const storage = sessionStorageOrNull()

    if (hasVisitBeenRecorded(storage)) {
      return
    }

    if (
      !isHumanVisitEnvironment({
        webdriver: navigator.webdriver,
        languages: navigator.languages,
        userAgent: navigator.userAgent,
        visibilityState: document.visibilityState,
      })
    ) {
      return
    }

    let firstVisibleAt = 0
    let interacted = false
    let interaction: 'pointer' | 'mousemove' | 'scroll' | 'keydown' | 'touch' =
      'pointer'
    let timer: number | undefined
    let completed = false

    function clearTimer() {
      if (timer !== undefined) {
        window.clearTimeout(timer)
        timer = undefined
      }
    }

    function tryRegister() {
      if (
        completed ||
        !interacted ||
        firstVisibleAt === 0 ||
        document.visibilityState !== 'visible' ||
        Date.now() - firstVisibleAt < HUMAN_DELAY_MS
      ) {
        return
      }

      completed = true
      clearTimer()
      void registerVisitIfNeeded({ humanVerified: true, interaction })
    }

    function startVisibleTimer() {
      if (firstVisibleAt !== 0 || document.visibilityState !== 'visible') {
        return
      }

      firstVisibleAt = Date.now()
      timer = window.setTimeout(tryRegister, HUMAN_DELAY_MS)
    }

    function markInteraction(
      nextInteraction: typeof interaction,
    ) {
      if (!interacted) {
        interaction = nextInteraction
      }

      interacted = true
      tryRegister()
    }

    function handlePointer() {
      markInteraction('pointer')
    }

    function handleMouseMove() {
      markInteraction('mousemove')
    }

    function handleScroll() {
      markInteraction('scroll')
    }

    function handleKeyDown() {
      markInteraction('keydown')
    }

    function handleTouch() {
      markInteraction('touch')
    }

    function handleVisibility() {
      if (document.visibilityState !== 'visible') {
        clearTimer()
        firstVisibleAt = 0
        interacted = false
        return
      }

      startVisibleTimer()
    }

    startVisibleTimer()
    window.addEventListener('pointerdown', handlePointer, { passive: true })
    window.addEventListener('mousemove', handleMouseMove, { passive: true })
    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('touchstart', handleTouch, { passive: true })
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      clearTimer()
      window.removeEventListener('pointerdown', handlePointer)
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('touchstart', handleTouch)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [])

  return null
}
