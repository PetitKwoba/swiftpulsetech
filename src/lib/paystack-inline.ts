declare global {
  interface Window {
    PaystackPop?: new () => {
      resumeTransaction: (accessCode: string) => unknown;
    };
  }
}

const INLINE_SCRIPT_ID = "paystack-inline-script";
const INLINE_SCRIPT_URL = "https://js.paystack.co/v2/inline.js";

export function loadPaystackInline(): Promise<void> {
  if (window.PaystackPop) return Promise.resolve();

  const existing = document.getElementById(INLINE_SCRIPT_ID) as HTMLScriptElement | null;
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Paystack Inline could not be loaded.")), { once: true });
    });
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.id = INLINE_SCRIPT_ID;
    script.src = INLINE_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Paystack Inline could not be loaded."));
    document.body.appendChild(script);
  });
}

export async function openPaystackInline(accessCode: string) {
  await loadPaystackInline();
  if (!window.PaystackPop) throw new Error("Paystack Inline is unavailable.");
  const popup = new window.PaystackPop();
  return popup.resumeTransaction(accessCode);
}
