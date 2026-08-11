// Extract catalog items from a photo of a store catalog using Google Gemini API directly.
// Uses the store owner's own GOOGLE_GEMINI_API_KEY secret (free tier eligible) —
// NOT Lovable AI Gateway, so no Lovable AI credits are consumed.
//
// To rotate/change the key in the future: update the GOOGLE_GEMINI_API_KEY
// secret in the project's backend settings. No code changes required.
//
// Input : { imageDataUrl: "data:image/...;base64,..." }
// Output: { categories: [{ name, items: [{ name, description, price, is_vegetarian }]}], totalItems }
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const MAX_IMAGE_BYTES_APPROX = 12_000_000; // ~8 MB raw → ~12 MB base64
const GEMINI_MODEL = "gemini-2.5-flash";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const key = Deno.env.get("GOOGLE_GEMINI_API_KEY");
    if (!key) {
      return json(
        { error: "Google Gemini API key is not configured on this project." },
        500,
      );
    }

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

    // Split data URL: "data:image/jpeg;base64,AAAA..." → mimeType + base64 bytes
    const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) {
      return json({ error: "Invalid image data URL format." }, 400);
    }
    const mimeType = match[1];
    const base64Data = match[2];

    const prompt = [
      "You are given a photo of a store catalog. Extract EVERY catalog item you can clearly read.",
      "",
      "Return ONLY a JSON object (no markdown, no commentary) with this exact shape:",
      '{ "categories": [ { "name": "<category>", "items": [ { "name": "<item>", "description": "<short desc or empty>", "price": <number>, "is_vegetarian": <true|false> } ] } ] }',
      "",
      "Rules:",
      "- price MUST be a plain number, no currency symbols. If a range like '80-120', pick the lower number.",
      "- If the catalog shows no clear category headers, use the single category name 'Catalog'.",
      "- Skip anything that is clearly not a catalog item (phone numbers, addresses, taxes, totals, hours, footers).",
      "- Never invent items. Only include what is clearly written on the image.",
      "- Guess is_vegetarian based on the item name (dal, paneer, veg → true; chicken, mutton, fish, egg, beef → false). If unsure, use true.",
      "- Trim whitespace. Keep names short (max ~120 chars) and descriptions short (max ~400 chars).",
    ].join("\n");

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(key)}`;

    const aiRes = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              { inlineData: { mimeType, data: base64Data } },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      }),
    });

    if (aiRes.status === 429) {
      return json(
        { error: "Google Gemini rate limit hit. Please try again in a moment." },
        429,
      );
    }
    if (aiRes.status === 401 || aiRes.status === 403) {
      const detail = await aiRes.text().catch(() => "");
      console.error("[extract-catalog-from-image] auth error", aiRes.status, detail);
      return json(
        { error: "Google Gemini rejected the API key. Please verify the GOOGLE_GEMINI_API_KEY secret." },
        401,
      );
    }
    if (!aiRes.ok) {
      const detail = await aiRes.text().catch(() => "");
      console.error("[extract-catalog-from-image] gemini error", aiRes.status, detail);
      return json({ error: `Gemini API error (${aiRes.status}). Please try again.` }, 502);
    }

    const aiJson = await aiRes.json().catch(() => null);
    const content = aiJson?.candidates?.[0]?.content?.parts
      ?.map((p: any) => p?.text ?? "")
      .join("")
      .trim();

    if (typeof content !== "string" || content === "") {
      console.error("[extract-catalog-from-image] empty gemini response", JSON.stringify(aiJson));
      return json({ error: "AI returned an empty response. Please try again." }, 502);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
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
        const name = String(c?.name ?? "Catalog").trim().slice(0, 80) || "Catalog";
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
            "Couldn't find any catalog items in that image. Try a clearer, higher-resolution photo of just the catalog.",
        },
        422,
      );
    }

    return json({ categories, totalItems });
  } catch (e) {
    console.error("[extract-catalog-from-image] unexpected error", e);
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
