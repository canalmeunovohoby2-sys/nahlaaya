import { useState } from 'react'
import type { FormEvent } from 'react'
import {
  AdminApiError,
  createProduct,
  updateProductDetails,
} from '../../admin/api'
import { formatCents } from '../../admin/format'
import {
  formatCurrencyInputFromCents,
  formatCurrencyInputOnBlur,
  MAX_PRODUCT_PRICE_CENTS,
  parseCurrencyInput,
  sanitizeCurrencyInput,
} from '../../lib/currency-input'
import { prepareProductImage } from '../../lib/product-image'
import type { PreparedProductImage } from '../../lib/product-image'
import { pricingFromPixCents } from '../../lib/product-pricing'
import { productCategoryOptions } from '../../data/categories'
import {
  normalizeProductCategories,
  type ProductCategory,
} from '../../types/product'
import type { AdminProduct } from '../../types/admin'

interface AdminProductEditorProps {
  product?: AdminProduct
  onCancel: () => void
  onSaved: (product: AdminProduct) => void
}

function normalizeSkuInput(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+/, '')
}

function normalizeSku(value: string): string {
  return normalizeSkuInput(value).replace(/-+$/, '')
}

export function AdminProductEditor({
  product,
  onCancel,
  onSaved,
}: AdminProductEditorProps) {
  const [name, setName] = useState(product?.name ?? '')
  const [sku, setSku] = useState(product?.sku ?? '')
  const [brand, setBrand] = useState(product?.brand ?? '')
  const [volumeMl, setVolumeMl] = useState(String(product?.volumeMl ?? 100))
  const [concentration, setConcentration] = useState(
    product?.concentration ?? 'EDP',
  )
  const [weightGrams, setWeightGrams] = useState(
    product?.weightGrams ? String(product.weightGrams) : '',
  )
  const [lengthCm, setLengthCm] = useState(
    product?.lengthCm ? String(product.lengthCm) : '',
  )
  const [widthCm, setWidthCm] = useState(
    product?.widthCm ? String(product.widthCm) : '',
  )
  const [heightCm, setHeightCm] = useState(
    product?.heightCm ? String(product.heightCm) : '',
  )
  const [categories, setCategories] = useState<ProductCategory[]>(
    normalizeProductCategories(product?.categories, product?.category),
  )
  const [description, setDescription] = useState(product?.description ?? '')
  const [price, setPrice] = useState(
    product ? formatCurrencyInputFromCents(product.pixPriceCents) : '',
  )
  const [stock, setStock] = useState(String(product?.stock ?? 0))
  const [active, setActive] = useState(product?.active ?? true)
  const [image, setImage] = useState<PreparedProductImage | null>(null)
  const [preview, setPreview] = useState(product?.images[0] ?? '')
  const [processingImage, setProcessingImage] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const parsedPixCents = parseCurrencyInput(price.trim())
  const pricePreview =
    Number.isSafeInteger(parsedPixCents) &&
    parsedPixCents >= 100 &&
    parsedPixCents <= MAX_PRODUCT_PRICE_CENTS
      ? pricingFromPixCents(parsedPixCents)
      : null
  const examplePreview = pricingFromPixCents(30780)
  const previewToShow = pricePreview ?? (price.trim() ? null : examplePreview)
  const generatedSkuPreview = normalizeSku(name)
  const showGeneratedSku = !sku.trim() && Boolean(name.trim())

  async function handleImageChange(file: File | undefined) {
    if (!file) {
      return
    }

    setProcessingImage(true)
    setError(null)

    try {
      const prepared = await prepareProductImage(file)
      setImage(prepared)
      setPreview(prepared.previewUrl)
    } catch (imageError) {
      setError(
        imageError instanceof Error
          ? imageError.message
          : 'Não foi possível processar a imagem.',
      )
    } finally {
      setProcessingImage(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const volumeValue = Number(volumeMl)
    const stockValue = Number(stock)
    const pixPriceCents = parseCurrencyInput(price.trim())
    const skuValue = normalizeSku(sku)

    if (!name.trim() || !brand.trim() || !concentration.trim()) {
      setError('Preencha nome, marca e concentração.')
      return
    }

    if (!Number.isInteger(volumeValue) || volumeValue <= 0) {
      setError('Informe um volume válido em ml.')
      return
    }

    if (!Number.isSafeInteger(pixPriceCents) || pixPriceCents < 100) {
      setError('Informe um preço Pix válido a partir de R$ 1,00.')
      return
    }

    if (pixPriceCents > MAX_PRODUCT_PRICE_CENTS) {
      setError('Preço acima de R$ 10.000,00. Confirme o valor antes de salvar.')
      return
    }

    if (!Number.isInteger(stockValue) || stockValue < 0) {
      setError('Informe um estoque válido.')
      return
    }

    function optionalPositiveInteger(value: string, label: string) {
      if (!value.trim()) {
        return null
      }

      const parsed = Number(value)

      if (!Number.isSafeInteger(parsed) || parsed <= 0) {
        throw new Error(label + ' inválido.')
      }

      return parsed
    }

    let weightValue: number | null
    let lengthValue: number | null
    let widthValue: number | null
    let heightValue: number | null

    try {
      weightValue = optionalPositiveInteger(weightGrams, 'Peso')
      lengthValue = optionalPositiveInteger(lengthCm, 'Comprimento')
      widthValue = optionalPositiveInteger(widthCm, 'Largura')
      heightValue = optionalPositiveInteger(heightCm, 'Altura')
    } catch (validationError) {
      setError(
        validationError instanceof Error
          ? validationError.message
          : 'Dados de envio inválidos.',
      )
      return
    }

    if (!product && !image) {
      setError('Selecione uma imagem para o novo produto.')
      return
    }

    setSaving(true)
    setError(null)

    const input = {
      name: name.trim(),
      sku: skuValue,
      brand: brand.trim(),
      volumeMl: volumeValue,
      weightGrams: weightValue,
      lengthCm: lengthValue,
      widthCm: widthValue,
      heightCm: heightValue,
      concentration: concentration.trim(),
      description: description.trim(),
      categories,
      pixPriceCents,
      stock: stockValue,
      active,
      image: image
        ? { base64: image.base64, contentType: image.contentType }
        : null,
    }

    try {
      const saved = product
        ? await updateProductDetails(product.id, input)
        : await createProduct(input)
      onSaved(saved)
    } catch (saveError) {
      setError(
        saveError instanceof AdminApiError
          ? saveError.message
          : 'Não foi possível salvar o produto.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="admin-card admin-product-editor">
      <div className="admin-card__head">
        <div>
          <p className="admin-eyebrow">Catálogo</p>
          <h2>{product ? 'Editar produto' : 'Cadastrar produto'}</h2>
          <p className="admin-card__hint">
            O preço PIX já contempla 10% de desconto sobre o total em 3x.
            Débito e 3x são calculados automaticamente a partir dele.
          </p>
        </div>
        <button type="button" className="btn btn--outline btn--sm" onClick={onCancel}>
          Cancelar
        </button>
      </div>

      <form className="admin-product-form" onSubmit={handleSubmit}>
        <div className="admin-product-form__grid">
          <div className="admin-field admin-product-form__wide">
            <label htmlFor="product-name">Nome do produto</label>
            <input
              id="product-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
            <p className="admin-field__hint">
              Digite apenas o nome do perfume, sem repetir marca ou ml (Ex.:
              Zuhoor, Asad, Khamrah).
            </p>
          </div>

          <div className="admin-field admin-product-form__wide">
            <label htmlFor="product-sku">Código SKU</label>
            <input
              id="product-sku"
              value={sku}
              onChange={(event) =>
                setSku(normalizeSkuInput(event.target.value))
              }
              placeholder="Ex.: nome-do-perfume"
            />
            {showGeneratedSku ? (
              <p className="admin-sku-preview">
                Prévia do SKU gerado: <code>{generatedSkuPreview}</code>
              </p>
            ) : null}
            <div className="admin-sku-alert" role="note">
              <svg
                className="admin-sku-alert__icon"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M12 4 21 20H3L12 4Z"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
                <path
                  d="M12 9v5M12 17.5h.01"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
              <div>
                <strong>Atenção — Integração com Bling (NF-e):</strong>
                <p>
                  Este código SKU precisa ser cadastrado no Bling de forma 100%
                  idêntica (com as mesmas letras minúsculas e traços) para que a
                  Nota Fiscal seja gerada automaticamente. Se deixar vazio, o
                  sistema gera o código a partir do nome.
                </p>
              </div>
            </div>
          </div>

          <div className="admin-field">
            <label htmlFor="product-brand">Marca</label>
            <input
              id="product-brand"
              value={brand}
              onChange={(event) => setBrand(event.target.value)}
              required
            />
            <p className="admin-field__hint">
              Nome da casa/fabricante (Ex.: Mawwal, Lattafa, Armaf, Al Haramain).
            </p>
          </div>

          <div className="admin-field">
            <label htmlFor="product-volume">Volume (ml)</label>
            <input
              id="product-volume"
              type="number"
              min="1"
              step="1"
              value={volumeMl}
              onChange={(event) => setVolumeMl(event.target.value)}
              required
            />
            <p className="admin-field__hint">
              Informe apenas números. Padrão da loja: 100 (para 100 ml).
            </p>
          </div>

          <div className="admin-field">
            <label htmlFor="product-concentration">Concentração</label>
            <input
              id="product-concentration"
              value={concentration}
              onChange={(event) => setConcentration(event.target.value)}
              placeholder="EDP, EDT, Extrait de Parfum..."
              required
            />
            <p className="admin-field__hint">
              Sigla da fragrância. Padrão da loja: EDP (Eau de Parfum), EDT,
              Parfum ou Extrait.
            </p>
          </div>

          <div className="admin-field admin-product-form__wide">
            <span className="admin-field__label">Categorias do perfume</span>
            <div
              className="admin-category-checks admin-category-checks--form"
              role="group"
              aria-label="Categorias do perfume"
            >
              {productCategoryOptions.map((option) => (
                <label key={option.value} className="admin-category-check">
                  <input
                    type="checkbox"
                    checked={categories.includes(option.value)}
                    onChange={() =>
                      setCategories((current) =>
                        current.includes(option.value)
                          ? current.filter(
                              (category) => category !== option.value,
                            )
                          : [...current, option.value],
                      )
                    }
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
            <p className="admin-field__hint">
              Marque quantas categorias quiser. O perfume aparece em todas as
              abas selecionadas; sem marcação, fica somente em Todos os Perfumes.
            </p>
          </div>

          <div className="admin-field">
            <label htmlFor="product-price">
              Preço Principal (PIX / à vista)
            </label>
            <input
              id="product-price"
              inputMode="decimal"
              value={price}
              onChange={(event) =>
                setPrice(sanitizeCurrencyInput(event.target.value))
              }
              onFocus={(event) => event.currentTarget.select()}
              onBlur={() => setPrice(formatCurrencyInputOnBlur(price))}
              placeholder="307,80"
              required
            />
            {previewToShow ? (
              <p className="admin-price-preview">
                Débito: <strong>{formatCents(previewToShow.debitCents)}</strong>
                {' · '}
                3x de{' '}
                <strong>
                  {formatCents(Math.round(previewToShow.installmentCents / 3))}
                </strong>{' '}
                <span className="admin-price-preview__total">
                  (Total: {formatCents(previewToShow.installmentCents)})
                </span>
              </p>
            ) : (
              <p className="admin-price-preview">Informe um preço válido.</p>
            )}
          </div>

          <div className="admin-field">
            <label htmlFor="product-stock">Estoque</label>
            <input
              id="product-stock"
              type="number"
              min="0"
              step="1"
              value={stock}
              onChange={(event) => setStock(event.target.value)}
              required
            />
          </div>

          <div className="admin-field">
            <label htmlFor="product-weight">
              Peso do volume individual pronto para envio (g)
            </label>
            <input
              id="product-weight"
              type="number"
              min="1"
              step="1"
              value={weightGrams}
              onChange={(event) => setWeightGrams(event.target.value)}
              placeholder="Ex.: 500"
            />
            <p className="admin-field__hint">
              Opcional — inclua frasco + caixa individual (Ex.: 700). Se deixar
              vazio, usa o padrão da loja (700 g).
            </p>
          </div>

          <div className="admin-field">
            <label htmlFor="product-length">Comprimento (cm)</label>
            <input
              id="product-length"
              type="number"
              min="1"
              step="1"
              value={lengthCm}
              onChange={(event) => setLengthCm(event.target.value)}
              placeholder="Ex.: 20"
            />
            <p className="admin-field__hint">Opcional. Padrão da loja: 35 cm.</p>
          </div>

          <div className="admin-field">
            <label htmlFor="product-width">Largura (cm)</label>
            <input
              id="product-width"
              type="number"
              min="1"
              step="1"
              value={widthCm}
              onChange={(event) => setWidthCm(event.target.value)}
              placeholder="Ex.: 15"
            />
            <p className="admin-field__hint">Opcional. Padrão da loja: 25 cm.</p>
          </div>

          <div className="admin-field">
            <label htmlFor="product-height">Altura (cm)</label>
            <input
              id="product-height"
              type="number"
              min="1"
              step="1"
              value={heightCm}
              onChange={(event) => setHeightCm(event.target.value)}
              placeholder="Ex.: 10"
            />
            <p className="admin-field__hint">Opcional. Padrão da loja: 15 cm.</p>
          </div>

          <p className="admin-field__hint admin-product-form__wide">
            Para perfumes de tamanho padrão, você pode deixar Peso e Dimensões
            em branco — o frete usará automaticamente a caixa padrão
            configurada em Integrações (700 g · 35×25×15 cm). Preencha apenas
            para kits ou frascos fora do padrão.
          </p>

          <div className="admin-field admin-product-form__wide">
            <label htmlFor="product-description">Descrição</label>
            <textarea
              id="product-description"
              rows={4}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Descrição comercial do perfume"
            />
          </div>

          <div className="admin-field admin-product-form__wide">
            <label htmlFor="product-image">Imagem do produto</label>
            <input
              id="product-image"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) =>
                void handleImageChange(event.target.files?.[0])
              }
            />
            <span className="admin-product-form__hint">
              JPG, PNG ou WebP. A imagem é otimizada antes do envio.
            </span>
          </div>
        </div>

        {preview ? (
          <div className="admin-product-form__preview">
            <img src={preview} alt="" />
            <span>{image ? 'Nova imagem selecionada' : 'Imagem atual'}</span>
          </div>
        ) : null}

        <label className="admin-checkbox admin-product-form__active">
          <input
            type="checkbox"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
          />
          <span>Produto ativo na loja</span>
        </label>

        {error ? (
          <p className="admin-form-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="admin-product-form__actions">
          <button
            type="submit"
            className="btn btn--gold btn--sm"
            disabled={saving || processingImage}
          >
            {saving ? 'Salvando...' : product ? 'Salvar alterações' : 'Cadastrar produto'}
          </button>
        </div>
      </form>
    </section>
  )
}
