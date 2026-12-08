"use client"

import React, { useActionState, useEffect } from "react"
import Input from "@modules/common/components/input"
import AccountInfo from "@modules/account/components/account-info"
import { HttpTypes } from "@medusajs/types"
import { cambiarContrasena } from "@lib/data/customer"

type MyInformationProps = {
  customer: HttpTypes.StoreCustomer
}

const ProfilePassword: React.FC<MyInformationProps> = ({ customer: _customer }) => {
  const [successState, setSuccessState] = React.useState(false)

  const updatePassword = async (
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

  const [state, formAction] = useActionState(updatePassword, {
    error: null as string | null,
    success: false,
  })

  const clearState = () => {
    setSuccessState(false)
  }

  useEffect(() => {
    setSuccessState(state.success)
  }, [state])

  return (
    <form action={formAction} className="w-full">
      <AccountInfo
        label="Contraseña"
        currentInfo={<span>La contraseña no se muestra por seguridad</span>}
        isSuccess={successState}
        isError={!!state.error}
        errorMessage={state.error || undefined}
        clearState={clearState}
        data-testid="account-password-editor"
      >
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Contraseña actual"
            name="old_password"
            required
            type="password"
            data-testid="old-password-input"
          />
          <Input
            label="Contraseña nueva"
            type="password"
            name="new_password"
            required
            data-testid="new-password-input"
          />
          <Input
            label="Confirmar contraseña nueva"
            type="password"
            name="confirm_password"
            required
            data-testid="confirm-password-input"
          />
        </div>
      </AccountInfo>
    </form>
  )
}

export default ProfilePassword