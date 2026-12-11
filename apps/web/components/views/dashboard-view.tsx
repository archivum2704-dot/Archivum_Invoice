"use client"

import { useState, useMemo, useRef, useEffect } from "react"
import {
  FileText, Receipt, Package, FolderOpen,
  TrendingUp, Clock, CheckCircle2, AlertCircle,
  MoreHorizontal, ChevronRight, Plus, Search, Building2, X,
  Euro, ArrowUpRight, Eye, Pencil, Trash2, Upload, ArrowUp, ArrowDown,
} from "lucide-react"
import { cn } from "@/lib/utils"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTranslations, useLocale } from "next-intl"
import { useOrganization } from "@/lib/context/organization-context"
import { useDocuments } from "@/lib/hooks/use-documents"
import { useLinkedStatuses } from "@/lib/hooks/use-linked-status"
import { useOverdueDocs } from "@/lib/hooks/use-overdue-docs"
import { OnboardingChecklist } from "@/components/onboarding-checklist"
import { createClient } from "@/lib/supabase/client"
import type { DocumentStatus, DocumentType } from "@/lib/supabase/types"
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts"
import { TutorialHelpButton } from "@/components/tutorial-help-button"
import { isPaidPlan } from "@/lib/plan"
import { isExpenseDoc, signedTotal } from "@/lib/document-flow"

const STATUS_STYLES: Record<DocumentStatus, string> = {
  paid:      "bg-[var(--status-paid)]/10 text-[var(--status-paid)]",
  pending:   "bg-[var(--status-pending)]/10 text-[var(--status-pending)]",
  overdue:   "bg-[var(--status-overdue)]/10 text-[var(--status-overdue)]",
  draft:     "bg-muted text-muted-foreground",
  cancelled: "bg-muted text-muted-foreground",
}

const TYPE_STYLES: Record<string, string> = {
  invoice_issued:   "bg-accent/10 text-accent",
  invoice_received: "bg-primary/10 text-primary",
  delivery_note:    "bg-primary/10 text-primary",
  receipt:          "bg-secondary-foreground/10 text-muted-foreground",
  order:            "bg-blue-100/50 text-blue-600",
}

type RecentSortKey = "created" | "number" | "type" | "amount" | "status" | "date"

function SortHeader({ label, active, dir, onClick, className }: {
  label: string; active: boolean; dir: 1 | -1; onClick: () => void; className?: string
}) {
  return (
    <button type="button" onClick={onClick} className={cn("flex items-center gap-1 hover:text-foreground transition-colors", active && "text-foreground", className)}>
      {label}
      {active && (dir === 1 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />)}
    </button>
  )
}

