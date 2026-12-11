"use client"

import React, { useActionState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Input from "@modules/common/components/input"
import { cambiarContrasena } from "@lib/data/customer"

const ForcedPasswordChange: React.FC = () => {
  const router = useRouter()

  const changePassword = async (
    _currentState: Record<string, unknown>,
    formData: FormData
  ) => {
    const actual = formData.get("old_password") as string
    const nueva = formData.get("new_password") as string
    const confirmar = formData.get("confirm_password") as string

    if (nueva !== confirmar) {
      return { success: false, error: "Las contraseñas nuevas no coinciden." }
    }

    if (nueva === actual) {
      return {
        success: false,
        error: "La nueva contraseña debe ser distinta a la actual.",
      }
    }

    return await cambiarContrasena(actual, nueva)
  }

  const [state, formAction] = useActionState(changePassword, {
    error: null as string | null,
    success: false,
  })

  useEffect(() => {
    if (state.success) router.refresh()
  }, [state, router])

  return (
    <form action={formAction} className="w-full max-w-md">
      <h1 className="text-2xl-semi mb-2">Cambia tu contraseña</h1>
      <p className="text-base-regular mb-6">
        Por seguridad, debes reemplazar la contraseña temporal antes de
        continuar.
      </p>

      <div className="flex flex-col gap-y-4">
        <Input
          label="Contraseña actual (temporal)"
          name="old_password"
          type="password"
          required
        />
        <Input
          label="Contraseña nueva"
          name="new_password"
          type="password"
          required
        />
        <Input
          label="Confirmar contraseña nueva"
          name="confirm_password"
          type="password"
          required
        />
      </div>

      {state.error && (
        <p className="text-rose-500 text-small-regular mt-4">{state.error}</p>
      )}

  <button
        type="submit"
        className="mt-6 px-8 py-2 rounded-full bg-white text-coemColors-azulCoem border-2 border-coemColors-magentaCoem hover:bg-coemColors-magentaCoem hover:text-white transition-colors"
      >
        Guardar contraseña
      </button>
    </form>
  )
}

export default ForcedPasswordChange