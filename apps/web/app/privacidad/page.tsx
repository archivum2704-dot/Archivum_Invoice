import { Lock } from 'lucide-react'
import { LegalDocument } from '@/components/legal-document'
import { PRIVACIDAD } from '@/lib/legal/privacidad'

export const metadata = {
  title: 'Política de privacidad · Archivum',
  description: 'Política de privacidad de Archivum.',
}

// Texto del abogado del 23 de noviembre de 2026 (lib/legal/privacidad.ts,
// generado desde docs/legal/). Las dos primeras frases van sin título.
const [intro, ...articles] = PRIVACIDAD

export default function PrivacidadPage() {
  return (
    <LegalDocument
      icon={Lock}
      title="Política de privacidad"
      subtitle="RGPD y LOPDGDD"
      lastUpdated="23 de noviembre de 2026"
      intro={intro.blocks}
      articles={articles}
      footer={[
        { type: 'p', text: 'ARCHIVUM.VV, S.C. · NIF: J93941003' },
        { type: 'p', text: 'C/ Bajada al Molino, 10 – 3.º A, 09400 Aranda de Duero (Burgos)' },
        { type: 'p', text: 'Correo electrónico: facturas@archivum.es' },
      ]}
    />
  )
}
