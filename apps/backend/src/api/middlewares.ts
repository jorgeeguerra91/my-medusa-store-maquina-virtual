import {
  defineMiddlewares,
  authenticate,
  type MedusaNextFunction,
  type MedusaRequest,
  type MedusaResponse,
} from "@medusajs/framework/http"
import multer from "multer"

const upload = multer({
  storage: multer.memoryStorage(),
})

// Solo el equipo comercial puede usar las rutas de cotización por PDF.
// Los correos autorizados van en COMERCIAL_EMAILS (separados por coma).
async function soloComercial(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const actorId = (req as any).auth_context?.actor_id

  if (!actorId) {
    return res.status(401).json({ message: "Debe iniciar sesión." })
  }

  const query = req.scope.resolve("query")

  const { data } = await query.graph({
    entity: "customer",
    fields: ["id", "email"],
    filters: { id: actorId },
  })

  const correo = (data?.[0]?.email || "").toLowerCase()

  const comerciales = (process.env.COMERCIAL_EMAILS || "jguerrag@coem2.co")
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean)

  if (!comerciales.includes(correo)) {
    return res.status(403).json({ message: "No tiene permisos." })
  }

  next()
}

export default defineMiddlewares({
  routes: [
    {
      matcher: "/store/quote",
      method: ["POST"],
      middlewares: [
        // @ts-ignore
        upload.single("archivo"),
      ],
    },
    {
      matcher: "/store/quote-from-pdf",
      method: ["POST"],
      middlewares: [
        authenticate("customer", ["session", "bearer"]),
        soloComercial,
        // @ts-ignore
        upload.single("file"),
      ],
    },
    {
      matcher: "/store/quote-cart-test",
      method: ["POST"],
      middlewares: [
        authenticate("customer", ["session", "bearer"]),
        soloComercial,
      ],
    },
    {
      matcher: "/store/cambiar-contrasena",
      method: ["POST"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
  ],
})