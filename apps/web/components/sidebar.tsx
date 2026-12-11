"use client"

import Link from "next/link"
import { useRouter, usePathname } from "next/navigation"
import { useMemo } from "react"
import {
  LayoutDashboard,
  Building2,
  Library,
  Search,
  Upload,
  Settings,
  LogOut,
  ShieldCheck,
  Users,
  X,
  FileText,
  Clock,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  Package,
  Receipt,
  ClipboardList,
  Truck,
  Lock,
  Factory,
  ShoppingCart, Newspaper } from "lucide-react"
import { Logo } from "@/components/logo"
import { isClient } from "@/lib/company-kind"
import { useTranslations, useLocale } from "next-intl"
import { cn } from "@/lib/utils"
import { useIsBlogEditor } from "@/lib/hooks/use-blog-editor"
import { useOrganization, ALL_ORGS_ID } from "@/lib/context/organization-context"
import { createClient } from "@/lib/supabase/client"
import { LanguageSwitcher } from "@/components/language-switcher"
import { useOverdueDocs } from "@/lib/hooks/use-overdue-docs"
import { useDocuments } from "@/lib/hooks/use-documents"
import { useCompanies } from "@/lib/hooks/use-companies"
import { isPaidPlan } from "@/lib/plan"
import { isExpenseDoc, signedTotal } from "@/lib/document-flow"
import { canAccess } from "@/lib/permissions"
import { useAccessContext } from "@/lib/hooks/use-access"
import type { DocumentStatus } from "@/lib/supabase/types"
import { useTaxAuthorityMode } from "@/lib/hooks/use-tax-authority-mode"
import { setTaxAccessCookie } from "@/lib/tax-authority-access"

// Traffic-light dot colour by document status
const DOT_COLORS: Record<DocumentStatus, string> = {
  paid:      "bg-[var(--status-paid)]",
  pending:   "bg-[var(--status-pending)]",
  overdue:   "bg-[var(--status-overdue)]",
  draft:     "bg-sidebar-foreground/30",
  cancelled: "bg-sidebar-foreground/30",
}

/**
 * Menu for a session opened as «Acceso de la Administración tributaria»: only
 * the pages with tax significance, and nothing of the summaries, recent
 * documents or settings the normal sidebar shows.
 */
