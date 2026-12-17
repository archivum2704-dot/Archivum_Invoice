"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Lock, CreditCard } from "lucide-react"
import { useOrganization } from "@/lib/context/organization-context"
import { TRIAL_DAYS } from "@/lib/pricing"

/**
 * Pantalla que sustituye a la app cuando la prueba gratuita ha terminado y la
 * organización no ha contratado un plan (paymentRequired en lib/pricing.ts).
 *
 * Decisión del 17 de diciembre de 2026: no hay plan gratuito. Tras los
 * 30 días de prueba hay que pagar para seguir. Solo queda abierta Ajustes
 * (facturación, datos y borrado de la cuenta); el menú lateral sigue visible, pero
 * cualquier otra sección muestra este aviso. No se borra nada.
 */
// Ajustes entero: además de contratar, ahí se descargan los datos y se borra
// la cuenta, que no pueden quedar bloqueados tras un pago pendiente.
const ALLOWED_PREFIXES = ["/configuracion"]

export function PaymentRequiredGate({ required, children }: { required: boolean; children: React.ReactNode }) {
  const pathname = usePathname() ?? ""
  const { isOrgAdmin } = useOrganization()

  if (!required || ALLOWED_PREFIXES.some(p => pathname.startsWith(p))) return <>{children}</>

  return (
    <div className="flex min-h-[70vh] items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <Lock className="h-6 w-6 text-primary" />
        </div>
        <h1 className="text-xl font-semibold text-foreground">Tu prueba gratuita ha terminado</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Los {TRIAL_DAYS.pro} días de prueba de Archivum han acabado. Para seguir usando la aplicación hay
          que contratar uno de los planes. No se ha borrado nada: en cuanto se contrate, recuperas todo lo
          que habías creado.
        </p>
        {isOrgAdmin ? (
          <Link
            href="/configuracion/billing"
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <CreditCard className="h-4 w-4" />
            Ver planes y contratar
          </Link>
        ) : (
          <p className="mt-6 rounded-xl bg-muted/60 px-4 py-3 text-sm text-foreground">
            Pide al propietario o a un administrador de tu organización que contrate un plan.
          </p>
        )}
      </div>
    </div>
  )
}
