import type { NextRequest } from 'next/server'

const FALLBACK = (process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.archivum.es').replace(/\/$/, '')

/**
 * Hosts a Stripe return URL may point at. The session cookie belongs to the
 * exact host the user signed in on (www.archivum.es and archivum.es are two
 * different cookie jars), so sending them back to a fixed APP_URL on another
 * host made them land with no session: «pagar te saca de la sesión»
 * (17 dic 2026). Returning to the host the purchase started on keeps it.
 */
function isAllowedHost(host: string): boolean {
  return (
    host === 'archivum.es' ||
    host === 'www.archivum.es' ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    (host.startsWith('archivum2704') && host.endsWith('.vercel.app'))
  )
}

/** Origin (scheme + host) the request came from, if it is one of ours. */
export function appOrigin(req: NextRequest): string {
  const candidates = [req.headers.get('origin'), req.headers.get('referer'), req.url]
  for (const c of candidates) {
    if (!c) continue
    try {
      const u = new URL(c)
      if (isAllowedHost(u.hostname)) return u.origin
    } catch {
      /* not a URL */
    }
  }
  return FALLBACK
}
