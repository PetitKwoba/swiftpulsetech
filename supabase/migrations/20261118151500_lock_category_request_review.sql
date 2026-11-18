DROP POLICY IF EXISTS "Producers can create and view category requests"
  ON public.category_requests;

CREATE POLICY "Producers can view their category requests"
  ON public.category_requests FOR SELECT
  USING (
    auth.uid() = producer_id
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Producers can create category requests"
  ON public.category_requests FOR INSERT
  WITH CHECK (auth.uid() = producer_id);

DROP POLICY IF EXISTS "Admins can review category requests"
  ON public.category_requests;

CREATE POLICY "Admins can review category requests"
  ON public.category_requests FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
