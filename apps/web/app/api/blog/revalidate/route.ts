import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { isValidSlug } from '@/lib/blog'

/**
 * POST /api/blog/revalidate — el editor lo llama al guardar, publicar o borrar
 * un artículo, para que la web pública lo muestre al momento en vez de
 * esperar a que caduque la caché (5 minutos).
 */
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const { data: isEditor } = await supabase.rpc('is_blog_editor')
  if (!isEditor) return NextResponse.json({ error: 'not_editor' }, { status: 403 })

  const body = await req.json().catch(() => ({})) as { slugs?: unknown }
  const slugs = Array.isArray(body.slugs) ? body.slugs.filter((s): s is string => typeof s === 'string' && isValidSlug(s)) : []

  revalidatePath('/blog')
  for (const slug of slugs) revalidatePath(`/blog/${slug}`)
  revalidatePath('/sitemap.xml')
  revalidatePath('/blog/rss.xml')
  revalidatePath('/llms.txt')

  return NextResponse.json({ ok: true })
}
