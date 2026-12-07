import { parseProductDescription } from '../../lib/product-description'

function TextWithLabel({ text }: { text: string }) {
  const separator = text.indexOf(':')

  if (separator <= 0 || separator > 32) {
    return <>{text}</>
  }

  return (
    <>
      <strong>{text.slice(0, separator + 1)}</strong>{' '}
      {text.slice(separator + 1).trim()}
    </>
  )
}

function PlainDescription({ description }: { description: string }) {
  const paragraphs = description
    .trim()
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)

  return (
    <div className="product-description product-description--fallback">
      {paragraphs.map((paragraph, index) => (
        <p className="product-description__paragraph" key={index}>
          {paragraph}
        </p>
      ))}
    </div>
  )
}

export function ProductDescription({ description }: { description: string }) {
  const blocks = parseProductDescription(description)
  const intro = blocks.find(
    (block) => block.type === 'paragraph' && !block.label,
  )
  const pyramid = blocks.find(
    (block) =>
      block.type === 'list' &&
      block.title?.toLowerCase().includes('pirâmide olfativa'),
  )
  const occasions = blocks.find(
    (block) =>
      block.type === 'paragraph' &&
      block.label?.toLowerCase().startsWith('ocasiões de uso'),
  )

  if (pyramid?.type !== 'list' || occasions?.type !== 'paragraph') {
    return <PlainDescription description={description} />
  }

  const remainingBlocks = blocks.filter(
    (block) => block !== intro && block !== pyramid && block !== occasions,
  )

  return (
    <div className="product-description">
      {intro?.type === 'paragraph' ? (
        <p className="product-description__intro">{intro.text}</p>
      ) : null}

      <section className="product-description__section">
        {pyramid.title ? (
          <h2 className="product-description__heading">{pyramid.title}</h2>
        ) : null}
        <ul className="product-description__list">
          {pyramid.items.map((item) => (
            <li key={item}>
              <TextWithLabel text={item} />
            </li>
          ))}
        </ul>
      </section>

      {occasions.type === 'paragraph' ? (
        <p className="product-description__occasions">
          {occasions.label ? (
            <>
              <strong>{occasions.label}:</strong>{' '}
            </>
          ) : null}
          {occasions.text}
        </p>
      ) : null}

      {remainingBlocks.map((block, index) =>
        block.type === 'paragraph' ? (
          <p className="product-description__paragraph" key={index}>
            {block.label ? (
              <>
                <strong>{block.label}:</strong>{' '}
              </>
            ) : null}
            {block.text}
          </p>
        ) : null,
      )}
    </div>
  )
}
