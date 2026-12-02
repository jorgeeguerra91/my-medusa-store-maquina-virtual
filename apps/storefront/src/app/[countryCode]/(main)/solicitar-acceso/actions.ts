"use server"

type Datos = {
  empresa: string
  nombre: string
  apellido: string
  correo: string
  telefono: string
}

export async function enviarSolicitud(
  datos: Datos
): Promise<{ ok: boolean; error?: string }> {
  const url = process.env.SOLICITUD_ACCESO_URL

  if (!url) {
    return { ok: false, error: "El servicio de solicitudes no está disponible." }
  }

  if (!datos.empresa?.trim() || !datos.nombre?.trim() || !datos.correo?.trim()) {
    return { ok: false, error: "Completa empresa, nombre y correo." }
  }

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        empresa: datos.empresa.trim(),
        nombre: datos.nombre.trim(),
        apellido: datos.apellido?.trim() ?? "",
        correo: datos.correo.trim(),
        telefono: datos.telefono?.trim() ?? "",
      }),
      cache: "no-store",
    })

    if (!res.ok) {
      return {
        ok: false,
        error: `No se pudo enviar la solicitud (código ${res.status}).`,
      }
    }

    return { ok: true }
  } catch {
    return { ok: false, error: "No se pudo conectar con el servicio. Intenta de nuevo." }
  }
}