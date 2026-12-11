import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { markOrderFulfillmentAsDeliveredWorkflow } from "@medusajs/medusa/core-flows"
import { timingSafeEqual } from "node:crypto"

type MarcarEntregadoBody = {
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

export async function POST(
  req: MedusaRequest<MarcarEntregadoBody>,
  res: MedusaResponse
) {
  if (!autorizado(req)) {
    return res.status(401).json({ success: false, error: "No autorizado." })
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

    const { data } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "fulfillments.id",
        "fulfillments.shipped_at",
        "fulfillments.delivered_at",
        "fulfillments.canceled_at",
      ],
      filters: { id: orderId },
    })

    const orden = data[0] as any

    if (!orden) {
      return res.status(404).json({
        success: false,
        error: "No se encontró la orden en Medusa.",
      })
    }

    const vigentes: any[] = (orden.fulfillments ?? []).filter(
      (f: any) => !f.canceled_at
    )

    // Ya entregada: no hay nada que hacer
    if (vigentes.length && vigentes.every((f) => f.delivered_at)) {
      return res.json({
        success: true,
        accion: "ya_entregado",
        id_orden: orden.id,
      })
    }

    // Solo se puede entregar lo que ya fue enviado
    const enviados = vigentes.filter((f) => f.shipped_at && !f.delivered_at)

    if (!enviados.length) {
      return res.status(409).json({
        success: false,
        error: "La orden aún no ha sido enviada.",
      })
    }

    for (const f of enviados) {
      await markOrderFulfillmentAsDeliveredWorkflow(req.scope).run({
        input: {
          orderId: orden.id,
          fulfillmentId: f.id,
        },
      })
    }

    return res.json({
      success: true,
      accion: "entregado",
      id_orden: orden.id,
    })
  } catch (e: any) {
    console.error("marcar-entregado: error", e?.message)

    return res.status(500).json({
      success: false,
      error: e?.message ?? "No se pudo marcar la orden como entregada.",
    })
  }
}