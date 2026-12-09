import { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

// Items whose product has no shipping profile must not require shipping
export default async function cartShippingFix({
  event,
  container,
}: SubscriberArgs<{ id: string }>) {
  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const cartModule = container.resolve(Modules.CART)

    const { data: carts } = await query.graph({
      entity: "cart",
      fields: ["items.id", "items.product_id", "items.requires_shipping"],
      filters: { id: event.data.id },
    })

    const items = (carts?.[0]?.items ?? []).filter(
      (i: any) => i?.requires_shipping && i?.product_id
    ) as any[]

    if (!items.length) return

    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "shipping_profile.id"],
      filters: { id: [...new Set(items.map((i) => i.product_id))] },
    })

    const noProfile = new Set(
      products.filter((p: any) => !p?.shipping_profile?.id).map((p: any) => p.id)
    )

    for (const item of items) {
      if (noProfile.has(item.product_id)) {
        await cartModule.updateLineItems(item.id, { requires_shipping: false })
        console.log("CART SHIPPING FIX:", item.id)
      }
    }
  } catch (error: any) {
    console.log("CART SHIPPING FIX error:", error?.message || error)
  }
}

export const config: SubscriberConfig = {
  event: ["cart.created", "cart.updated"],
}