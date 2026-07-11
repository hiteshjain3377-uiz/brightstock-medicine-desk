// Extract menu items from a photo of a restaurant menu using Lovable AI Gateway.
// Input : { imageDataUrl: "data:image/...;base64,..." }
// Output: { categories: [{ name, items: [{ name, description, price, is_vegetarian }]}], totalItems }
//
// This function is designed to fail loudly with helpful error messages so the
// UI never has to guess why extraction failed.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const MAX_IMAGE_BYTES_APPROX = 12_000_000; // ~8 MB raw → ~12 MB base64

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const key = Deno.env.get("LOVABLE_API_KEY");
    if (!key) return json({ error: "AI service is not configured on this project." }, 500);

    if (req.method !== "POST") return json({ error: "POST required" }, 405);

    const body = await req.json().catch(() => null);
    const imageDataUrl = body?.imageDataUrl;

    if (typeof imageDataUrl !== "string" || !imageDataUrl.startsWith("data:image/")) {
      return json(
        { error: "Provide 'imageDataUrl' as a data URL (data:image/...;base64,...)." },
        400,
      );
    }
    if (imageDataUrl.length > MAX_IMAGE_BYTES_APPROX) {
      return json({ error: "Image is too large. Please upload a photo under 8 MB." }, 413);
    }

    const prompt = [
      "You are given a photo of a restaurant menu. Extract EVERY menu item you can clearly read.",
      "",
      "Return ONLY a JSON object (no markdown, no commentary) with this exact shape:",
      '{ "categories": [ { "name": "<category>", "items": [ { "name": "<item>", "description": "<short desc or empty>", "price": <number>, "is_vegetarian": <true|false> } ] } ] }',
      "",
      "Rules:",
      "- price MUST be a plain number, no currency symbols. If a range like '80-120', pick the lower number.",
      "- If the menu shows no clear category headers, use the single category name 'Menu'.",
      "- Skip anything that is clearly not a menu item (phone numbers, addresses, taxes, totals, hours, footers).",
      "- Never invent items. Only include what is clearly written on the image.",
      "- Guess is_vegetarian based on the item name (dal, paneer, veg → true; chicken, mutton, fish, egg, beef → false). If unsure, use true.",
      "- Trim whitespace. Keep names short (max ~120 chars) and descriptions short (max ~400 chars).",
    ].join("\n");

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": key,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You extract structured menu data from restaurant menu photos. Always output valid JSON matching the requested schema.",
          },
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: imageDataUrl } },
            ],
          },
        ],
      }),
    });

    if (aiRes.status === 429) {
      return json(
        { error: "AI is busy right now (rate limited). Please try again in a moment." },
        429,
      );
    }
    if (aiRes.status === 402) {
      return json(
        { error: "AI credits exhausted. Please add credits from workspace billing settings." },
        402,
      );
    }
    if (!aiRes.ok) {
      const detail = await aiRes.text().catch(() => "");
      console.error("[extract-menu-from-image] gateway error", aiRes.status, detail);
      return json({ error: `AI service error (${aiRes.status}). Please try again.` }, 502);
    }

    const aiJson = await aiRes.json().catch(() => null);
    const content = aiJson?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || content.trim() === "") {
      return json({ error: "AI returned an empty response. Please try again." }, 502);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      // Some models wrap JSON in ```json ...``` fences — strip and retry once.
      const fenced = content.replace(/^```(?:json)?\s*|\s*```$/gi, "").trim();
      try {
        parsed = JSON.parse(fenced);
      } catch {
        return json(
          { error: "AI response was not valid JSON. Please try a clearer image." },
          422,
        );
      }
    }

    const rawCategories = Array.isArray((parsed as any)?.categories)
      ? (parsed as any).categories
      : [];

    const categories = rawCategories
      .map((c: any) => {
        const name = String(c?.name ?? "Menu").trim().slice(0, 80) || "Menu";
        const items = Array.isArray(c?.items)
          ? c.items
              .map((it: any) => {
                const priceNum = Number(it?.price);
                return {
                  name: String(it?.name ?? "").trim().slice(0, 120),
                  description: String(it?.description ?? "").trim().slice(0, 400),
                  price: Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : 0,
                  is_vegetarian:
                    typeof it?.is_vegetarian === "boolean" ? it.is_vegetarian : true,
                };
              })
              .filter((it: any) => it.name.length > 0)
          : [];
        return { name, items };
      })
      .filter((c: any) => c.items.length > 0);

    const totalItems = categories.reduce(
      (n: number, c: { items: unknown[] }) => n + c.items.length,
      0,
    );

    if (totalItems === 0) {
      return json(
        {
          error:
            "Couldn't find any menu items in that image. Try a clearer, higher-resolution photo of just the menu.",
        },
        422,
      );
    }

    return json({ categories, totalItems });
  } catch (e) {
    console.error("[extract-menu-from-image] unexpected error", e);
    return json(
      { error: (e as Error)?.message ?? "Unexpected server error. Please try again." },
      500,
    );
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
