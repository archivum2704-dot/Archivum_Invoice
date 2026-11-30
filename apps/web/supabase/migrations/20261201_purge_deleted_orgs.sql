-- ============================================================================
-- Borrado automático de las organizaciones de cuentas eliminadas.
--
-- Al eliminar su cuenta el único miembro de una organización, /api/account/delete
-- la marca con is_active = false y deletion_scheduled_at = ahora + 15 días.
-- Hasta hoy nada la borraba al llegar la fecha (se hacía a mano). Esta función
-- lo hace; la llama cada día el cron /api/cron/mark-overdue (Vercel Hobby solo
-- admite dos crons).
--
-- Qué se borra: todo lo que tenga organization_id (Biblioteca, pedidos,
-- albaranes, clientes, productos, carpetas, certificado digital, registros de
-- correo…), salvo:
--   · Los registros fiscales, que hay que conservar por ley: facturas y sus
--     líneas, contadores de numeración y todo VERI*FACTU (cadena, eventos,
--     anulaciones).
--   · billing_events (pagos de la suscripción a Archivum) y la fila de la
--     organización, que es a la que pertenecen esas facturas. Se le pone
--     purged_at para no volver a procesarla.
--   · Cualquier fila a la que apunte una de esas tablas conservadas (p. ej. el
--     cliente de una factura emitida o la copia archivada de su PDF): se
--     detecta leyendo las claves foráneas, no a mano.
-- Los ficheros de Storage los borra el cron (el SQL no puede): todo lo de la
-- carpeta de la organización menos los PDF de facturas (`<org>/invoices/`).
--
-- Solo entra una organización si: is_active = false, deletion_scheduled_at ya
-- pasó, purged_at es NULL y no le queda ningún miembro. Las organizaciones con
-- una suscripción cancelada pero sin cuenta borrada NO entran.
--
-- p_dry_run = true cuenta sin borrar nada. Aplicar a mano: SQL Editor → pegar
-- entero → Run. Idempotente.
-- ============================================================================

ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS purged_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.purge_deleted_organizations(p_dry_run boolean DEFAULT true)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_keep   text[] := ARRAY['organizations', 'organization_members', 'profiles',
                           'billing_events', 'invoices', 'invoice_lines', 'invoice_counters',
                           'verifactu_chain_links', 'verifactu_events', 'verifactu_annulments'];
  -- Primero lo que depende de otros (documentos, pedidos), después clientes y productos.
  v_order  text[] := ARRAY['email_send_log', 'document_items', 'documents', 'quote_lines',
                           'quotes', 'folders'];
  v_last   text[] := ARRAY['companies', 'products'];
  v_org    record;
  v_tbl    text;
  v_tables text[];
  v_where  text;
  v_fk     record;
  v_n      bigint;
  v_trg    record;
  v_disabled text[] := '{}';
  v_counts jsonb;
  v_errors jsonb;
  v_kept   jsonb;
  v_result jsonb := '[]'::jsonb;
