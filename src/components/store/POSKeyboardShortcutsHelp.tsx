import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Keyboard } from "lucide-react";

const Key = ({ children }: { children: React.ReactNode }) => (
  <kbd className="inline-flex min-w-[28px] items-center justify-center rounded border border-border bg-muted px-1.5 py-0.5 text-[11px] font-mono font-semibold text-foreground shadow-sm">
    {children}
  </kbd>
);

const Row = ({ keys, desc }: { keys: React.ReactNode; desc: string }) => (
  <div className="flex items-start justify-between gap-4 py-2 border-b border-border/50 last:border-0">
    <div className="flex flex-wrap items-center gap-1">{keys}</div>
    <p className="text-sm text-muted-foreground text-right flex-1">{desc}</p>
  </div>
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="space-y-1">
    <h3 className="text-sm font-semibold text-foreground">{title}</h3>
    <div className="rounded-lg border border-border bg-card/50 px-3">{children}</div>
  </div>
);

export const POSKeyboardShortcutsHelp = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" className="gap-2" onClick={() => setOpen(true)}>
        <Keyboard className="h-4 w-4" />
        Keyboard Shortcuts
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Keyboard className="h-5 w-5 text-primary" />
              POS Keyboard Shortcuts
            </DialogTitle>
            <DialogDescription>
              Speed up billing — use the keyboard to search, browse, and add items without touching the mouse.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-2">
            <Section title="Catalog Search & Browse">
              <Row keys={<><Key>/</Key> or <Key>Ctrl</Key>+<Key>K</Key></>} desc="Focus the catalog search bar" />
              <Row keys={<Key>↓</Key>} desc="From search, move focus into the catalog item grid" />
              <Row keys={<><Key>←</Key> <Key>→</Key> <Key>↑</Key> <Key>↓</Key></>} desc="Navigate between catalog item cards" />
              <Row keys={<Key>Enter</Key>} desc="Add the highlighted catalog item to the cart" />
              <Row keys={<Key>Tab</Key>} desc="Cycle through size/variant buttons on a multi-size item" />
              <Row keys={<Key>Enter</Key>} desc="Add the highlighted size/variant to the cart" />
              <Row keys={<Key>Esc</Key>} desc="Return focus to the search bar" />
            </Section>

            <Section title="Customer Name Field (in Complete Order)">
              <Row keys={<Key>↓</Key>} desc="Open / move down through customer suggestions" />
              <Row keys={<Key>↑</Key>} desc="Move up through customer suggestions" />
              <Row keys={<Key>Enter</Key>} desc="Select highlighted customer (auto-fills phone & wallet)" />
              <Row keys={<Key>Esc</Key>} desc="Close the suggestions dropdown" />
              <Row keys={<Key>Tab</Key>} desc="Move to the next field (Phone Number)" />
            </Section>

            <Section title="Complete Order — Field Navigation">
              <Row keys={<Key>Tab</Key>} desc="Move between fields: Table → Customer Name → Phone → Payment Method → Pay" />
              <Row keys={<><Key>Shift</Key>+<Key>Tab</Key></>} desc="Move to the previous field" />
              <Row keys={<Key>↓</Key>} desc="Open the Table dropdown / Customer suggestions" />
              <Row keys={<><Key>↑</Key> <Key>↓</Key></>} desc="Navigate items inside an open dropdown" />
              <Row keys={<Key>Enter</Key>} desc="Confirm the highlighted dropdown item" />
              <Row keys={<><Key>←</Key> <Key>→</Key></>} desc="Move between Payment Method buttons (Cash / UPI / Card / Due / Wallet)" />
              <Row keys={<Key>Space</Key>} desc="Trigger the Pay button (works anywhere in the dialog except text inputs)" />
              <Row keys={<>Type digits</>} desc="Enter the amount for the focused payment / partial field" />
              <Row keys={<>Mouse wheel</>} desc="Disabled on Partial — value only changes via keyboard" />
            </Section>


            <Section title="General">
              <Row keys={<Key>Enter</Key>} desc="Confirm dropdown selection / submit focused input action" />
              <Row keys={<Key>Space</Key>} desc="Open Add Order dialog (from cart) · Trigger Pay button (inside dialog). Never activates focused fields/buttons." />
              <Row keys={<Key>Tab</Key>} desc="Move forward between fields and buttons" />
              <Row keys={<Key>Esc</Key>} desc="Close dialogs and dropdowns" />
            </Section>

            <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">💡 Tip:</span>{" "}
              Workflow — <Key>/</Key> search → <Key>↓</Key> + <Key>Enter</Key> to add items → <Key>Space</Key> on <strong>Add Order</strong> → <Key>Tab</Key> through Table, Customer, Phone, Payment → <Key>Space</Key> on <strong>Pay</strong>.
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default POSKeyboardShortcutsHelp;
