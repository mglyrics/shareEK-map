-- ShareEK - شريك العقاري
-- Migration 0011: Public Read Policy & Super-Admin-Only Write Guard for SEO Settings

-- 1. Allow public read of 'seo_settings' alongside safe public storefront keys
DROP POLICY IF EXISTS "site_settings_select_public_keys_or_admin" ON public.site_settings;
CREATE POLICY "site_settings_select_public_keys_or_admin"
  ON public.site_settings FOR SELECT
  TO anon, authenticated
  USING (
    key IN ('free_listing_days', 'listing_pricing', 'payment_channels', 'legal_pages', 'seo_settings')
    OR public.has_admin_role(auth.uid(), ARRAY['super_admin', 'admin']::public.admin_role_enum[])
  );

-- 2. Restrict direct writes on 'seo_settings' strictly to super_admin
DROP POLICY IF EXISTS "site_settings_manage_admin" ON public.site_settings;
CREATE POLICY "site_settings_manage_admin"
  ON public.site_settings FOR ALL
  TO authenticated
  USING (
    (
      key <> 'seo_settings'
      AND public.has_admin_role(auth.uid(), ARRAY['super_admin', 'admin']::public.admin_role_enum[])
    )
    OR public.has_admin_role(auth.uid(), ARRAY['super_admin']::public.admin_role_enum[])
  )
  WITH CHECK (
    (
      key <> 'seo_settings'
      AND public.has_admin_role(auth.uid(), ARRAY['super_admin', 'admin']::public.admin_role_enum[])
    )
    OR public.has_admin_role(auth.uid(), ARRAY['super_admin']::public.admin_role_enum[])
  );

-- 3. Update audited site setting RPC to enforce super_admin-only writes for 'seo_settings'
CREATE OR REPLACE FUNCTION public.update_site_setting_with_log(
  setting_key text,
  setting_value jsonb,
  setting_description text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  caller_id uuid := auth.uid();
  caller_role public.admin_role_enum;
  clean_key text := NULLIF(pg_catalog.btrim(setting_key), '');
BEGIN
  IF caller_id IS NULL OR NOT public.has_admin_role(
    caller_id,
    ARRAY['super_admin', 'admin']::public.admin_role_enum[]
  ) THEN
    RAISE EXCEPTION 'Unauthorized: Only administrators may update site settings';
  END IF;

  IF clean_key IS NULL THEN
    RAISE EXCEPTION 'Setting key is required';
  END IF;

  SELECT ar.role INTO caller_role
  FROM public.admin_roles ar
  JOIN public.profiles p ON p.id = ar.user_id
  WHERE ar.user_id = caller_id
    AND ar.is_active = true
    AND ar.role IN ('super_admin', 'admin')
    AND p.is_banned = false
    AND p.is_suspended = false;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unauthorized: Active administrator role not found';
  END IF;

  IF clean_key = 'seo_settings' AND caller_role <> 'super_admin' THEN
    RAISE EXCEPTION 'Unauthorized: Only super_admin may update SEO settings';
  END IF;

  INSERT INTO public.site_settings (key, value, description, updated_by)
  VALUES (clean_key, setting_value, setting_description, caller_id)
  ON CONFLICT (key) DO UPDATE SET
    value = EXCLUDED.value,
    description = COALESCE(EXCLUDED.description, public.site_settings.description),
    updated_by = caller_id;

  INSERT INTO public.admin_logs (
    actor_id,
    actor_role,
    action,
    target_table,
    target_id,
    metadata
  ) VALUES (
    caller_id,
    caller_role,
    'update_site_setting',
    'site_settings',
    NULL,
    pg_catalog.jsonb_build_object('key', clean_key)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.update_site_setting_with_log(text, jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_site_setting_with_log(text, jsonb, text) TO authenticated;

-- 4. Seed default SEO & Social Sharing settings without overwriting existing configuration
INSERT INTO public.site_settings (key, value, description)
VALUES (
  'seo_settings',
  '{
    "siteName": "ShareEK – شريك العقاري",
    "siteTagline": "منصة العقارات المصرية",
    "defaultTitle": "ShareEK – شريك العقاري | عقارات للبيع والإيجار في مصر",
    "defaultDescription": "منصة شريك العقاري — سوق العقارات المصري للبحث والإعلان عن الشقق والفيلات والأراضي والوحدات التجارية والإدارية في 27 محافظة والمدن الجديدة.",
    "defaultOgImageUrl": "https://www.share-ek.com/og-shareek.jpg",
    "canonicalOrigin": "https://www.share-ek.com",
    "primaryCountry": "EG",
    "primaryRegionLabel": "جمهورية مصر العربية",
    "allowPublicIndexing": true,
    "officialContactEnabled": true,
    "officialWhatsApp": "01100602788",
    "officialEmail": ""
  }'::jsonb,
  'SEO, canonical URL, Open Graph and social sharing metadata configuration'
)
ON CONFLICT (key) DO NOTHING;
