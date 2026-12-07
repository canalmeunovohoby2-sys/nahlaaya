import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import puppeteer from 'puppeteer'
import { preview } from 'vite'

const SITE_URL = 'https://nahlaaya.com.br'
const OUTPUT_DIR = path.resolve('dist')
const SITEMAP_FILE = path.resolve('public/sitemap.xml')
const INDEX_FILE = path.join(OUTPUT_DIR, 'index.html')

function sitemapPaths(): string[] {
  const xml = fs.readFileSync(SITEMAP_FILE, 'utf8')
  const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) =>
    match[1].replace(/&amp;/g, '&'),
  )

  return urls
    .filter((url) => url.startsWith(SITE_URL))
    .map((url) => new URL(url).pathname)
}

function launchBrowser() {
  return puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })
}

function installChrome() {
  const command = process.platform === 'win32' ? 'npx.cmd' : 'npx'

  execFileSync(command, ['puppeteer', 'browsers', 'install', 'chrome'], {
    stdio: 'inherit',
  })
}

function writeRouteHtml(route: string, html: string) {
  if (route === '/') {
    fs.writeFileSync(INDEX_FILE, html, 'utf8')
    return
  }

  const relative = route.replace(/^\/+|\/+$/g, '')
  const directoryTarget = path.join(OUTPUT_DIR, relative, 'index.html')
  const cleanTarget = path.join(OUTPUT_DIR, `${relative}.html`)

  fs.mkdirSync(path.dirname(directoryTarget), { recursive: true })
  fs.writeFileSync(directoryTarget, html, 'utf8')
  fs.writeFileSync(cleanTarget, html, 'utf8')
}

async function main() {
  const paths = [...new Set(sitemapPaths())]

  if (paths.length === 0) {
    throw new Error('Sitemap sem URLs para pré-renderizar.')
  }

  const shellHtml = fs.readFileSync(INDEX_FILE, 'utf8')
  const server = await preview({
    preview: {
      host: '127.0.0.1',
      port: 4173,
      strictPort: true,
    },
  })

  let browser: Awaited<ReturnType<typeof puppeteer.launch>> | null = null

  try {
    try {
      browser = await launchBrowser()
    } catch (error) {
      console.warn(
        '[seo] Chromium não encontrado; instalando a versão do Puppeteer...',
        error instanceof Error ? error.message : error,
      )

      try {
        installChrome()
        browser = await launchBrowser()
      } catch (installError) {
        console.warn(
          '[seo] Chromium indisponível; usando o shell da aplicação nas rotas.',
          installError instanceof Error ? installError.message : installError,
        )

        for (const route of paths) {
          writeRouteHtml(route, shellHtml)
        }

        fs.writeFileSync(
          path.join(OUTPUT_DIR, 'prerender-debug.json'),
          JSON.stringify(
            {
              mode: 'shell',
              routes: paths,
              rootFiles: fs.readdirSync(OUTPUT_DIR),
            },
            null,
            2,
          ),
        )
        console.log(`[seo] shell gravado em ${paths.length} rotas.`)

        return
      }
    }

    const page = await browser.newPage()
    let failures = 0

    for (const route of paths) {
      const url = `http://127.0.0.1:4173${route}`

      try {
        await page.goto(url, {
          waitUntil: 'domcontentloaded',
          timeout: 30_000,
        })
        await page.waitForFunction(
          () =>
            Boolean(document.querySelector('link[rel="canonical"]')) &&
            !document.body.innerText.includes('Carregando catálogo') &&
            !document.body.innerText.includes('Perfume não encontrado'),
          { timeout: 20_000 },
        )
        await new Promise((resolve) => setTimeout(resolve, 700))

        const html = (await page.content())
          .replaceAll('http://127.0.0.1:4173', '')
          .replaceAll('http://localhost:4173', '')

        writeRouteHtml(route, html)
        console.log(`[seo] pré-renderizado: ${route}`)
      } catch (error) {
        failures += 1
        writeRouteHtml(route, shellHtml)
        console.warn(
          `[seo] falha ao pré-renderizar ${route}; usando shell:`,
          error instanceof Error ? error.message : error,
        )
      }
    }

    if (failures > 0) {
      console.warn(`[seo] ${failures} rota(s) usaram o shell da aplicação.`)
    }
  } finally {
    await browser?.close()
    await new Promise<void>((resolve) => {
      server.httpServer.close(() => resolve())
    })
  }
}

void main().catch((error) => {
  console.error('[seo] erro na pré-renderização:', error)
  process.exitCode = 1
})
