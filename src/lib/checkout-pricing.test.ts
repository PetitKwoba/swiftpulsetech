import { describe, expect, it } from "vitest";
import { calculateCheckoutPricing } from "./checkout-pricing";

describe("calculateCheckoutPricing", () => {
  it("charges selected shipping in USD", () => {
    expect(calculateCheckoutPricing({
      subtotalUsd: 100,
      discountUsd: 10,
      shippingUsd: 15.5,
      exchangeRate: 1,
      currency: "USD",
    })).toMatchObject({
      subtotal: 100,
      discount: 10,
      shipping: 15.5,
      total: 105.5,
      smallestUnitAmount: 10550,
      currency: "USD",
    });
  });

  it("converts the complete checkout once into KES", () => {
    expect(calculateCheckoutPricing({
      subtotalUsd: 100,
      discountUsd: 10,
      shippingUsd: 15.5,
      exchangeRate: 153,
      currency: "KES",
    })).toMatchObject({
      subtotal: 15300,
      discount: 1530,
      shipping: 2371.5,
      total: 16141.5,
      smallestUnitAmount: 1614150,
      currency: "KES",
    });
  });

  it("caps the discount at the merchandise subtotal", () => {
    const result = calculateCheckoutPricing({
      subtotalUsd: 50,
      discountUsd: 100,
      shippingUsd: 10,
      exchangeRate: 1,
      currency: "USD",
    });
    expect(result.discount).toBe(50);
    expect(result.total).toBe(10);
  });

  it("rejects invalid exchange rates", () => {
    expect(() => calculateCheckoutPricing({
      subtotalUsd: 50,
      discountUsd: 0,
      shippingUsd: 10,
      exchangeRate: 0,
      currency: "KES",
    })).toThrow("valid exchange rate");
  });
});
