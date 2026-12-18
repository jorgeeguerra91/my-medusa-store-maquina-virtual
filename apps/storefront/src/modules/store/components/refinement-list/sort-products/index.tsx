"use client"

import { useParams, usePathname, useRouter } from "next/navigation"

import FilterRadioGroup from "@modules/common/components/filter-radio-group"

export type SortOptions = "price_asc" | "price_desc" | "created_at"

type SortProductsProps = {
  sortBy: SortOptions
  setQueryParams: (name: string, value: SortOptions) => void
  "data-testid"?: string
}

const sortOptions = [
  {
    value: "created_at",
    label: "Ultimos agregados",
  },
  {
    value: "price_asc",
    label: "Precio: Bajo -> Alto",
  },
  {
    value: "price_desc",
    label: "Precio: Alto -> Bajo",
  },
  {
    value: "ofertas",
    label: "Ofertas",
  },
]

const SortProducts = ({
  "data-testid": dataTestId,
  sortBy,
  setQueryParams,
}: SortProductsProps) => {
  const router = useRouter()
  const pathname = usePathname()
  const { countryCode } = useParams()

  const enOfertas = pathname.endsWith("/ofertas")

  const handleChange = (value: string) => {
    if (value === "ofertas") {
      router.push(`/${countryCode}/ofertas`)
      return
    }
    setQueryParams("sortBy", value as SortOptions)
  }

  return (
    <FilterRadioGroup
      title="Ordenar por"
      items={sortOptions}
      value={enOfertas ? "ofertas" : sortBy}
      handleChange={handleChange}
      data-testid={dataTestId}
    />
  )
}

export default SortProducts