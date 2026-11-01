# Automatic WebP image uploads throughout SALEzy

## Goal
Whenever someone selects a new image to upload in SALEzy, automatically convert it to a genuine WebP image before sending it. Keep existing buttons, previews, saving destinations, access checks and unrelated features intact.

## What the supplied repository contains
- A Python desktop application using Pillow and Tkinter, not a browser upload library.
- Its conversion logic preserves transparency, corrects photo orientation, maintains proportions and avoids enlarging small images. Defaults are 800px width and quality 70.
- Adapt those principles into a shared browser-side SALEzy converter; do not install a Python server or add the desktop interface. The archive contains no licence file, so implement the behaviour independently rather than copy its source.
- Do not impose its 800px/70 defaults everywhere: banners and screenshot attachments need more detail. File size reduction varies; WebP is not guaranteed to be smaller for every image.

## 1. One shared conversion step
- Convert JPG/JPEG, PNG and other supported still-image inputs into a `.webp` file with `image/webp` content type and verified WebP bytes—not just a renamed file.
- Retain transparent backgrounds, correct orientation and aspect ratio; never upscale or crop automatically.
- Keep original dimensions within existing limits by default, with high-quality encoding. Keep catalog extraction's existing 1600px/3MB payload budget, using WebP instead of its JPEG-only re-encoding.
- Validate existing source-size restrictions before conversion and the resulting upload-size restriction afterward. Already-valid WebP files need no unnecessary re-encoding unless resizing is required.
- Release temporary image/canvas resources and limit simultaneous processing to avoid excessive phone memory use.

## 2. Apply to every existing image-upload workflow
| Area | Changes |
| --- | --- |
| Store Settings | Convert uploaded store logos before their existing authorised upload and store save. |
| Head Admin software management | Convert custom software logos before the existing authorised upload. |
| Head Admin banner management | Convert new and replacement images for every banner section, including desktop/mobile sections. |
| Store support tickets | Convert attachments on new tickets and store replies; retain text and attachment previews. |
| Super Admin ticket management | Convert reply attachments before upload. |
| Inventory image-based catalog import | Send the selected catalog photo as WebP to extraction while preserving readability, retries, categories and item approval. |

Perform a final image-input/storage-call audit during implementation so no sibling upload path is missed. The current inventory form does not have a separate product-photo upload control; do not add one as part of this change.

## 3. Preserve existing features and handle failures safely
- Keep the current SALEzy blue upload indicator visible during conversion and upload, and prevent duplicate submission while processing.
- Preview the converted image and preserve the form and selected file if conversion/upload fails. Never silently save the original format or report an attachment as saved when it failed.
- Unsupported or corrupt files receive a clear message and remain unsaved. Do not flatten animated GIF/WebP files into still images silently; reject animated inputs with guidance to choose a still image. Convert HEIC or SVG only with a tested, supported decoder; otherwise clearly reject them rather than claim universal format support.
- If a browser cannot encode WebP, stop that upload with a clear message rather than upload PNG/JPEG under a WebP filename.
- Leave already-saved images, pasted external image URLs, bundled artwork, email branding, installed-app icons, generated bill images and payment QR PNGs unchanged. No bulk migration or deletion of existing assets.
- Leave POS camera/barcode photo scanning and face verification unchanged: these inspect images locally rather than upload images for storage.
- Preserve Local/demo routing, store isolation, subscription restrictions, login checks and offline queues. Keep active conversions protected from automatic app refresh using the existing update blocker.

## 4. Storage compatibility
- Continue using the same existing upload clients, buckets and saved URL fields; only the incoming file bytes, extension and content type change.
- The existing public-asset function already permits WebP. Preserve its authorisation and generated-QR PNG support; do not globally change its allowed types to WebP only.
- Validate WebP extension/content/bytes consistently for the converted upload path. Check actual bucket MIME restrictions before using real uploads, adjusting only if WebP is excluded and authorised access is available.
- No new application tables or SQL migration are expected. Some operational storage uses a separate connected service; if its restrictions or extraction endpoint cannot be checked here, report that exact limitation rather than promise a verified live upload.

## Technical approach
- Add one focused browser conversion helper with reusable validation/encoding policies and tests; use browser decoding/canvas WebP encoding, with explicit support detection.
- Integrate it before base64 creation in logo/extraction paths and before `.storage.upload()` in banner/ticket paths. Do not monkey-patch the global storage client, which also handles generated QR and non-image files.
- Keep filenames unique with `.webp`, pass the actual `image/webp` MIME type, and save the returned URL through each workflow's existing data path.
- Consolidate the catalog import's existing compression logic into the shared helper rather than retain two competing converters. Record the shared-conversion architecture rule in `AGENTS.md` after implementation.

## Verification before completion
1. Automated tests: genuine WebP output, filename/MIME agreement, transparency, orientation, proportions, no enlargement, source/output limits, valid WebP handling, corrupt/unsupported files, animated input detection and cleanup.
2. Exercise each upload workflow with real image fixtures; inspect transmitted WebP bytes, preview, returned URL, saved record and image readback. Test new and replacement banners separately.
3. Exercise failure and retry states, including conversion failure, upload rejection, repeat selection and submission while busy.
4. Check Chromium, Firefox and WebKit where available, plus phone/tablet/desktop layouts; report physical-device and connected-service checks that cannot be performed.
5. Run existing QR-cache, app-update, ticket/import and Local/demo regression tests; confirm POS photo scanning and generated payment QRs still work.

## What you need to do
- Approve this plan before implementation starts.
- Continue selecting images normally afterward; conversion will be automatic, without a new converter screen or extra conversion button.
- Existing images stay as they are. Publish the completed change when ready so live users and installed apps can receive it.