export function DashboardView() {
  const t = useTranslations("dashboard")
  const tDoc = useTranslations("documents")
  const tCommon = useTranslations("common")
  const locale = useLocale()
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState("")
  const [dismissedOverdue, setDismissedOverdue] = useState(false)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const { currentOrg, userProfile, isViewer, isOrgAdmin, isPlatformAdmin, loading: orgLoading } = useOrganization()
  const canInvoice = isOrgAdmin && (isPaidPlan(currentOrg) || isPlatformAdmin)
  const { documents, loading: docsLoading, mutate } = useDocuments(currentOrg?.id ?? null)
  const { linked } = useLinkedStatuses(currentOrg?.id ?? null)

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null)
      }
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  const handleDelete = async (id: string) => {
    if (!confirm(tCommon("deleteConfirm"))) return
    setDeletingId(id)
    setOpenMenuId(null)
    const supabase = createClient()
    await supabase.from("documents").delete().eq("id", id)
    await mutate()
    setDeletingId(null)
  }
  const { overdueDocs, overdueCount } = useOverdueDocs(currentOrg?.id ?? null)

  const loading = orgLoading || docsLoading

  // The search box used to be decorative: what was typed went nowhere
  // (WEB-004). It now filters this list across every document, and Enter
  // opens the full Buscador with the same text.
  const [recentSort, setRecentSort] = useState<{ key: RecentSortKey; dir: 1 | -1 }>({ key: "created", dir: -1 })
  const recentDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const matches = q
      ? documents.filter(d =>
          (d.document_number ?? "").toLowerCase().includes(q) ||
          ((d as any).company?.name ?? "").toLowerCase().includes(q) ||
          tDoc(`types.${d.document_type}`).toLowerCase().includes(q) ||
          (d.notes ?? "").toLowerCase().includes(q))
      : documents
    const { key, dir } = recentSort
    const val = (d: typeof documents[0]): string | number =>
      key === "number" ? (d.document_number ?? "")
      : key === "type" ? tDoc(`types.${d.document_type}`)
      : key === "amount" ? Number(d.total ?? 0)
      : key === "status" ? tDoc(`statuses.${d.status}`)
      : key === "date" ? (d.issue_date ?? "")
      : (d.created_at ?? "")
    return [...matches].sort((a, b) => {
      const va = val(a), vb = val(b)
      return (typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), locale, { numeric: true })) * dir
    }).slice(0, q ? 10 : 6)
  }, [documents, searchQuery, recentSort, tDoc, locale])
  const toggleSort = (key: RecentSortKey) =>
    setRecentSort(s => s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: key === "amount" || key === "date" ? -1 : 1 })

  const kpis = useMemo(() => {
    const sum = (pred: (d: typeof documents[0]) => boolean) =>
      documents.filter(pred).reduce((acc, d) => acc + (d.total ?? 0), 0)

    // Una factura recibida es un gasto: pagada = la hemos pagado, no cobrado.
    const count = (pred: (d: typeof documents[0]) => boolean) => documents.filter(pred).length
    const collected    = (d: typeof documents[0]) => d.status === "paid" && !isExpenseDoc(d)
    const toCollect    = (d: typeof documents[0]) => d.status === "pending" && !isExpenseDoc(d)
    const expensePaid  = (d: typeof documents[0]) => d.status === "paid" && isExpenseDoc(d)
    const expenseToPay = (d: typeof documents[0]) => d.status === "pending" && isExpenseDoc(d)
    const paidAmount    = sum(collected)
    const pendingAmount = sum(toCollect)
    const overdueAmount = sum(d => d.status === "overdue")
    const totalDocs     = documents.length

    const fmt = (n: number) =>
      n >= 1_000_000
        ? `${(n / 1_000_000).toFixed(1)}M €`
        : n >= 10_000
        ? `${(n / 1_000).toFixed(1)}k €`
        : n.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €"

    return [
      {
        label: t("stats.totalDocuments"),
        value: String(totalDocs),
        sub: `${documents.filter(d => {
          if (!d.issue_date) return false
          const parts = d.issue_date.split("-")
          if (parts.length !== 3) return false
          return parseInt(parts[1], 10) - 1 === new Date().getMonth() && parseInt(parts[0], 10) === new Date().getFullYear()
        }).length} ${t("stats.thisMonth")}`,
        icon: FolderOpen,
        iconBg: "bg-primary/10",
        iconColor: "text-primary",
        isAmount: false,
      },
      {
        label: t("kpi.collected"),
        value: fmt(paidAmount),
        sub: t("kpi.docsCollected", { n: count(collected) }),
        icon: CheckCircle2,
        iconBg: "bg-[var(--status-paid)]/10",
        iconColor: "text-[var(--status-paid)]",
        isAmount: true,
      },
      {
        label: t("kpi.pending"),
        value: fmt(pendingAmount),
        sub: t("kpi.docsPending", { n: count(toCollect) }),
        icon: Clock,
        iconBg: "bg-[var(--status-pending)]/10",
        iconColor: "text-[var(--status-pending)]",
        isAmount: true,
      },
      {
        label: t("kpi.expensesPaid"),
        value: fmt(sum(expensePaid)),
        sub: t("kpi.docsPaid", { n: count(expensePaid) }),
        icon: ArrowUpRight,
        iconBg: "bg-primary/10",
        iconColor: "text-primary",
        isAmount: true,
      },
      {
        label: t("kpi.expensesPending"),
        value: fmt(sum(expenseToPay)),
        sub: t("kpi.docsPending", { n: count(expenseToPay) }),
        icon: Clock,
        iconBg: "bg-[var(--status-pending)]/10",
        iconColor: "text-[var(--status-pending)]",
        isAmount: true,
      },
      {
        label: t("kpi.overdue"),
        value: fmt(overdueAmount),
        sub: t("kpi.docsOverdue", { n: documents.filter(d => d.status === "overdue").length }),
        icon: AlertCircle,
        iconBg: "bg-[var(--status-overdue)]/10",
        iconColor: "text-[var(--status-overdue)]",
        isAmount: true,
      },
    ]
  }, [documents, locale])

  const paidCount        = documents.filter(d => d.status === "paid").length
  const pendingCount     = documents.filter(d => d.status === "pending").length
  const overdueBarCount  = documents.filter(d => d.status === "overdue").length
  const total = paidCount + pendingCount + overdueBarCount || 1

  const amountByStatus = useMemo(() => {
    const sum = (status: string) =>
      documents.filter(d => d.status === status).reduce((acc, d) => acc + (d.total ?? 0), 0)
    return { paid: sum("paid"), pending: sum("pending"), overdue: sum("overdue") }
  }, [documents])

  const firstName = userProfile?.first_name ?? ""

  // Resolve --primary CSS variable at render time so Recharts SVG fill works
  const barColor = typeof window !== "undefined"
    ? getComputedStyle(document.documentElement).getPropertyValue("--primary").trim()
    : "oklch(0.28 0.08 255)"

  const monthlyData = loading ? [] : (() => {
    const now = new Date()
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)
      const year = d.getFullYear()
      const month = d.getMonth()   // 0-indexed
      const count = documents.filter(doc => {
        if (!doc.issue_date) return false
        // Parse YYYY-MM-DD as local date to avoid UTC-offset shifting the month
        const parts = doc.issue_date.split("-")
        if (parts.length !== 3) return false
        const docYear  = parseInt(parts[0], 10)
        const docMonth = parseInt(parts[1], 10) - 1  // to 0-indexed
        return docYear === year && docMonth === month
      }).length
      return {
        month: d.toLocaleDateString(locale, { month: "short" }),
        docs: count,
      }
    })
  })()

  return (
    <div className="p-6 sm:p-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 animate-slide-up-fade">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70 mb-1.5">
            {new Date().toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <div className="flex items-center gap-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {firstName ? t("welcome", { name: firstName }) : t("title")}
            </h1>
            <TutorialHelpButton slide="dashboard" />
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground/60" />
            <input
              type="text"
              placeholder={tCommon("search")}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter" && searchQuery.trim()) router.push(`/buscador?q=${encodeURIComponent(searchQuery.trim())}`)
              }}
              aria-label={tCommon("search")}
              className="pl-9 pr-4 py-2 text-sm bg-card border border-border rounded-xl w-44 sm:w-56 focus:outline-none focus:ring-2 focus:ring-ring/40 placeholder:text-muted-foreground/50 transition-all duration-200"
            />
          </div>
          {/* Creation shortcuts are pointless for read-only members */}
          {!isViewer && (
            <>
              <Link
                href="/empresas"
                className="hidden sm:flex items-center gap-2 px-4 py-2 bg-card border border-border text-foreground text-sm font-medium rounded-xl hover:bg-muted transition-all duration-200"
              >
                <Building2 className="w-3.5 h-3.5" />
                {tCommon("newCompany")}
              </Link>
              {/* The primary action is issuing an invoice, which is what a new
                  user comes for. Uploading an existing document is secondary:
                  the old single "+ Nuevo documento" led to the archive form,
                  with no lines and no VAT, and never said "factura" (WEB-002). */}
              <Link
                href="/subir"
                className="flex items-center gap-2 px-4 py-2 bg-card border border-border text-foreground text-sm font-medium rounded-xl hover:bg-muted transition-all duration-200"
              >
                <Upload className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t("uploadDocument")}</span>
              </Link>
              <Link
                href={canInvoice ? "/facturacion?new=1" : "/facturacion"}
                className="group flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm font-semibold rounded-xl hover:bg-primary/90 active:scale-[0.98] transition-all duration-200 ease-[cubic-bezier(0.32,0.72,0,1)]"
              >
                <span className="w-5 h-5 rounded-lg bg-primary-foreground/15 flex items-center justify-center transition-transform duration-200 group-hover:scale-110">
                  <Plus className="w-3 h-3" />
                </span>
                {t("newInvoice")}
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Overdue alert banner */}
      {overdueCount > 0 && !dismissedOverdue && (
        <div className="mb-6 flex items-start gap-3 px-4 py-3.5 bg-[var(--status-overdue)]/8 border border-[var(--status-overdue)]/25 rounded-2xl animate-slide-up-fade" style={{ animationDelay: "60ms" }}>
          <AlertCircle className="w-4 h-4 text-[var(--status-overdue)] mt-0.5 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground">
              {overdueCount} documento{overdueCount > 1 ? "s" : ""} vencido{overdueCount > 1 ? "s" : ""}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
              {overdueDocs.slice(0, 3).map(doc => (
                <Link
                  key={doc.id}
                  href={`/factura/${doc.id}`}
                  className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  {doc.document_number ?? doc.id.slice(0, 8)}
                  {doc.due_date && (
                    <span className="text-[var(--status-overdue)] ml-1">
                      · {new Date(doc.due_date).toLocaleDateString(locale, { day: "numeric", month: "short" })}
                    </span>
                  )}
                </Link>
              ))}
              {overdueCount > 3 && (
                <Link href="/biblioteca?status=overdue" className="text-xs text-accent hover:underline">
                  +{overdueCount - 3} más →
                </Link>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/biblioteca?status=overdue"
              className="text-xs font-medium text-[var(--status-overdue)] hover:underline"
            >
              Ver todos
            </Link>
            <button
              onClick={() => setDismissedOverdue(true)}
              className="p-1 rounded hover:bg-muted transition-colors"
            >
              <X className="w-3.5 h-3.5 text-muted-foreground" />
            </button>
          </div>
        </div>
      )}

      {loading ? (
        /* ── Skeleton loading state ─────────────────────────────────── */
        <>
          {/* KPI skeleton */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="p-1 rounded-2xl bg-border/40">
                <div className="bg-card rounded-[calc(1rem-2px)] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="skeleton h-3 w-20" />
                    <div className="skeleton w-8 h-8 rounded-lg" style={{ borderRadius: 8 }} />
                  </div>
                  <div className="skeleton h-7 w-24" />
                  <div className="skeleton h-2.5 w-16" />
                </div>
              </div>
            ))}
          </div>
          {/* Content skeleton */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-card border border-border rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-border">
                <div className="skeleton h-3.5 w-32" />
              </div>
              {[0, 1, 2, 3, 4].map(i => (
                <div key={i} className="flex items-center gap-4 px-5 py-4 border-b border-border last:border-0">
                  <div className="skeleton w-9 h-9 rounded-xl flex-shrink-0" style={{ borderRadius: 10 }} />
                  <div className="flex-1 space-y-2">
                    <div className="skeleton h-3.5 w-36" />
                    <div className="skeleton h-2.5 w-20" />
                  </div>
                  <div className="skeleton h-5 w-16 rounded-full" />
                  <div className="skeleton h-3.5 w-20" />
                </div>
              ))}
            </div>
            <div className="space-y-5">
              <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
                <div className="skeleton h-3.5 w-24" />
                {[0, 1, 2].map(i => (
                  <div key={i} className="space-y-2">
                    <div className="flex justify-between">
                      <div className="skeleton h-3 w-16" />
                      <div className="skeleton h-3 w-20" />
                    </div>
                    <div className="skeleton h-1.5 w-full rounded-full" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* KPI Cards — double-bezel architecture */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
            {kpis.map((kpi, i) => (
              <div
                key={kpi.label}
                className="animate-slide-up-fade p-[3px] rounded-2xl bg-gradient-to-b from-border/60 to-border/20"
                style={{ animationDelay: `${80 + i * 60}ms` }}
              >
                <div className="bg-card rounded-[calc(1rem-1px)] p-5 flex flex-col gap-3 h-full shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70">
                      {kpi.label}
                    </span>
                    <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0", kpi.iconBg)}>
                      <kpi.icon className={cn("w-4 h-4", kpi.iconColor)} />
                    </div>
                  </div>
                  <div>
                    <p className={cn("font-bold text-foreground tracking-tight leading-none", kpi.isAmount ? "text-[1.6rem]" : "text-[2rem]")}>
                      {kpi.value}
                    </p>
                    <p className="text-[11px] text-muted-foreground/70 mt-1.5 font-medium">{kpi.sub}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Recent Documents */}
            <div
              className="lg:col-span-2 bg-card border border-border rounded-2xl overflow-hidden animate-slide-up-fade"
              style={{ animationDelay: "320ms" }}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-border">
                <div className="flex items-center gap-2.5">
                  <span className="px-2 py-0.5 rounded-full text-[9px] uppercase tracking-[0.15em] font-semibold bg-muted text-muted-foreground/60">
                    reciente
                  </span>
                  <h2 className="font-semibold text-foreground text-sm">{t("recentDocuments")}</h2>
                </div>
                <Link href="/biblioteca" className="text-xs text-accent hover:underline flex items-center gap-1 font-medium">
                  {tCommon("viewAll")} <ChevronRight className="w-3 h-3" />
                </Link>
              </div>
              {documents.length > 0 && recentDocs.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm text-muted-foreground">{t("noSearchMatches", { query: searchQuery.trim() })}</p>
                  <Link href={`/buscador?q=${encodeURIComponent(searchQuery.trim())}`} className="mt-2 inline-block text-xs font-medium text-accent hover:underline">{t("openAdvancedSearch")}</Link>
                </div>
              ) : recentDocs.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-14 gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center">
                    <FolderOpen className="w-6 h-6 text-muted-foreground/50" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium text-foreground">{t("noDocumentsYet")}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {isViewer ? t("noDocumentsHintViewer") : t("noDocumentsHint")}
                    </p>
                  </div>
                  {!isViewer && (
                    <Link href="/subir"
                      className="mt-1 flex items-center gap-1.5 text-xs font-medium text-accent hover:underline">
                      <Plus className="w-3.5 h-3.5" /> {tCommon("uploadDocument")}
                    </Link>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-border/60" ref={menuRef}>
                  {/* Column headers — click to sort (WEB-028) */}
                  <div className="hidden sm:flex items-center gap-4 px-5 py-2 text-[10px] uppercase tracking-wide text-muted-foreground/70 font-semibold">
                    <span className="w-9 shrink-0" />
                    <SortHeader label={t("columns.document")} active={recentSort.key === "number"} dir={recentSort.dir} onClick={() => toggleSort("number")} className="flex-1 min-w-0" />
                    <SortHeader label={t("columns.type")} active={recentSort.key === "type"} dir={recentSort.dir} onClick={() => toggleSort("type")} className="w-28" />
                    <SortHeader label={t("columns.amount")} active={recentSort.key === "amount"} dir={recentSort.dir} onClick={() => toggleSort("amount")} className="w-28 justify-end" />
                    <SortHeader label={t("columns.status")} active={recentSort.key === "status"} dir={recentSort.dir} onClick={() => toggleSort("status")} className="w-20 justify-center" />
                    <span className="w-7 shrink-0" />
                  </div>
                  {recentDocs.map((doc, idx) => (
                    <div
                      key={doc.id}
                      // The whole row opens the document: the coloured type
                      // badge looked like a link and did nothing (WEB-024).
                      onClick={() => router.push(`/factura/${doc.id}`)}
                      className={cn(
                        "flex items-center gap-4 px-5 py-3.5 hover:bg-muted/30 transition-all duration-150 group relative animate-slide-up-fade cursor-pointer",
                        deletingId === doc.id && "opacity-40 pointer-events-none",
                        // Lift the active row above siblings so the dropdown isn't covered by row stacking contexts
                        openMenuId === doc.id ? "z-30" : "z-0"
                      )}
                      style={{ animationDelay: `${400 + idx * 50}ms` }}
                    >
                      {/* Icon */}
                      <div className="w-9 h-9 rounded-xl bg-primary/8 border border-border/60 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4 text-primary/60" />
                      </div>

                      {/* Name + date — clickable to view */}
                      <Link href={`/factura/${doc.id}`} className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{doc.document_number ?? "—"}</p>
                        <p className="text-xs text-muted-foreground">
                          {doc.issue_date ? new Date(doc.issue_date).toLocaleDateString(locale) : "—"}
                        </p>
                      </Link>

                      {/* Type badge */}
                      <span className="w-28 hidden sm:block">
                        <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", TYPE_STYLES[doc.document_type] ?? "bg-muted text-muted-foreground")}>
                          {tDoc(`types.${doc.document_type}`)}
                        </span>
                      </span>

                      {/* Amount */}
                      <span className="text-sm font-semibold text-foreground w-28 text-right">
                        {doc.total != null ? `${signedTotal(doc)!.toLocaleString("en", { minimumFractionDigits: 2 })} ${doc.currency ?? "€"}` : "—"}
                      </span>

                      {/* Status badge */}
                      {/* An archived order / albarán / invoice shows its real
                          status, not the archive's own (WEB-009). */}
                      {linked.get(doc.id) ? (
                        <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium w-20 text-center truncate", linked.get(doc.id)!.style)} title={linked.get(doc.id)!.label}>
                          {linked.get(doc.id)!.label}
                        </span>
                      ) : (
                        <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium w-20 text-center", STATUS_STYLES[doc.status])}>
                          {tDoc(`statuses.${doc.status}`)}
                        </span>
                      )}

                      {/* ··· menu button */}
                      <div className="relative shrink-0" onClick={e => e.stopPropagation()}>
                        <button
                          onClick={e => { e.stopPropagation(); setOpenMenuId(openMenuId === doc.id ? null : doc.id) }}
                          className={cn(
                            "p-1.5 rounded-md transition-all",
                            openMenuId === doc.id
                              ? "bg-muted text-foreground"
                              : "text-muted-foreground opacity-0 group-hover:opacity-100 hover:bg-muted hover:text-foreground"
                          )}
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>

                        {/* Dropdown */}
                        {openMenuId === doc.id && (
                          <div className="absolute right-0 top-full mt-1 z-50 w-40 bg-popover border border-border rounded-xl shadow-xl overflow-hidden">
                            <Link
                              href={`/factura/${doc.id}`}
                              onClick={() => setOpenMenuId(null)}
                              className="flex items-center gap-2.5 px-3 py-2.5 text-sm text-foreground hover:bg-muted transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                              {tCommon("viewDocument")}
                            </Link>
                            <Link
                              href={`/factura/${doc.id}/editar`}
                              onClick={() => setOpenMenuId(null)}
                              className="flex items-center gap-2.5 px-3 py-2.5 text-sm text-foreground hover:bg-muted transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5 text-muted-foreground" />
                              {tCommon("edit")}
                            </Link>
                            <div className="border-t border-border" />
                            <button
                              onClick={() => handleDelete(doc.id)}
                              className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-destructive hover:bg-destructive/8 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              {tCommon("delete")}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right column */}
            <div
              className="flex flex-col gap-5 animate-slide-up-fade"
              style={{ animationDelay: "360ms" }}
            >
              {/* Onboarding checklist — visible until dismissed or completed */}
              <OnboardingChecklist orgId={currentOrg?.id ?? null} isViewer={isViewer} />

              {/* Invoice Status */}
              <div className="bg-card border border-border rounded-2xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <span className="px-2 py-0.5 rounded-full text-[9px] uppercase tracking-[0.15em] font-semibold bg-muted text-muted-foreground/60">
                    resumen
                  </span>
                  <h2 className="font-semibold text-foreground text-sm">{t("invoiceStatus")}</h2>
                </div>
                <div className="space-y-4">
                  {[
                    { key: "paid" as DocumentStatus,    icon: CheckCircle2, color: "text-[var(--status-paid)]",    bar: "bg-[var(--status-paid)]",    count: paidCount,       pct: Math.round((paidCount / total) * 100),       amount: amountByStatus.paid },
                    { key: "pending" as DocumentStatus, icon: Clock,        color: "text-[var(--status-pending)]", bar: "bg-[var(--status-pending)]", count: pendingCount,    pct: Math.round((pendingCount / total) * 100),    amount: amountByStatus.pending },
                    { key: "overdue" as DocumentStatus, icon: AlertCircle,  color: "text-[var(--status-overdue)]", bar: "bg-[var(--status-overdue)]", count: overdueBarCount, pct: Math.round((overdueBarCount / total) * 100), amount: amountByStatus.overdue },
                  ].map(item => (
                    <div key={item.key}>
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <item.icon className={cn("w-3.5 h-3.5", item.color)} />
                          <span className="text-sm font-medium text-foreground">{tDoc(`statuses.${item.key}`)}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-bold text-foreground block leading-none tracking-tight">
                            {item.amount.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €
                          </span>
                          <span className="text-[10px] text-muted-foreground/70">{item.count} docs</span>
                        </div>
                      </div>
                      <div className="w-full h-1.5 bg-muted/60 rounded-full overflow-hidden">
                        <div
                          className={cn("h-full rounded-full transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]", item.bar)}
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick links */}
              <div className="bg-card border border-border rounded-2xl p-5">
                <div className="flex items-center gap-2 mb-3">
                  <span className="px-2 py-0.5 rounded-full text-[9px] uppercase tracking-[0.15em] font-semibold bg-muted text-muted-foreground/60">
                    accesos
                  </span>
                  <h2 className="font-semibold text-foreground text-sm">{t("quickLinks")}</h2>
                </div>
                <div className="space-y-0.5">
                  {[
                    { label: t("links.todaysInvoices"),   href: "/biblioteca?type=invoice_issued&date=today" },
                    { label: t("links.pendingPayments"),  href: "/biblioteca?status=pending" },
                    // Clients is an admin-only page — don't link viewers into a 403
                    ...(isViewer ? [] : [{ label: t("links.activeCompanies"), href: "/empresas" }]),
                    { label: t("links.advancedSearch"),   href: "/buscador" },
                  ].map(link => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-muted/50 text-sm text-foreground transition-all duration-150 group"
                    >
                      <span className="font-medium">{link.label}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/50 transition-transform duration-150 group-hover:translate-x-0.5" />
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Monthly Activity Chart */}
          <div
            className="mt-6 bg-card border border-border rounded-2xl p-5 animate-slide-up-fade"
            style={{ animationDelay: "480ms" }}
          >
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <span className="px-2 py-0.5 rounded-full text-[9px] uppercase tracking-[0.15em] font-semibold bg-muted text-muted-foreground/60">
                  actividad
                </span>
                <h2 className="font-semibold text-foreground text-sm">{t("monthlyActivity")}</h2>
              </div>
              <span className="text-[11px] font-medium text-muted-foreground/60">{t("last6Months")}</span>
            </div>
            {monthlyData.every(m => m.docs === 0) ? (
              <div className="flex flex-col items-center justify-center py-8 gap-2">
                <TrendingUp className="w-8 h-8 text-muted-foreground/30" />
                <p className="text-xs text-muted-foreground">Sin actividad registrada todavía</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={monthlyData} barSize={28} margin={{ top: 4, right: 0, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    cursor={{ fill: "rgba(0,0,0,0.04)" }}
                    contentStyle={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, fontSize: 12 }}
                    labelStyle={{ color: "#111", fontWeight: 600 }}
                    itemStyle={{ color: "#6b7280" }}
                    formatter={(v: number) => [v, t("stats.totalDocuments")]}
                  />
                  <Bar dataKey="docs" fill={barColor} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </>
      )}
    </div>
  )
}
