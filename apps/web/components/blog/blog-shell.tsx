import Link from 'next/link'
import { Logo } from '@/components/logo'

/**
 * Cabecera y pie de las páginas del blog. Más sencillos que los de la landing:
 * los enlaces de la landing son anclas (#planes…) que aquí no existen.
 */
export function BlogShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="lp-root min-h-[100dvh] bg-white text-lp-navy">
      <header className="sticky top-0 z-40 border-b border-lp-line bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" aria-label="Archivum, inicio">
            <Logo size={30} textClassName="text-lp-navy text-base font-extrabold tracking-[-0.03em]" />
          </Link>
          <nav className="flex items-center gap-1 text-sm font-semibold sm:gap-3">
            <Link href="/blog" className="rounded-full px-3 py-2 text-lp-navy hover:bg-lp-soft">Blog</Link>
            <Link href="/auth/login" className="hidden rounded-full px-3 py-2 text-lp-navy hover:bg-lp-soft sm:inline-block">Iniciar sesión</Link>
            <Link href="/auth/signup" className="rounded-full bg-lp-blue px-4 py-2 text-white transition-colors hover:bg-lp-deep">Probar gratis</Link>
          </nav>
        </div>
      </header>
      <main>{children}</main>
      <footer className="mt-24 border-t border-lp-line">
        <div className="mx-auto flex w-full max-w-5xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-lp-ink sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} Archivum. Facturación y documentos para autónomos y pequeños negocios.</p>
          <div className="flex flex-wrap justify-center gap-x-5 gap-y-2">
            <Link href="/" className="hover:text-lp-navy">Inicio</Link>
            <Link href="/terminos" className="hover:text-lp-navy">Términos y condiciones</Link>
            <Link href="/privacidad" className="hover:text-lp-navy">Privacidad</Link>
            <Link href="/cookies" className="hover:text-lp-navy">Cookies</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
