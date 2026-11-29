import type { MetadataRoute } from 'next'
import { SITE_URL, listPublishedPosts, postUrl } from '@/lib/blog'

export const revalidate = 300

/** /sitemap.xml: la web pública y los artículos del blog. La aplicación privada no. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await listPublishedPosts(1000)
  const fixed: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/blog`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${SITE_URL}/declaracion-responsable`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE_URL}/terminos`, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${SITE_URL}/privacidad`, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${SITE_URL}/cookies`, changeFrequency: 'yearly', priority: 0.2 },
  ]
  return [
    ...fixed,
    ...posts.map(p => ({
      url: postUrl(p.slug),
      lastModified: p.updated_at,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
  ]
}
