import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { errorResponse, getCaller } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const role = getCaller(req)?.role;
  if (role !== "authenticated" && role !== "service_role") {
    return errorResponse("Authentication required", 401);
  }

  try {
    const { products } = await req.json();
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not configured");

    const prompt = `You are a B2B demand forecasting analyst. Analyze the following product sales data and provide demand forecasts.

Products data:
${JSON.stringify(products, null, 2)}

For each product, return a JSON forecast. Use the sales data to predict monthly demand, estimate days until stockout, and provide actionable recommendations.

Return ONLY a valid JSON object with this exact structure (no markdown, no explanation):
{
  "forecasts": [
    {
      "product_id": "...",
      "product_name": "...",
      "current_stock": number,
      "avg_monthly_sales": number,
      "predicted_demand": number,
      "confidence": "high" | "medium" | "low",
      "trend": "up" | "down" | "stable",
      "recommendation": "brief actionable recommendation",
      "reorder_point": number,
      "days_until_stockout": number or null
    }
  ]
}

Rules:
- If total_sold is 0, set predicted_demand to a conservative estimate, confidence to "low", trend to "stable"
- days_until_stockout = current_stock / (predicted_demand / 30), null if predicted_demand is 0
- reorder_point should be ~2 weeks of predicted demand
- Keep recommendations under 100 characters`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        }),
      },
    );

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited. Please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errorText = await response.text();
      console.error("Gemini API error:", response.status, errorText);
      throw new Error(`Gemini API error: ${response.status}`);
    }

    const aiData = await response.json();
    const content = aiData.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text || "")
      .join("");
    if (content) {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return new Response(JSON.stringify(parsed), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    throw new Error("Could not parse AI response");
  } catch (e) {
    console.error("Forecast error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
