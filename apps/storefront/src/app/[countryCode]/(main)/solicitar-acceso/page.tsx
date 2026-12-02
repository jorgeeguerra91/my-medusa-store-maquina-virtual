"use client"

import { useState } from "react"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { enviarSolicitud } from "./actions"

export default function SolicitarAccesoPage() {
  const [enviado, setEnviado] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState("")

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError("")
    setEnviando(true)

    const f = new FormData(e.currentTarget)

    const resultado = await enviarSolicitud({
      empresa: String(f.get("empresa") ?? ""),
      nombre: String(f.get("nombre") ?? ""),
      apellido: String(f.get("apellido") ?? ""),
      correo: String(f.get("correo") ?? ""),
      telefono: String(f.get("telefono") ?? ""),
    })

    setEnviando(false)

    if (resultado.ok) {
      setEnviado(true)
    } else {
      setError(resultado.error ?? "No se pudo enviar la solicitud.")
    }
  }

  const campo =
    "w-full border border-gray-300 rounded-md px-3 py-2 text-base focus:outline-none focus:border-gray-900"

  if (enviado) {
    return (
      <div className="max-w-md mx-auto py-16 px-6 text-center">
        <h1 className="text-2xl font-semibold mb-4">Solicitud enviada</h1>
        <p className="text-gray-600 mb-6">
          Recibimos tu solicitud. Cuando sea aprobada te enviaremos tus
          credenciales de acceso al correo registrado.
        </p>
        <LocalizedClientLink href="/account" className="underline">
          Volver al inicio de sesión
        </LocalizedClientLink>
      </div>
    )
  }

  return (
    <div className="max-w-md mx-auto py-16 px-6">
      <h1 className="text-2xl font-semibold mb-2 text-center">
        Solicitar acceso
      </h1>
      <p className="text-gray-600 mb-8 text-center">
        Déjanos tus datos y te contactaremos.
      </p>

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <input name="empresa" placeholder="Empresa" required className={campo} />
        <input name="nombre" placeholder="Nombre" required className={campo} />
        <input name="apellido" placeholder="Apellido" required className={campo} />
        <input
          name="correo"
          type="email"
          placeholder="Correo electrónico"
          required
          className={campo}
        />
        <input name="telefono" type="tel" placeholder="Teléfono" className={campo} />

        {error && <p className="text-red-600 text-sm">{error}</p>}

        <button
          type="submit"
          disabled={enviando}
          className="bg-gray-900 text-white rounded-md py-2 disabled:opacity-60"
        >
          {enviando ? "Enviando..." : "Enviar solicitud"}
        </button>

        <LocalizedClientLink
          href="/account"
          className="underline text-center text-sm mt-2"
        >
          Volver al inicio de sesión
        </LocalizedClientLink>
      </form>
    </div>
  )
}