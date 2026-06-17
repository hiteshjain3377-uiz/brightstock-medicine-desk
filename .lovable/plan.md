## Add "Local RMS" banner image to home page

Add the uploaded image as a full-width banner section on the home page (`src/pages/Index.tsx`), placed directly **above** the existing "Why Choose Us" image section (currently at line 93).

### Steps
1. Register the uploaded image (`Copy of MENUfy.webp`) as a Lovable CDN asset:
   - `lovable-assets create --file /mnt/user-uploads/Copy_of_MENUfy.webp --filename local-rms-banner.webp > src/assets/local-rms-banner.webp.asset.json`
2. In `src/pages/Index.tsx`:
   - Import the asset pointer: `import localRmsBanner from "@/assets/local-rms-banner.webp.asset.json";`
   - Insert a new `<section>` immediately before the existing Why Choose Us `<section>` (line 93) that renders the image full-width, responsive (`w-full h-auto`), with descriptive alt text ("India's First Local RMS — Restaurant Management Software"), `loading="lazy"`, and matching top spacing so it sits cleanly above Why Choose Us.

### Notes
- No other sections are touched.
- Same single image is used for mobile and desktop (the uploaded asset is already a wide composition; we can scale responsively). If you'd like a separate mobile crop, upload one and I'll wire it the same way as the existing Why Choose Us mobile/desktop pair.
