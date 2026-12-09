import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

type Body = {
  contrasena_actual?: string
  contrasena_nueva?: string
}

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { contrasena_actual, contrasena_nueva } = (req.body ?? {}) as Body

  if (!contrasena_actual || !contrasena_nueva) {
    return res.status(400).json({ message: "Faltan datos." })
  }

  if (contrasena_nueva.length < 8) {
    return res
      .status(400)
      .json({ message: "La nueva contraseña debe tener al menos 8 caracteres." })
  }

  if (contrasena_nueva === contrasena_actual) {
    return res
      .status(400)
      .json({ message: "La nueva contraseña debe ser distinta a la actual." })
  }

  const customerId = req.auth_context?.actor_id

  if (!customerId) {
    return res.status(401).json({ message: "Debes iniciar sesión." })
  }

  try {
    const customerService = req.scope.resolve(Modules.CUSTOMER)
    const authService = req.scope.resolve(Modules.AUTH)

    const customer = await customerService.retrieveCustomer(customerId)
    const email = customer.email

    // 1. Verificar la contraseña actual
    const verificacion = await authService.authenticate("emailpass", {
      url: req.url,
      headers: req.headers as Record<string, string>,
      query: req.query as Record<string, string>,
      body: { email, password: contrasena_actual },
      protocol: req.protocol,
    })

    if (!verificacion.success) {
      return res
        .status(401)
        .json({ message: "La contraseña actual no es correcta." })
    }

    // 2. Guardar la nueva contraseña
    const resultado = await authService.updateProvider("emailpass", {
      entity_id: email,
      password: contrasena_nueva,
    })

    if (!resultado.success) {
      console.log("CAMBIAR CONTRASENA: fallo al guardar:", resultado.error)
      return res
        .status(500)
        .json({ message: "No se pudo cambiar la contraseña." })
    }

    // 3. Quitar la marca de cambio obligatorio
    await customerService.updateCustomers(customerId, {
      metadata: { debe_cambiar_contrasena: false },
    })

    return res.json({ success: true })
  } catch (error) {
    console.log("CAMBIAR CONTRASENA: error:", error)
    return res.status(500).json({ message: "No se pudo cambiar la contraseña." })
  }
}