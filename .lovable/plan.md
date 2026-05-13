# Rebrand Digital Menu Chatbot → BISIONN ASSISTANT

## What changes
In `src/components/digital-menu/MenuChatbot.tsx`:

1. **Header**
   - Title: `Menu Assistant` → `BISIONN ASSISTANT`
   - Subtitle: keep menu-appropriate copy `Ask me anything about our menu!` (image 2's "managing your store" copy is for the admin side; this chatbot is customer-facing on the digital menu)
   - Replace the `<Bot />` lucide icon inside the header avatar circle with the existing brand logo `src/assets/bisionn-assistant-icon.png` (the red storefront mark — same asset used by `StoreAssistant.tsx`, matches image 2 exactly)

2. **Per-message bot avatar** (left of every bot bubble) — replace `<Bot />` with the same logo image, sized to fit the existing 32px circle.

3. **Typing indicator avatar** — replace `<Bot />` with the same logo image.

4. **Floating greeting bubble** (if shown above FAB before open) — verify and update if it also says "Menu Assistant".

## Theme behavior
The logo PNG is a fixed brand mark (red/pink storefront) and stays visually identical across themes — that's the brand requirement. Theme adaptation is handled by the **surrounding circle**, which already uses `t.botIcon.bg` per theme:

| Theme | Circle bg behind logo |
|---|---|
| default | `${primary}20` (store primary tint) |
| elegant | gold tint `rgba(212,175,55,0.15)` |
| coffee | brown tint `rgba(112,52,36,0.15)` |
| minimal | neutral gray, swap-aware |
| comic | yellow `#FFD600` with black border |
| fresh | green/cream tint, swap-aware |
| cloud | sky blue tint `rgba(124,185,232,0.15)` |

Header bg, bubble colors, fonts, borders, shadows already theme-switch via `getThemeConfig` — no changes needed there.

For the comic theme the avatar circle already gets the comic black border treatment via the `isComic` flag in surrounding elements; the logo image will sit cleanly inside it.

## Technical bits
- Add `import bisionnAssistantIcon from "@/assets/bisionn-assistant-icon.png";`
- Replace each `<Bot className="h-5 w-5" style={{ color: t.botIcon.fg }} />` (header) and `<Bot className="h-4 w-4" ... />` (message + typing avatars) with `<img src={bisionnAssistantIcon} alt="Bisionn Assistant" className="h-6 w-6 object-contain" />` (header) / `h-5 w-5` (smaller avatars).
- Drop the now-unused `Bot` import from `lucide-react` if no longer referenced.
- Title `<h3>` keeps `fontFamily: t.font` so it still renders in the active theme's display font (Bangers for comic, Playfair for elegant/coffee, Quicksand for cloud, etc.).

## Verification
After edit, open the digital menu, switch through all 7 themes (default, comic, minimal, elegant, coffee, fresh, cloud) including swapped variants, open the chatbot, and confirm:
- Header shows storefront logo + "BISIONN ASSISTANT"
- Logo circle background tints to match each theme
- Bot bubble avatars and typing indicator also show the logo
- No layout overflow in the 40px header circle or 32px message circles
