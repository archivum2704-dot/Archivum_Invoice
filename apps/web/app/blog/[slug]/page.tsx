import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { BlogShell } from '@/components/blog/blog-shell'
import { BlogMarkdown } from '@/components/blog/markdown'
import {
  SITE_URL, formatPostDate, getPublishedPost, listPublishedPosts, plainText, postUrl, readingMinutes,
} from '@/lib/blog'

export const revalidate = 300
// Artículos nuevos que no estaban al compilar se generan en la primera visita.
export const dynamicParams = true

export async function generateStaticParams() {
  const posts = await listPublishedPosts(200)
  return posts.map(p => ({ slug: p.slug }))
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const post = await getPublishedPost(slug)
  if (!post) return { title: 'Artículo no encontrado · Archivum' }
  const title = post.seo_title || post.title
  const description = post.seo_description || post.excerpt || plainText(post.content)
  return {
    title: `${title} · Archivum`,
    description,
    alternates: { canonical: postUrl(post.slug) },
    openGraph: {
      type: 'article',
      url: postUrl(post.slug),
      title,
      description,
      siteName: 'Archivum',
      locale: 'es_ES',
      publishedTime: post.published_at ?? undefined,
      modifiedTime: post.updated_at,
      authors: post.author_name ? [post.author_name] : undefined,
      tags: post.tags,
      images: post.cover_url ? [{ url: post.cover_url, alt: post.cover_alt ?? title }] : undefined,
    },
    twitter: { card: post.cover_url ? 'summary_large_image' : 'summary', title, description },
  }
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params
  const post = await getPublishedPost(slug)
  if (!post) notFound()

  const description = post.seo_description || post.excerpt || plainText(post.content)
  // Datos estructurados: ayudan a buscadores y asistentes de IA a entender
  // qué es la página, quién la firma y cuándo se publicó.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description,
    datePublished: post.published_at,
    dateModified: post.updated_at,
    inLanguage: 'es-ES',
    mainEntityOfPage: postUrl(post.slug),
    url: postUrl(post.slug),
    image: post.cover_url ?? undefined,
    keywords: post.tags.join(', ') || undefined,
    author: post.author_name
      ? { '@type': 'Person', name: post.author_name }
      : { '@type': 'Organization', name: 'Archivum', url: SITE_URL },
    publisher: { '@type': 'Organization', name: 'Archivum', url: SITE_URL, logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo-mark.png` } },
  }

  return (
    <BlogShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <article className="mx-auto w-full max-w-3xl px-4 pt-10 sm:px-6 sm:pt-14">
        <Link href="/blog" className="inline-flex items-center gap-1.5 text-sm font-semibold text-lp-ink hover:text-lp-navy">
          <ArrowLeft className="h-4 w-4" /> Todos los artículos
        </Link>

        <header className="mt-8">
          {post.tags.length > 0 && (
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-lp-blue">{post.tags.join(' · ')}</p>
          )}
          <h1 className="mt-3 text-balance text-[2.1rem] font-extrabold leading-[1.1] tracking-[-0.045em] sm:text-[2.8rem]">{post.title}</h1>
          {post.excerpt && <p className="mt-5 text-pretty text-lg leading-relaxed text-lp-ink">{post.excerpt}</p>}
          <p className="mt-6 text-sm text-lp-ink">
            {post.author_name && <><span className="font-semibold text-lp-navy">{post.author_name}</span> · </>}
            <time dateTime={post.published_at ?? undefined}>{formatPostDate(post.published_at)}</time>
            {' · '}{readingMinutes(post.content)} min de lectura
          </p>
        </header>

        {post.cover_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.cover_url} alt={post.cover_alt ?? ''} className="mt-10 aspect-[16/9] w-full rounded-3xl object-cover ring-1 ring-lp-line" />
        )}

        <div className="mt-6">
          <BlogMarkdown content={post.content} />
        </div>

        <aside className="mt-16 rounded-3xl bg-lp-soft p-8 text-center ring-1 ring-lp-line">
          <p className="text-xl font-extrabold tracking-[-0.03em]">Tus facturas y documentos, en orden y listos para tu gestoría</p>
          <p className="mt-2 text-sm text-lp-ink">Prueba Archivum 30 días con todas las funciones, sin tarjeta.</p>
          <Link href="/auth/signup" className="mt-5 inline-block rounded-full bg-lp-blue px-6 py-3 text-sm font-bold text-white hover:bg-lp-deep">Probar gratis</Link>
        </aside>
      </article>
    </BlogShell>
  )
}
