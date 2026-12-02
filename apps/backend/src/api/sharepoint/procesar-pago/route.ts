import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  capturePaymentWorkflow,
  markPaymentCollectionAsPaid,
} from "@medusajs/medusa/core-flows"
import { timingSafeEqual } from "node:crypto"

type ProcesarPagoBody = {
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
  req: MedusaRequest<ProcesarPagoBody>,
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

    // 1. Buscar la orden con sus pagos
    const { data: ordenes } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "status",
        "payment_collections.id",
        "payment_collections.status",
        "payment_collections.payments.id",
        "payment_collections.payments.amount",
        "payment_collections.payments.captured_at",
      ],
      filters: { id: orderId },
    })

    const orden: any = ordenes[0]

    if (!orden) {
      return res.status(404).json({
        success: false,
        error: "No se encontró la orden en Medusa.",
      })
    }

    const colecciones: any[] = orden.payment_collections ?? []
    const pagos: any[] = colecciones.flatMap((c) => c.payments ?? [])

    if (!colecciones.length) {
      return res.status(409).json({
        success: false,
        error: "La orden no tiene una colección de pago.",
      })
    }

    // 2. Si ya hay pagos y todos están capturados, no hay nada que hacer
    if (pagos.length && pagos.every((p) => p.captured_at)) {
      return res.json({
        success: true,
        accion: "ya_procesado",
        id_orden: orden.id,
      })
    }

    // 3. Hay un pago sin capturar: se captura
    const pendiente = pagos.find((p) => !p.captured_at)

    if (pendiente) {
      await capturePaymentWorkflow(req.scope).run({
        input: { payment_id: pendiente.id },
      })
    } else {
      // 4. No hay pago creado: se marca la colección como pagada
      await markPaymentCollectionAsPaid(req.scope).run({
        input: {
          payment_collection_id: colecciones[0].id,
          order_id: orden.id,
        },
      })
    }

    return res.json({
      success: true,
      accion: "procesado",
      id_orden: orden.id,
    })
  } catch (e: any) {
    console.error("procesar-pago: error", e?.message)

    return res.status(500).json({
      success: false,
      error: e?.message ?? "No se pudo procesar el pago.",
    })
  }
}