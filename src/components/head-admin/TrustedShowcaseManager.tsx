import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { prepareUploadedImage } from "@/lib/image-webp";
import { blockAppRefresh } from "@/lib/app-update";
import { getHeadAdminCreds } from "@/lib/head-admin-session";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Loader2, Image as ImageIcon, Upload, Pencil } from "lucide-react";
import { DEFAULT_TRUSTED_IMAGE, SAMPLE_TRUSTED_IMAGES, type TrustedShowcase } from "@/components/TrustedShowcaseSection";

const TABLE = "medico_trusted_showcase";

async function callManage(action: string, extras: Record<string, unknown> = {}) {
  const creds = getHeadAdminCreds();
  if (!creds) return { data: null, error: { message: "Session expired. Please log in again." } };
  const { data, error } = await edgeClient.functions.invoke("manage-banners", {
    body: { action, table: TABLE, ...creds, ...extras },
  });
  if (error) return { data: null, error: { message: error.message } };
  if ((data as any)?.error) return { data: null, error: { message: (data as any).error } };
  return { data, error: null };
}

const TrustedShowcaseManager = () => {
  const { toast } = useToast();
  const [item, setItem] = useState<TrustedShowcase | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState({ heading: "Trusted by", highlight: "1,00,000+ restaurants" });

  const load = async () => {
    setLoading(true);
    const { data, error } = await callManage("list");
    if (!error) {
      const rows = ((data as any)?.data as TrustedShowcase[]) || [];
      setItem(rows[0] ?? null);
    }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    setBusy(true);
    const { error } = await callManage("insert", {
      payload: { heading: draft.heading, highlight: draft.highlight, image_url: DEFAULT_TRUSTED_IMAGE, display_order: 0 },
    });
    if (error) toast({ title: "Could not create", description: error.message, variant: "destructive" });
    await load();
    setBusy(false);
  };

  const save = async (t: TrustedShowcase, patch?: Partial<TrustedShowcase>) => {
    const next = { ...t, ...patch };
    const { error } = await callManage("update", {
      id: t.id,
      payload: { heading: next.heading, highlight: next.highlight, image_url: next.image_url, is_active: next.is_active, logo_urls: next.logo_urls ?? [] },
    });
    if (error) toast({ title: "Save failed", description: error.message, variant: "destructive" });
    else toast({ title: "Section saved" });
  };

  const patchLocal = (patch: Partial<TrustedShowcase>) => setItem((prev) => (prev ? { ...prev, ...patch } : prev));

  const upload = async (t: TrustedShowcase, e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget, file = input.files?.[0];
    if (!file) return;
    setBusy(true);
    const unblock = blockAppRefresh();
    try {
      const converted = await prepareUploadedImage(file);
      const fileName = `trusted-showcase-${Date.now()}-${crypto.randomUUID()}.webp`;
      const { error: upErr } = await supabase.storage.from("medico-store-logos").upload(fileName, converted, { upsert: true, contentType: converted.type });
      if (upErr) throw upErr;
      const { data } = supabase.storage.from("medico-store-logos").getPublicUrl(fileName);
      patchLocal({ image_url: data.publicUrl });
      await save(t, { image_url: data.publicUrl });
    } catch (err) {
      toast({ title: "Upload failed", description: err instanceof Error ? err.message : "Try again.", variant: "destructive" });
    } finally { unblock(); setBusy(false); input.value = ""; }
  };

  const uploadSlot = async (current: TrustedShowcase | null, idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget, file = input.files?.[0];
    if (!file) return;
    setBusy(true);
    const unblock = blockAppRefresh();
    try {
      let t = current;
      if (!t) {
        const created = await callManage("insert", {
          payload: { heading: draft.heading, highlight: draft.highlight, image_url: DEFAULT_TRUSTED_IMAGE, display_order: 0 },
        });
        if (created.error) throw new Error(created.error.message);
        const listed = await callManage("list");
        const rows = ((listed.data as any)?.data as TrustedShowcase[]) || [];
        if (!rows[0]) throw new Error("Could not create the section.");
        t = rows[0];
        setItem(t);
      }
      const converted = await prepareUploadedImage(file);
      const fileName = `trusted-showcase-${Date.now()}-${crypto.randomUUID()}.webp`;
      const { error: upErr } = await supabase.storage.from("medico-store-logos").upload(fileName, converted, { upsert: true, contentType: converted.type });
      if (upErr) throw upErr;
      const { data } = supabase.storage.from("medico-store-logos").getPublicUrl(fileName);
      const urls = Array.from({ length: SAMPLE_TRUSTED_IMAGES.length }, (_, i) => t.logo_urls?.[i] || "");
      urls[idx] = data.publicUrl;
      patchLocal({ logo_urls: urls });
      await save(t, { logo_urls: urls });
    } catch (err) {
      toast({ title: "Upload failed", description: err instanceof Error ? err.message : "Try again.", variant: "destructive" });
    } finally { unblock(); setBusy(false); input.value = ""; }
  };

  const renderSlots = (t: TrustedShowcase | null) => (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">Logo images - click the pencil on a logo to replace it</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {SAMPLE_TRUSTED_IMAGES.map((src, i) => (
          <div key={src} className="relative">
            <img src={t?.logo_urls?.[i] || src} alt={`Logo ${i + 1}`} className="w-full max-w-full h-auto" />
            <label
              htmlFor={`trusted-slot-${i}`}
              title="Replace image"
              className={`absolute top-2 right-2 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border bg-background text-foreground shadow-md hover:bg-accent ${busy ? "pointer-events-none opacity-60" : ""}`}
            >
              <Pencil className="h-4 w-4" />
            </label>
            <input id={`trusted-slot-${i}`} type="file" accept="image/*" className="hidden" onChange={(e) => uploadSlot(t, i, e)} disabled={busy} />
            {t?.logo_urls?.[i] ? (
              <Button variant="ghost" size="sm" className="mt-1" disabled={busy} onClick={() => resetSlot(t, i)}>Reset</Button>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );

  const resetSlot = async (t: TrustedShowcase, idx: number) => {
    const urls = Array.from({ length: SAMPLE_TRUSTED_IMAGES.length }, (_, i) => t.logo_urls?.[i] || "");
    urls[idx] = "";
    patchLocal({ logo_urls: urls });
    await save(t, { logo_urls: urls });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><ImageIcon className="w-5 h-5" />Trusted By Section</CardTitle>
        <CardDescription>Heading and image shown on the homepage, just above the testimonials.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
        ) : !item ? (
          <div className="text-center py-10 space-y-3">
            <p className="text-sm text-muted-foreground">The homepage shows the default section until you customize it.</p>
            <div className="grid gap-3 sm:grid-cols-2 text-left">
              <div className="space-y-1">
                <Label>Heading</Label>
                <Input className="text-base" value={draft.heading} onChange={(e) => setDraft((d) => ({ ...d, heading: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Highlighted text</Label>
                <Input className="text-base" value={draft.highlight} onChange={(e) => setDraft((d) => ({ ...d, highlight: e.target.value }))} />
              </div>
            </div>
            <Button onClick={create} disabled={busy}>Save heading</Button>
            <div className="pt-4 text-left">{renderSlots(null)}</div>
          </div>
        ) : (
          <div className="rounded-xl border bg-background p-3 space-y-4">
            {(!item.image_url || item.image_url === DEFAULT_TRUSTED_IMAGE) ? (
              renderSlots(item)
            ) : (
              <div className="rounded-lg border bg-card p-2 space-y-2">
                <img src={item.image_url} alt="Section preview" className="w-full max-w-full h-auto object-contain max-h-64 mx-auto" />
                <Button variant="ghost" size="sm" disabled={busy} onClick={() => { patchLocal({ image_url: DEFAULT_TRUSTED_IMAGE }); save(item, { image_url: DEFAULT_TRUSTED_IMAGE }); }}>Back to logo grid</Button>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Label htmlFor="trusted-img" className="cursor-pointer">
                <Button variant="outline" size="sm" asChild disabled={busy}><span><Upload className="w-4 h-4 mr-2" />Use one full-width image instead</span></Button>
              </Label>
              <input id="trusted-img" type="file" accept="image/*" className="hidden" onChange={(e) => upload(item, e)} disabled={busy} />
              <div className="ml-auto flex items-center gap-2">
                <Label>Show on homepage</Label>
                <Switch checked={item.is_active} onCheckedChange={(v) => { patchLocal({ is_active: v }); save(item, { is_active: v }); }} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Heading</Label>
                <Input className="text-base" value={item.heading} onChange={(e) => patchLocal({ heading: e.target.value })} onBlur={() => save(item)} />
              </div>
              <div className="space-y-1">
                <Label>Highlighted text</Label>
                <Input className="text-base" value={item.highlight} onChange={(e) => patchLocal({ highlight: e.target.value })} onBlur={() => save(item)} />
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default TrustedShowcaseManager;
