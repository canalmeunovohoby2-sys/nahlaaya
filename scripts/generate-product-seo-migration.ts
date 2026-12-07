import fs from 'node:fs'
import path from 'node:path'
import { productContent } from '../src/data/product-content'

const output = path.resolve(
  'supabase/migrations/202612070001_product_seo_content.sql',
)

const values = Object.entries(productContent)
  .sort(([left], [right]) => left.localeCompare(right))
  .map(([sku, content]) => {
    return `  ('${sku}', $content$${content.description}$content$, '${content.category}')`
  })
  .join(',\n')

const sql = `-- Conteúdo editorial e classificação dos 35 perfumes do catálogo.
-- Preserva a categoria "ofertas" quando o produto já estiver em promoção.
update public.products as product
set
  description = content.description,
  categories = case
    when 'ofertas' = any(coalesce(product.categories, '{}'))
      then array[content.category, 'ofertas']::text[]
    else array[content.category]::text[]
  end
from (
  values
${values}
) as content(sku, description, category)
where product.sku = content.sku;
`

fs.writeFileSync(output, sql, 'utf8')
console.log(`[catalog] migration gerada com ${Object.keys(productContent).length} produtos`)
