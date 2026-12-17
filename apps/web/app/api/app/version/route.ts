import { NextResponse } from 'next/server'
import { getAppRelease } from '@/lib/app-release'

/**
 * GET /api/app/version — versión publicada de la app móvil por plataforma.
 * Pública y sin datos de nadie; la lee el aviso de actualización del móvil.
 */
export const dynamic = 'force-dynamic'

export function GET() {
  return NextResponse.json(getAppRelease(), {
    headers: { 'Cache-Control': 'public, max-age=300' },
  })
}
