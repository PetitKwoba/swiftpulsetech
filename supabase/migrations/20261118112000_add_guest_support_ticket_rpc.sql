CREATE OR REPLACE FUNCTION public.create_guest_support_ticket(
  _subject TEXT,
  _description TEXT,
  _category TEXT,
  _priority TEXT,
  _guest_name TEXT,
  _guest_email TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _ticket_id UUID;
BEGIN
  IF NULLIF(BTRIM(_subject), '') IS NULL
    OR NULLIF(BTRIM(_description), '') IS NULL
    OR NULLIF(BTRIM(_guest_name), '') IS NULL
    OR NULLIF(BTRIM(_guest_email), '') IS NULL THEN
    RAISE EXCEPTION 'Missing required guest support fields';
  END IF;

  INSERT INTO public.support_tickets (
    subject,
    description,
    category,
    priority,
    status,
    guest_name,
    guest_email
  )
  VALUES (
    BTRIM(_subject),
    BTRIM(_description),
    COALESCE(NULLIF(BTRIM(_category), ''), 'general'),
    COALESCE(NULLIF(BTRIM(_priority), ''), 'medium'),
    'open',
    BTRIM(_guest_name),
    LOWER(BTRIM(_guest_email))
  )
  RETURNING id INTO _ticket_id;

  RETURN _ticket_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_guest_support_ticket(text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_guest_support_ticket(text, text, text, text, text, text) TO anon, authenticated;
