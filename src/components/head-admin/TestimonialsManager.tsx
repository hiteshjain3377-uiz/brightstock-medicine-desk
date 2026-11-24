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
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Loader2, MessageSquareQuote, Plus, Trash2, Upload } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import TrustedShowcaseManager from "@/components/head-admin/TrustedShowcaseManager";
import HomepageSectionToggle from "@/components/head-admin/HomepageSectionToggle";
import { TestimonialAvatar, type Testimonial } from "@/components/TestimonialsSection";

const TABLE = "medico_testimonials";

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

const TestimonialCardsManager = () => {
  const { toast } = useToast();
  const [items, setItems] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await callManage("list");
    if (!error) setItems((((data as any)?.data as Testimonial[]) || []));
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const patchLocal = (id: string, patch: Partial<Testimonial>) =>
    setItems((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));

  const save = async (t: Testimonial, patch?: Partial<Testimonial>) => {
    const next = { ...t, ...patch };
    const { error } = await callManage("update", {
      id: t.id,
      payload: { name: next.name, sub_name: next.sub_name, body: next.body, photo_url: next.photo_url, is_active: next.is_active },
    });
    if (error) toast({ title: "Save failed", description: error.message, variant: "destructive" });
    else toast({ title: "Testimonial saved" });
  };

  const add = async () => {
    setBusy(true);
    const nextOrder = items.length ? Math.max(...items.map((i) => i.display_order)) + 1 : 0;
    const { error } = await callManage("insert", {
      payload: { name: "New person", sub_name: "Role / company", body: "Write the testimonial here.", display_order: nextOrder },
    });
    if (error) toast({ title: "Could not add", description: error.message, variant: "destructive" });
    await load();
    setBusy(false);
  };

  const remove = async (t: Testimonial) => {
    const { error } = await callManage("delete", { id: t.id });
    if (error) toast({ title: "Delete failed", description: error.message, variant: "destructive" });
    else toast({ title: "Testimonial deleted" });
    load();
  };

  const upload = async (t: Testimonial, e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget, file = input.files?.[0];
    if (!file) return;
    setBusy(true);
    const unblock = blockAppRefresh();
    try {
      const converted = await prepareUploadedImage(file);
      const fileName = `testimonial-${Date.now()}-${crypto.randomUUID()}.webp`;
      const { error: upErr } = await supabase.storage.from("medico-store-logos").upload(fileName, converted, { upsert: true, contentType: converted.type });
      if (upErr) throw upErr;
      const { data } = supabase.storage.from("medico-store-logos").getPublicUrl(fileName);
      patchLocal(t.id, { photo_url: data.publicUrl });
      await save(t, { photo_url: data.publicUrl });
    } catch (err) {
      toast({ title: "Upload failed", description: err instanceof Error ? err.message : "Try again.", variant: "destructive" });
    } finally { unblock(); setBusy(false); input.value = ""; }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2"><MessageSquareQuote className="w-5 h-5" />Testimonials</CardTitle>
            <CardDescription>Cards shown on the homepage. {items.length} card{items.length === 1 ? "" : "s"} total — add or delete to change the count.</CardDescription>
          </div>
          <Button onClick={add} disabled={busy}><Plus className="w-4 h-4 mr-2" />Add Testimonial</Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <HomepageSectionToggle sectionKey="testimonials" label="Testimonials section" />
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
        ) : items.length === 0 ? (
          <p className="text-center py-12 text-sm text-muted-foreground">No testimonials yet. The testimonials section stays hidden on the homepage until you add one.</p>
        ) : items.map((t) => (
          <div key={t.id} className="rounded-xl border bg-background p-3 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <TestimonialAvatar name={t.name} photo={t.photo_url} size={48} />
              <Label htmlFor={`tp-${t.id}`} className="cursor-pointer">
                <Button variant="outline" size="sm" asChild disabled={busy}><span><Upload className="w-4 h-4 mr-2" />Photo</span></Button>
              </Label>
              <input id={`tp-${t.id}`} type="file" accept="image/*" className="hidden" onChange={(e) => upload(t, e)} disabled={busy} />
              <div className="ml-auto flex items-center gap-2">
                <Switch checked={t.is_active} onCheckedChange={(v) => { patchLocal(t.id, { is_active: v }); save(t, { is_active: v }); }} />
                <Button variant="ghost" size="icon" className="text-primary" onClick={() => remove(t)}><Trash2 className="w-4 h-4" /></Button>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Name</Label>
                <Input className="text-base" value={t.name} onChange={(e) => patchLocal(t.id, { name: e.target.value })} onBlur={() => save(t)} />
              </div>
              <div className="space-y-1">
                <Label>Sub name</Label>
                <Input className="text-base" value={t.sub_name} onChange={(e) => patchLocal(t.id, { sub_name: e.target.value })} onBlur={() => save(t)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Testimonial</Label>
              <Textarea className="text-base" rows={3} value={t.body} onChange={(e) => patchLocal(t.id, { body: e.target.value })} onBlur={() => save(t)} />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
};

const TestimonialsManager = () => (
  <Tabs defaultValue="cards" className="space-y-4">
    <TabsList>
      <TabsTrigger value="cards">Testimonial Cards</TabsTrigger>
      <TabsTrigger value="trusted">Trusted By Section</TabsTrigger>
    </TabsList>
    <TabsContent value="cards"><TestimonialCardsManager /></TabsContent>
    <TabsContent value="trusted"><TrustedShowcaseManager /></TabsContent>
  </Tabs>
);

export default TestimonialsManager;
