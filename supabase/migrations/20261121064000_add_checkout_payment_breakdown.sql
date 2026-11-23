ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS base_currency TEXT NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS subtotal_amount NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS shipping_amount NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS shipping_option TEXT,
  ADD COLUMN IF NOT EXISTS shipping_zone TEXT,
  ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC NOT NULL DEFAULT 1;

ALTER TABLE public.orders
  ALTER COLUMN currency SET DEFAULT 'USD';

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS base_unit_price NUMERIC,
  ADD COLUMN IF NOT EXISTS base_subtotal NUMERIC;

UPDATE public.orders
SET
  base_currency = 'USD',
  subtotal_amount = CASE
    WHEN subtotal_amount = 0 THEN GREATEST(total_amount - COALESCE(shipping_amount, 0) + COALESCE(discount_amount, 0), 0)
    ELSE subtotal_amount
  END,
  shipping_amount = GREATEST(shipping_amount, 0),
  exchange_rate = CASE WHEN exchange_rate > 0 THEN exchange_rate ELSE 1 END;

ALTER TABLE public.order_items
  ADD CONSTRAINT order_items_base_unit_price_nonnegative
  CHECK (base_unit_price IS NULL OR base_unit_price >= 0),
  ADD CONSTRAINT order_items_base_subtotal_nonnegative
  CHECK (base_subtotal IS NULL OR base_subtotal >= 0);

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_payment_breakdown_check;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_payment_breakdown_check
  CHECK (
    subtotal_amount >= 0
    AND COALESCE(discount_amount, 0) >= 0
    AND shipping_amount >= 0
    AND exchange_rate > 0
    AND total_amount >= 0
  );

COMMENT ON COLUMN public.orders.subtotal_amount IS 'Merchandise subtotal in orders.currency, before discount and shipping';
COMMENT ON COLUMN public.orders.shipping_amount IS 'Selected shipping charge in orders.currency';
COMMENT ON COLUMN public.orders.total_amount IS 'Final charged amount in orders.currency';
COMMENT ON COLUMN public.orders.exchange_rate IS 'orders.currency units per one base_currency unit';
COMMENT ON COLUMN public.order_items.base_unit_price IS 'Unit price in USD at order creation';
COMMENT ON COLUMN public.order_items.base_subtotal IS 'Item subtotal in USD at order creation';
