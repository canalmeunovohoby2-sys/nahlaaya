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

export function ProductDescription({ description }: { description: string }) {
  const blocks = parseProductDescription(description)

  if (blocks.length === 0) {
    return null
  }

  return (
    <div className="product-description">
      {blocks.map((block, index) => {
        if (block.type === 'list') {
          return (
            <section className="product-description__section" key={index}>
              {block.title ? (
                <h2 className="product-description__heading">{block.title}</h2>
              ) : null}
              <ul className="product-description__list">
                {block.items.map((item) => (
                  <li key={item}>
                    <TextWithLabel text={item} />
                  </li>
                ))}
              </ul>
            </section>
          )
        }

        return (
          <p className="product-description__paragraph" key={index}>
            {block.label ? (
              <>
                <strong>{block.label}:</strong>{' '}
              </>
            ) : null}
            {block.text}
          </p>
        )
      })}
    </div>
  )
}
