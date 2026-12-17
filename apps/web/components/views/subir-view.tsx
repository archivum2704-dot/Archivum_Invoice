"use client"

import { useState, useRef, useEffect } from "react"
import {
  Upload, FileText, Image, Scan, X, CheckCircle2,
  Building2, Tag, Calendar, ChevronDown, Plus, ArrowLeft, AlertCircle, Loader2,
  Link2, Folder, Receipt,
} from "lucide-react"
import { cn } from "@/lib/utils"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { useOrganization } from "@/lib/context/organization-context"
import { PAYMENT_METHODS } from "@/lib/payment-methods"
import { useRegisterNavGuard } from "@/lib/context/nav-guard-context"
import { useCompanies } from "@/lib/hooks/use-companies"
import { useFolders } from "@/lib/hooks/use-folders"
import { createClient } from "@/lib/supabase/client"
import { CoachmarkTour } from "@/components/coachmark"
import { TutorialHelpButton } from "@/components/tutorial-help-button"
import { NewClientModal } from "@/components/new-client-modal"
import { forRole, roleForDocType } from "@/lib/company-kind"
import { findDocumentNumberConflict, numberConflictMessage } from "@/lib/document-number"
import { clientLabel } from "@/lib/client-checks"
import { PurchaseLinesEditor } from "@/components/purchase-lines-editor"
import {
  type PurchaseLine, PURCHASE_DOC_TYPE, isFilledLine, purchaseTotals, toItemRows, validatePurchaseLines,
} from "@/lib/purchase-lines"

const CURRENCIES = [
  { code: "EUR", label: "€ Euro" },
  { code: "USD", label: "$ Dólar USA" },
  { code: "GBP", label: "£ Libra esterlina" },
  { code: "CHF", label: "CHF Franco suizo" },
  { code: "MXN", label: "$ Peso mexicano" },
  { code: "COP", label: "$ Peso colombiano" },
  { code: "ARS", label: "$ Peso argentino" },
  { code: "CLP", label: "$ Peso chileno" },
  { code: "BRL", label: "R$ Real brasileño" },
  { code: "CAD", label: "$ Dólar canadiense" },
  { code: "AUD", label: "$ Dólar australiano" },
  { code: "JPY", label: "¥ Yen japonés" },
  { code: "CNY", label: "¥ Yuan chino" },
]

const DOC_TYPES = [
  "invoice_issued", "invoice_received", "delivery_note",
  "receipt", "order", "quote", "contract", "payroll", "tax", "other",
] as const

const DOC_STATUSES = ["draft", "pending", "paid", "overdue", "cancelled"] as const

const DEFAULT_TAGS = ["Obra", "Madrid", "Stock", "Software", "Anual", "Transporte", "Material", "Reforma", "Mantenimiento", "Logistica"]

type UploadedFile = { file: File; name: string; size: string; kind: "image" | "pdf" | "file"; converting?: boolean }

// File types accepted by the uploader (in addition to images, which get
// converted to PDF). Kept in sync with the 'documents' storage bucket's
// allowed_mime_types (see supabase migration 20260623).
const ACCEPTED_FILE_TYPES = [
  ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".csv", ".txt",
  "image/*",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/csv",
  "text/plain",
].join(",")

