-- Dar (o quitar) acceso al editor del blog a una cuenta de Archivum.
--
-- La cuenta tiene que existir: la persona se registra antes en archivum.es.
-- Pegar ENTERO en una pestaña nueva del SQL Editor de Supabase y pulsar Run.
-- Para quitar el acceso, pon v_quitar := true.

DO $$
DECLARE
  v_email  text    := 'correo@ejemplo.com';   -- ← la cuenta del editor
  v_quitar boolean := false;
  v_user   uuid;
BEGIN
  SELECT id INTO v_user FROM auth.users WHERE lower(email) = lower(trim(v_email));
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'No hay ninguna cuenta con el correo %. Tiene que registrarse antes en archivum.es.', v_email;
  END IF;

  IF v_quitar THEN
    DELETE FROM public.blog_editors WHERE user_id = v_user;
    RAISE NOTICE '% ya no puede editar el blog.', v_email;
  ELSE
    INSERT INTO public.blog_editors (user_id) VALUES (v_user) ON CONFLICT DO NOTHING;
    RAISE NOTICE '% ya puede editar el blog en archivum.es/blog-admin.', v_email;
  END IF;
END $$;
