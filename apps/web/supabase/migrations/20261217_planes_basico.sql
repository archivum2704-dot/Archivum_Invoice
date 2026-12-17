-- Planes de la landing del cliente (17 de diciembre de 2026).
--
--   basico   →  7,99 €/mes · 1 usuario  ·   60 clientes/proveedores ·   250 documentos
--   starter  → 14,99 €/mes · 2 usuarios ·  240 clientes/proveedores ·   900 documentos
--   business → 19,99 €/mes · 2 usuarios ·  600 clientes/proveedores · 2.400 documentos
--   pro      → 24,99 €/mes · 2 usuarios · 1.200 clientes/proveedores · 5.400 documentos
--
-- Tres cambios respecto a 20260803_enforce_plan_limits.sql y 20261015_company_kind.sql:
--   1. Nuevo plan 'basico'.
--   2. «Registros activos»: el límite cuenta las fichas ACTIVAS de clientes y
--      proveedores (antes 20 clientes en todos los planes, sin contar
--      proveedores). También al reactivar una ficha desactivada.
--   3. Documentos como capacidad acumulada: se cuentan los documentos
--      guardados frente al máximo del plan más 250 por bono (antes, una bolsa
--      doc_quota_pool que se recargaba cada mes). Borrar un documento libera
--      su hueco. doc_quota_pool se queda, pero ya no bloquea nada.
--
-- Es la versión SQL de resolveEntitlements() en apps/web/lib/pricing.ts (y su
-- copia del móvil): las cifras tienen que coincidir.
--
-- Idempotente: se puede ejecutar varias veces. Pegar entero en el SQL Editor.

CREATE OR REPLACE FUNCTION public.org_plan_limits(org_id uuid)
RETURNS TABLE (max_users int, max_docs int, max_companies int)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan   text;
  v_status text;
  v_users  int;
  v_docs   int;
  v_comps  int;
BEGIN
  SELECT coalesce(subscription_plan, 'free'), coalesce(subscription_status, ''),
         coalesce(extra_users_quantity, 0), coalesce(extra_docs_quantity, 0),
         coalesce(extra_companies_quantity, 0)
    INTO v_plan, v_status, v_users, v_docs, v_comps
  FROM public.organizations WHERE id = org_id;

  -- An unknown plan name is treated as free, never as unlimited.
  IF v_plan NOT IN ('free', 'basico', 'starter', 'business', 'pro') THEN
    v_plan := 'free';
  END IF;

  IF NOT (v_plan <> 'free' AND v_status IN ('active', 'trialing')) THEN
    -- Mirrors PLANS.free, the allowance the app falls back to.
    RETURN QUERY SELECT 1, 250, 1;
    RETURN;
  END IF;

  RETURN QUERY SELECT
    CASE v_plan WHEN 'basico' THEN 1 ELSE 2 END + v_users,
    CASE v_plan
      WHEN 'basico'   THEN 250
      WHEN 'starter'  THEN 900
      WHEN 'business' THEN 2400
      WHEN 'pro'      THEN 5400
    END + v_docs * 250,          -- each bono is 250 documents
    CASE v_plan
      WHEN 'basico'   THEN 60
      WHEN 'starter'  THEN 240
      WHEN 'business' THEN 600
      WHEN 'pro'      THEN 1200
    END + v_comps;
END;
$$;

-- ── Clientes y proveedores activos ───────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.enforce_company_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_max int; v_count int;
BEGIN
  IF public.bypasses_plan_limits() THEN RETURN NEW; END IF;
  -- Only a row that is (or becomes) active takes a slot.
  IF coalesce(NEW.is_active, true) = false THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND coalesce(OLD.is_active, true) = true THEN RETURN NEW; END IF;

  SELECT max_companies INTO v_max FROM public.org_plan_limits(NEW.organization_id);
  SELECT count(*) INTO v_count FROM public.companies
  WHERE organization_id = NEW.organization_id
    AND coalesce(is_active, true)
    AND id <> NEW.id;

  IF v_count >= v_max THEN
    RAISE EXCEPTION 'Has alcanzado el límite de clientes y proveedores activos de tu plan (%)', v_max
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_company_limit ON public.companies;
CREATE TRIGGER enforce_company_limit
  BEFORE INSERT ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.enforce_company_limit();

DROP TRIGGER IF EXISTS enforce_company_limit_on_activate ON public.companies;
CREATE TRIGGER enforce_company_limit_on_activate
  BEFORE UPDATE OF is_active ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.enforce_company_limit();

-- Proveedores y clientes cuentan igual: cambiar el papel ya no consume nada.
DROP TRIGGER IF EXISTS enforce_company_limit_on_kind ON public.companies;

CREATE INDEX IF NOT EXISTS idx_companies_org_active ON public.companies (organization_id, is_active);

-- ── Documentos: capacidad acumulada ──────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.enforce_doc_quota()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_max int; v_count int;
BEGIN
  IF public.bypasses_plan_limits() THEN RETURN NEW; END IF;

  SELECT max_docs INTO v_max FROM public.org_plan_limits(NEW.organization_id);
  SELECT count(*) INTO v_count FROM public.documents WHERE organization_id = NEW.organization_id;

  IF v_count >= v_max THEN
    RAISE EXCEPTION 'Has alcanzado la capacidad de documentos de tu plan (%)', v_max
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_doc_quota ON public.documents;
CREATE TRIGGER enforce_doc_quota
  BEFORE INSERT ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.enforce_doc_quota();
