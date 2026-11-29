"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  ArrowLeft, Bold, Eye, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered, Loader2, Quote, Trash2,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { useOrganization } from "@/lib/context/organization-context"
import { useIsBlogEditor } from "@/lib/hooks/use-blog-editor"
import { BlogMarkdown } from "@/components/blog/markdown"
import { isValidSlug, readingMinutes, slugify, type BlogPost } from "@/lib/blog"
import { cn } from "@/lib/utils"

type Form = {
  title: string
  slug: string
  excerpt: string
  content: string
  tags: string
  author_name: string
  cover_url: string
  cover_alt: string
  seo_title: string
  seo_description: string
  status: "draft" | "published"
  published_at: string // datetime-local, hora de España del navegador
}

const EMPTY: Form = {
  title: "", slug: "", excerpt: "", content: "", tags: "", author_name: "", cover_url: "", cover_alt: "",
  seo_title: "", seo_description: "", status: "draft", published_at: "",
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"]

function toLocalInput(iso: string | null): string {
  if (!iso) return ""
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

async function uploadImage(file: File): Promise<string> {
  if (!IMAGE_TYPES.includes(file.type)) throw new Error("La imagen tiene que ser PNG, JPG o WebP.")
  if (file.size > MAX_IMAGE_BYTES) throw new Error("La imagen pesa más de 5 MB.")
  const supabase: any = createClient()
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg"
  const path = `${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from("blog").upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw new Error(`No se pudo subir la imagen: ${error.message}`)
  return supabase.storage.from("blog").getPublicUrl(path).data.publicUrl as string
}

/** Editor de un artículo del blog (/blog-admin/[id], o /blog-admin/nuevo). */
export function BlogEditor({ id }: { id: string | null }) {
  const router = useRouter()
  const { userProfile } = useOrganization()
  const isEditor = useIsBlogEditor(userProfile?.id)
  const [form, setForm] = useState<Form>(EMPTY)
  const [originalSlug, setOriginalSlug] = useState<string | null>(null)
  const [slugTouched, setSlugTouched] = useState(false)
  const [loading, setLoading] = useState(!!id)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [tab, setTab] = useState<"write" | "preview">("write")
  const [error, setError] = useState<string | null>(null)
  const contentRef = useRef<HTMLTextAreaElement>(null)
  const inlineImageRef = useRef<HTMLInputElement>(null)
  const coverRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!id || !isEditor) return
    ;(async () => {
      const { data, error } = await (createClient() as any).from("blog_posts").select("*").eq("id", id).maybeSingle()
      setLoading(false)
      if (error || !data) { setError("No se encontró el artículo."); return }
      const p = data as BlogPost
      setForm({
        title: p.title, slug: p.slug, excerpt: p.excerpt ?? "", content: p.content, tags: p.tags.join(", "),
        author_name: p.author_name ?? "", cover_url: p.cover_url ?? "", cover_alt: p.cover_alt ?? "",
        seo_title: p.seo_title ?? "", seo_description: p.seo_description ?? "", status: p.status,
        published_at: toLocalInput(p.published_at),
      })
      setOriginalSlug(p.slug)
      setSlugTouched(true)
    })()
  }, [id, isEditor])

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm(f => ({ ...f, [key]: value }))

  const onTitle = (title: string) => {
    setForm(f => ({ ...f, title, ...(slugTouched ? {} : { slug: slugify(title) }) }))
  }

  /** Envuelve la selección del texto con Markdown (negrita, enlace…) o inserta al principio de la línea. */
  const format = (kind: "h2" | "h3" | "bold" | "italic" | "link" | "ul" | "ol" | "quote") => {
    const el = contentRef.current
    if (!el) return
    const { selectionStart: a, selectionEnd: b, value } = el
    const sel = value.slice(a, b)
    let insert = sel
    let cursor = 0
    const lineStart = value.lastIndexOf("\n", a - 1) + 1
    const prefix: Record<string, string> = { h2: "## ", h3: "### ", ul: "- ", ol: "1. ", quote: "> " }
    let next: string
    if (kind in prefix) {
      next = value.slice(0, lineStart) + prefix[kind] + value.slice(lineStart)
      cursor = b + prefix[kind].length
    } else {
      if (kind === "bold") insert = `**${sel || "texto"}**`
      if (kind === "italic") insert = `*${sel || "texto"}*`
      if (kind === "link") insert = `[${sel || "texto del enlace"}](https://)`
      next = value.slice(0, a) + insert + value.slice(b)
      cursor = a + insert.length
    }
    set("content", next)
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(cursor, cursor) })
  }

  const onInlineImage = async (file: File | undefined) => {
    if (!file) return
    setUploading(true)
    try {
      const url = await uploadImage(file)
      const el = contentRef.current
      const pos = el?.selectionStart ?? form.content.length
      const md = `\n\n![Describe la imagen](${url})\n\n`
      set("content", form.content.slice(0, pos) + md + form.content.slice(pos))
      toast.success("Imagen añadida. Cambia «Describe la imagen» por una descripción.")
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setUploading(false)
    }
  }

  const onCover = async (file: File | undefined) => {
    if (!file) return
    setUploading(true)
    try {
      set("cover_url", await uploadImage(file))
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setUploading(false)
    }
  }

  const revalidate = (slugs: string[]) =>
    fetch("/api/blog/revalidate", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slugs: [...new Set(slugs.filter(Boolean))] }),
    }).catch(() => {})

  const save = async (status: "draft" | "published") => {
    setError(null)
    const slug = form.slug.trim()
    if (!form.title.trim()) return setError("Falta el título.")
    if (!isValidSlug(slug)) return setError("La dirección (slug) solo puede tener minúsculas, números y guiones, sin espacios ni tildes.")
    if (status === "published" && !form.content.trim()) return setError("El artículo está vacío.")

    setSaving(true)
    const supabase: any = createClient()
    const row = {
      title: form.title.trim(),
      slug,
      excerpt: form.excerpt.trim() || null,
      content: form.content,
      tags: form.tags.split(",").map(t => t.trim()).filter(Boolean).slice(0, 10),
      author_name: form.author_name.trim() || null,
      cover_url: form.cover_url.trim() || null,
      cover_alt: form.cover_alt.trim() || null,
      seo_title: form.seo_title.trim() || null,
      seo_description: form.seo_description.trim() || null,
      status,
      // Sin fecha, la base de datos pone la de ahora al publicar.
      published_at: form.published_at ? new Date(form.published_at).toISOString() : null,
    }
    const res = id
      ? await supabase.from("blog_posts").update(row).eq("id", id).select("id").single()
      : await supabase.from("blog_posts").insert({ ...row, created_by: userProfile?.id ?? null }).select("id").single()
    setSaving(false)

    if (res.error) {
      setError(res.error.code === "23505"
        ? "Ya hay otro artículo con esa dirección (slug). Cambia la dirección."
        : `No se pudo guardar: ${res.error.message}`)
      return
    }
    await revalidate([slug, originalSlug ?? ""])
    setForm(f => ({ ...f, status }))
    setOriginalSlug(slug)
    toast.success(status === "published" ? "Artículo publicado" : "Borrador guardado")
    if (!id) router.replace(`/blog-admin/${res.data.id}`)
  }

  const remove = async () => {
    if (!id || !confirm("¿Eliminar este artículo? No se puede deshacer.")) return
    const { error } = await (createClient() as any).from("blog_posts").delete().eq("id", id)
    if (error) { toast.error(`No se pudo eliminar: ${error.message}`); return }
    await revalidate([originalSlug ?? ""])
    toast.success("Artículo eliminado")
    router.replace("/blog-admin")
  }

  if (userProfile && !isEditor) {
    return <div className="p-8 text-sm text-muted-foreground">Tu cuenta no tiene acceso al editor del blog.</div>
  }
  if (loading || !userProfile) {
    return <div className="p-10"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
  }

  const input = "w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
  const label = "mb-1.5 block text-sm font-medium text-foreground"
  const hint = "mt-1 text-xs text-muted-foreground"
  const scheduled = form.published_at && new Date(form.published_at).getTime() > Date.now()

  return (
    <div className="p-6 sm:p-8 max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/blog-admin" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Artículos
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {id && (
            <button onClick={remove} className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm text-destructive hover:bg-destructive/5">
              <Trash2 className="h-4 w-4" /> Eliminar
            </button>
          )}
          {form.status === "published" && (
            <a href={`/blog/${originalSlug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm hover:bg-muted">
              <Eye className="h-4 w-4" /> Ver en la web
            </a>
          )}
          <button onClick={() => save("draft")} disabled={saving || uploading} className="rounded-xl border border-border px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-60">
            {form.status === "published" ? "Pasar a borrador" : "Guardar borrador"}
          </button>
          <button onClick={() => save("published")} disabled={saving || uploading} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
            {saving ? "Guardando…" : form.status === "published" ? "Guardar cambios" : scheduled ? "Programar" : "Publicar"}
          </button>
        </div>
      </div>

      {error && <p className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        {/* ── Contenido ─────────────────────────────────────────────── */}
        <div className="space-y-5">
          <div>
            <input
              value={form.title}
              onChange={e => onTitle(e.target.value)}
              placeholder="Título del artículo"
              maxLength={200}
              className="w-full border-0 bg-transparent text-3xl font-bold tracking-tight text-foreground placeholder:text-muted-foreground/50 focus:outline-none"
            />
            <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
              <span>archivum.es/blog/</span>
              <input
                value={form.slug}
                onChange={e => { setSlugTouched(true); set("slug", e.target.value.toLowerCase().replace(/\s+/g, "-")) }}
                className="min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 py-0.5 font-mono text-xs text-foreground hover:border-border focus:border-border focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className={label}>Resumen</label>
            <textarea value={form.excerpt} onChange={e => set("excerpt", e.target.value)} rows={2} maxLength={400} className={input}
              placeholder="Una o dos frases. Sale en la lista del blog y en Google." />
            <p className={hint}>{form.excerpt.length}/400</p>
          </div>

          <div className="rounded-2xl border border-border bg-card">
            <div className="flex flex-wrap items-center gap-1 border-b border-border px-2 py-1.5">
              {([
                ["h2", Heading2, "Título de sección"], ["h3", Heading3, "Subtítulo"], ["bold", Bold, "Negrita"],
                ["italic", Italic, "Cursiva"], ["link", Link2, "Enlace"], ["ul", List, "Lista"],
                ["ol", ListOrdered, "Lista numerada"], ["quote", Quote, "Cita"],
              ] as const).map(([kind, Icon, title]) => (
                <button key={kind} type="button" title={title} onClick={() => format(kind)} disabled={tab === "preview"}
                  className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40">
                  <Icon className="h-4 w-4" />
                </button>
              ))}
              <button type="button" title="Insertar imagen" onClick={() => inlineImageRef.current?.click()} disabled={tab === "preview" || uploading}
                className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40">
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
              </button>
              <input ref={inlineImageRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
                onChange={e => { onInlineImage(e.target.files?.[0]); e.target.value = "" }} />
              <div className="ml-auto flex rounded-lg bg-muted p-0.5 text-xs font-medium">
                {(["write", "preview"] as const).map(t => (
                  <button key={t} type="button" onClick={() => setTab(t)}
                    className={cn("rounded-md px-3 py-1.5", tab === t ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")}>
                    {t === "write" ? "Escribir" : "Vista previa"}
                  </button>
                ))}
              </div>
            </div>
            {tab === "write" ? (
              <textarea
                ref={contentRef}
                value={form.content}
                onChange={e => set("content", e.target.value)}
                rows={26}
                placeholder={"Escribe aquí el artículo. Se usa Markdown:\n\n## Título de sección\n\nUn párrafo con **negrita** y un [enlace](https://archivum.es).\n\n- Un punto\n- Otro punto"}
                className="block w-full resize-y rounded-b-2xl border-0 bg-transparent px-4 py-4 font-mono text-[14px] leading-relaxed focus:outline-none"
              />
            ) : (
              <div className="lp-root px-6 py-4 bg-white rounded-b-2xl text-lp-navy min-h-[400px]">
                {form.content.trim() ? <BlogMarkdown content={form.content} /> : <p className="py-10 text-sm text-lp-ink">Nada que mostrar todavía.</p>}
              </div>
            )}
          </div>
          <p className={hint}>{form.content.trim() ? `${readingMinutes(form.content)} min de lectura` : ""}</p>
        </div>

        {/* ── Ajustes ───────────────────────────────────────────────── */}
        <aside className="space-y-5">
          <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
            <p className="text-sm font-semibold text-foreground">Publicación</p>
            <p className="text-xs text-muted-foreground">
              Estado: <strong>{form.status === "published" ? (scheduled ? "programado" : "publicado") : "borrador"}</strong>
            </p>
            <div>
              <label className={label}>Fecha de publicación</label>
              <input type="datetime-local" value={form.published_at} onChange={e => set("published_at", e.target.value)} className={input} />
              <p className={hint}>Vacío: al publicar. Una fecha futura lo programa.</p>
            </div>
            <div>
              <label className={label}>Autor</label>
              <input value={form.author_name} onChange={e => set("author_name", e.target.value)} className={input} placeholder="Nombre que firma" />
            </div>
            <div>
              <label className={label}>Etiquetas</label>
              <input value={form.tags} onChange={e => set("tags", e.target.value)} className={input} placeholder="VeriFactu, Autónomos" />
              <p className={hint}>Separadas por comas.</p>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
            <p className="text-sm font-semibold text-foreground">Imagen de portada</p>
            {form.cover_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={form.cover_url} alt="" className="aspect-[16/9] w-full rounded-xl object-cover" />
            ) : (
              <div className="aspect-[16/9] w-full rounded-xl bg-muted" />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={() => coverRef.current?.click()} disabled={uploading}
                className="flex-1 rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-60">
                {form.cover_url ? "Cambiar" : "Subir imagen"}
              </button>
              {form.cover_url && (
                <button type="button" onClick={() => set("cover_url", "")} className="rounded-lg border border-border px-3 py-2 text-xs hover:bg-muted">Quitar</button>
              )}
            </div>
            <input ref={coverRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
              onChange={e => { onCover(e.target.files?.[0]); e.target.value = "" }} />
            <input value={form.cover_alt} onChange={e => set("cover_alt", e.target.value)} className={input} placeholder="Descripción de la imagen" />
            <p className={hint}>PNG, JPG o WebP, hasta 5 MB. Mejor apaisada (16:9).</p>
          </div>

          <details className="rounded-2xl border border-border bg-card p-4">
            <summary className="cursor-pointer text-sm font-semibold text-foreground">Google y redes (opcional)</summary>
            <div className="mt-4 space-y-4">
              <div>
                <label className={label}>Título para Google</label>
                <input value={form.seo_title} onChange={e => set("seo_title", e.target.value)} maxLength={120} className={input} placeholder={form.title} />
                <p className={hint}>{form.seo_title.length}/60 recomendados. Vacío: el título.</p>
              </div>
              <div>
                <label className={label}>Descripción para Google</label>
                <textarea value={form.seo_description} onChange={e => set("seo_description", e.target.value)} rows={3} maxLength={300} className={input} placeholder={form.excerpt} />
                <p className={hint}>{form.seo_description.length}/155 recomendados. Vacío: el resumen.</p>
              </div>
            </div>
          </details>
        </aside>
      </div>
    </div>
  )
}
