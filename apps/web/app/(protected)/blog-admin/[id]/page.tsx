import { BlogEditor } from '@/components/blog/blog-editor'

export const metadata = { title: 'Editar artículo · Archivum' }

export default async function BlogEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <BlogEditor id={id === 'nuevo' ? null : id} />
}
