export interface CheckoutPricingInput {
  subtotalUsd: number;
  discountUsd: number;
  shippingUsd: number;
  exchangeRate: number;
  currency: string;
}

export interface CheckoutPricing {
  currency: string;
  exchangeRate: number;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  smallestUnitAmount: number;
}

export function roundMoney(amount: number) {
  return Math.round((Number(amount) + Number.EPSILON) * 100) / 100;
}

export function calculateCheckoutPricing({
  subtotalUsd,
  discountUsd,
  shippingUsd,
  exchangeRate,
  currency,
}: CheckoutPricingInput): CheckoutPricing {
  const rate = Number(exchangeRate);
  if (!Number.isFinite(rate) || rate <= 0) {
    throw new Error("A valid exchange rate is required.");
  }

  const baseSubtotal = Math.max(0, Number(subtotalUsd) || 0);
  const baseDiscount = Math.min(baseSubtotal, Math.max(0, Number(discountUsd) || 0));
  const baseShipping = Math.max(0, Number(shippingUsd) || 0);
  const subtotal = roundMoney(baseSubtotal * rate);
  const discount = roundMoney(baseDiscount * rate);
  const shipping = roundMoney(baseShipping * rate);
  const total = roundMoney(Math.max(0, subtotal - discount + shipping));

  return {
    currency,
    exchangeRate: rate,
    subtotal,
    discount,
    shipping,
    total,
    smallestUnitAmount: Math.round(total * 100),
  };
}

export function convertUsdItemPrice(priceUsd: number, exchangeRate: number) {
  return roundMoney((Number(priceUsd) || 0) * exchangeRate);
}
