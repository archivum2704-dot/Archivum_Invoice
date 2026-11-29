import type { Metadata } from 'next'
import Link from 'next/link'
import { BlogShell } from '@/components/blog/blog-shell'
import { SITE_URL, formatPostDate, listPublishedPosts } from '@/lib/blog'

// Cinco minutos en caché; guardar en el editor la renueva al momento (/api/blog/revalidate).
export const revalidate = 300

export const metadata: Metadata = {
  title: 'Blog · Archivum',
  description: 'Guías sobre facturación, VeriFactu, gestión documental y el día a día de autónomos y pequeños negocios en España.',
  alternates: { canonical: `${SITE_URL}/blog`, types: { 'application/rss+xml': `${SITE_URL}/blog/rss.xml` } },
  openGraph: {
    type: 'website',
    url: `${SITE_URL}/blog`,
    title: 'Blog de Archivum',
    description: 'Guías sobre facturación, VeriFactu y gestión documental para autónomos y pymes.',
    siteName: 'Archivum',
    locale: 'es_ES',
  },
}

export default async function BlogIndexPage() {
  const posts = await listPublishedPosts()

  return (
    <BlogShell>
      <section className="mx-auto w-full max-w-5xl px-4 pt-14 sm:px-6 sm:pt-20">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-lp-blue">Blog</p>
        <h1 className="mt-3 max-w-2xl text-balance text-[2.2rem] font-extrabold leading-[1.08] tracking-[-0.045em] sm:text-5xl">
          Facturación y documentos, explicados con claridad
        </h1>
        <p className="mt-4 max-w-2xl text-pretty text-base leading-relaxed text-lp-ink sm:text-lg">
          Guías prácticas sobre VeriFactu, facturas, gastos y cómo trabajar mejor con tu gestoría.
        </p>
      </section>

      <section className="mx-auto mt-12 grid w-full max-w-5xl gap-6 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
        {posts.length === 0 && (
          <p className="text-lp-ink sm:col-span-2 lg:col-span-3">Pronto publicaremos los primeros artículos.</p>
        )}
        {posts.map(post => (
          <article key={post.id} className="group flex flex-col overflow-hidden rounded-3xl bg-white ring-1 ring-lp-line transition-shadow hover:shadow-[0_24px_50px_-28px_rgba(26,45,73,0.35)]">
            <Link href={`/blog/${post.slug}`} className="flex flex-1 flex-col">
              {post.cover_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={post.cover_url} alt={post.cover_alt ?? ''} loading="lazy" className="aspect-[16/9] w-full object-cover" />
              ) : (
                <div className="aspect-[16/9] w-full bg-[linear-gradient(135deg,#e8f1ff,#f3ecfb)]" />
              )}
              <div className="flex flex-1 flex-col p-6">
                {post.tags.length > 0 && (
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-lp-blue">{post.tags.slice(0, 2).join(' · ')}</p>
                )}
                <h2 className="mt-2 text-lg font-extrabold leading-snug tracking-[-0.02em] group-hover:text-lp-blue">{post.title}</h2>
                {post.excerpt && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-lp-ink">{post.excerpt}</p>}
                <p className="mt-auto pt-4 text-xs text-lp-ink">{formatPostDate(post.published_at)}</p>
              </div>
            </Link>
          </article>
        ))}
      </section>
    </BlogShell>
  )
}
