import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  createOrderFulfillmentWorkflow,
  createOrderShipmentWorkflow,
} from "@medusajs/medusa/core-flows"
import { timingSafeEqual } from "node:crypto"

type MarcarEnviadoBody = {
  medusa_order_id?: string
}

function iguales(a: string, b: string) {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB)
}

// Autenticación básica del flujo de Power Automate
function autorizado(req: MedusaRequest) {
  const usuario = process.env.SHAREPOINT_USERS_USER
  const clave = process.env.SHAREPOINT_USERS_PASSWORD
  const header = req.headers["authorization"] ?? ""

  if (!usuario || !clave || !header.startsWith("Basic ")) return false

  const decodificado = Buffer.from(header.slice(6), "base64").toString("utf-8")
  const separador = decodificado.indexOf(":")
  if (separador < 0) return false

  return (
    iguales(decodificado.slice(0, separador), usuario) &&
    iguales(decodificado.slice(separador + 1), clave)
  )
}

const CAMPOS_ORDEN = [
  "id",
  "status",
  "items.*",
  "items.detail.*",
  "fulfillments.id",
  "fulfillments.shipped_at",
  "fulfillments.canceled_at",
]

export async function POST(
  req: MedusaRequest<MarcarEnviadoBody>,
  res: MedusaResponse
) {
  if (!autorizado(req)) {
    return res.status(401).json({
      success: false,
      error: "No autorizado.",
    })
  }

  const orderId = (req.body?.medusa_order_id ?? "").trim()

  if (!orderId) {
    return res.status(400).json({
      success: false,
      error: "medusa_order_id es obligatorio.",
    })
  }

  try {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

    const leerOrden = async () => {
      const { data } = await query.graph({
        entity: "order",
        fields: CAMPOS_ORDEN,
        filters: { id: orderId },
      })
      return data[0] as any
    }

    // 1. Buscar la orden
    let orden = await leerOrden()

    if (!orden) {
      return res.status(404).json({
        success: false,
        error: "No se encontró la orden en Medusa.",
      })
    }

    // 2. Fulfillments vigentes (no cancelados)
    let vigentes: any[] = (orden.fulfillments ?? []).filter(
      (f: any) => !f.canceled_at
    )

    // Si ya hay uno enviado, no hay nada que hacer
    if (vigentes.some((f) => f.shipped_at)) {
      return res.json({
        success: true,
        accion: "ya_enviado",
        id_orden: orden.id,
      })
    }

    // 3. Productos que requieren envío
    const itemsEnvio = (orden.items ?? [])
      .filter((i: any) => i.requires_shipping !== false)
      .map((i: any) => ({
        id: i.id,
        quantity: Number(i.quantity ?? i.detail?.quantity ?? 0),
      }))
      .filter((i: any) => i.quantity > 0)

    if (!itemsEnvio.length) {
      return res.status(409).json({
        success: false,
        error: "La orden no tiene productos que requieran envío.",
      })
    }

    // 4. Si no hay fulfillment pendiente, se crea
    if (!vigentes.length) {
      await createOrderFulfillmentWorkflow(req.scope).run({
        input: {
          order_id: orden.id,
          items: itemsEnvio,
          no_notification: true,
        },
      })

      orden = await leerOrden()
      vigentes = (orden.fulfillments ?? []).filter((f: any) => !f.canceled_at)
    }

    const fulfillment = vigentes[0]

    if (!fulfillment) {
      return res.status(500).json({
        success: false,
        error: "No se pudo crear el fulfillment de la orden.",
      })
    }

    // 5. Marcar el fulfillment como enviado
    await createOrderShipmentWorkflow(req.scope).run({
      input: {
        order_id: orden.id,
        fulfillment_id: fulfillment.id,
        items: itemsEnvio,
        no_notification: true,
      },
    })

    return res.json({
      success: true,
      accion: "enviado",
      id_orden: orden.id,
    })
  } catch (e: any) {
    console.error("marcar-enviado: error", e?.message)

    return res.status(500).json({
      success: false,
      error: e?.message ?? "No se pudo marcar la orden como enviada.",
    })
  }
}