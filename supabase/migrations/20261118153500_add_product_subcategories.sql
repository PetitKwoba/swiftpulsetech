ALTER TABLE public.product_categories
  ADD COLUMN IF NOT EXISTS parent_id UUID REFERENCES public.product_categories(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS product_categories_parent_idx
  ON public.product_categories(parent_id, sort_order);

INSERT INTO public.product_categories (name, parent_id, icon, sort_order)
SELECT child.name, parent.id, child.icon, child.sort_order
FROM (VALUES
  ('Electronics', 'Televisions', 'Smartphone', 10),
  ('Electronics', 'Home Audio Systems', 'Smartphone', 20),
  ('Electronics', 'Cameras & Photography', 'Smartphone', 30),
  ('Electronics', 'Accessories', 'Smartphone', 40),
  ('Home & Living', 'Furniture', 'House', 10),
  ('Home & Living', 'Kitchen & Dining', 'House', 20),
  ('Home & Living', 'Lighting', 'House', 30),
  ('Agriculture', 'Grains & Cereals', 'ShoppingBag', 10),
  ('Agriculture', 'Fresh Produce', 'ShoppingBag', 20),
  ('Agriculture', 'Coffee & Tea', 'ShoppingBag', 30),
  ('Apparel', 'Clothing', 'Shirt', 10),
  ('Apparel', 'Footwear', 'Shirt', 20),
  ('Apparel', 'Bags & Accessories', 'Shirt', 30),
  ('Beauty', 'Skin Care', 'Sparkles', 10),
  ('Beauty', 'Hair Care', 'Sparkles', 20),
  ('Beauty', 'Fragrances', 'Sparkles', 30),
  ('Textiles', 'Fabric', 'Shirt', 10),
  ('Textiles', 'Home Textiles', 'Shirt', 20),
  ('Textiles', 'Industrial Textiles', 'Shirt', 30)
) AS child(parent_name, name, icon, sort_order)
JOIN public.product_categories parent
  ON parent.name = child.parent_name
 AND parent.parent_id IS NULL
ON CONFLICT (name) DO NOTHING;
