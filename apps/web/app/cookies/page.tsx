import { Cookie } from 'lucide-react'
import { LegalDocument } from '@/components/legal-document'
import { CookieSettingsLink } from '@/components/cookie-banner'
import { COOKIES } from '@/lib/legal/cookies'

export const metadata = {
  title: 'Política de cookies · Archivum',
  description: 'Política de cookies de Archivum.',
}

// Texto del abogado del 30 de noviembre de 2026 (lib/legal/cookies.ts,
// generado desde docs/legal/politica-cookies-2026-11-30.docx).
export default function CookiesPage() {
  return (
    <LegalDocument
      icon={Cookie}
      title="Política de cookies"
      subtitle="LSSI art. 22.2 y RGPD"
      lastUpdated="30 de noviembre de 2026"
      articles={COOKIES}
      actions={
        <CookieSettingsLink className="text-sm font-medium text-primary underline underline-offset-4 hover:text-primary/80" />
      }
    />
  )
}
