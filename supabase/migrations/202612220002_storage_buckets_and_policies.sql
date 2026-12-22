-- 1. Provision Storage buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'campaign-assets',
    'campaign-assets',
    true,
    10485760,
    ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
  ),
  (
    'registrations-photos',
    'registrations-photos',
    false,
    10485760,
    ARRAY['image/png', 'image/jpeg', 'image/webp']
  ),
  (
    'registrations-posters',
    'registrations-posters',
    false,
    15728640,
    ARRAY['image/png', 'image/jpeg', 'image/webp']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Storage RLS policies on storage.objects
CREATE POLICY "Public read campaign assets"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'campaign-assets');

CREATE POLICY "Admins insert campaign assets"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'campaign-assets' AND (SELECT public.is_active_admin()));

CREATE POLICY "Admins update campaign assets"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'campaign-assets' AND (SELECT public.is_active_admin()))
  WITH CHECK (bucket_id = 'campaign-assets' AND (SELECT public.is_active_admin()));

CREATE POLICY "Admins delete campaign assets"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'campaign-assets' AND (SELECT public.is_active_admin()));

CREATE POLICY "Admins select private photos"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'registrations-photos' AND (SELECT public.is_active_admin()));

CREATE POLICY "Admins insert private photos"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'registrations-photos' AND (SELECT public.is_active_admin()));

CREATE POLICY "Admins update private photos"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'registrations-photos' AND (SELECT public.is_active_admin()))
  WITH CHECK (bucket_id = 'registrations-photos' AND (SELECT public.is_active_admin()));

CREATE POLICY "Admins delete private photos"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'registrations-photos' AND (SELECT public.is_active_admin()));

CREATE POLICY "Admins select private posters"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'registrations-posters' AND (SELECT public.is_active_admin()));

CREATE POLICY "Admins insert private posters"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'registrations-posters' AND (SELECT public.is_active_admin()));

CREATE POLICY "Admins update private posters"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'registrations-posters' AND (SELECT public.is_active_admin()))
  WITH CHECK (bucket_id = 'registrations-posters' AND (SELECT public.is_active_admin()));

CREATE POLICY "Admins delete private posters"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'registrations-posters' AND (SELECT public.is_active_admin()));

-- 3. Admin dashboard statistics RPC (SECURITY INVOKER so RLS applies strictly)
CREATE OR REPLACE FUNCTION public.get_registration_stats()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH base AS (
    SELECT
      unit,
      position,
      (created_at AT TIME ZONE 'Asia/Kolkata')::date AS local_day
    FROM public.registrations
  ),
  pos_agg AS (
    SELECT position, count(*)::int AS cnt
    FROM base
    WHERE trim(position) <> ''
    GROUP BY position
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*)::int FROM base),
    'uniqueUnits', (SELECT count(DISTINCT trim(unit))::int FROM base WHERE trim(unit) <> ''),
    'todayCount', (
      SELECT count(*)::int
      FROM base
      WHERE local_day = (now() AT TIME ZONE 'Asia/Kolkata')::date
    ),
    'positionCounts', COALESCE(
      (SELECT jsonb_object_agg(position, cnt) FROM pos_agg),
      '{}'::jsonb
    ),
    'units', COALESCE(
      (SELECT jsonb_agg(u ORDER BY u) FROM (SELECT DISTINCT trim(unit) AS u FROM base WHERE trim(unit) <> '') s),
      '[]'::jsonb
    ),
    'positions', COALESCE(
      (SELECT jsonb_agg(p ORDER BY p) FROM (SELECT DISTINCT trim(position) AS p FROM base WHERE trim(position) <> '') s),
      '[]'::jsonb
    )
  );
$$;

REVOKE ALL ON FUNCTION public.get_registration_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_registration_stats() TO authenticated;
