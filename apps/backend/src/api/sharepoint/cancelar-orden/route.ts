import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import { timingSafeEqual } from "node:crypto"

type CancelarOrdenBody = {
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
  req: MedusaRequest<CancelarOrdenBody>,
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
        "status",
        "fulfillments.id",
        "fulfillments.shipped_at",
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

    // Ya cancelada: no hay nada que hacer
    if (orden.status === "canceled") {
      return res.json({
        success: true,
        accion: "ya_cancelado",
        id_orden: orden.id,
      })
    }

    // Con un envío creado (enviado o en proceso) no se cancela desde aquí
    const vigentes: any[] = (orden.fulfillments ?? []).filter(
      (f: any) => !f.canceled_at
    )

    if (vigentes.length) {
      return res.status(409).json({
        success: false,
        error: "La orden ya tiene un envío creado y no se puede cancelar.",
      })
    }

    await cancelOrderWorkflow(req.scope).run({
      input: {
        order_id: orden.id,
        no_notification: true,
      },
    })

    return res.json({
      success: true,
      accion: "cancelado",
      id_orden: orden.id,
    })
  } catch (e: any) {
    console.error("cancelar-orden: error", e?.message)

    return res.status(500).json({
      success: false,
      error: e?.message ?? "No se pudo cancelar la orden.",
    })
  }
}