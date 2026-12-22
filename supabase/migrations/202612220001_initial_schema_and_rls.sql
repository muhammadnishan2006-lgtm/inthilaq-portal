-- 1. Helper trigger for updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 2. Admin allowlist linked 1:1 with auth.users
CREATE TABLE public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  display_name text NOT NULL DEFAULT 'Campaign Admin',
  role text NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'super_admin')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_admin_users_updated_at
  BEFORE UPDATE ON public.admin_users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view own admin record"
  ON public.admin_users
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- 3. RLS helper (SECURITY INVOKER; safe because admin_users allows self-SELECT)
CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users a
    WHERE a.user_id = (SELECT auth.uid())
      AND a.is_active = true
  );
$$;

-- 4. Site settings (campaign_info & poster_config)
CREATE TABLE public.site_settings (
  key text PRIMARY KEY CHECK (key IN ('campaign_info', 'poster_config')),
  value jsonb NOT NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read campaign settings"
  ON public.site_settings
  FOR SELECT
  TO anon, authenticated
  USING (key IN ('campaign_info', 'poster_config'));

CREATE POLICY "Admins can insert campaign settings"
  ON public.site_settings
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.is_active_admin()));

CREATE POLICY "Admins can update campaign settings"
  ON public.site_settings
  FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_active_admin()))
  WITH CHECK ((SELECT public.is_active_admin()));

-- 5. Dynamic registration form questions
CREATE TABLE public.questions (
  id text PRIMARY KEY DEFAULT ('q_' || replace(gen_random_uuid()::text, '-', '')),
  field_key text NOT NULL UNIQUE,
  label text NOT NULL CHECK (char_length(trim(label)) > 0),
  type text NOT NULL CHECK (type IN ('text', 'tel', 'email', 'number', 'textarea', 'select', 'radio', 'photo')),
  placeholder text NOT NULL DEFAULT '',
  help_text text NOT NULL DEFAULT '',
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  allow_other boolean NOT NULL DEFAULT false,
  required boolean NOT NULL DEFAULT true,
  active boolean NOT NULL DEFAULT true,
  is_core boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_questions_active_sort ON public.questions (active, sort_order, created_at);

CREATE OR REPLACE FUNCTION public.enforce_core_question_invariants()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.is_core THEN
      RAISE EXCEPTION 'Core campaign questions cannot be deleted.' USING ERRCODE = 'check_violation';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.is_core THEN
    NEW.is_core := OLD.is_core;
    NEW.field_key := OLD.field_key;
    IF OLD.field_key IN ('name', 'photo') THEN
      NEW.required := true;
      NEW.active := true;
    END IF;
    IF OLD.field_key = 'photo' THEN
      NEW.type := 'photo';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_questions_updated_at
  BEFORE UPDATE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_questions_core_invariants
  BEFORE UPDATE OR DELETE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_core_question_invariants();

ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read active questions"
  ON public.questions
  FOR SELECT
  TO anon
  USING (active = true);

CREATE POLICY "Admins and authenticated read questions"
  ON public.questions
  FOR SELECT
  TO authenticated
  USING (active = true OR (SELECT public.is_active_admin()));

CREATE POLICY "Admins can insert custom questions"
  ON public.questions
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.is_active_admin()) AND is_core = false);

CREATE POLICY "Admins can update questions"
  ON public.questions
  FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_active_admin()))
  WITH CHECK ((SELECT public.is_active_admin()));

CREATE POLICY "Admins can delete non-core questions"
  ON public.questions
  FOR DELETE
  TO authenticated
  USING ((SELECT public.is_active_admin()) AND is_core = false);

-- 6. Registrations sequence & main table
CREATE SEQUENCE public.registration_code_seq START WITH 1 INCREMENT BY 1;

CREATE TABLE public.registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reg_code text NOT NULL UNIQUE DEFAULT ('INTH-' || lpad(nextval('public.registration_code_seq')::text, 4, '0')),
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  unit text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  position text NOT NULL DEFAULT '',
  custom_answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  photo_path text NOT NULL,
  poster_path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_registrations_created_at_desc ON public.registrations (created_at DESC);
CREATE INDEX idx_registrations_unit ON public.registrations (unit);
CREATE INDEX idx_registrations_position ON public.registrations (position);
CREATE INDEX idx_registrations_custom_answers_gin ON public.registrations USING gin (custom_answers);

CREATE TRIGGER trg_registrations_updated_at
  BEFORE UPDATE ON public.registrations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;

-- Public (anon) has ZERO access to registrations; writes happen only via submit-registration Edge Function
CREATE POLICY "Admins can read registrations"
  ON public.registrations
  FOR SELECT
  TO authenticated
  USING ((SELECT public.is_active_admin()));

