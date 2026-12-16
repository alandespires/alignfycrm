CREATE TABLE public.lead_webhook_endpoints (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  rotated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.lead_webhook_endpoints TO authenticated;
GRANT ALL ON public.lead_webhook_endpoints TO service_role;
ALTER TABLE public.lead_webhook_endpoints ENABLE ROW LEVEL SECURITY;
CREATE POLICY "lead_webhook_endpoints_admin_select" ON public.lead_webhook_endpoints
  FOR SELECT TO authenticated
  USING (public.is_tenant_admin(tenant_id, (select auth.uid())));

CREATE TABLE public.lead_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  received_at timestamptz NOT NULL DEFAULT now(),
  status_code integer NOT NULL,
  action text NOT NULL,
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  lead_nome text,
  erro text
);
CREATE INDEX idx_lead_webhook_events_tenant ON public.lead_webhook_events (tenant_id, received_at DESC);
CREATE INDEX idx_lead_webhook_events_lead ON public.lead_webhook_events (lead_id);
GRANT SELECT ON public.lead_webhook_events TO authenticated;
GRANT ALL ON public.lead_webhook_events TO service_role;
ALTER TABLE public.lead_webhook_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "lead_webhook_events_admin_select" ON public.lead_webhook_events
  FOR SELECT TO authenticated
  USING (public.is_tenant_admin(tenant_id, (select auth.uid())));

CREATE OR REPLACE FUNCTION public.rotate_lead_webhook_token(_tenant_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_token text;
BEGIN
  IF v_user IS NULL OR NOT public.is_tenant_admin(_tenant_id, v_user) THEN
    RAISE EXCEPTION 'Somente o administrador da conta pode gerar a chave do webhook' USING ERRCODE = '42501';
  END IF;
  v_token := 'whk_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  INSERT INTO public.lead_webhook_endpoints (tenant_id, token, created_by)
  VALUES (_tenant_id, v_token, v_user)
  ON CONFLICT (tenant_id) DO UPDATE
    SET token = EXCLUDED.token, created_by = EXCLUDED.created_by, rotated_at = now();
  RETURN v_token;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.rotate_lead_webhook_token(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.rotate_lead_webhook_token(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.webhook_phone_key(_value text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN d IS NULL OR length(d) < 10 THEN NULL
    WHEN length(d) > 11 AND d LIKE '55%' THEN substr(d, 3)
    ELSE d
  END
  FROM (SELECT regexp_replace(coalesce(_value, ''), '\D', '', 'g') AS d) s;
$$;

CREATE OR REPLACE FUNCTION public.ingest_lead_webhook(_tenant_id uuid, _user_id uuid, _lead jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text := nullif(lower(trim(_lead->>'email')), '');
  v_phone text := nullif(trim(_lead->>'whatsapp'), '');
  v_phone_key text := public.webhook_phone_key(_lead->>'whatsapp');
  v_obs text := nullif(trim(_lead->>'observacoes'), '');
  v_tags text[];
  v_existing public.leads%ROWTYPE;
  v_id uuid;
  v_nome text;
  v_status text;
  v_action text;
BEGIN
  IF _lead ? 'tags' AND jsonb_typeof(_lead->'tags') = 'array' THEN
    SELECT array_agg(t) INTO v_tags FROM jsonb_array_elements_text(_lead->'tags') t;
  END IF;

  SELECT * INTO v_existing
  FROM public.leads l
  WHERE l.tenant_id = _tenant_id
    AND (
      (v_email IS NOT NULL AND lower(trim(l.email)) = v_email)
      OR (v_phone_key IS NOT NULL AND public.webhook_phone_key(l.whatsapp) = v_phone_key)
    )
  ORDER BY l.created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF FOUND THEN
    UPDATE public.leads SET
      email = coalesce(nullif(trim(email), ''), v_email),
      whatsapp = coalesce(nullif(trim(whatsapp), ''), v_phone),
      empresa = coalesce(nullif(trim(empresa), ''), nullif(trim(_lead->>'empresa'), '')),
      cidade = coalesce(nullif(trim(cidade), ''), nullif(trim(_lead->>'cidade'), '')),
      nicho = coalesce(nullif(trim(nicho), ''), nullif(trim(_lead->>'nicho'), '')),
      interesse = coalesce(nullif(trim(interesse), ''), nullif(trim(_lead->>'interesse'), '')),
      valor_estimado = coalesce(valor_estimado, (_lead->>'valor_estimado')::numeric)
    WHERE id = v_existing.id;
    v_id := v_existing.id;
    v_nome := v_existing.nome;
    v_status := v_existing.status::text;
    v_action := 'updated';
    INSERT INTO public.activities (tenant_id, user_id, lead_id, tipo, descricao, metadata)
    VALUES (_tenant_id, _user_id, v_id, 'nota'::activity_type,
      'Novo envio recebido pelo webhook' || coalesce(E'\n' || v_obs, ''),
      jsonb_build_object('source', 'webhook', 'action', 'updated'));
  ELSE
    INSERT INTO public.leads (tenant_id, created_by, nome, email, whatsapp, empresa, cidade, nicho, interesse, origem, observacoes, valor_estimado, tags)
    VALUES (
      _tenant_id, _user_id, _lead->>'nome', v_email, v_phone,
      nullif(trim(_lead->>'empresa'), ''), nullif(trim(_lead->>'cidade'), ''),
      nullif(trim(_lead->>'nicho'), ''), nullif(trim(_lead->>'interesse'), ''),
      coalesce(nullif(trim(_lead->>'origem'), ''), 'Webhook'),
      v_obs, (_lead->>'valor_estimado')::numeric, v_tags
    )
    RETURNING id, nome, status::text INTO v_id, v_nome, v_status;
    v_action := 'created';
    INSERT INTO public.activities (tenant_id, user_id, lead_id, tipo, descricao, metadata)
    VALUES (_tenant_id, _user_id, v_id, 'nota'::activity_type,
      'Lead recebido pelo webhook',
      jsonb_build_object('source', 'webhook', 'action', 'created'));
  END IF;

  INSERT INTO public.lead_webhook_events (tenant_id, status_code, action, lead_id, lead_nome)
  VALUES (_tenant_id, CASE WHEN v_action = 'created' THEN 201 ELSE 200 END, v_action, v_id, v_nome);

  RETURN jsonb_build_object('lead_id', v_id, 'action', v_action, 'stage', v_status);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.ingest_lead_webhook(uuid, uuid, jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ingest_lead_webhook(uuid, uuid, jsonb) TO service_role;