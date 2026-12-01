import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft, type LucideIcon } from 'lucide-react'

export type LegalBlock =
  | { type: 'p'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'quote'; lines: string[] }
  | { type: 'table'; head: string[]; rows: string[][] }

export interface LegalArticle {
  heading: string
  blocks: LegalBlock[]
}

/**
 * Shared shell for the legal pages, with the lawyer's text generated from
 * docs/legal/ (scripts/legal/generate.py).
 * Mirrors the layout of /declaracion-responsable so all four legal pages
 * read as one family.
 */
export function LegalDocument({
  icon: Icon,
  title,
  subtitle,
  lastUpdated,
  intro,
  articles,
  footer,
  actions,
}: {
  icon: LucideIcon
  title: string
  subtitle: string
  lastUpdated: string
  intro?: LegalBlock[]
  articles: LegalArticle[]
  footer?: LegalBlock[]
  /** Debajo de la fecha: p. ej. el botón «Configurar cookies». */
  actions?: ReactNode
}) {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-6 py-12">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-8 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Volver
        </Link>

        <div className="flex items-start gap-3 mb-2">
          <Icon className="w-7 h-7 text-primary shrink-0 mt-0.5" />
          <div>
            <h1 className="text-2xl font-bold text-foreground">{title}</h1>
            <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
          </div>
        </div>
        <p className="text-xs text-muted-foreground mb-8">Última actualización: {lastUpdated}</p>
        {actions && <div className="-mt-4 mb-8">{actions}</div>}

        {intro && (
          <div className="space-y-3 mb-10">
            {intro.map((b, i) => <LegalBlockView key={i} block={b} />)}
          </div>
        )}

        <div className="space-y-9">
          {articles.map((a, i) => (
            <section key={i}>
              <h2 className="text-base font-semibold text-foreground mb-3 leading-snug">{a.heading}</h2>
              <div className="space-y-3">
                {a.blocks.map((b, j) => <LegalBlockView key={j} block={b} />)}
              </div>
            </section>
          ))}
        </div>

        {footer && (
          <div className="mt-12 pt-6 border-t border-border space-y-1.5 text-sm text-muted-foreground">
            {footer.map((b, i) => <LegalBlockView key={i} block={b} />)}
          </div>
        )}
      </div>
    </div>
  )
}

export function LegalBlockView({ block }: { block: LegalBlock }) {
  if (block.type === 'list') {
    return (
      <ul className="list-disc pl-5 space-y-1.5 marker:text-muted-foreground">
        {block.items.map((it, i) => (
          <li key={i} className="text-sm text-foreground leading-relaxed">{it}</li>
        ))}
      </ul>
    )
  }
  if (block.type === 'table') {
    return (
      <>
        {/* Escritorio: tabla. Móvil: una tarjeta por fila, sin desplazamiento lateral. */}
        <div className="hidden md:block overflow-x-auto border border-border rounded-xl">
          <table className="w-full text-xs">
            <thead className="bg-muted/50">
              <tr>{block.head.map((h, i) => <th key={i} className="text-left font-semibold text-foreground px-3 py-2 align-bottom">{h}</th>)}</tr>
            </thead>
            <tbody>
              {block.rows.map((r, i) => (
                <tr key={i} className="border-t border-border">
                  {r.map((c, j) => <td key={j} className={`px-3 py-2 align-top text-foreground leading-relaxed ${j === 0 ? 'font-medium break-all' : ''}`}>{c}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="md:hidden space-y-3">
          {block.rows.map((r, i) => (
            <div key={i} className="bg-card border border-border rounded-xl px-4 py-3 space-y-1">
              <p className="text-sm font-semibold text-foreground break-all">{r[0]}</p>
              {r.slice(1).map((c, j) => (
                <p key={j} className="text-xs text-foreground leading-relaxed"><span className="text-muted-foreground">{block.head[j + 1]}: </span>{c}</p>
              ))}
            </div>
          ))}
        </div>
      </>
    )
  }
  if (block.type === 'quote') {
    return (
      <div className="bg-card border border-border rounded-xl px-4 py-3.5 space-y-1">
        {block.lines.map((l, i) => (
          <p key={i} className="text-sm text-foreground leading-relaxed">{l || ' '}</p>
        ))}
      </div>
    )
  }
  return <p className="text-sm text-foreground leading-relaxed">{block.text}</p>
}
