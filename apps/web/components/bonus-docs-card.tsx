"use client"

import { PackagePlus } from "lucide-react"
import { cn } from "@/lib/utils"
import { bonusDocsUsage } from "@/lib/pricing"

/**
 * Apartado aparte con los documentos extra de bonos: cuántos tiene la
 * organización y cuántos lleva gastados. Solo aparece si compró alguno.
 */
export function BonusDocsCard({
  extraPacks,
  maxDocs,
  used,
  className,
}: {
  extraPacks: number | null | undefined
  maxDocs: number
  used: number
  className?: string
}) {
  const { packs, total, spent, left, planCapacity } = bonusDocsUsage(extraPacks, maxDocs, used)
  if (packs <= 0) return null

  const percent = total > 0 ? Math.min(100, Math.round((spent / total) * 100)) : 0
  const fmt = (n: number) => n.toLocaleString("es-ES")

  return (
    <div className={cn("rounded-xl border border-primary/30 bg-primary/5 p-4 space-y-2.5", className)}>
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <PackagePlus className="w-4 h-4 text-primary" /> Documentos extra (bonos)
        </span>
        <span className="shrink-0 text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
          {packs} {packs === 1 ? "bono" : "bonos"} · {fmt(total)} docs
        </span>
      </div>

      <div className="flex items-center justify-between text-xs">
        <span className="text-foreground">
          <span className="font-semibold">{fmt(spent)}</span> gastados
        </span>
        <span className="text-muted-foreground">
          {fmt(left)} restantes de {fmt(total)}
        </span>
      </div>
      <div className="h-2 rounded-full bg-muted overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all", percent > 90 ? "bg-destructive" : "bg-primary")}
          style={{ width: `${percent}%` }}
        />
      </div>

      <p className="text-xs text-muted-foreground">
        {spent > 0
          ? "Los documentos del plan ya se agotaron: ahora se gastan los de tus bonos. No caducan."
          : `Se empiezan a gastar cuando se agoten los ${fmt(planCapacity)} documentos del plan. No caducan.`}
      </p>
    </div>
  )
}
