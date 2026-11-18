CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _requested_role TEXT := NEW.raw_user_meta_data->>'role';
  _role app_role;
  _name TEXT;
  _ref_code TEXT;
  _referred_by UUID;
  _referred_by_text TEXT := NEW.raw_user_meta_data->>'referred_by_user_id';
BEGIN
  _role := CASE
    WHEN _requested_role = 'producer' THEN 'producer'::app_role
    WHEN _requested_role = 'referrer' THEN 'referrer'::app_role
    WHEN _requested_role = 'admin'
      AND COALESCE(NEW.raw_app_meta_data->>'admin_created', 'false') = 'true'
      THEN 'admin'::app_role
    ELSE 'wholesaler'::app_role
  END;

  _name := COALESCE(NEW.raw_user_meta_data->>'name', NEW.email);
  _ref_code := UPPER(LEFT(REGEXP_REPLACE(_name, '[^a-zA-Z0-9]', '', 'g'), 6))
    || FLOOR(RANDOM() * 1000)::INT::TEXT;

  IF _referred_by_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN
    _referred_by := _referred_by_text::UUID;
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = _referred_by AND id <> NEW.id) THEN
      _referred_by := NULL;
    END IF;
  END IF;

  INSERT INTO public.profiles (
    user_id,
    name,
    email,
    country,
    referral_code,
    referred_by_user_id,
    business_name,
    is_approved
  )
  VALUES (
    NEW.id,
    _name,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'country', ''),
    _ref_code,
    _referred_by,
    NEW.raw_user_meta_data->>'business_name',
    _role IN ('referrer', 'admin')
  );

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, _role);

  IF _role = 'producer' THEN
    INSERT INTO public.producer_profiles (user_id) VALUES (NEW.id);
  END IF;

  IF _referred_by IS NOT NULL THEN
    INSERT INTO public.referrals (referrer_user_id, referred_user_id)
    VALUES (_referred_by, NEW.id);
  END IF;

  RETURN NEW;
END;
$$;
