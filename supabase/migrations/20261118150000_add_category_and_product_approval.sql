CREATE TABLE public.product_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  icon TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view active product categories"
  ON public.product_categories FOR SELECT
  USING (is_active = TRUE OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can manage product categories"
  ON public.product_categories FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.product_categories (name, icon, sort_order) VALUES
  ('Apparel', 'Shirt', 10),
  ('Electronics', 'Smartphone', 20),
  ('Home & Living', 'House', 30),
  ('Beauty', 'Sparkles', 40),
  ('Agriculture', 'ShoppingBag', 50),
  ('Computers & Office', 'Laptop', 60),
  ('Furniture', 'Sofa', 70),
  ('Textiles', 'Shirt', 80),
  ('Sports', 'Dumbbell', 90),
  ('Kids & Baby', 'Baby', 100),
  ('Accessories', 'Watch', 110),
  ('Automotive', 'Car', 120)
ON CONFLICT (name) DO NOTHING;

CREATE TABLE public.category_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  producer_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.category_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Producers can create and view category requests"
  ON public.category_requests FOR ALL
  USING (
    auth.uid() = producer_id
    OR public.has_role(auth.uid(), 'admin')
  )
  WITH CHECK (auth.uid() = producer_id);

CREATE POLICY "Admins can review category requests"
  ON public.category_requests FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'approved'
    CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

ALTER TABLE public.products
  ALTER COLUMN approval_status SET DEFAULT 'pending';

DROP POLICY IF EXISTS "Active products are viewable by everyone" ON public.products;
CREATE POLICY "Approved active products are viewable by everyone"
  ON public.products FOR SELECT
  USING (
    (is_active = TRUE AND approval_status = 'approved')
    OR auth.uid() = producer_id
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE INDEX IF NOT EXISTS products_approval_idx
  ON public.products(approval_status, is_active, created_at DESC);

CREATE TRIGGER update_product_categories_updated_at
  BEFORE UPDATE ON public.product_categories
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
