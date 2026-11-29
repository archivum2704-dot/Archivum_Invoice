-- ============================================================
-- Límite de correos enviados desde Archivum (facturas y pedidos por correo).
--
-- /api/documents/email manda el documento desde facturas@archivum.es a la
-- dirección que se escriba, con un mensaje libre. Sin límite, cualquiera que
-- se registre (la cuenta nace con 30 días de Pro) podía usarlo para mandar
-- miles de correos: spam o phishing con nuestro remitente, la reputación del
-- dominio por los suelos y el cupo de Resend agotado para todos.
--
-- La ruta cuenta aquí los envíos recientes y apunta cada uno. Solo la usa el
-- cliente de servicio: RLS activo y sin políticas.
--
-- Aplicar a mano: Supabase Dashboard → SQL Editor → pegar entero → Run.
-- Idempotente. Si no se aplica, la ruta sigue enviando sin límite (y lo avisa
-- en los logs).
-- ============================================================

CREATE TABLE IF NOT EXISTS public.email_send_log (id BIGSERIAL PRIMARY KEY, organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE, user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL, recipient TEXT NOT NULL, sent_at TIMESTAMPTZ NOT NULL DEFAULT now());

CREATE INDEX IF NOT EXISTS idx_email_send_log_org_time ON public.email_send_log (organization_id, sent_at DESC);

ALTER TABLE public.email_send_log ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.email_send_log FROM anon, authenticated;