CREATE POLICY "Admins can update registrations"
  ON public.registrations
  FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_active_admin()))
  WITH CHECK ((SELECT public.is_active_admin()));

CREATE POLICY "Admins can delete registrations"
  ON public.registrations
  FOR DELETE
  TO authenticated
  USING ((SELECT public.is_active_admin()));

-- 7. Normalized relational answers table (FKs to registrations & questions)
CREATE TABLE public.registration_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id uuid NOT NULL REFERENCES public.registrations(id) ON DELETE CASCADE,
  question_id text REFERENCES public.questions(id) ON DELETE SET NULL,
  field_key text NOT NULL,
  answer_text text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (registration_id, field_key)
);

CREATE INDEX idx_reg_answers_registration_id ON public.registration_answers (registration_id);
CREATE INDEX idx_reg_answers_question_id ON public.registration_answers (question_id);

CREATE TRIGGER trg_reg_answers_updated_at
  BEFORE UPDATE ON public.registration_answers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.registration_answers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read registration answers"
  ON public.registration_answers
  FOR SELECT
  TO authenticated
  USING ((SELECT public.is_active_admin()));

CREATE POLICY "Admins can update registration answers"
  ON public.registration_answers
  FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_active_admin()))
  WITH CHECK ((SELECT public.is_active_admin()));

CREATE POLICY "Admins can delete registration answers"
  ON public.registration_answers
  FOR DELETE
  TO authenticated
  USING ((SELECT public.is_active_admin()));

-- 8. Explicit table privileges for PostgREST Data API
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.site_settings, public.questions TO anon;
GRANT SELECT, INSERT, UPDATE ON public.site_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.questions TO authenticated;
GRANT SELECT ON public.admin_users TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.registrations, public.registration_answers TO authenticated;

-- 9. Seed default settings and 5 core questions
INSERT INTO public.site_settings (key, value)
VALUES
  (
    'campaign_info',
    '{
      "campaignName": "Inthilaq",
      "committeeName": "MSF Omassery Panchayath Committee",
      "subtitle": "Official Office Bearers Campaign & Instant Poster Portal",
      "headerImageUrl": "/defaults/header-default.svg",
      "headerImagePath": null,
      "showHeaderTextOverlay": false
    }'::jsonb
  ),
  (
    'poster_config',
    '{
      "templateImageUrl": "/defaults/poster-template-default.svg",
      "templateImagePath": null,
      "canvasWidth": 1080,
      "canvasHeight": 1350,
      "photo": {
        "xPct": 50,
        "yPct": 37.78,
        "widthPct": 38.5,
        "heightPct": 30.8,
        "shape": "circle",
        "borderColor": "#84CC16",
        "borderWidth": 8
      },
      "nameText": {
        "enabled": true,
        "xPct": 50,
        "yPct": 62.2,
        "maxWidthPct": 76,
        "fontSize": 52,
        "fontWeight": "800",
        "color": "#053B2C",
        "align": "center",
        "uppercase": true
      },
      "roleText": {
        "enabled": true,
        "xPct": 50,
        "yPct": 68.5,
        "maxWidthPct": 74,
        "fontSize": 28,
        "fontWeight": "700",
        "color": "#15803D",
        "align": "center",
        "showPosition": true,
        "showUnit": true,
        "separator": "  •  "
      }
    }'::jsonb
  )
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.questions (
  id, field_key, label, type, placeholder, help_text,
  options, allow_other, required, active, is_core, sort_order
)
VALUES
  (
    'q_core_name', 'name', 'Full Name', 'text',
    'Enter your name as it should appear on the poster',
    'Printed prominently on your campaign poster.',
    '[]'::jsonb, false, true, true, true, 1
  ),
  (
    'q_core_unit', 'unit', 'MSF Unit / Campus', 'text',
    'e.g., Omassery Town Unit or GHSS Koduvally',
    'Mention your MSF Omassery Panchayath ward, unit, or campus.',
    '[]'::jsonb, false, true, true, true, 2
  ),
  (
    'q_core_phone', 'phone', 'WhatsApp / Mobile Number', 'tel',
    '10-digit mobile number',
    'For Panchayath Committee coordination only (never displayed publicly).',
    '[]'::jsonb, false, true, true, true, 3
  ),
  (
    'q_core_position', 'position', 'Office Bearer Position', 'select',
    'Select your position',
    'Choose your committee role or select Other to specify.',
    '["President","General Secretary","Treasurer","Vice President","Joint Secretary"]'::jsonb,
    true, true, true, true, 4
  ),
  (
    'q_core_photo', 'photo', 'Portrait Photograph', 'photo',
    'Upload a clear front-facing portrait',
    'Interactive cropper opens automatically so you can align your photo inside the poster ring.',
    '[]'::jsonb, false, true, true, true, 5
  )
ON CONFLICT (id) DO NOTHING;
