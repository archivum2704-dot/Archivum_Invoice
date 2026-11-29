import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

/**
 * Markdown de los artículos del blog, con el estilo de la web.
 *
 * react-markdown no interpreta HTML incrustado (no lleva rehype-raw), así que
 * un artículo no puede colar un <script> aunque alguien con acceso al editor
 * lo intente. Vale igual en el servidor (páginas públicas) y en el navegador
 * (vista previa del editor).
 */
const components: Components = {
  h1: ({ children }) => <h2 className="mt-12 mb-4 text-[1.7rem] font-extrabold leading-tight tracking-[-0.03em] text-lp-navy">{children}</h2>,
  h2: ({ children }) => <h2 className="mt-12 mb-4 text-[1.55rem] font-extrabold leading-tight tracking-[-0.03em] text-lp-navy">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-9 mb-3 text-[1.2rem] font-bold tracking-[-0.02em] text-lp-navy">{children}</h3>,
  h4: ({ children }) => <h4 className="mt-7 mb-2 text-base font-bold text-lp-navy">{children}</h4>,
  p: ({ children }) => <p className="my-5 text-[17px] leading-[1.8] text-lp-ink">{children}</p>,
  a: ({ href, children }) => {
    const external = !!href && /^https?:\/\//.test(href) && !href.includes('archivum.es')
    return (
      <a
        href={href}
        className="font-semibold text-lp-blue underline decoration-lp-blue/30 underline-offset-4 hover:decoration-lp-blue"
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {children}
      </a>
    )
  },
  ul: ({ children }) => <ul className="my-5 list-disc space-y-2 pl-6 text-[17px] leading-[1.75] text-lp-ink marker:text-lp-blue">{children}</ul>,
  ol: ({ children }) => <ol className="my-5 list-decimal space-y-2 pl-6 text-[17px] leading-[1.75] text-lp-ink marker:font-semibold marker:text-lp-blue">{children}</ol>,
  li: ({ children }) => <li className="pl-1">{children}</li>,
  blockquote: ({ children }) => <blockquote className="my-7 rounded-r-2xl border-l-4 border-lp-blue bg-lp-soft px-5 py-1 italic text-lp-navy">{children}</blockquote>,
  hr: () => <hr className="my-10 border-lp-line" />,
  strong: ({ children }) => <strong className="font-bold text-lp-navy">{children}</strong>,
  // eslint-disable-next-line @next/next/no-img-element
  img: ({ src, alt }) => <img src={typeof src === 'string' ? src : undefined} alt={alt ?? ''} loading="lazy" className="my-8 w-full rounded-2xl ring-1 ring-lp-line" />,
  code: ({ children, className }) =>
    className
      ? <code className={`${className} block`}>{children}</code>
      : <code className="rounded-md bg-lp-soft px-1.5 py-0.5 font-mono text-[0.9em] text-lp-navy">{children}</code>,
  pre: ({ children }) => <pre className="my-6 overflow-x-auto rounded-2xl bg-lp-navy p-5 font-mono text-sm leading-relaxed text-white">{children}</pre>,
  table: ({ children }) => <div className="my-7 overflow-x-auto rounded-2xl ring-1 ring-lp-line"><table className="w-full text-left text-[15px]">{children}</table></div>,
  thead: ({ children }) => <thead className="bg-lp-soft text-lp-navy">{children}</thead>,
  th: ({ children }) => <th className="px-4 py-3 font-bold">{children}</th>,
  td: ({ children }) => <td className="border-t border-lp-line px-4 py-3 text-lp-ink">{children}</td>,
}

export function BlogMarkdown({ content }: { content: string }) {
  return (
    <div className="blog-markdown">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components} skipHtml>
        {content}
      </ReactMarkdown>
    </div>
  )
}
