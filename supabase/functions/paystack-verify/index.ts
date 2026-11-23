import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const PAYSTACK_SECRET_KEY = Deno.env.get("PAYSTACK_SECRET_KEY");
    if (!PAYSTACK_SECRET_KEY) throw new Error("PAYSTACK_SECRET_KEY not configured");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { reference } = await req.json();
    if (!reference) throw new Error("reference required");

    // Verify with Paystack
    const verifyRes = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, {
      headers: { Authorization: `Bearer ${PAYSTACK_SECRET_KEY}` },
    });

    const verifyData = await verifyRes.json();

    if (!verifyRes.ok || !verifyData.status) {
      throw new Error(`Verification failed: ${verifyData.message}`);
    }

    const txData = verifyData.data;
    const orderId = txData.metadata?.order_id;
    if (!orderId) throw new Error("No order metadata on payment");

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("id, total_amount, currency, payment_reference, payment_status")
      .eq("id", orderId)
      .single();
    if (orderError || !order) throw new Error("Order not found");

    const expectedAmount = Math.round(Number(order.total_amount) * 100);
    const expectedCurrency = String(order.currency || "USD").toUpperCase();
    const providerCurrency = String(txData.currency || "").toUpperCase();
    if (Number(txData.amount) !== expectedAmount || providerCurrency !== expectedCurrency) {
      throw new Error("Payment amount or currency does not match the order");
    }
    if (order.payment_reference !== reference) {
      throw new Error("Payment reference does not match the order");
    }

    if (txData.status === "success") {
      // Update order if not already updated by webhook
      await supabase
        .from("orders")
        .update({ payment_status: "paid", status: "Confirmed" })
        .eq("id", orderId)
        .eq("payment_status", "pending");

      return new Response(
        JSON.stringify({
          verified: true,
          status: "success",
          order_id: orderId,
          amount: Number(order.total_amount),
          currency: expectedCurrency,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        verified: true,
        status: txData.status,
        order_id: orderId,
        amount: Number(order.total_amount),
        currency: expectedCurrency,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
