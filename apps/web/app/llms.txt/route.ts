import { SITE_URL, listPublishedPosts, postUrl } from '@/lib/blog'

export const revalidate = 300

/**
 * /llms.txt: resumen en Markdown de qué es Archivum y qué contenido tiene la
 * web, en el formato propuesto en llmstxt.org para que los asistentes de IA
 * encuentren las páginas útiles sin recorrer toda la web.
 */
export async function GET() {
  const posts = await listPublishedPosts(200)
  const body = `# Archivum

> Archivum es un servicio español de facturación y gestión documental para autónomos y pequeños negocios: emite facturas preparadas para VeriFactu (huella encadenada y código QR de la AEAT), organiza tickets y facturas de compra, gestiona clientes, proveedores e inventario y comparte la documentación con la gestoría. Web y apps para Android e iPhone.

## Producto

- [Inicio](${SITE_URL}/): qué hace Archivum, planes y preguntas frecuentes
- [Declaración responsable del sistema informático](${SITE_URL}/declaracion-responsable): RD 1007/2023 (VERI*FACTU)

## Blog
${posts.length ? posts.map(p => `\n- [${p.title}](${postUrl(p.slug)})${p.excerpt ? `: ${p.excerpt}` : ''}`).join('') : '\n- Próximamente'}

## Legal

- [Términos y condiciones de uso](${SITE_URL}/terminos)
- [Privacidad](${SITE_URL}/privacidad)
`
  return new Response(body, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } })
}
