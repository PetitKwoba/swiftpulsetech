-- Public RLS policies call this security-definer predicate while evaluating
-- storefront access. Revoking EXECUTE breaks otherwise-public policy branches.
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO anon, authenticated;
