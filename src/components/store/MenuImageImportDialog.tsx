import { useEffect, useMemo, useRef, useState } from "react";
import { Image as ImageIcon, Upload, Loader2, Trash2, CheckCircle2, X, AlertCircle, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface ExtractedItem {
  name: string;
  description: string;
  price: number;
  /** Raw string in the price input — used for validation display. */
  priceInput: string;
  is_vegetarian: boolean;
  include: boolean;
}

const MAX_NAME = 120;
const MAX_DESC = 400;
const MAX_PRICE = 1_000_000;
const MAX_CATEGORY = 80;

type ItemErrors = { name?: string; price?: string; description?: string };
type CategoryErrors = { name?: string };

const validatePrice = (raw: string): { value: number; error?: string } => {
  const s = raw.trim();
  if (s === "") return { value: 0, error: "Price is required" };
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return { value: 0, error: "Use a number like 250 or 99.50" };
  const n = Number(s);
  if (!Number.isFinite(n)) return { value: 0, error: "Invalid price" };
  if (n < 0) return { value: 0, error: "Price cannot be negative" };
  if (n > MAX_PRICE) return { value: 0, error: `Price cannot exceed ${MAX_PRICE}` };
  return { value: n };
};

const validateItem = (it: ExtractedItem): ItemErrors => {
  const errs: ItemErrors = {};
  const name = it.name.trim();
  if (!name) errs.name = "Item name is required";
  else if (name.length > MAX_NAME) errs.name = `Max ${MAX_NAME} characters`;
  if (it.description.trim().length > MAX_DESC) errs.description = `Max ${MAX_DESC} characters`;
  const p = validatePrice(it.priceInput);
  if (p.error) errs.price = p.error;
  return errs;
};

const validateCategory = (name: string): CategoryErrors => {
  const errs: CategoryErrors = {};
  const n = name.trim();
  if (!n) errs.name = "Category name is required";
  else if (n.length > MAX_CATEGORY) errs.name = `Max ${MAX_CATEGORY} characters`;
  return errs;
};
export interface ExtractedCategory {
  name: string;
  items: ExtractedItem[];
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onApprove: (categories: ExtractedCategory[]) => Promise<void> | void;
}

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB

const readFileAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Failed to read file"));
    r.readAsDataURL(file);
  });

// Downscale/re-encode the image to keep the JSON payload well under the
// Edge Function request-body limit. Base64 inflates bytes ~33%, and the
// Functions runtime rejects requests over a few MB, which surfaces to the
// client as "Failed to send a request to the Edge Function". A ~1600px
// JPEG at quality 0.82 comfortably fits while staying readable for OCR.
const MAX_EDGE = 1600;
const TARGET_MAX_BYTES = 3 * 1024 * 1024; // ~3 MB source → ~4 MB base64

const compressImage = async (file: File): Promise<string> => {
  // Small files that are already JPEG/PNG and under the target size — send as-is.
  if (file.size <= TARGET_MAX_BYTES && /jpeg|jpg|png|webp/i.test(file.type)) {
    return readFileAsDataUrl(file);
  }
  const bitmap = await (async () => {
    if ("createImageBitmap" in window) {
      try {
        return await createImageBitmap(file);
      } catch {
        /* fall through to <img> path */
      }
    }
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.decoding = "async";
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej(new Error("Could not decode image"));
        img.src = url;
      });
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  })();

  const w = (bitmap as ImageBitmap).width ?? (bitmap as HTMLImageElement).naturalWidth;
  const h = (bitmap as ImageBitmap).height ?? (bitmap as HTMLImageElement).naturalHeight;
  if (!w || !h) throw new Error("Could not read image dimensions");
  const scale = Math.min(1, MAX_EDGE / Math.max(w, h));
  const tw = Math.max(1, Math.round(w * scale));
  const th = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement("canvas");
  canvas.width = tw;
  canvas.height = th;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D not supported");
  ctx.drawImage(bitmap as CanvasImageSource, 0, 0, tw, th);
  if ("close" in bitmap && typeof (bitmap as ImageBitmap).close === "function") {
    (bitmap as ImageBitmap).close();
  }

  // Try decreasing quality until we hit the target size.
  for (const q of [0.82, 0.7, 0.6, 0.5]) {
    const dataUrl = canvas.toDataURL("image/jpeg", q);
    // dataUrl length ≈ base64 payload length; keep < ~4 MB
    if (dataUrl.length < 4_000_000) return dataUrl;
  }
  return canvas.toDataURL("image/jpeg", 0.45);
};


