import { NextResponse } from 'next/server'

/**
 * GET /api/app/store-config — claves públicas del SDK de RevenueCat para las
 * compras dentro de la app móvil.
 *
 * Son las claves «públicas» de RevenueCat (empiezan por `goog_` o `appl_`):
 * van dentro de la app y RevenueCat las da para eso, no son secretas. Se sirven
 * desde aquí para que una build ya publicada empiece a vender en cuanto se
 * ponga la clave en Vercel, sin compilar otra vez. Si no hay clave, la app no
 * ofrece compras y se comporta como hasta ahora.
 *
 * La clave secreta del webhook (REVENUECAT_WEBHOOK_SECRET) no sale nunca de
 * aquí.
 */
export const dynamic = 'force-dynamic'

function publicKey(value: string | undefined, prefix: string): string | null {
  const v = value?.trim()
  return v && v.startsWith(prefix) ? v : null
}

export function GET() {
  return NextResponse.json(
    {
      revenuecat: {
        android: publicKey(process.env.REVENUECAT_ANDROID_SDK_KEY, 'goog_'),
        // iOS sigue sin compras (decisión del 25 de noviembre de 2026).
        ios: null,
      },
    },
    { headers: { 'Cache-Control': 'public, max-age=300' } },
  )
}
