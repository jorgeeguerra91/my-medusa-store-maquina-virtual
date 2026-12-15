import { Metadata } from "next"
import { Suspense } from "react"

import { listProducts } from "@lib/data/products"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import RefinementList from "@modules/store/components/refinement-list"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import PaginatedProducts from "@modules/store/templates/paginated-products"

export const metadata: Metadata = {
  title: "Ofertas",
  description: "Productos en oferta.",
}

type Props = {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{
    page?: string
    sortBy?: SortOptions
  }>
}

export default async function OfertasPage(props: Props) {
  const { countryCode } = await props.params
  const { page, sortBy } = await props.searchParams

  const pageNumber = page ? parseInt(page) : 1
  const sort = sortBy || "created_at"

  // Productos que tienen la etiqueta "oferta"
  const {
    response: { products },
  } = await listProducts({
    pageParam: 0,
    queryParams: { limit: 100 },
    countryCode,
  })

  const ids = products
    .filter((p) => p.tags?.some((t) => t.value?.toLowerCase() === "oferta"))
    .map((p) => p.id)

  return (
    <div
      className="flex flex-col small:flex-row small:items-start py-6 content-container min-h-[60vh]"
      data-testid="offers-container"
    >
      <RefinementList sortBy={sort} />
      <div className="w-full">
        <div className="mb-8 text-2xl-semi text-coemColors-azulCoem">
          <h1 data-testid="offers-page-title">Ofertas</h1>
        </div>

        {ids.length === 0 ? (
          <p className="text-base-regular">
            Por ahora no hay productos en oferta.
          </p>
        ) : (
          <Suspense fallback={<SkeletonProductGrid />}>
            <PaginatedProducts
              sortBy={sort}
              page={pageNumber}
              productsIds={ids}
              countryCode={countryCode}
            />
          </Suspense>
        )}
      </div>
    </div>
  )
}