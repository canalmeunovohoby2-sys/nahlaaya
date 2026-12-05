const BOT_PATTERNS = [
  'bot',
  'crawler',
  'spider',
  'slurp',
  'facebookexternalhit',
  'facebot',
  'whatsapp',
  'telegrambot',
  'twitterbot',
  'linkedinbot',
  'pinterest',
  'discordbot',
  'googlebot',
  'bingbot',
  'yandex',
  'baiduspider',
  'duckduckbot',
  'semrush',
  'ahrefs',
  'mj12bot',
  'petalbot',
  'bytespider',
  'gptbot',
  'claudebot',
  'headlesschrome',
  'phantomjs',
  'puppeteer',
  'playwright',
  'selenium',
  'curl',
  'wget',
  'python-requests',
  'axios',
  'node-fetch',
  'go-http-client',
  'lighthouse',
  'pagespeed',
  'vercel',
] as const

export const HUMAN_INTERACTIONS = [
  'pointer',
  'mousemove',
  'scroll',
  'keydown',
  'touch',
] as const

export type HumanInteraction = (typeof HUMAN_INTERACTIONS)[number]

export function isBotUserAgent(
  userAgent: string | null | undefined,
): boolean {
  const normalized = (userAgent ?? '').trim().toLowerCase()

  if (!normalized) {
    return true
  }

  return BOT_PATTERNS.some((pattern) => normalized.includes(pattern))
}

export function isHumanInteraction(
  value: unknown,
): value is HumanInteraction {
  return (
    typeof value === 'string' &&
    HUMAN_INTERACTIONS.includes(value as HumanInteraction)
  )
}
