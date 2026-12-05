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
]

export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  const normalized = (userAgent ?? '').trim().toLowerCase()

  if (!normalized) {
    return true
  }

  return BOT_PATTERNS.some((pattern) => normalized.includes(pattern))
}

export function isHumanVisitEnvironment(input: {
  webdriver?: boolean
  languages?: readonly string[] | null
  userAgent?: string | null
  visibilityState?: string | null
}): boolean {
  return (
    input.webdriver !== true &&
    Array.isArray(input.languages) &&
    input.languages.length > 0 &&
    !isBotUserAgent(input.userAgent) &&
    input.visibilityState === 'visible'
  )
}