BEGIN
  -- Tablas a vaciar: las que tienen organization_id y no se conservan, en orden.
  SELECT array_agg(t ORDER BY
           CASE WHEN t = ANY (v_order) THEN array_position(v_order, t)
                WHEN t = ANY (v_last)  THEN 1000 + array_position(v_last, t)
                ELSE 500 END, t)
    INTO v_tables
  FROM (
    SELECT c.table_name::text AS t
    FROM information_schema.columns c
    JOIN information_schema.tables tb
      ON tb.table_schema = c.table_schema AND tb.table_name = c.table_name
    WHERE c.table_schema = 'public' AND c.column_name = 'organization_id'
      AND tb.table_type = 'BASE TABLE' AND c.table_name <> ALL (v_keep)
  ) s;

  FOR v_org IN
    SELECT o.id, o.name FROM public.organizations o
    WHERE o.is_active = false
      AND o.deletion_scheduled_at IS NOT NULL
      AND o.deletion_scheduled_at <= now()
      AND o.purged_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM public.organization_members m WHERE m.organization_id = o.id)
  LOOP
    v_counts := '{}'::jsonb;
    v_errors := '{}'::jsonb;
    v_kept   := '[]'::jsonb;

    -- Triggers de usuario (inalterabilidad, cuotas…) solo de las tablas que se
    -- vacían, y solo una vez. Los de claves foráneas son internos y siguen.
    IF NOT p_dry_run AND cardinality(v_disabled) = 0 THEN
      FOR v_trg IN
        SELECT c.relname AS tbl, t.tgname AS trg
        FROM pg_trigger t
        JOIN pg_class c ON c.oid = t.tgrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND NOT t.tgisinternal AND t.tgenabled <> 'D'
          AND c.relname = ANY (v_tables)
      LOOP
        EXECUTE format('ALTER TABLE public.%I DISABLE TRIGGER %I', v_trg.tbl, v_trg.trg);
        v_disabled := v_disabled || format('ALTER TABLE public.%I ENABLE TRIGGER %I', v_trg.tbl, v_trg.trg);
      END LOOP;
    END IF;

    FOREACH v_tbl IN ARRAY coalesce(v_tables, '{}') LOOP
      -- Excluir las filas a las que apunta una tabla conservada.
      v_where := 'x.organization_id = $1';
      FOR v_fk IN
        SELECT kc.relname AS kept_tbl, ka.attname AS kept_col, ta.attname AS ref_col
        FROM pg_constraint con
        JOIN pg_class tc ON tc.oid = con.confrelid
        JOIN pg_class kc ON kc.oid = con.conrelid
        JOIN pg_namespace n ON n.oid = tc.relnamespace
        JOIN pg_attribute ka ON ka.attrelid = con.conrelid AND ka.attnum = con.conkey[1]
        JOIN pg_attribute ta ON ta.attrelid = con.confrelid AND ta.attnum = con.confkey[1]
        WHERE con.contype = 'f' AND n.nspname = 'public'
          AND tc.relname = v_tbl AND kc.relname = ANY (v_keep)
          AND cardinality(con.conkey) = 1
      LOOP
        v_where := v_where || format(
          ' AND NOT EXISTS (SELECT 1 FROM public.%I k WHERE k.%I = x.%I)',
          v_fk.kept_tbl, v_fk.kept_col, v_fk.ref_col);
      END LOOP;

      BEGIN
        IF p_dry_run THEN
          EXECUTE format('SELECT count(*) FROM public.%I x WHERE %s', v_tbl, v_where)
            INTO v_n USING v_org.id;
        ELSE
          EXECUTE format('DELETE FROM public.%I x WHERE %s', v_tbl, v_where) USING v_org.id;
          GET DIAGNOSTICS v_n = ROW_COUNT;
        END IF;
        IF v_n > 0 THEN v_counts := v_counts || jsonb_build_object(v_tbl, v_n); END IF;
      EXCEPTION
        WHEN foreign_key_violation THEN
          -- La usa algo que se conserva (p. ej. la carpeta del PDF de una
          -- factura): se queda la tabla entera de esa organización.
          v_kept := v_kept || to_jsonb(v_tbl);
        WHEN OTHERS THEN
          -- Una tabla que no se deja vaciar no impide vaciar las demás.
          v_errors := v_errors || jsonb_build_object(v_tbl, SQLERRM);
      END;
    END LOOP;

    IF NOT p_dry_run THEN
      PERFORM set_config('archivum.internal_billing_write', 'on', true);
      UPDATE public.organizations SET purged_at = now() WHERE id = v_org.id;
      IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
                 AND table_name = 'organizations' AND column_name = 'document_count') THEN
        EXECUTE 'UPDATE public.organizations SET document_count = 0 WHERE id = $1' USING v_org.id;
      END IF;
      IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
                 AND table_name = 'organizations' AND column_name = 'storage_used_bytes') THEN
        EXECUTE 'UPDATE public.organizations SET storage_used_bytes = 0 WHERE id = $1' USING v_org.id;
      END IF;
      PERFORM set_config('archivum.internal_billing_write', 'off', true);
    END IF;

    v_result := v_result || jsonb_build_array(jsonb_build_object(
      'id', v_org.id, 'name', v_org.name, 'counts', v_counts, 'kept', v_kept, 'errors', v_errors));
  END LOOP;

  FOREACH v_tbl IN ARRAY v_disabled LOOP
    EXECUTE v_tbl;
  END LOOP;

  RETURN jsonb_build_object('dry_run', p_dry_run, 'organizations', v_result);
END;
$$;

REVOKE ALL ON FUNCTION public.purge_deleted_organizations(boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_deleted_organizations(boolean) TO service_role;