function formatSize(bytes: number): string {
  return bytes > 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.round(bytes / 1024)} KB`
}

/** Convert any image file to a single-page PDF using pdf-lib (runs in the browser) */
async function convertImageToPdf(imageFile: File): Promise<File> {
  const { PDFDocument } = await import("pdf-lib")
  const imageBytes = await imageFile.arrayBuffer()
  const pdfDoc = await PDFDocument.create()

  let embeddedImage
  const mime = imageFile.type.toLowerCase()
  if (mime === "image/jpeg" || mime === "image/jpg") {
    embeddedImage = await pdfDoc.embedJpg(imageBytes)
  } else {
    embeddedImage = await pdfDoc.embedPng(imageBytes)
  }

  // Scale image to fit within A4 (595×842 pt) preserving aspect ratio
  const A4_W = 595, A4_H = 842
  const scale = Math.min(A4_W / embeddedImage.width, A4_H / embeddedImage.height)
  const w = embeddedImage.width * scale
  const h = embeddedImage.height * scale

  const page = pdfDoc.addPage([w, h])
  page.drawImage(embeddedImage, { x: 0, y: 0, width: w, height: h })

  const pdfBytes = await pdfDoc.save()
  const pdfName = imageFile.name.replace(/\.[^.]+$/, ".pdf")
  return new File([new Blob([pdfBytes], { type: "application/pdf" })], pdfName, { type: "application/pdf" })
}

type ParentDoc = {
  id: string
  document_number: string | null
  document_type: string
  company_id: string | null
  total: number | null
  currency: string
}

/** The single VAT rate of all lines, or null when they mix rates. */
function uniformRate(lines: PurchaseLine[]): number | null {
  const rates = new Set(lines.map(l => parseFloat(l.taxRate) || 0))
  return rates.size === 1 ? [...rates][0] : null
}

export function SubirView() {
  const t        = useTranslations("documents.upload")
  const tTypes   = useTranslations("documents.types")
  const tStatuses = useTranslations("documents.statuses")
  const tFields  = useTranslations("documents.fields")
  const tCommon  = useTranslations("common")
  const tFolders  = useTranslations("folders")
  const tPayment  = useTranslations("documents.paymentMethods")
  const tStorage  = useTranslations("settings.storage")
  const tHints    = useTranslations("coachmarks")
  const tLines    = useTranslations("purchaseLines")
  const { currentOrg, userProfile, isPlatformAdmin } = useOrganization()
  const { companies, mutate: mutateCompanies } = useCompanies(currentOrg?.id ?? null)
  const { folders } = useFolders(currentOrg?.id ?? null)
  const searchParams = useSearchParams()
  const fromId   = searchParams.get("from")
  const fromType = searchParams.get("type")

  const [dragOver,   setDragOver]   = useState(false)
  const [files,      setFiles]      = useState<UploadedFile[]>([])
  const dropzoneRef = useRef<HTMLDivElement>(null)
  const tipoRef     = useRef<HTMLDivElement>(null)
  const numeroRef   = useRef<HTMLDivElement>(null)
  const empresaRef  = useRef<HTMLDivElement>(null)
  const importeRef  = useRef<HTMLDivElement>(null)
  const fechaRef    = useRef<HTMLDivElement>(null)
  const estadoRef   = useRef<HTMLDivElement>(null)
  const submitRef   = useRef<HTMLButtonElement>(null)
  const [tipo,       setTipo]       = useState(fromType ?? "")
  const [empresa,    setEmpresa]    = useState("")
  const [estado,     setEstado]     = useState("")
  const [fecha,      setFecha]      = useState("")
  // Base imponible + % IVA, the same fields the edit form has. Asking for a
  // single "importe total" here and for the breakdown when editing made the
  // same document look like two different forms (WEB-016).
  const [importe,    setImporte]    = useState("")
  const [taxRate,    setTaxRate]    = useState("21")
  const [newClientOpen, setNewClientOpen] = useState(false)
  const [numero,     setNumero]     = useState("")
  const [etiquetas,  setEtiquetas]  = useState<string[]>([])
  const [notas,      setNotas]      = useState("")
  const [moneda,     setMoneda]     = useState("EUR")
  const [carpeta,    setCarpeta]    = useState("")
  const [metodoPago, setMetodoPago] = useState("")
  // Líneas de una factura de compra. Si hay alguna, los importes salen de
  // ellas (y la base de datos suma sus cantidades al stock).
  const [lineas,     setLineas]     = useState<PurchaseLine[]>([])
  const [loading,    setLoading]    = useState(false)
  const [error,      setError]      = useState<string | null>(null)
  const [uploadedId, setUploadedId] = useState<string | null>(null)
  const [parentDoc,  setParentDoc]  = useState<ParentDoc | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  // A purchase invoice is filed under a supplier, a sale under a client;
  // other documents can be with either (lib/company-kind.ts).
  const party = roleForDocType(tipo)
  const partyCompanies = forRole(companies, party, empresa)
  const hasLines = tipo === PURCHASE_DOC_TYPE && lineas.some(isFilledLine)

  // ── Load parent document if ?from= is present ───────────────────────────────
  useEffect(() => {
    if (!fromId) return
    const supabase = createClient()
    supabase
      .from("documents")
      .select("id, document_number, document_type, company_id, subtotal, tax_rate, total, currency")
      .eq("id", fromId)
      .single()
      .then(({ data }) => {
        if (!data) return
        setParentDoc(data as ParentDoc)
        // Pre-fill company and amount from parent
        if (data.company_id) setEmpresa(data.company_id)
        if (data.subtotal != null) {
          setImporte(Number(data.subtotal).toFixed(2).replace(".", ","))
          if (data.tax_rate != null) setTaxRate(String(Number(data.tax_rate)))
        } else if (data.total != null) {
          setImporte(Number(data.total).toFixed(2).replace(".", ","))
          setTaxRate("0")
        }
      })
  }, [fromId])

  const addFile = async (f: File) => {
    const isImage = f.type.startsWith("image/")
    if (isImage) {
      // Show converting placeholder
      const placeholder: UploadedFile = { file: f, name: f.name, size: "…", kind: "image", converting: true }
      setFiles(prev => [...prev, placeholder])
      try {
        const pdfFile = await convertImageToPdf(f)
        setFiles(prev => prev.map(item =>
          item.file === f
            ? { file: pdfFile, name: pdfFile.name, size: formatSize(pdfFile.size), kind: "pdf", converting: false }
            : item
        ))
      } catch {
        // Conversion failed — use original image
        setFiles(prev => prev.map(item =>
          item.file === f
            ? { file: f, name: f.name, size: formatSize(f.size), kind: "image", converting: false }
            : item
        ))
      }
    } else {
      const isPdf = f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
      setFiles(prev => [...prev, { file: f, name: f.name, size: formatSize(f.size), kind: isPdf ? "pdf" : "file" }])
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false)
    Array.from(e.dataTransfer.files).forEach(addFile)
  }

  const toggleEtiqueta = (et: string) =>
    setEtiquetas(prev => prev.includes(et) ? prev.filter(x => x !== et) : [...prev, et])

  const reset = () => {
    setFiles([]); setNumero(""); setImporte(""); setTaxRate("21"); setNotas(""); setMoneda("EUR")
    setEtiquetas([]); setTipo(fromType ?? ""); setEmpresa(""); setEstado(""); setFecha(""); setCarpeta(""); setMetodoPago("")
    setLineas([])
    setError(null); setUploadedId(null)
  }

  // ── Real Supabase upload ────────────────────────────────────────────────────
  // Persist the document. `status` is the document status ('draft' for the
  // navigation-guard save). Limits are only enforced on a real archive, not on
  // a draft save. Returns the new document id; throws on failure.
  const persistDocument = async (status: string, enforceLimits: boolean): Promise<string> => {
    if (!currentOrg) throw new Error(t("errorArchiving"))
    const supabase = createClient()

      // A document number that is already taken is refused before anything
      // is uploaded, so a refusal leaves no orphan file in Storage.
      const conflict = await findDocumentNumberConflict(supabase as any, {
        orgId: currentOrg.id, number: numero, documentType: tipo || "other", companyId: empresa || null,
      })
      if (conflict) throw new Error(numberConflictMessage(conflict, tipo))

      const purchaseLines = tipo === PURCHASE_DOC_TYPE ? lineas.filter(isFilledLine) : []
      const linesError = validatePurchaseLines(purchaseLines)
      if (linesError) throw new Error(linesError)

      let fileUrl: string | null = null
      let fileName: string | null = null
      let fileSize: number | null = null
      let fileType: string | null = null

      // 0a. Check the subscription and the document capacity
      const { data: orgBilling } = await supabase
        .from("organizations")
        .select("subscription_status, current_period_end, storage_limit_bytes, storage_used_bytes")
        .eq("id", currentOrg.id)
        .single()

      // Platform admins (super_admin) have no document/storage/subscription limits.
      if (enforceLimits && orgBilling && !isPlatformAdmin) {
        // Subscription expired?
        const now = new Date()
        const periodEnd = orgBilling.current_period_end ? new Date(orgBilling.current_period_end) : null
        const isExpired =
          ["canceled", "unpaid"].includes(orgBilling.subscription_status ?? "") &&
          periodEnd && now > periodEnd
        if (isExpired) {
          throw new Error("Tu suscripción ha vencido. Renueva para poder subir documentos.")
        }

        // Capacidad acumulada del plan (17 dic 2026): documentos guardados
        // frente al máximo del plan más los bonos. Si el estado no llega, decide
        // la base de datos (enforce_doc_quota).
        const statusRes = await fetch(`/api/billing/status?orgId=${currentOrg.id}`).catch(() => null)
        const status = statusRes?.ok ? await statusRes.json() as { documentCount?: number; maxDocs?: number } : null
        if (status?.maxDocs != null && (status.documentCount ?? 0) >= status.maxDocs) {
          throw new Error(
            "Has alcanzado la capacidad de documentos de tu plan. Puedes pasar a un plan superior o comprar un bono de 250 documentos."
          )
        }

        // 0b. Storage limit
        if (files.length > 0) {
          const wouldUse = (orgBilling.storage_used_bytes ?? 0) + files[0].file.size
          if (wouldUse > (orgBilling.storage_limit_bytes ?? 1073741824)) {
            throw new Error(tStorage("limitReached"))
          }
        }
      }

      // 1. Upload file to Storage if one is selected
      if (files.length > 0) {
        const f = files[0].file
        const ext = f.name.split(".").pop() ?? "bin"
        const storagePath = `${currentOrg.id}/${crypto.randomUUID()}.${ext}`

        const { error: storageErr } = await supabase.storage
          .from("documents")
          .upload(storagePath, f, { contentType: f.type, upsert: false })

        if (storageErr) {
          // Non-blocking: continue without file if storage fails (bucket may not exist yet)
          console.warn("Storage upload failed:", storageErr.message)
        } else {
          fileUrl  = storagePath   // store path; factura-view generates signed URL on demand
          fileName = f.name
          fileSize = f.size
          fileType = f.type
        }
      }

      // 2. Parse amounts (same arithmetic as the edit form). With purchase
      //    lines they come from the lines instead; the database recomputes
      //    them anyway when the lines are inserted.
      const lineTotals  = purchaseLines.length > 0 ? purchaseTotals(purchaseLines) : null
      const baseAmount  = lineTotals ? lineTotals.subtotal : importe
        ? parseFloat(importe.replace(/\./g, "").replace(",", "."))
        : null
      const rate        = lineTotals ? uniformRate(purchaseLines) : (parseFloat(taxRate) || 0)
      const taxAmount   = lineTotals ? lineTotals.tax : baseAmount != null ? Math.round(baseAmount * (rate ?? 0)) / 100 : null
      const totalAmount = lineTotals ? lineTotals.total : baseAmount != null ? Math.round((baseAmount + (taxAmount ?? 0)) * 100) / 100 : null

      // 3. Insert document record
      const { data, error: insertErr } = await supabase
        .from("documents")
        .insert({
          organization_id:    currentOrg.id,
          company_id:         empresa || null,
          uploaded_by:        userProfile?.id ?? null,
          parent_document_id: fromId || null,
          folder_id:          carpeta || null,
          payment_method:     metodoPago || null,
          document_number:    numero.trim() || null,
          document_type:      (tipo || "other") as any,
          status:             status as any,
          subtotal:           baseAmount,
          tax_rate:           rate,
          tax_amount:         taxAmount,
          total:              totalAmount,
          currency:           moneda,
          issue_date:         fecha || null,
          notes:              notas.trim() || null,
          file_url:           fileUrl,
          file_name:          fileName,
          file_size:          fileSize,
          file_type:          fileType,
        })
        .select("id")
        .single()

      if (insertErr) throw insertErr

      // 3b. Purchase lines. Without them the document would claim amounts no
      //     line backs up and the stock would not move, so a failure here
      //     removes the document again.
      if (purchaseLines.length > 0) {
        const { error: itemsErr } = await supabase.from("document_items").insert(toItemRows(data.id, purchaseLines))
        if (itemsErr) {
          await supabase.from("documents").delete().eq("id", data.id)
          throw itemsErr
        }
      }

      // 4. Save tags — upsert by name then link to document
      if (etiquetas.length > 0) {
        const { data: existingTags } = await supabase
          .from("tags")
          .select("id, name")
          .eq("organization_id", currentOrg.id)
          .in("name", etiquetas)

        const existingNames = new Set((existingTags ?? []).map(t => t.name))
        const newTagNames = etiquetas.filter(n => !existingNames.has(n))

        let allTagIds = (existingTags ?? []).map(t => t.id)

        if (newTagNames.length > 0) {
          const { data: newTags } = await supabase
            .from("tags")
            .insert(newTagNames.map(name => ({ organization_id: currentOrg.id, name })))
            .select("id")
          if (newTags) allTagIds = [...allTagIds, ...newTags.map(t => t.id)]
        }

        if (allTagIds.length > 0) {
          await supabase
            .from("document_tags")
            .insert(allTagIds.map(tag_id => ({ document_id: data.id, tag_id })))
        }
      }

      return data.id
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentOrg) return
    setLoading(true); setError(null)
    try {
      const id = await persistDocument(estado || "pending", true)
      setUploadedId(id)
    } catch (err: any) {
      setError(err?.message ?? t("errorArchiving"))
    } finally {
      setLoading(false)
    }
  }

  // Unsaved-changes guard: dirty when the form has content and hasn't been saved.
  const isDirty =
    !uploadedId && (
      files.length > 0 || !!tipo || !!empresa || !!estado || !!fecha ||
      !!carpeta || !!metodoPago || etiquetas.length > 0 ||
      importe.trim() !== "" || numero.trim() !== "" || notas.trim() !== "" ||
      lineas.some(isFilledLine)
    )
  useRegisterNavGuard(isDirty, "document", async () => { await persistDocument("draft", false) })

  // ── Success screen ──────────────────────────────────────────────────────────
  if (uploadedId) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8 text-emerald-500" />
          </div>
          <h2 className="text-xl font-bold text-foreground mb-2">{t("successTitle")}</h2>
          <p className="text-muted-foreground text-sm mb-6 leading-relaxed">
            {t("successMessage", { number: numero || "—" })}
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link
              href={`/factura/${uploadedId}`}
              className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors"
            >
              {t("viewInLibrary")}
            </Link>
            <button
              onClick={reset}
              className="px-4 py-2 bg-card border border-border text-sm text-foreground rounded-lg hover:bg-muted transition-colors"
            >
              {t("uploadAnother")}
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ── Form ────────────────────────────────────────────────────────────────────
  return (
    <div className="p-8">
      <div className="flex items-center gap-3 mb-6">
        <Link href={fromId ? `/factura/${fromId}` : "/biblioteca"} data-allow-unsaved className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold text-foreground">{t("title")}</h1>
            <TutorialHelpButton slide="upload" />
          </div>
          <p className="text-muted-foreground text-sm mt-1">{t("subtitle")}</p>
        </div>
      </div>

      {/* Parent doc banner */}
      {parentDoc && (
        <div className="flex items-center gap-3 mb-6 px-4 py-3 bg-primary/5 border border-primary/20 rounded-xl">
          <Link2 className="w-4 h-4 text-primary shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs text-muted-foreground">{t("creatingFrom")}</p>
            <p className="text-sm font-medium text-foreground">
              {tTypes(parentDoc.document_type as any)} ·{" "}
              <Link href={`/factura/${parentDoc.id}`} className="text-primary hover:underline">
                {parentDoc.document_number ?? parentDoc.id.slice(0, 8).toUpperCase()}
              </Link>
            </p>
          </div>
          <Link
            href={`/factura/${parentDoc.id}`}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors shrink-0"
          >
            {t("viewOriginal")}
          </Link>
        </div>
      )}

      {newClientOpen && currentOrg && (
        <NewClientModal
          orgId={currentOrg.id}
          role={party === "supplier" ? "supplier" : "client"}
          onCreated={async (id) => { await mutateCompanies(); setEmpresa(id) }}
          onClose={() => setNewClientOpen(false)}
        />
      )}

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-3 gap-6">
          <div className="col-span-2 space-y-5">

            {/* Drop zone */}
            <div
              ref={dropzoneRef}
              onDragOver={e => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileRef.current?.click()}
              className={cn(
                "border-2 border-dashed rounded-xl p-10 flex flex-col items-center justify-center cursor-pointer transition-colors",
                dragOver ? "border-accent bg-accent/5" : "border-border bg-card hover:border-accent/50 hover:bg-muted/30"
              )}
            >
              <input
                ref={fileRef} type="file" multiple accept={ACCEPTED_FILE_TYPES} className="hidden"
                onChange={e => { if (e.target.files) Array.from(e.target.files).forEach(addFile) }}
              />
              <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center mb-4">
                <Upload className="w-7 h-7 text-muted-foreground" />
              </div>
              <p className="text-sm font-semibold text-foreground mb-1">{t("dragTitle")}</p>
              <p className="text-xs text-muted-foreground mb-3">{t("dragSubtitle")}</p>
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" /> PDF</span>
                <span className="flex items-center gap-1.5"><Image className="w-3.5 h-3.5" /> JPG, PNG</span>
                <span className="flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" /> Word, Excel</span>
                <span className="flex items-center gap-1.5"><Scan className="w-3.5 h-3.5" /> Scans</span>
              </div>
              <p className="text-xs text-muted-foreground/60 mt-2">{t("maxSize")}</p>
            </div>

            {/* File list */}
            {files.length > 0 && (
              <div className="bg-card border border-border rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-muted/30">
                  <p className="text-sm font-semibold text-foreground">{t("filesSelected", { count: files.length })}</p>
                </div>
                <div className="divide-y divide-border">
                  {files.map((f, i) => (
                    <div key={i} className="flex items-center gap-3 px-4 py-3">
                      <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                        {f.converting
                          ? <Loader2 className="w-4 h-4 text-muted-foreground animate-spin" />
                          : f.kind === "image"
                            ? <Image className="w-4 h-4 text-muted-foreground" />
                            : <FileText className="w-4 h-4 text-muted-foreground" />
                        }
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-foreground truncate">{f.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {f.converting ? "Convirtiendo a PDF…" : f.size}
                        </p>
                      </div>
                      {f.converting
                        ? null
                        : <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      }
                      <button
                        type="button"
                        onClick={() => setFiles(prev => prev.filter((_, j) => j !== i))}
                        className="p-1 hover:bg-muted rounded transition-colors"
                        disabled={f.converting}
                      >
                        <X className="w-3.5 h-3.5 text-muted-foreground" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Document metadata */}
            <div className="bg-card border border-border rounded-xl p-5">
              <h2 className="text-sm font-semibold text-foreground mb-4">{t("docInfo")}</h2>
              <div className="grid grid-cols-2 gap-4">

                <div ref={tipoRef}>
                  <label className="text-xs font-medium text-muted-foreground block mb-1.5">{t("docType")}</label>
                  <div className="relative">
                    <select required value={tipo} onChange={e => setTipo(e.target.value)}
                      className="w-full appearance-none pl-3 pr-8 py-2.5 text-sm bg-muted border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring text-foreground">
                      <option value="">{t("selectType")}</option>
                      {DOC_TYPES.map(k => <option key={k} value={k}>{tTypes(k)}</option>)}
                    </select>
                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                  </div>
                </div>

                {/* Uploading here only archives an invoice made elsewhere. A user
                    looking to *make* one would otherwise fill this whole form
                    and never reach Facturación (WEB-002/016). */}
                {tipo === "invoice_issued" && (
                  <div className="col-span-2 flex items-start gap-2.5 px-3.5 py-3 rounded-lg bg-primary/5 border border-primary/20">
                    <Receipt className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <p className="text-xs text-foreground leading-relaxed">
                      {t("issuedInvoiceNotice")}{" "}
                      <Link href="/facturacion?new=1" className="font-semibold text-primary hover:underline">{t("goToInvoicing")}</Link>
                    </p>
                  </div>
                )}

                <div ref={numeroRef}>
                  <label className="text-xs font-medium text-muted-foreground block mb-1.5">{t("docNumber")}</label>
                  <input required type="text" placeholder={t("docNumberPlaceholder")} value={numero}
                    onChange={e => setNumero(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-muted border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring placeholder:text-muted-foreground" />
                </div>

                <div ref={empresaRef}>
                  <label className="text-xs font-medium text-muted-foreground block mb-1.5">
                    <Building2 className="w-3.5 h-3.5 inline mr-1" />{party === "supplier" ? t("supplier") : party ? t("company") : t("party")}
                  </label>
                  <div className="relative">
                    <select required value={empresa} onChange={e => setEmpresa(e.target.value)}
                      className="w-full appearance-none pl-3 pr-8 py-2.5 text-sm bg-muted border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring text-foreground">
                      <option value="">{party === "supplier" ? t("selectSupplier") : party ? t("selectCompany") : t("selectParty")}</option>
                      {partyCompanies.map(c => <option key={c.id} value={c.id}>{clientLabel(c, companies)}</option>)}
                    </select>
                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                  </div>
                  {/* Created in place: leaving for Clientes lost the file and everything typed. */}
                  <button type="button" onClick={() => setNewClientOpen(true)}
                    className="inline-flex items-center gap-1 mt-1.5 text-xs text-muted-foreground hover:text-accent transition-colors">
                    <Plus className="w-3 h-3" />
                    {party === "supplier"
                      ? (partyCompanies.length === 0 ? t("addFirstSupplier") : t("newSupplier"))
                      : (partyCompanies.length === 0 ? t("addFirstCompany") : tCommon("newCompany"))}
                  </button>
                </div>

                <div ref={importeRef} className="col-span-2">
                  {hasLines ? (
                    <div className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm bg-muted/50 border border-border rounded-lg">
                      <span className="text-xs text-muted-foreground">{tLines("fromLines")}</span>
                      <span className="font-semibold tabular-nums">
                        {purchaseTotals(lineas).total.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {moneda}
                      </span>
                    </div>
                  ) : (
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-medium text-muted-foreground block mb-1.5">{tFields("taxableBase")}</label>
                      <div className="flex gap-2">
                        <input type="text" inputMode="decimal" placeholder="0,00" value={importe} onChange={e => setImporte(e.target.value)}
                          className="flex-1 min-w-0 px-3 py-2.5 text-sm bg-muted border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring placeholder:text-muted-foreground" />
                        <div className="relative">
                          <select value={moneda} onChange={e => setMoneda(e.target.value)}
                            className="appearance-none pl-2 pr-6 py-2.5 text-sm bg-muted border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring text-foreground font-mono">
                            {CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
                          </select>
                          <ChevronDown className="absolute right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground pointer-events-none" />
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground block mb-1.5">{tFields("vatRate")}</label>
                      <div className="relative">
                        <select value={taxRate} onChange={e => setTaxRate(e.target.value)}
                          className="w-full appearance-none pl-3 pr-8 py-2.5 text-sm bg-muted border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring text-foreground">
                          {["0","4","10","21"].map(v => <option key={v} value={v}>{v}%</option>)}
                        </select>
                        <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground block mb-1.5">{tFields("total")}</label>
                      <div className="px-3 py-2.5 text-sm bg-muted/50 border border-border rounded-lg text-foreground font-semibold">
                        {(() => {
                          const base = parseFloat(importe.replace(/\./g, "").replace(",", ".")) || 0
                          const total = base + base * (parseFloat(taxRate) || 0) / 100
                          return total > 0 ? `${total.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${moneda}` : "—"
                        })()}
                      </div>
                    </div>
                  </div>
                  )}
                </div>

                <div ref={fechaRef}>
                  <label className="text-xs font-medium text-muted-foreground block mb-1.5">
                    <Calendar className="w-3.5 h-3.5 inline mr-1" />{t("issueDate")}
                  </label>
                  <input type="date" value={fecha} onChange={e => setFecha(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-muted border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring text-foreground" />
                </div>

                <div ref={estadoRef}>
                  <label className="text-xs font-medium text-muted-foreground block mb-1.5">{tFields("status")}</label>
                  <div className="relative">
                    <select value={estado} onChange={e => setEstado(e.target.value)}
                      className="w-full appearance-none pl-3 pr-8 py-2.5 text-sm bg-muted border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring text-foreground">
                      <option value="">{t("selectStatus")}</option>
                      {DOC_STATUSES.map(k => <option key={k} value={k}>{tStatuses(k)}</option>)}
                    </select>
                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                  </div>
                </div>

                {folders.length > 0 && (
                  <div>
                    <label className="text-xs font-medium text-muted-foreground block mb-1.5">
                      <Folder className="w-3.5 h-3.5 inline mr-1" />{tFolders("title")}
                    </label>
                    <div className="relative">
                      <select value={carpeta} onChange={e => setCarpeta(e.target.value)}
                        className="w-full appearance-none pl-3 pr-8 py-2.5 text-sm bg-muted border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring text-foreground">
                        <option value="">{tFolders("allDocuments")}</option>
                        {folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                      </select>
                      <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-xs font-medium text-muted-foreground block mb-1.5">{tFields("paymentMethod")}</label>
                  <div className="relative">
                    <select value={metodoPago} onChange={e => setMetodoPago(e.target.value)}
                      className="w-full appearance-none pl-3 pr-8 py-2.5 text-sm bg-muted border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring text-foreground">
                      <option value="">{tPayment("none")}</option>
                      {PAYMENT_METHODS.map(k => (
                        <option key={k} value={k}>{tPayment(k)}</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <label className="text-xs font-medium text-muted-foreground block mb-1.5">{t("additionalNotes")}</label>
                <textarea rows={3} placeholder={t("notesPlaceholder")} value={notas} onChange={e => setNotas(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-muted border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring placeholder:text-muted-foreground resize-none leading-relaxed" />
              </div>
            </div>

            {tipo === PURCHASE_DOC_TYPE && (
              <PurchaseLinesEditor lines={lineas} onChange={setLineas} currency={moneda} />
            )}
          </div>

          {/* Right sidebar */}
          <div className="space-y-5">
            <div className="bg-card border border-border rounded-xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <Tag className="w-4 h-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold text-foreground">{t("tags")}</h2>
              </div>
              <div className="flex flex-wrap gap-2 mb-3">
                {DEFAULT_TAGS.map(et => (
                  <button key={et} type="button" onClick={() => toggleEtiqueta(et)}
                    className={cn(
                      "text-xs px-2.5 py-1 rounded-full border transition-colors",
                      etiquetas.includes(et)
                        ? "bg-accent text-accent-foreground border-accent"
                        : "bg-muted text-muted-foreground border-border hover:border-accent"
                    )}>
                    {et}
                  </button>
                ))}
              </div>
              {etiquetas.length > 0 && (
                <p className="text-xs text-muted-foreground mt-2">{t("tagsSelected", { count: etiquetas.length })}</p>
              )}
            </div>

            {files.length === 0 && (
              <div className="flex items-start gap-2.5 bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4">
                <AlertCircle className="w-4 h-4 text-yellow-600 mt-0.5 shrink-0" />
                <p className="text-xs text-foreground leading-relaxed">{t("noFileWarning")}</p>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2.5 bg-destructive/10 border border-destructive/20 rounded-xl p-4">
                <AlertCircle className="w-4 h-4 text-destructive mt-0.5 shrink-0" />
                <p className="text-xs text-destructive leading-relaxed">{error}</p>
              </div>
            )}

            <div className="bg-card border border-border rounded-xl p-5 space-y-3">
              <button
                ref={submitRef}
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-3 bg-primary text-primary-foreground text-sm font-semibold rounded-lg hover:bg-primary/90 disabled:opacity-60 transition-colors"
              >
                {loading
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> {t("archiving")}</>
                  : <><Upload className="w-4 h-4" />{t("submit")}</>
                }
              </button>
              <Link href="/biblioteca" data-allow-unsaved
                className="w-full flex items-center justify-center py-2.5 text-sm text-muted-foreground border border-border rounded-lg hover:bg-muted transition-colors">
                {tCommon("cancel")}
              </Link>
              <p className="text-xs text-muted-foreground text-center leading-relaxed">{t("requiredNote")}</p>
            </div>
          </div>
        </div>
      </form>

      {/* Reminder disclaimer (client-requested) */}
      <div className="mt-8 flex items-center justify-center gap-2.5 bg-primary/5 border border-primary/20 rounded-xl px-5 py-4 text-center">
        <AlertCircle className="w-4 h-4 text-primary shrink-0" />
        <p className="text-sm text-foreground/80 leading-relaxed">{t("archiveReminder")}</p>
      </div>

      {/* First-time guided tour through the upload form */}
      <CoachmarkTour
        id="subir-tour-v1"
        steps={[
          { key: "dropzone", targetRef: dropzoneRef, placement: "right",  title: tHints("subirDropzone.title"), description: tHints("subirDropzone.description") },
          { key: "tipo",     targetRef: tipoRef,     placement: "bottom", title: tHints("subirType.title"),     description: tHints("subirType.description") },
          { key: "numero",   targetRef: numeroRef,   placement: "bottom", title: tHints("subirNumber.title"),   description: tHints("subirNumber.description") },
          { key: "empresa",  targetRef: empresaRef,  placement: "bottom", title: tHints("subirCompany.title"),  description: tHints("subirCompany.description") },
          { key: "importe",  targetRef: importeRef,  placement: "bottom", title: tHints("subirAmount.title"),   description: tHints("subirAmount.description") },
          { key: "fecha",    targetRef: fechaRef,    placement: "bottom", title: tHints("subirDate.title"),     description: tHints("subirDate.description") },
          { key: "estado",   targetRef: estadoRef,   placement: "bottom", title: tHints("subirStatus.title"),   description: tHints("subirStatus.description") },
          { key: "submit",   targetRef: submitRef,   placement: "left",   title: tHints("subirSubmit.title"),   description: tHints("subirSubmit.description") },
        ]}
      />
    </div>
  )
}