function TaxAuthoritySidebar({ onClose, orgName, onLogout }: {
  onClose?: () => void; orgName: string; onLogout: () => void
}) {
  const t = useTranslations("taxAuthority")
  const pathname = usePathname()
  const items = [
    { label: t("issuedInvoices"), icon: Receipt, href: "/facturacion" },
    { label: t("records"), icon: ShieldCheck, href: "/configuracion/verifactu/eventos" },
    { label: t("declaration"), icon: FileText, href: "/declaracion-responsable" },
  ]
  return (
    <aside className="flex flex-col w-80 h-full bg-sidebar border-r border-sidebar-border shrink-0">
      <div className="flex items-start justify-between px-5 py-5 border-b border-sidebar-border">
        <div className="flex flex-col gap-1">
          <Logo size={40} textClassName="text-sidebar-foreground text-base" />
          <p className="text-xs text-sidebar-foreground/65 pl-[52px]">{orgName}</p>
        </div>
        {onClose && (
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-sidebar-accent transition-colors lg:hidden mt-0.5">
            <X className="w-4 h-4 text-sidebar-foreground/70" />
          </button>
        )}
      </div>
      <div className="mx-3 mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
        <p className="text-xs font-semibold text-sidebar-foreground">{t("title")}</p>
        <p className="text-[11px] text-sidebar-foreground/70 mt-1 leading-relaxed">{t("description")}</p>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1">
        {items.map(item => (
          <Link key={item.href} href={item.href} onClick={onClose}
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors",
              pathname.startsWith(item.href)
                ? "bg-sidebar-primary text-sidebar-primary-foreground font-medium"
                : "text-sidebar-foreground/80 hover:bg-sidebar-accent/80"
            )}>
            <item.icon className="w-4 h-4" />
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
      <div className="px-3 py-4 border-t border-sidebar-border">
        <button onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent/80 transition-colors">
          <LogOut className="w-4 h-4" />
          <span>{t("exit")}</span>
        </button>
      </div>
    </aside>
  )
}

export function Sidebar({ onClose }: { onClose?: () => void } = {}) {
  const t = useTranslations("nav")
  const tDash = useTranslations("dashboard")
  const tCommon = useTranslations("common")
  const locale = useLocale()
  const pathname = usePathname()
  const router = useRouter()
  const { currentOrg, userProfile, isPlatformAdmin } = useOrganization()
  const isBlogEditor = useIsBlogEditor(userProfile?.id)
  const taxMode = useTaxAuthorityMode()
  const { overdueCount } = useOverdueDocs(currentOrg?.id ?? null)
  const { documents } = useDocuments(currentOrg?.id ?? null)
  const { companies } = useCompanies(currentOrg?.id ?? null)

  const fmtEur = (n: number) => `${n.toLocaleString(locale, { maximumFractionDigits: 0 })} €`

  // Amounts by status + revenue invoiced per month (last 6 months)
  const summary = useMemo(() => {
    const sumStatus = (status: DocumentStatus) =>
      // Cobrado / pendiente de cobro: las facturas recibidas son gasto, no cuentan
      documents.filter(d => d.status === status && !isExpenseDoc(d)).reduce((acc, d) => acc + (d.total ?? 0), 0)

    const now = new Date()
    const revenue = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)
      const value = documents.reduce((acc, doc) => {
        if (!doc.issue_date || isExpenseDoc(doc)) return acc
        const parts = doc.issue_date.split("-")
        if (parts.length !== 3) return acc
        if (parseInt(parts[0], 10) === d.getFullYear() && parseInt(parts[1], 10) - 1 === d.getMonth())
          return acc + (doc.total ?? 0)
        return acc
      }, 0)
      return value
    })

    const thisMonth = revenue[5] ?? 0
    const lastMonth = revenue[4] ?? 0
    const pct = lastMonth > 0
      ? Math.round(((thisMonth - lastMonth) / lastMonth) * 100)
      : thisMonth > 0 ? 100 : 0

    return {
      paid: sumStatus("paid"),
      pending: sumStatus("pending"),
      revenue,
      thisMonth,
      pct,
      hasRevenue: revenue.some(v => v > 0),
    }
  }, [documents])

  const maxRevenue = Math.max(...summary.revenue, 1)
  const recentDocs = documents.slice(0, 4)

  const handleLogout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    setTaxAccessCookie(false)
    router.push("/auth/login")
  }


  // Sections a member may not open still render, but locked — a short menu
  // hides what the product does, while a padlock explains it. The page itself
  // shows the reason, resolved from the same table in @/lib/permissions.
  const { ctx: accessCtx } = useAccessContext()

  // Plan-gated modules stay out entirely: those are absent, not restricted.
  const hasPaidModules =
    !!currentOrg && currentOrg.id !== ALL_ORGS_ID && (isPaidPlan(currentOrg) || isPlatformAdmin)

  // Ordered by how the work actually runs: find and file documents first, then
  // the billing chain in the sequence it happens — inventario feeds a
  // presupuesto, which opens an albarán, which becomes a factura — and
  // administration last.
  const navItems = [
    { section: "dashboard"  as const, label: t("dashboard"), icon: LayoutDashboard, href: "/dashboard" },
    { section: "buscador"   as const, label: t("search"),    icon: Search,          href: "/buscador" },
    { section: "subir"      as const, label: t("upload"),    icon: Upload,          href: "/subir" },
    { section: "biblioteca" as const, label: t("library"),   icon: Library,         href: "/biblioteca" },
    { section: "empresas"   as const, label: t("companies"), icon: Building2,       href: "/empresas" },
    { section: "empresas"   as const, label: t("suppliers"), icon: Factory,         href: "/proveedores" },
    ...(hasPaidModules
      ? [
          { section: "inventario"   as const, label: t("inventory"),     icon: Package,       href: "/inventario" },
          { section: "presupuestos" as const, label: t("quotes"),        icon: ClipboardList, href: "/pedidos" },
          { section: "albaranes"    as const, label: t("deliveryNotes"), icon: Truck,         href: "/albaranes" },
          { section: "facturacion"  as const, label: t("invoicing"),     icon: Receipt,       href: "/facturacion" },
        ]
      : []),
    // Junto a «Facturas venta»; visible también sin módulos de pago.
    { section: "biblioteca" as const, label: t("purchaseInvoices"), icon: ShoppingCart, href: "/facturas-compra" },
    { section: "usuarios" as const, label: t("users"), icon: Users, href: "/usuarios" },
    ...(isPlatformAdmin
      ? [{ section: "admin" as const, label: t("adminPanel"), icon: ShieldCheck, href: "/admin-dashboard" }]
      : []),
    // Editor del blog público (blog_editors o super_admin). Sección «dashboard»
    // porque no depende del plan ni del rol en la organización.
    ...(isBlogEditor
      ? [{ section: "dashboard" as const, label: "Blog", icon: Newspaper, href: "/blog-admin" }]
      : []),
  ].map(item => ({ ...item, locked: !canAccess(item.section, accessCtx) }))

  const initials =
    (userProfile?.first_name?.charAt(0) ?? "") +
    (userProfile?.last_name?.charAt(0) ?? "")

  if (taxMode) {
    return <TaxAuthoritySidebar onClose={onClose} orgName={currentOrg?.name ?? ""} onLogout={handleLogout} />
  }

  return (
    <aside className="flex flex-col w-80 h-full bg-sidebar border-r border-sidebar-border shrink-0">
      {/* Logo */}
      <div className="flex items-start justify-between px-5 py-5 border-b border-sidebar-border">
        <div className="flex flex-col gap-1">
          <Logo size={40} textClassName="text-sidebar-foreground text-base" />
          <p className="text-xs text-sidebar-foreground/65 pl-[52px]">
            {isPlatformAdmin ? "Platform Admin" : currentOrg?.name ?? ""}
          </p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-sidebar-accent transition-colors lg:hidden mt-0.5"
          >
            <X className="w-4 h-4 text-sidebar-foreground/70" />
          </button>
        )}
      </div>

      {/* Navigation (square button grid) + summary — scroll together */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-4 space-y-4">
        {/* Three compact columns, not two square tiles: at two per row the
            eleven (now twelve) modules ran ~900px tall and Pedidos, Albaranes, Facturación
            and Usuarios sat below the fold with nothing hinting they were
            there (WEB-003). Now the whole menu fits in the first screen. */}
        <nav className="grid grid-cols-3 gap-1.5">
          {navItems.map((item) => {
            const active = pathname === item.href
            const showBadge = item.href === "/biblioteca" && overdueCount > 0 && !item.locked
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.locked ? tCommon("noAccess") : undefined}
                className={cn(
                  "group relative flex flex-col items-center justify-center gap-1.5 h-[68px] rounded-xl border px-1 py-2 text-center",
                  "transition-all duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.97]",
                  active
                    ? "bg-sidebar-primary/90 border-sidebar-primary text-sidebar-primary-foreground font-semibold shadow-sm"
                    : item.locked
                      ? "border-sidebar-border/60 text-sidebar-foreground/35 hover:bg-sidebar-accent/30"
                      : "border-sidebar-border text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:border-sidebar-foreground/20"
                )}
              >
                <item.icon className={cn("w-5 h-5 shrink-0 transition-transform duration-200", !item.locked && "group-hover:scale-110", active && "scale-110")} />
                <span className="text-[11px] font-medium leading-tight line-clamp-2">{item.label}</span>
                {item.locked && (
                  <Lock className="absolute top-1.5 right-1.5 w-3 h-3 text-sidebar-foreground/40" />
                )}
                {showBadge && (
                  <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--status-overdue)] text-white text-[10px] font-bold flex items-center justify-center">
                    {overdueCount > 99 ? "99+" : overdueCount}
                  </span>
                )}
              </Link>
            )
          })}
        </nav>

        {/* ── Summary widgets ─────────────────────────────────── */}

        {/* Ingresos del mes */}
        <Link
          href="/facturacion"
          className="group block rounded-xl border border-sidebar-border p-3.5 transition-all duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-sidebar-accent/50 hover:border-sidebar-foreground/20 active:scale-[0.98]"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/60">
              {tDash("monthlyRevenue")}
            </span>
            {summary.hasRevenue && (
              <span className={cn(
                "flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0",
                summary.pct >= 0
                  ? "bg-[var(--status-paid)]/10 text-[var(--status-paid)]"
                  : "bg-[var(--status-overdue)]/10 text-[var(--status-overdue)]"
              )}>
                {summary.pct >= 0 ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                {summary.pct >= 0 ? "+" : ""}{summary.pct}%
              </span>
            )}
          </div>
          <p className="text-2xl font-bold text-sidebar-foreground tracking-tight leading-none mt-1.5">
            {fmtEur(summary.thisMonth)}
          </p>
          {/* Mini bar sparkline */}
          <div className="flex items-end gap-1 h-9 mt-3">
            {summary.revenue.map((v, i) => (
              <div
                key={i}
                className={cn(
                  "flex-1 rounded-sm transition-all",
                  i === 5 ? "bg-sidebar-foreground" : "bg-sidebar-foreground/25"
                )}
                style={{ height: `${Math.max(8, (v / maxRevenue) * 100)}%` }}
              />
            ))}
          </div>
        </Link>

        {/* Stat cards 2×2 */}
        <div className="grid grid-cols-2 gap-2">
          {[
            { label: tDash("stats.invoices"), value: String(documents.length), icon: FileText,     color: "text-primary",                 href: "/biblioteca" },
            { label: tDash("clients"),        value: String(companies.filter(isClient).length), icon: Building2,     color: "text-accent",                  href: "/empresas" },
            { label: tDash("kpi.collected"),  value: fmtEur(summary.paid),     icon: CheckCircle2,  color: "text-[var(--status-paid)]",    href: "/biblioteca" },
            { label: tDash("pendingShort"),   value: fmtEur(summary.pending),  icon: Clock,         color: "text-[var(--status-pending)]", href: "/biblioteca" },
          ].map(card => (
            <Link
              key={card.label}
              href={card.href}
              className="group rounded-xl border border-sidebar-border p-2.5 transition-all duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-sidebar-accent/50 hover:border-sidebar-foreground/20 active:scale-[0.98]"
            >
              <card.icon className={cn("w-3.5 h-3.5 transition-transform duration-200 group-hover:scale-110", card.color)} />
              <p className="text-base font-bold text-sidebar-foreground tracking-tight leading-none mt-1.5 truncate">
                {card.value}
              </p>
              <p className="text-[10px] text-sidebar-foreground/60 mt-1 truncate">{card.label}</p>
            </Link>
          ))}
        </div>

        {/* Facturas recientes */}
        <div className="rounded-xl border border-sidebar-border overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2.5 border-b border-sidebar-border">
            <span className="text-xs font-semibold text-sidebar-foreground">{tDash("recentInvoices")}</span>
            <Link href="/biblioteca" className="text-[10px] text-accent hover:underline">
              {tCommon("viewAll")}
            </Link>
          </div>
          {recentDocs.length === 0 ? (
            <p className="px-3 py-4 text-[11px] text-sidebar-foreground/50 text-center">
              {tDash("noDocumentsYet")}
            </p>
          ) : (
            <div className="divide-y divide-sidebar-border">
              {recentDocs.map(doc => (
                <Link
                  key={doc.id}
                  href={`/factura/${doc.id}`}
                  className="flex items-center gap-2 px-3 py-2 hover:bg-sidebar-accent/60 transition-colors"
                >
                  <span className={cn("w-2 h-2 rounded-full shrink-0", DOT_COLORS[doc.status])} />
                  <span className="text-[11px] font-medium text-sidebar-foreground shrink-0 max-w-[64px] truncate">
                    {doc.document_number ?? "—"}
                  </span>
                  <span className="flex-1 min-w-0 text-[11px] text-sidebar-foreground/60 truncate">
                    {doc.company?.name ?? tDash("noCompany")}
                  </span>
                  <span className="text-[11px] font-semibold text-sidebar-foreground shrink-0">
                    {doc.total != null ? fmtEur(signedTotal(doc)!) : "—"}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>


      {/* Footer */}
      <div className="px-3 py-4 border-t border-sidebar-border space-y-0.5">
        <Link
          href="/configuracion"
          className="group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent/80 hover:text-sidebar-accent-foreground transition-all duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.98]"
        >
          <Settings className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />
          <span>{t("settings")}</span>
        </Link>
        {/* User row */}
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl">
          {currentOrg?.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={currentOrg.logo_url}
              alt=""
              className="w-8 h-8 rounded-full ring-2 ring-sidebar-primary/30 object-cover shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-sidebar-primary/80 ring-2 ring-sidebar-primary/30 flex items-center justify-center text-sidebar-primary-foreground text-xs font-bold shrink-0">
              {initials || "?"}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sidebar-foreground text-xs font-semibold truncate">
              {userProfile?.first_name} {userProfile?.last_name}
            </p>
            <p className="text-sidebar-foreground/55 text-[10px] truncate">{userProfile?.email}</p>
          </div>
          <LanguageSwitcher />
        </div>

        <button
          onClick={handleLogout}
          className="group w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent/80 hover:text-sidebar-accent-foreground transition-all duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.98]"
        >
          <LogOut className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />
          <span>{t("signOut")}</span>
        </button>
      </div>
    </aside>
  )
}
