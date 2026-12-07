export type ProductDescriptionBlock =
  | {
      type: 'paragraph'
      label?: string
      text: string
    }
  | {
      type: 'list'
      title?: string
      items: string[]
    }

const BULLET_PATTERN = /^[-•]\s+/
const LABEL_PATTERN = /^(Ocasiões de Uso|Pirâmide Olfativa):\s*([\s\S]*)$/i

export function parseProductDescription(
  description: string,
): ProductDescriptionBlock[] {
  return description
    .trim()
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const lines = block
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
      const items = lines
        .filter((line) => BULLET_PATTERN.test(line))
        .map((line) => line.replace(BULLET_PATTERN, '').trim())

      if (items.length > 0) {
        const title = lines
          .find((line) => !BULLET_PATTERN.test(line))
          ?.replace(/:$/, '')
          .trim()

        return { type: 'list', title: title || undefined, items }
      }

      const labelMatch = block.match(LABEL_PATTERN)

      if (labelMatch) {
        return {
          type: 'paragraph',
          label: labelMatch[1],
          text: labelMatch[2].trim(),
        }
      }

      return {
        type: 'paragraph',
        text: block.replace(/\s*\n\s*/g, ' '),
      }
    })
}

export function firstDescriptionParagraph(description: string): string {
  const firstParagraph = parseProductDescription(description).find(
    (block) => block.type === 'paragraph' && !block.label,
  )

  return firstParagraph?.type === 'paragraph' ? firstParagraph.text : ''
}

export function buildProductMetaDescription(
  description: string,
  fallback: string,
  maxLength = 155,
): string {
  const intro = firstDescriptionParagraph(description) || fallback

  if (intro.length <= maxLength) {
    return intro
  }

  const truncated = intro.slice(0, maxLength - 1)
  const lastSpace = truncated.lastIndexOf(' ')
  const safeCut = lastSpace > 0 ? truncated.slice(0, lastSpace) : truncated

  return `${safeCut.replace(/[.,;:!?-]+$/, '')}…`
}
