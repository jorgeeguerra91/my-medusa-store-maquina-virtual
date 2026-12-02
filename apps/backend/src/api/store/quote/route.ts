import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  try {
    const flowUrl = process.env.COTIZACION_FLOW_URL

    if (!flowUrl) {
      return res.status(500).json({
        success: false,
        message: "Servicio de cotización no configurado.",
      })
    }

    const query = req.scope.resolve("query")
    const customerId = req.auth_context?.actor_id

    let correoMedusa = ""

    if (customerId) {
      const { data: customers } = await query.graph({
        entity: "customer",
        fields: ["id", "email"],
        filters: {
          id: customerId,
        },
      })

      correoMedusa = customers?.[0]?.email || ""
    }

    const { empresa, nombre, correo, telefono, comentarios } = (req as any).body

    const archivo = (req as any).file

    let archivoNombre = ""
    let archivoContenido = ""

    if (archivo) {
      archivoNombre = archivo.originalname
      archivoContenido = archivo.buffer.toString("base64")
    }

    const body = {
      empresa,
      nombre,
      correo,
      correoMedusa,
      telefono,
      comentarios,
      archivoNombre,
      archivoContenido,
    }

    const response = await fetch(flowUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      console.error("Cotización: el flujo respondió", response.status)

      return res.status(502).json({
        success: false,
        message: "No se pudo enviar la cotización.",
      })
    }

    return res.json({
      success: true,
    })
  } catch (e: any) {
    console.error("Cotización: error", e?.message)

    return res.status(500).json({
      success: false,
      message: "Error al procesar la cotización.",
    })
  }
}