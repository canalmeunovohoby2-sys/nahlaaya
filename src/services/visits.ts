import { backendMode, supabase } from './supabase/client'
import {
  getOrCreateVisitSession,
  hasVisitBeenRecorded,
  markVisitRecorded,
} from '../lib/visit-session'
import type { VisitSessionStorage } from '../lib/visit-session'

interface VisitHumanSignal {
  humanVerified: true
  interaction: 'pointer' | 'mousemove' | 'scroll' | 'keydown' | 'touch'
}

let registrationPromise: Promise<void> | null = null

function browserSessionStorage(): VisitSessionStorage | null {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

async function registerVisit(signal: VisitHumanSignal): Promise<void> {
  if (backendMode !== 'supabase' || !supabase) {
    return
  }

  if (window.location.pathname.startsWith('/admin')) {
    return
  }

  const storage = browserSessionStorage()

  if (!storage) {
    return
  }

  const sessionId = getOrCreateVisitSession(storage)

  if (!sessionId || hasVisitBeenRecorded(storage)) {
    return
  }

  try {
    const { data: authData } = await supabase.auth.getSession()

    if (authData.session) {
      return
    }

    const { error } = await supabase.functions.invoke('register-visit', {
      body: {
        sessionId,
        humanVerified: signal.humanVerified,
        interaction: signal.interaction,
      },
    })

    if (!error) {
      markVisitRecorded(storage)
    }
  } catch {
    // Do not block the storefront. A later full page load can try again;
    // the database uniqueness constraint prevents duplicate sessions.
  }
}

export function registerVisitIfNeeded(
  signal: VisitHumanSignal,
): Promise<void> {
  if (!registrationPromise) {
    registrationPromise = registerVisit(signal)
  }

  return registrationPromise
}
