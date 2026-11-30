/**
 * Correo de contacto de Archivum que se muestra en la aplicación (soporte,
 * contratar complementos, errores). Un solo sitio: si se crea un buzón nuevo
 * (p. ej. soporte@archivum.es), se cambia aquí. En el móvil el correo va en
 * los textos de apps/mobile/locales/*.json (borrado de cuenta).
 *
 * No afecta a los textos legales (lib/legal/*.ts), que salen de los .docx del
 * abogado, ni al remitente de los correos automáticos (RESEND_FROM en Vercel).
 */
export const CONTACT_EMAIL = 'facturas@archivum.es'
