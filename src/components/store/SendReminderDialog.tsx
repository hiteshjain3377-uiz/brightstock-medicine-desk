import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MessageCircle, Settings2 } from "lucide-react";
import { ReminderContext, ReminderTemplate, renderReminder } from "@/lib/reminder-templates";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  customerName: string;
  templates: ReminderTemplate[];
  context: ReminderContext;
  onManage: () => void;
  onSend: (message: string, template: ReminderTemplate | undefined) => void;
}

export function SendReminderDialog({ open, onOpenChange, customerName, templates, context, onManage, onSend }: Props) {
  const [templateId, setTemplateId] = useState("");
  const template = templates.find((t) => t.id === templateId);
  const rendered = useMemo(() => (template ? renderReminder(template.body, template.links, context) : ""), [template, context]);

  useEffect(() => {
    if (open) setTemplateId((templates.find((t) => t.is_default) || templates[0])?.id || "");
  }, [open, templates]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Send reminder to {customerName}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="flex items-end gap-2">
            <div className="flex-1 space-y-1 min-w-0">
              <Label>Message template</Label>
              <Select value={templateId} onValueChange={setTemplateId}>
                <SelectTrigger><SelectValue placeholder="Choose a template" /></SelectTrigger>
                <SelectContent>
                  {templates.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}{t.is_default ? " (default)" : ""}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button variant="outline" size="icon" title="View reminder messages" aria-label="View reminder messages" onClick={onManage}><Settings2 className="w-4 h-4" /></Button>
          </div>
          <div className="space-y-1">
            <Label htmlFor="reminder-send-preview">Preview</Label>
            <Textarea id="reminder-send-preview" rows={10} value={rendered} readOnly />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!rendered.trim()} onClick={() => onSend(rendered.trim(), template)}>
            <MessageCircle className="w-4 h-4 mr-2" />Send on WhatsApp
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
