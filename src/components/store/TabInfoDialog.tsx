import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { INVENTORY_TAB_INFO, INVENTORY_TAB_PREVENTS } from '@/lib/tab-info-content';

const Section = ({ title, items }: { title: string; items: string[] }) => (
  <div className="space-y-1.5">
    <h4 className="text-sm font-semibold">{title}</h4>
    <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{items.map(i => <li key={i}>{i}</li>)}</ul>
  </div>
);

export function TabInfoDialog({ tab }: { tab: string }) {
  const info = INVENTORY_TAB_INFO[tab];
  if (!info) return null;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="icon" className="shrink-0 h-10 w-10 rounded-xl bg-background" aria-label={`About ${info.title}`} title={`About ${info.title}`}><Info className="h-4 w-4" /></Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Info className="h-5 w-5" />{info.title}</DialogTitle>
          <DialogDescription>{info.purpose}</DialogDescription>
        </DialogHeader>
        <Section title="Used for" items={info.usedFor} />
        <Section title="How it works" items={info.howItWorks} />
        {INVENTORY_TAB_PREVENTS[tab] && <Section title="Helps you avoid" items={INVENTORY_TAB_PREVENTS[tab]} />}
      </DialogContent>
    </Dialog>
  );
}
