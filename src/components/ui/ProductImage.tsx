import { useState } from 'react'
import { BottleLineArt } from '../art/BottleLineArt'

interface ProductImageProps {
  src?: string
  alt: string
  className?: string
  eager?: boolean
  width?: number
  height?: number
}

export function ProductImage({
  src,
  alt,
  className = '',
  eager = false,
  width = 800,
  height = 800,
}: ProductImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const failed = Boolean(src && failedSrc === src)

  if (!src || failed) {
    return (
      <div
        className={`image-placeholder ${className}`.trim()}
        role="img"
        aria-label={`${alt} — imagem em breve`}
      >
        <BottleLineArt className="image-placeholder__art" />
        <span className="image-placeholder__label">Imagem em breve</span>
      </div>
    )
  }

  return (
    <img
      className={className}
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailedSrc(src)}
    />
  )
}
