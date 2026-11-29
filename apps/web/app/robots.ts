import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/blog'

/**
 * /robots.txt: la web pública y el blog se pueden indexar (también por las IA
 * que citan fuentes); la aplicación, la API y el login, no.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{
      userAgent: '*',
      allow: ['/', '/blog'],
      disallow: ['/api/', '/auth/', '/dashboard', '/configuracion', '/blog-admin', '/onboarding', '/setup', '/monitoring'],
    }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
