import { useEffect, useState } from "react";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { getHeadAdminCreds } from "@/lib/head-admin-session";
import { useToast } from "@/hooks/use-toast";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Loader2 } from "lucide-react";

const TABLE = "medico_homepage_sections";

type SectionRow = { id: string; section_key: string; is_visible: boolean };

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

const HomepageSectionToggle = ({ sectionKey, label }: { sectionKey: string; label: string }) => {
  const { toast } = useToast();
  const [row, setRow] = useState<SectionRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const { data, error } = await callManage("list");
      if (!error) {
        const rows = ((data as any)?.data as SectionRow[]) || [];
        setRow(rows.find((r) => r.section_key === sectionKey) ?? null);
      }
      setLoading(false);
    })();
  }, [sectionKey]);

  const toggle = async (v: boolean) => {
    setBusy(true);
    const { data, error } = await callManage("set_section", { payload: { section_key: sectionKey, is_visible: v } });
    if (error) {
      toast({ title: "Save failed", description: error.message, variant: "destructive" });
    } else {
      setRow(((data as any)?.data as SectionRow) ?? { id: row?.id ?? "", section_key: sectionKey, is_visible: v });
      toast({ title: `${label} ${v ? "is now shown" : "is now hidden"} on the homepage` });
    }
    setBusy(false);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-background p-3">
      <div className="min-w-0">
        <Label>Show {label} on homepage</Label>
        <p className="text-xs text-muted-foreground">Turn off to hide this whole section on the homepage.</p>
      </div>
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
      ) : (
        <Switch checked={row?.is_visible ?? true} disabled={busy} onCheckedChange={toggle} />
      )}
    </div>
  );
};

export default HomepageSectionToggle;
