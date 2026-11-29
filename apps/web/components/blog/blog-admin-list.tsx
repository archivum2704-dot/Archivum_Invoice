"use client"

import Link from "next/link"
import useSWR from "swr"
import { ExternalLink, FileText, Loader2, Plus } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { useOrganization } from "@/lib/context/organization-context"
import { useIsBlogEditor } from "@/lib/hooks/use-blog-editor"
import { formatPostDate } from "@/lib/blog"
import { cn } from "@/lib/utils"

type Row = { id: string; slug: string; title: string; status: "draft" | "published"; published_at: string | null; updated_at: string }

/** Lista de artículos del blog para quien puede editarlo (/blog-admin). */
export function BlogAdminList() {
  const { userProfile } = useOrganization()
  const isEditor = useIsBlogEditor(userProfile?.id)
  const { data, error, isLoading } = useSWR(isEditor ? "blog-admin-posts" : null, async () => {
    const { data, error } = await (createClient() as any)
      .from("blog_posts")
      .select("id, slug, title, status, published_at, updated_at")
      .order("updated_at", { ascending: false })
    if (error) throw error
    return (data ?? []) as Row[]
  })

  if (userProfile && !isEditor) {
    return (
      <div className="p-8 max-w-3xl">
        <h1 className="text-2xl font-semibold text-foreground">Blog</h1>
        <p className="mt-2 text-sm text-muted-foreground">Tu cuenta no tiene acceso al editor del blog.</p>
      </div>
    )
  }

  const now = Date.now()
  return (
    <div className="p-6 sm:p-8 max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Blog</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Artículos públicos de <a href="/blog" target="_blank" rel="noreferrer" className="text-primary hover:underline">archivum.es/blog</a>
          </p>
        </div>
        <Link href="/blog-admin/nuevo" className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
          <Plus className="h-4 w-4" /> Nuevo artículo
        </Link>
      </div>

      {(isLoading || !userProfile) && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
      {error && (
        <p className="text-sm text-destructive">
          No se pudo cargar el blog. Si es la primera vez, falta aplicar la migración <code>20261129_blog.sql</code> en Supabase.
        </p>
      )}
      {data && data.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          Todavía no hay artículos. Empieza con «Nuevo artículo».
        </div>
      )}
      {data && data.length > 0 && (
        <div className="divide-y divide-border rounded-2xl border border-border bg-card">
          {data.map(p => {
            const scheduled = p.status === "published" && p.published_at && new Date(p.published_at).getTime() > now
            const label = p.status === "draft" ? "Borrador" : scheduled ? "Programado" : "Publicado"
            return (
              <div key={p.id} className="flex items-center gap-4 px-4 py-3.5">
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <Link href={`/blog-admin/${p.id}`} className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground hover:text-primary">{p.title}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    /blog/{p.slug} · {p.status === "published" ? formatPostDate(p.published_at) : `editado ${formatPostDate(p.updated_at)}`}
                  </p>
                </Link>
                <span className={cn(
                  "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium",
                  label === "Publicado" ? "bg-[var(--status-paid)]/10 text-[var(--status-paid)]"
                    : label === "Programado" ? "bg-primary/10 text-primary"
                    : "bg-muted text-muted-foreground",
                )}>{label}</span>
                {label === "Publicado" && (
                  <a href={`/blog/${p.slug}`} target="_blank" rel="noreferrer" aria-label="Ver en la web" className="text-muted-foreground hover:text-foreground">
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
