import { createClient } from '@supabase/supabase-js'

/**
 * Blog público (archivum.es/blog). Los artículos viven en `blog_posts`
 * (migración 20261129_blog.sql), escritos en Markdown desde /blog-admin.
 *
 * Las páginas públicas leen con un cliente anónimo, sin cookies: así Next.js
 * puede generarlas una vez y servirlas en caché (revalidate), que es lo que
 * quieren los buscadores. Las RLS solo enseñan a un anónimo los artículos
 * publicados con fecha ya pasada.
 */

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.archivum.es').replace(/\/+$/, '')

export type BlogPost = {
  id: string
  slug: string
  title: string
  excerpt: string | null
  content: string
  cover_url: string | null
  cover_alt: string | null
  tags: string[]
  author_name: string | null
  status: 'draft' | 'published'
  published_at: string | null
  seo_title: string | null
  seo_description: string | null
  created_at: string
  updated_at: string
}

export type BlogPostSummary = Pick<
  BlogPost,
  'id' | 'slug' | 'title' | 'excerpt' | 'cover_url' | 'cover_alt' | 'tags' | 'author_name' | 'published_at' | 'updated_at'
>

const SUMMARY_COLUMNS = 'id, slug, title, excerpt, cover_url, cover_alt, tags, author_name, published_at, updated_at'

/** null si faltan las variables de Supabase (p. ej. al compilar en local): el blog sale vacío en vez de romper el build. */
function publicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return null
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

/** Artículos publicados, del más reciente al más antiguo. Vacío si falla (p. ej. sin migración). */
export async function listPublishedPosts(limit = 100): Promise<BlogPostSummary[]> {
  const client = publicClient()
  if (!client) return []
  const { data, error } = await client
    .from('blog_posts')
    .select(SUMMARY_COLUMNS)
    .eq('status', 'published')
    .lte('published_at', new Date().toISOString())
    .order('published_at', { ascending: false })
    .limit(limit)
  if (error) {
    console.error('[blog] listPublishedPosts', error.message)
    return []
  }
  return (data ?? []) as BlogPostSummary[]
}

export async function getPublishedPost(slug: string): Promise<BlogPost | null> {
  const client = publicClient()
  if (!client) return null
  const { data, error } = await client
    .from('blog_posts')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'published')
    .lte('published_at', new Date().toISOString())
    .maybeSingle()
  if (error) {
    console.error('[blog] getPublishedPost', error.message)
    return null
  }
  return (data as BlogPost | null) ?? null
}

/** «Facturar con VeriFactu: guía 2027» → «facturar-con-verifactu-guia-2027». */
export function slugify(text: string): string {
  return text
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ñ/g, 'n')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
    .replace(/-+$/g, '')
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) && slug.length <= 120
}

/** Minutos de lectura aproximados (200 palabras por minuto). */
export function readingMinutes(markdown: string): number {
  const words = markdown.replace(/[#>*_`~\-\[\]()!|]/g, ' ').split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 200))
}

/** Texto plano del Markdown, para descripciones cuando no se ha escrito resumen. */
export function plainText(markdown: string, max = 160): string {
  const text = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > max ? text.slice(0, max - 1).replace(/\s+\S*$/, '') + '…' : text
}

export function formatPostDate(iso: string | null): string {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' })
}

export function postUrl(slug: string): string {
  return `${SITE_URL}/blog/${slug}`
}
