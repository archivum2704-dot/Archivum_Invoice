/**
 * Correos de contacto de Archivum que se muestran en la aplicación. Un solo
 * sitio: si cambia un buzón, se cambia aquí. En el móvil van en los textos de
 * apps/mobile/locales/*.json (borrado de cuenta).
 *
 *   SUPPORT_EMAIL  dudas y problemas de uso (errores, borrar la cuenta…)
 *   ADMIN_EMAIL    planes, complementos, facturación de la suscripción y los
 *                  avisos internos (cuentas borradas)
 *
 * Buzones de Zoho Mail (ver CLAUDE.md, 30 nov). No afecta a los textos legales
 * (lib/legal/*.ts), que salen de los .docx del abogado y dicen
 * facturas@archivum.es, ni al remitente de los correos automáticos
 * (RESEND_FROM en Vercel).
 */
export const SUPPORT_EMAIL = 'soporte@archivum.es'
export const ADMIN_EMAIL = 'administrativo@archivum.es'

/** Contacto general por defecto: soporte. */
export const CONTACT_EMAIL = SUPPORT_EMAIL
