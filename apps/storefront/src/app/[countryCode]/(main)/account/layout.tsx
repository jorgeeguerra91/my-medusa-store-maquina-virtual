import { retrieveCustomer } from "@lib/data/customer"
// TODO: Re-add Toaster component when needed
import AccountLayout from "@modules/account/templates/account-layout"
import ForcedPasswordChange from "@modules/account/components/forced-password-change"

export default async function AccountPageLayout({
  dashboard,
  login,
}: {
  dashboard?: React.ReactNode
  login?: React.ReactNode
}) {
  const customer = await retrieveCustomer().catch(() => null)

  const debeCambiar = customer?.metadata?.debe_cambiar_contrasena === true

  return (
    <AccountLayout customer={debeCambiar ? null : customer}>
      {customer ? (debeCambiar ? <ForcedPasswordChange /> : dashboard) : login}
      {/* TODO: Re-add Toaster component when needed */}
    </AccountLayout>
  )
}