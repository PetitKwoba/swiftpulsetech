-- Guest checkout inserts evaluate the table's existing SELECT/RLS expressions.
-- These read-only SECURITY DEFINER predicates must remain executable by anon.
GRANT EXECUTE ON FUNCTION public.is_producer_for_order(uuid, uuid) TO anon;
GRANT EXECUTE ON FUNCTION public.is_wholesaler_for_order(uuid, uuid) TO anon;
GRANT EXECUTE ON FUNCTION public.validate_stock_availability(jsonb) TO anon;
