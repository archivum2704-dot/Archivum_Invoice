/**
 * Sentido del dinero de un documento: ¿es un ingreso o un gasto?
 *
 * Una factura recibida (de un proveedor) es un GASTO: cuando está pagada, la
 * hemos pagado nosotros; no la hemos cobrado. Los totales del panel
 * («Cobrado», «Pendiente de cobro», «Ingresos del mes») no deben sumarla; va
 * en «Pagado» / «Pendiente de pago».
 *
 * Copiado tal cual en apps/mobile/lib/document-flow.ts — si cambias uno,
 * cambia el otro.
 */

/** Tipos de documento que son un gasto (dinero que sale). */
export const EXPENSE_DOC_TYPES: readonly string[] = ["invoice_received"]

export function isExpenseDoc(doc: { document_type?: string | null }): boolean {
  return !!doc.document_type && EXPENSE_DOC_TYPES.includes(doc.document_type)
}

/**
 * Importe con signo para mostrar un documento.
 *
 * Una factura de compra es dinero que sale: se muestra en negativo. Si se
 * anula (`cancelled`, la compra se echa para atrás), el dinero vuelve: se
 * muestra en positivo. El resto de documentos, tal cual.
 *
 * En la base de datos `total` sigue siendo siempre positivo: el signo es solo
 * para mostrarlo, y los totales que suman documentos anulados los dejan fuera.
 */
export function signedTotal(doc: {
  document_type?: string | null
  status?: string | null
  total?: number | string | null
}): number | null {
  if (doc.total == null) return null
  return amountSign(doc) * Math.abs(Number(doc.total))
}

/** −1 para una compra viva, +1 para todo lo demás (también la compra anulada). */
export function amountSign(doc: { document_type?: string | null; status?: string | null }): 1 | -1 {
  return isExpenseDoc(doc) && doc.status !== "cancelled" ? -1 : 1
}
