import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createCustomerAccountWorkflow } from "@medusajs/medusa/core-flows"
import { randomInt, timingSafeEqual } from "node:crypto"

type CreateCustomerBody = {
  email: string
  nombre?: string
  apellido?: string
  empresa?: string
  telefono?: string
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

// Contraseña temporal de 12 caracteres (sin letras ambiguas)
function generarContrasena() {
  const letras = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"
  let resultado = ""
  for (let i = 0; i < 12; i++) {
    resultado += letras[randomInt(letras.length)]
  }
  return resultado
}

export async function POST(
  req: MedusaRequest<CreateCustomerBody>,
  res: MedusaResponse
) {
  if (!autorizado(req)) {
    return res.status(401).json({
      success: false,
      estado_sincronizacion: "Error",
      error: "No autorizado.",
    })
  }

  let authIdentityId: string | undefined
  const authService = req.scope.resolve(Modules.AUTH)

  try {
    const { nombre, apellido, empresa, telefono } = req.body
    const email = (req.body.email ?? "").trim().toLowerCase()

    if (!email || !email.includes("@")) {
      return res.status(400).json({
        success: false,
        estado_sincronizacion: "Error",
        error: "El correo es obligatorio y debe ser válido.",
      })
    }

    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

    // 1. ¿Ya existe un usuario con ese correo?
    const { data: existentes } = await query.graph({
      entity: "customer",
      fields: ["id", "email", "has_account"],
      filters: { email },
    })

    if (existentes.length) {
      const existente = existentes[0] as any

      if (existente.has_account) {
        return res.json({
          success: true,
          accion: "existente",
          id_medusa: existente.id,
          estado_sincronizacion: "Sincronizada",
        })
      }

      return res.status(409).json({
        success: false,
        estado_sincronizacion: "Error",
        error: "Existe un cliente sin cuenta con ese correo.",
      })
    }

    // 2. Crear la identidad de acceso (correo y contraseña temporal)
    const contrasena = generarContrasena()

    const registro = await authService.register("emailpass", {
      url: "",
      headers: {},
      query: {},
      protocol: "",
      body: { email, password: contrasena },
    } as any)

    if (!registro.success || !registro.authIdentity) {
      return res.status(409).json({
        success: false,
        estado_sincronizacion: "Error",
        error: registro.error ?? "No se pudo crear el acceso del usuario.",
      })
    }

    authIdentityId = registro.authIdentity.id

    // 3. Crear el cliente y asociarlo a su acceso
    const { result } = await createCustomerAccountWorkflow(req.scope).run({
      input: {
        authIdentityId,
        customerData: {
          email,
          first_name: nombre,
          last_name: apellido,
          company_name: empresa,
          phone: telefono,
        },
      },
    })

    // Marcar al cliente para que cambie la contraseña temporal en su primer ingreso
    const customerService = req.scope.resolve(Modules.CUSTOMER)
    await customerService.updateCustomers(result.id, {
      metadata: { debe_cambiar_contrasena: true },
    })

    return res.json({
      success: true,
      accion: "creado",
      id_medusa: result.id,
      contrasena_temporal: contrasena,
      estado_sincronizacion: "Sincronizada",
    })
  } catch (error: any) {
    console.error("[sharepoint/create-customer]", error?.message ?? error)

    // Si se alcanzó a crear el acceso pero falló el cliente, se elimina
    if (authIdentityId) {
      try {
        await authService.deleteAuthIdentities([authIdentityId])
      } catch {}
    }

    return res.status(500).json({
      success: false,
      estado_sincronizacion: "Error",
      error: error?.message ?? "No se pudo crear el usuario.",
    })
  }
}