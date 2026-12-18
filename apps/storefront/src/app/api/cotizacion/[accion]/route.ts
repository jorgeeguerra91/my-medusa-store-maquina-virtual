import { NextRequest, NextResponse } from "next/server"

import { getAuthHeaders } from "@lib/data/cookies"

const BACKEND_URL =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000"

// Acciones permitidas: nombre en la dirección -> ruta del backend
const RUTAS: Record<string, { ruta: string; archivo: boolean }> = {
  analizar: { ruta: "/store/quote-from-pdf", archivo: true },
  carrito: { ruta: "/store/quote-cart-test", archivo: false },
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ accion: string }> }
) {
  const { accion } = await params
  const destino = RUTAS[accion]

  if (!destino) {
    return NextResponse.json({ message: "No encontrado." }, { status: 404 })
  }

  const auth = await getAuthHeaders()

  if (!("authorization" in auth)) {
    return NextResponse.json(
      { message: "Debe iniciar sesión." },
      { status: 401 }
    )
  }

  try {
    const headers: Record<string, string> = {
      ...auth,
      "x-publishable-api-key":
        process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY!,
    }

    let body: BodyInit

    if (destino.archivo) {
      body = await request.formData()
    } else {
      headers["Content-Type"] = "application/json"
      body = JSON.stringify(await request.json())
    }

    const res = await fetch(`${BACKEND_URL}${destino.ruta}`, {
      method: "POST",
      headers,
      body,
    })

    const data = await res.json().catch(() => ({}))

    return NextResponse.json(data, { status: res.status })
  } catch (error) {
    console.error(`cotizacion/${accion}:`, error)

    return NextResponse.json(
      { message: "No fue posible conectar con el servidor." },
      { status: 502 }
    )
  }
}