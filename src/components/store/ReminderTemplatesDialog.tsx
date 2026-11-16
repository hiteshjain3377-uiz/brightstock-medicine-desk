import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Star } from "lucide-react";
import { ReminderTemplate } from "@/lib/reminder-templates";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  templates: ReminderTemplate[];
}

export function ReminderTemplatesDialog({ open, onOpenChange, templates }: Props) {
  const [activeId, setActiveId] = useState<string>("");

  useEffect(() => {
    if (open) setActiveId(templates[0]?.id || "");
  }, [open, templates]);

  const active = templates.find((t) => t.id === activeId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Reminder Messages</DialogTitle></DialogHeader>
        <div className="grid gap-4 md:grid-cols-[200px_1fr]">
          <div className="space-y-2">
            {templates.map((t) => (
              <Button key={t.id} variant="outline" onClick={() => setActiveId(t.id)}
                className={`h-auto w-full justify-start rounded-md border px-3 py-2 text-left text-sm ${t.id === activeId ? "border-primary bg-primary/5" : "border-border"}`}>
                <div className="flex items-center gap-1">
                  <span className="truncate flex-1">{t.name}</span>
                  {t.is_default && <Star className="w-3 h-3 fill-primary text-primary shrink-0" />}
                </div>
              </Button>
            ))}
          </div>
          {active ? (
            <div className="space-y-3 min-w-0">
              <div className="space-y-1">
                <Label htmlFor="reminder-template-name">Name</Label>
                <Input id="reminder-template-name" value={active.name} readOnly />
              </div>
              <div className="space-y-1">
                <Label htmlFor="reminder-template-message">Message</Label>
                <Textarea id="reminder-template-message" rows={8} value={active.body} readOnly />
              </div>
              {active.links.length > 0 && <div className="space-y-2">
                <Label>Links</Label>
                {active.links.map((l, i) => (
                  <div key={i} className="flex gap-2">
                    <Input aria-label="Link label" value={l.label} className="w-1/3" readOnly />
                    <Input aria-label="Link URL" value={l.url} readOnly />
                  </div>
                ))}
              </div>}
            </div>
          ) : <p className="text-sm text-muted-foreground">No reminder messages available.</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
