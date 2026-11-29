import useSWR from 'swr'
import { createClient } from '@/lib/supabase/client'

/** ¿Puede la persona conectada escribir en el blog? (blog_editors o super_admin). */
export function useIsBlogEditor(userId: string | null | undefined) {
  const { data } = useSWR(userId ? ['is-blog-editor', userId] : null, async () => {
    const { data, error } = await (createClient() as any).rpc('is_blog_editor')
    return !error && data === true
  }, { revalidateOnFocus: false })
  return data === true
}
