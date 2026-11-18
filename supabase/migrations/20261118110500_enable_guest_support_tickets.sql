ALTER TABLE public.support_tickets
  ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE public.support_tickets
  DROP CONSTRAINT IF EXISTS support_tickets_identity_check;

ALTER TABLE public.support_tickets
  ADD CONSTRAINT support_tickets_identity_check
  CHECK (
    user_id IS NOT NULL
    OR (guest_name IS NOT NULL AND guest_email IS NOT NULL AND guest_email <> '')
  );
