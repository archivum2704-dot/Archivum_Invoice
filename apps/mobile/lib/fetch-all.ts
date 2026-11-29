/**
 * Lee TODAS las filas de una consulta de Supabase, de 1.000 en 1.000.
 *
 * Supabase (PostgREST) devuelve como mucho 1.000 filas por petición y no avisa
 * de que ha cortado: una organización con 1.500 documentos veía solo los
 * últimos 1.000 en la Biblioteca, y el Panel sumaba importes con datos
 * incompletos. Esta función pide página a página hasta que una viene corta.
 *
 * `build` tiene que crear la consulta de nuevo en cada llamada (un builder de
 * Supabase no se puede reutilizar). Se añade un orden por `id` al final para
 * que las páginas no se solapen cuando dos filas empatan en el orden pedido.
 *
 * Copia idéntica en apps/web/lib/fetch-all.ts y apps/mobile/lib/fetch-all.ts.
 */
export const PAGE_SIZE = 1000
const MAX_PAGES = 100 // 100.000 filas: un tope de seguridad, no un límite real

export async function fetchAllRows<T = any>(
  build: () => any,
): Promise<{ data: T[]; error: any }> {
  const all: T[] = []
  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * PAGE_SIZE
    const { data, error } = await build().order('id', { ascending: true }).range(from, from + PAGE_SIZE - 1)
    if (error) return { data: all, error }
    const rows = (data ?? []) as T[]
    all.push(...rows)
    if (rows.length < PAGE_SIZE) break
  }
  return { data: all, error: null }
}
