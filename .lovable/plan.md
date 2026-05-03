## Add play-icon demo videos to the WhatsApp Bill Sharing & Loyalty Card add-on rows

### What you'll see
- A small white circular **Play** icon appears next to the title of each add-on row in the subscription comparison table.
- Clicking the play icon opens an in-page modal that plays the corresponding demo video.
- Existing "Buy Add-on" button and row-click purchase flow stay untouched.

### Implementation steps

1. **Add video assets to `public/videos/`**
   - Copy `user-uploads://e-bill_whats_app_video.mp4` → `public/videos/whatsapp-bill-sharing.mp4`
   - Copy `user-uploads://loyality_card.mp4` → `public/videos/loyalty-card.mp4`

2. **Edit `src/pages/SubscriptionPage.tsx`**
   - Import `Play` from `lucide-react` and `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle` (already imported).
   - Add an `ADDON_VIDEOS` map:
     ```ts
     const ADDON_VIDEOS: Record<string, { src: string; title: string }> = {
       whatsapp_bill: { src: "/videos/whatsapp-bill-sharing.mp4", title: "WhatsApp Bill Sharing — Demo" },
       loyalty_card:  { src: "/videos/loyalty-card.mp4",          title: "Loyalty Card — Demo" },
     };
     ```
   - New state: `const [videoAddon, setVideoAddon] = useState<string | null>(null);`
   - In the addon-row name cell (around line 485), insert a play button after the `Add-on` badge:
     ```tsx
     {ADDON_VIDEOS[addon.key] && (
       <button
         onClick={(e) => { e.stopPropagation(); setVideoAddon(addon.key); }}
         title="Watch demo"
         className="ml-2 inline-flex items-center justify-center w-7 h-7 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
       >
         <Play className="w-3.5 h-3.5 text-white fill-white" />
       </button>
     )}
     ```
   - Add the video Dialog near the bottom of the JSX (alongside the existing payment dialog):
     ```tsx
     <Dialog open={!!videoAddon} onOpenChange={(o) => !o && setVideoAddon(null)}>
       <DialogContent className="max-w-2xl">
         <DialogHeader>
           <DialogTitle>{videoAddon ? ADDON_VIDEOS[videoAddon].title : ""}</DialogTitle>
         </DialogHeader>
         {videoAddon && (
           <video
             src={ADDON_VIDEOS[videoAddon].src}
             controls
             autoPlay
             playsInline
             className="w-full rounded-lg bg-black"
           />
         )}
       </DialogContent>
     </Dialog>
     ```
   - Conditional render unmounts the `<video>` on close so playback stops automatically.

### Result
The two add-on rows in the screenshot get a visible white circular Play icon next to their title. Clicking it opens a modal that plays the matching MP4 demo video. Buying the add-on still works exactly as before.

Approve and I'll implement.