CREATE POLICY "Users can record their discount usage" ON public.discount_usage
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1
      FROM public.orders
      WHERE orders.id = order_id
        AND orders.wholesaler_id = auth.uid()
    )
  );

CREATE OR REPLACE FUNCTION public.increment_discount_usage(discount_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.discount_usage
    WHERE discount_code_id = discount_id
      AND user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'No discount usage exists for the current user';
  END IF;

  UPDATE public.discount_codes
  SET used_count = (
    SELECT COUNT(*)::INTEGER
    FROM public.discount_usage
    WHERE discount_code_id = discount_id
  )
  WHERE id = discount_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.increment_discount_usage(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.increment_discount_usage(uuid) TO authenticated;
