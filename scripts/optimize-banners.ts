import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

interface BannerSource {
  file: string
  maxWidth: number
}

const BANNER_SOURCES: BannerSource[] = [
  { file: 'bannerhero1.png', maxWidth: 1920 },
  { file: 'bannerhero2.png', maxWidth: 1920 },
  { file: 'bannerheromobile3.png', maxWidth: 900 },
  { file: 'bannerheromovbile1.png', maxWidth: 900 },
]

const IMAGE_DIR = path.resolve('public/images')

async function formatBytes(file: string): Promise<string> {
  const stats = await fs.stat(file)
  return `${(stats.size / 1024).toFixed(1)} KB`
}

async function main() {
  for (const source of BANNER_SOURCES) {
    const input = path.join(IMAGE_DIR, source.file)
    const output = path.join(
      IMAGE_DIR,
      `${path.parse(source.file).name}.webp`,
    )
    const metadata = await sharp(input).metadata()
    const targetWidth = Math.min(metadata.width ?? source.maxWidth, source.maxWidth)

    await sharp(input)
      .resize({
        width: targetWidth,
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toFile(output)

    const outputMetadata = await sharp(output).metadata()
    console.log(
      `[banners] ${source.file} (${metadata.width}x${metadata.height}) -> ` +
        `${path.basename(output)} (${outputMetadata.width}x${outputMetadata.height}) ` +
        `${await formatBytes(input)} -> ${await formatBytes(output)}`,
    )
  }
}

void main().catch((error) => {
  console.error('[banners] falha ao otimizar banners:', error)
  process.exitCode = 1
})
