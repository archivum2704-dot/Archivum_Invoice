-- ============================================================
-- Blog público de Archivum (archivum.es/blog).
--
-- Lo escribe una persona de marketing (Christian) para dar contenido a los
-- buscadores y a las IA que citan fuentes. No es parte del producto: no
-- pertenece a ninguna organización y lo leen visitantes sin cuenta.
--
--   blog_editors   quién puede escribir (además de los super_admin).
--                  Tabla aparte y no una columna en profiles, porque cada
--                  usuario puede editar su propio perfil y se daría permiso
--                  a sí mismo.
--   blog_posts     los artículos, en Markdown. Visitantes: solo los
--                  publicados con fecha ya pasada. Editores: todos.
--   bucket «blog»  imágenes públicas de los artículos (portadas y figuras).
--
-- Dar acceso a un editor: apps/web/scripts/blog/dar-editor.sql.
--
-- Aplicar a mano: Supabase Dashboard → SQL Editor → pegar entero → Run.
-- Idempotente.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.blog_editors (
  user_id    UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.blog_editors ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_blog_editor()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_platform_admin()
      OR EXISTS (SELECT 1 FROM public.blog_editors WHERE user_id = auth.uid());
$$;

DROP POLICY IF EXISTS blog_editors_select_own ON public.blog_editors;
CREATE POLICY blog_editors_select_own ON public.blog_editors
  FOR SELECT USING (user_id = auth.uid() OR public.is_platform_admin());
-- Altas y bajas: solo desde el SQL Editor (dar-editor.sql) o un super_admin.
DROP POLICY IF EXISTS blog_editors_admin_write ON public.blog_editors;
CREATE POLICY blog_editors_admin_write ON public.blog_editors
  FOR ALL USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());

CREATE TABLE IF NOT EXISTS public.blog_posts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            TEXT NOT NULL UNIQUE
                    CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 120),
  title           TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  excerpt         TEXT CHECK (excerpt IS NULL OR length(excerpt) <= 400),
  content         TEXT NOT NULL DEFAULT '',
  cover_url       TEXT,
  cover_alt       TEXT,
  tags            TEXT[] NOT NULL DEFAULT '{}',
  author_name     TEXT,
  status          TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  published_at    TIMESTAMPTZ,
  seo_title       TEXT CHECK (seo_title IS NULL OR length(seo_title) <= 120),
  seo_description TEXT CHECK (seo_description IS NULL OR length(seo_description) <= 300),
  created_by      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_blog_posts_published
  ON public.blog_posts (published_at DESC) WHERE status = 'published';
ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;

-- Al publicar sin fecha, la de ahora; updated_at siempre al día.
CREATE OR REPLACE FUNCTION public.blog_posts_touch()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  IF NEW.status = 'published' AND NEW.published_at IS NULL THEN
    NEW.published_at := now();
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_blog_posts_touch ON public.blog_posts;
CREATE TRIGGER trg_blog_posts_touch
  BEFORE INSERT OR UPDATE ON public.blog_posts
  FOR EACH ROW EXECUTE FUNCTION public.blog_posts_touch();

DROP POLICY IF EXISTS blog_posts_public_read ON public.blog_posts;
CREATE POLICY blog_posts_public_read ON public.blog_posts
  FOR SELECT USING (
    (status = 'published' AND published_at <= now()) OR public.is_blog_editor()
  );
DROP POLICY IF EXISTS blog_posts_editor_insert ON public.blog_posts;
CREATE POLICY blog_posts_editor_insert ON public.blog_posts
  FOR INSERT WITH CHECK (public.is_blog_editor());
DROP POLICY IF EXISTS blog_posts_editor_update ON public.blog_posts;
CREATE POLICY blog_posts_editor_update ON public.blog_posts
  FOR UPDATE USING (public.is_blog_editor()) WITH CHECK (public.is_blog_editor());
DROP POLICY IF EXISTS blog_posts_editor_delete ON public.blog_posts;
CREATE POLICY blog_posts_editor_delete ON public.blog_posts
  FOR DELETE USING (public.is_blog_editor());

GRANT SELECT ON public.blog_posts TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.blog_posts TO authenticated;
GRANT SELECT ON public.blog_editors TO authenticated;

-- ── Imágenes ─────────────────────────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('blog', 'blog', true, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE
  SET public = true,
      file_size_limit = 5242880,
      allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp'];

DROP POLICY IF EXISTS blog_images_editor_insert ON storage.objects;
CREATE POLICY blog_images_editor_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'blog' AND public.is_blog_editor());
DROP POLICY IF EXISTS blog_images_editor_update ON storage.objects;
CREATE POLICY blog_images_editor_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'blog' AND public.is_blog_editor());
DROP POLICY IF EXISTS blog_images_editor_delete ON storage.objects;
CREATE POLICY blog_images_editor_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'blog' AND public.is_blog_editor());
