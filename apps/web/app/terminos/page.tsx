import { FileText } from 'lucide-react'
import { LegalDocument } from '@/components/legal-document'
import { TERMINOS } from '@/lib/legal/terminos'
import { LEGAL_VERSION_LABEL } from '@/lib/legal/version'

export const metadata = {
  title: 'Términos y condiciones · Archivum',
  description: 'Términos y condiciones de uso de Archivum.',
}

// Sustituye desde el 30 de noviembre de 2026 al «Aviso legal, condiciones de
// uso y condiciones de contratación» del 3 de noviembre: el abogado entregó
// este texto para ocupar su lugar (docs/legal/terminos-condiciones-2026-11-23.docx).
// Incluye la identificación del titular que exige el art. 10 de la LSSI.
export default function TerminosPage() {
  return (
    <LegalDocument
      icon={FileText}
      title="Términos y condiciones de uso"
      subtitle="Archivum"
      lastUpdated={LEGAL_VERSION_LABEL}
      articles={TERMINOS}
      footer={[{ type: 'p', text: 'El contrato de encargo del tratamiento de datos personales está disponible en archivum.es/encargo-tratamiento.' }]}
    />
  )
}