export const CatalogImageImportDialog = ({ open, onOpenChange, onApprove }: Props) => {
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [categories, setCategories] = useState<ExtractedCategory[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [lastDataUrl, setLastDataUrl] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [attempt, setAttempt] = useState(0);

  // Tick a 1s timer while extracting so users see progress rather than a frozen spinner.
  useEffect(() => {
    if (!extracting) return;
    setElapsed(0);
    const startedAt = Date.now();
    const id = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt) / 1000));
    }, 250);
    return () => window.clearInterval(id);
  }, [extracting]);

  // Progress steps derived from elapsed time — visual only, no fake server progress.
  const extractionStep = elapsed < 2 ? 0 : elapsed < 6 ? 1 : elapsed < 14 ? 2 : 3;
  const extractionSteps = [
    "Uploading image",
    "Reading catalog with AI",
    "Structuring items",
    "Almost there",
  ];
  // Cap the bar at 92% until we get a real response — never claim "done" prematurely.
  const progressPct = Math.min(92, Math.round((elapsed / 18) * 92));


  const reset = () => {
    setImagePreview(null);
    setCategories([]);
    setError(null);
    setErrorStatus(null);
    setLastDataUrl(null);
    setExtracting(false);
    setImporting(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleClose = (v: boolean) => {
    if (!v) reset();
    onOpenChange(v);
  };

  const handlePickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Not an image", description: "Please choose a JPG or PNG photo.", variant: "destructive" });
      return;
    }
    if (file.size > MAX_BYTES) {
      toast({ title: "Image too large", description: "Please upload a photo under 8 MB.", variant: "destructive" });
      return;
    }
    setError(null);
    setErrorStatus(null);
    setCategories([]);
    try {
      const dataUrl = await compressImage(file);
      setImagePreview(dataUrl);
      setLastDataUrl(dataUrl);
      await runExtract(dataUrl);
    } catch (err) {
      setError((err as Error).message || "Could not read the image.");
    }
  };


  const runExtract = async (dataUrl: string) => {
    setExtracting(true);
    setError(null);
    setErrorStatus(null);
    try {
      const { data, error: fnErr } = await edgeClient.functions.invoke("extract-catalog-from-image", {
        body: { imageDataUrl: dataUrl },
      });
      if (fnErr) {
        // Try to read the real status + body from FunctionsHttpError context
        const ctx: Response | undefined = (fnErr as { context?: Response }).context;
        let status: number | null = ctx?.status ?? null;
        let msg = fnErr.message || "AI extraction failed";
        if (ctx) {
          try {
            const body = await ctx.clone().json();
            if (body?.error) msg = String(body.error);
          } catch {
            try {
              const text = await ctx.clone().text();
              if (text) msg = text.slice(0, 400);
            } catch {
              /* ignore */
            }
          }
        }
        setErrorStatus(status);
        throw new Error(msg);
      }
      const errMsg = (data as { error?: string })?.error;
      if (errMsg) throw new Error(errMsg);
      const cats = ((data as { categories?: unknown })?.categories ?? []) as {
        name: string;
        items: { name: string; description: string; price: number; is_vegetarian: boolean }[];
      }[];
      if (cats.length === 0) throw new Error("No items found. Try a clearer photo.");
      setCategories(
        cats.map((c) => ({
          name: c.name,
          items: c.items.map((it) => {
            const price = Number.isFinite(it.price) && it.price >= 0 ? Number(it.price) : 0;
            return { ...it, price, priceInput: String(price), include: true };
          }),
        })),
      );
    } catch (err) {
      const msg = (err as Error).message || "Extraction failed";
      setError(msg);
      toast({ title: "Extraction failed", description: msg, variant: "destructive" });
    } finally {
      setExtracting(false);
    }
  };

  const retryExtract = () => {
    if (!lastDataUrl) return;
    setAttempt((a) => a + 1);
    void runExtract(lastDataUrl);
  };

  const troubleshootingTips = (status: number | null, message: string): string[] => {
    const tips: string[] = [];
    const m = message.toLowerCase();
    if (status === 413 || m.includes("too large")) {
      tips.push("The photo is over 8 MB — resize or re-shoot at lower resolution.");
      tips.push("On phones, share as \"Medium\" quality instead of \"Original\".");
    } else if (status === 429 || m.includes("rate limit") || m.includes("busy")) {
      tips.push("AI service is rate-limited. Wait 20–30 seconds and click Retry.");
    } else if (status === 402 || m.includes("credit")) {
      tips.push("AI credits are exhausted. Add credits from workspace billing, then retry.");
    } else if (status === 422 || m.includes("no items") || m.includes("clearer") || m.includes("not valid json")) {
      tips.push("The photo may be blurry, tilted, or partly out of frame.");
      tips.push("Re-take the picture straight-on with good lighting.");
      tips.push("Crop the image to just the catalog section (no background clutter).");
      tips.push("If the catalog is handwritten or stylised, type items in manually instead.");
    } else if (status === 400 || m.includes("data url") || m.includes("provide")) {
      tips.push("The file didn't upload correctly. Choose the image again.");
      tips.push("Only JPG or PNG are supported — HEIC files must be converted first.");
    } else if (status === 500 || m.includes("not configured")) {
      tips.push("AI service is not configured on this project. Contact support.");
    } else if (status === 502 || m.includes("ai service error") || m.includes("empty response")) {
      tips.push("Upstream AI service hiccupped. Click Retry — usually clears on the second try.");
    } else if (m.includes("failed to send") || m.includes("network")) {
      tips.push("You may be offline or on an unstable connection. Check your network and retry.");
    } else {
      tips.push("Click Retry. If it still fails, choose a different photo of the catalog.");
      tips.push("Make sure the image is clear, well-lit, and shows all items.");
    }
    tips.push("You can always add items manually from Catalog Management if extraction keeps failing.");
    return tips;
  };


  const updateItem = (ci: number, ii: number, patch: Partial<ExtractedItem>) => {
    setCategories((prev) => {
      const copy = prev.map((c) => ({ ...c, items: c.items.map((i) => ({ ...i })) }));
      copy[ci].items[ii] = { ...copy[ci].items[ii], ...patch };
      return copy;
    });
  };

  const removeItem = (ci: number, ii: number) => {
    setCategories((prev) => {
      const copy = prev.map((c) => ({ ...c, items: c.items.filter((_, x) => x !== ii) }));
      return copy.filter((c) => c.items.length > 0);
    });
  };

  const updateCategoryName = (ci: number, name: string) => {
    setCategories((prev) => prev.map((c, i) => (i === ci ? { ...c, name } : c)));
  };

  const selectedCount = categories.reduce(
    (n, c) => n + c.items.filter((i) => i.include && i.name.trim().length > 0).length,
    0,
  );

  const { itemErrorMap, categoryErrorMap, invalidCount } = useMemo(() => {
    const iMap: Record<string, ItemErrors> = {};
    const cMap: Record<number, CategoryErrors> = {};
    let invalid = 0;
    categories.forEach((cat, ci) => {
      const catErrs = validateCategory(cat.name);
      const hasIncluded = cat.items.some((it) => it.include);
      if (hasIncluded && catErrs.name) cMap[ci] = catErrs;
      cat.items.forEach((it, ii) => {
        if (!it.include) return;
        const errs = validateItem(it);
        if (Object.keys(errs).length > 0) {
          iMap[`${ci}:${ii}`] = errs;
          invalid++;
        }
      });
    });
    return { itemErrorMap: iMap, categoryErrorMap: cMap, invalidCount: invalid };
  }, [categories]);

  const hasCategoryErrors = Object.keys(categoryErrorMap).length > 0;
  const canApprove =
    !importing && !extracting && selectedCount > 0 && invalidCount === 0 && !hasCategoryErrors;

  const handleApprove = async () => {
    if (selectedCount === 0) {
      toast({ title: "Nothing to import", description: "Tick at least one item.", variant: "destructive" });
      return;
    }
    if (invalidCount > 0 || hasCategoryErrors) {
      toast({
        title: "Fix highlighted fields",
        description: `${invalidCount} item(s) need attention before import.`,
        variant: "destructive",
      });
      return;
    }
    // Trim to only selected + non-empty items, coerce priceInput → number
    const cleaned: ExtractedCategory[] = categories
      .map((c) => ({
        name: c.name.trim() || "Catalog",
        items: c.items
          .filter((it) => it.include && it.name.trim().length > 0)
          .map((it) => {
            const { value } = validatePrice(it.priceInput);
            return {
              ...it,
              name: it.name.trim(),
              description: it.description.trim(),
              price: value,
            };
          }),
      }))
      .filter((c) => c.items.length > 0);
    setImporting(true);
    try {
      await onApprove(cleaned);
      toast({ title: "Catalog imported", description: `Added ${selectedCount} item(s).` });
      handleClose(false);
    } catch (err) {
      toast({
        title: "Import failed",
        description: (err as Error).message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl w-[calc(100vw-2rem)] max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5" />
            Import Catalog from Image
          </DialogTitle>
          <DialogDescription>
            Upload a photo of your catalog. The system reads every item, then shows a preview for you
            to review, edit and approve before anything is saved.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-hidden flex flex-col gap-3">
          {/* Upload row */}
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePickFile}
            />
            <Button
              variant="outline"
              onClick={() => fileRef.current?.click()}
              disabled={extracting || importing}
            >
              <Upload className="w-4 h-4 mr-2" />
              {imagePreview ? "Choose different image" : "Choose catalog image"}
            </Button>
            {imagePreview && (
              <img
                src={imagePreview}
                alt="Catalog preview"
                className="h-16 rounded border border-border object-cover"
              />
            )}
          </div>

          {!imagePreview && !extracting && !error && (
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="text-sm font-medium text-foreground mb-2">
                Before uploading — quick photo checklist
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                <li className="flex gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" /> JPG or PNG (HEIC not supported)</li>
                <li className="flex gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" /> Under 8 MB, ideally 1–4 MB</li>
                <li className="flex gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" /> Sharp focus — text clearly readable</li>
                <li className="flex gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" /> Bright, even lighting, no shadows</li>
                <li className="flex gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" /> Shot straight-on, not tilted</li>
                <li className="flex gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" /> No glare, reflections, or blur</li>
                <li className="flex gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" /> Whole catalog section in frame</li>
                <li className="flex gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" /> Printed text (handwritten is unreliable)</li>
              </ul>
              <p className="text-[11px] text-muted-foreground mt-2">
                Tip: on phones, share as "Medium" quality rather than "Original" to stay under 8 MB.
                For long catalogs, upload one section at a time for the cleanest results.
              </p>
            </div>
          )}

          {extracting && (
            <div className="rounded-lg border border-primary/40 bg-primary/5 p-3 space-y-2">
              <div className="flex items-center gap-2">
                <Loader size="sm" aria-label="Reading catalog image" />
                <span className="text-sm font-medium text-foreground">
                  {extractionSteps[extractionStep]}
                  {attempt > 0 ? ` (attempt ${attempt + 1})` : ""}…
                </span>
                <span className="ml-auto text-xs tabular-nums text-muted-foreground">
                  {elapsed}s
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-primary/10 overflow-hidden">
                <div
                  className="h-full bg-primary transition-[width] duration-300 ease-out"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Reading your catalog photo can take 5–20 seconds depending on size and clarity.
                Please keep this window open.
              </p>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-primary/40 bg-primary/5 p-3 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-primary" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-primary">
                      Extraction failed
                    </span>
                    {errorStatus !== null && (
                      <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/30">
                        HTTP {errorStatus}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-primary/90 mt-1 break-words">{error}</p>
                </div>
              </div>
              <div className="pl-6">
                <p className="text-xs font-medium text-foreground mb-1">Try these fixes:</p>
                <ul className="list-disc pl-4 text-xs text-muted-foreground space-y-0.5">
                  {troubleshootingTips(errorStatus, error).map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </div>
              <div className="flex gap-2 pl-6 pt-1">
                {lastDataUrl && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={retryExtract}
                    disabled={extracting}
                  >
                    {extracting ? (
                      <>
                        <Loader2 className="w-3 h-3 mr-1 animate-spin" /> Retrying…
                      </>
                    ) : (
                      "Retry extraction"
                    )}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => fileRef.current?.click()}
                  disabled={extracting}
                >
                  Choose different image
                </Button>
              </div>
            </div>
          )}

          {categories.length > 0 && invalidCount > 0 && (
            <div className="flex items-center gap-2 rounded border border-primary/40 bg-primary/5 text-primary text-sm p-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                {invalidCount} item{invalidCount === 1 ? "" : "s"} need attention. Fix the
                highlighted fields before importing.
              </span>
            </div>
          )}

          {/* Extracted items preview */}
          {categories.length > 0 && (
            <ScrollArea className="flex-1 min-h-0 border border-border rounded">
              <div className="p-3 space-y-4">
                {categories.map((cat, ci) => {
                  const catErr = categoryErrorMap[ci]?.name;
                  return (
                    <div key={ci} className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs uppercase tracking-wider text-muted-foreground">
                          Category
                        </span>
                        <div className="flex flex-col">
                          <Input
                            value={cat.name}
                            onChange={(e) => updateCategoryName(ci, e.target.value)}
                            className={`h-8 max-w-xs font-semibold ${
                              catErr ? "border-primary focus-visible:ring-destructive" : ""
                            }`}
                            aria-invalid={!!catErr}
                          />
                          {catErr && (
                            <span className="text-[11px] text-primary mt-0.5">{catErr}</span>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          ({cat.items.length} item{cat.items.length === 1 ? "" : "s"})
                        </span>
                      </div>
                      <div className="space-y-2">
                        {cat.items.map((it, ii) => {
                          const errs = itemErrorMap[`${ci}:${ii}`] ?? {};
                          const hasErr = it.include && Object.keys(errs).length > 0;
                          return (
                            <div
                              key={ii}
                              className={`border rounded p-2 ${
                                it.include ? "bg-card" : "bg-muted/40 opacity-70"
                              } ${hasErr ? "border-primary/60" : ""}`}
                            >
                              <div className="grid grid-cols-1 md:grid-cols-[auto_2fr_3fr_auto_auto_auto] gap-2 items-start">
                                <div className="pt-1.5">
                                  <Switch
                                    checked={it.include}
                                    onCheckedChange={(v) => updateItem(ci, ii, { include: v })}
                                    aria-label="Include"
                                  />
                                </div>
                                <div className="flex flex-col">
                                  <Input
                                    value={it.name}
                                    onChange={(e) => updateItem(ci, ii, { name: e.target.value })}
                                    placeholder="Item name"
                                    className={`h-8 ${
                                      errs.name
                                        ? "border-primary focus-visible:ring-destructive"
                                        : ""
                                    }`}
                                    aria-invalid={!!errs.name}
                                  />
                                  {errs.name && (
                                    <span className="text-[11px] text-primary mt-0.5">
                                      {errs.name}
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-col">
                                  <Textarea
                                    value={it.description}
                                    onChange={(e) =>
                                      updateItem(ci, ii, { description: e.target.value })
                                    }
                                    placeholder="Description (optional)"
                                    className={`min-h-[32px] h-8 resize-none ${
                                      errs.description
                                        ? "border-primary focus-visible:ring-destructive"
                                        : ""
                                    }`}
                                    rows={1}
                                    aria-invalid={!!errs.description}
                                  />
                                  {errs.description && (
                                    <span className="text-[11px] text-primary mt-0.5">
                                      {errs.description}
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-col">
                                  <Input
                                    type="text"
                                    inputMode="decimal"
                                    value={it.priceInput}
                                    onChange={(e) =>
                                      updateItem(ci, ii, { priceInput: e.target.value })
                                    }
                                    placeholder="0.00"
                                    className={`h-8 w-24 ${
                                      errs.price
                                        ? "border-primary focus-visible:ring-destructive"
                                        : ""
                                    }`}
                                    aria-invalid={!!errs.price}
                                  />
                                  {errs.price && (
                                    <span className="text-[11px] text-primary mt-0.5 w-28">
                                      {errs.price}
                                    </span>
                                  )}
                                </div>
                                <label className="flex items-center gap-1.5 text-xs pt-2 whitespace-nowrap">
                                  <Switch
                                    checked={it.is_vegetarian}
                                    onCheckedChange={(v) =>
                                      updateItem(ci, ii, { is_vegetarian: v })
                                    }
                                    aria-label={it.is_vegetarian ? "Vegetarian" : "Non-vegetarian"}
                                  />
                                  <span
                                    className={`inline-block w-2 h-2 rounded-sm border ${
                                      it.is_vegetarian
                                        ? "border-green-600 bg-green-500"
                                        : "border-red-600 bg-red-500"
                                    }`}
                                    aria-hidden
                                  />
                                  {it.is_vegetarian ? "Veg" : "Non-Veg"}
                                </label>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => removeItem(ci, ii)}
                                  title="Remove"
                                >
                                  <Trash2 className="w-4 h-4 text-primary" />
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          )}
        </div>

        <DialogFooter className="mt-3">
          <Button variant="ghost" onClick={() => handleClose(false)} disabled={importing}>
            <X className="w-4 h-4 mr-1" /> Cancel
          </Button>
          <Button onClick={handleApprove} disabled={!canApprove}>
            {importing ? (
              <>
                <Loader size="sm" className="mr-2 text-primary-foreground" aria-label="Importing catalog" /> Importing…
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 mr-2" /> Approve & Import ({selectedCount})
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default CatalogImageImportDialog;
