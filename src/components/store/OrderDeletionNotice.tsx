import { Info, ExternalLink } from "lucide-react";
import bisionnResponsibleUseLogo from "@/assets/bisionn-responsible-use-logo.png.asset.json";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function OrderDeletionNotice() {
  return (
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Bill deletion disclaimer" title="Bill deletion disclaimer">
              <Info className="h-4 w-4" />
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[85dvh] overflow-y-auto">
            <DialogHeader className="space-y-3 border-b pb-5 text-left">
              <DialogTitle className="text-xl leading-snug">Bill Deletion — Responsible Use</DialogTitle>
              <DialogDescription className="text-sm leading-relaxed">For genuine business corrections, not tax avoidance or concealment.</DialogDescription>
            </DialogHeader>
            <div className="space-y-5 text-sm leading-relaxed text-muted-foreground">
              <p><span className="font-medium text-foreground">MEDIco Local</span>, a business management and billing software product of <span className="font-medium text-foreground">BISIONN</span>, provides bill deletion functionality solely to correct genuine business mistakes, such as duplicate bills, incorrect entries, accidental bill creation or billing miscalculations.</p>
              <section className="space-y-2 border-l-2 border-destructive pl-4" aria-labelledby="deletion-prohibited-use">
                <h3 id="deletion-prohibited-use" className="font-semibold text-destructive">Prohibited Use</h3>
                <p>BISIONN strictly prohibits using this feature to evade GST or other taxes, conceal sales, falsify accounts, manipulate financial records or mislead tax authorities in India or any other country.</p>
              </section>
              <section className="space-y-2" aria-labelledby="deletion-accountability">
                <h3 id="deletion-accountability" className="font-semibold text-foreground">Deletion History &amp; Accountability</h3>
                <p>All deleted bills remain recorded in MEDIco Local&apos;s Deleted Bills history. Records include the original bill details, amount, deletion reason, date and time, person initiating the deletion and administrator approval details, where applicable.</p>
              </section>
              <section className="space-y-2" aria-labelledby="deletion-legal-compliance">
                <h3 id="deletion-legal-compliance" className="font-semibold text-foreground">GST &amp; Legal Compliance</h3>
                <p className="font-medium text-foreground">Deleting a bill in MEDIco Local does not automatically cancel an issued tax invoice, reverse a GST liability or remove any statutory obligation.</p>
                <p>Any required invoice cancellation, amendment, credit note, debit note, refund documentation or tax filing adjustment must be handled separately in accordance with applicable laws and regulations.</p>
                <h4 className="pt-1 font-medium text-foreground">Official Government References</h4>
                <ul className="space-y-2">
                  {[
                    ["CBIC – GST Invoice Rules", "https://cbic-gst.gov.in/gst-invoice-rules.html"],
                    ["CGST Act – Section 34 (Credit and Debit Notes)", "https://cbic-gst.gov.in/pdf/CGST-Act-Updated-31082021.pdf"],
                    ["GST E-Invoice Portal", "https://einvoice.gst.gov.in/"],
                  ].map(([label, href]) => (
                    <li key={href}>
                      <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-start gap-2 text-primary underline underline-offset-4 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                        <span className="min-w-0 break-words">{label}</span>
                        <ExternalLink className="mt-1 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
              <section className="space-y-2" aria-labelledby="deletion-user-responsibility">
                <h3 id="deletion-user-responsibility" className="font-semibold text-foreground">User Responsibility</h3>
                <p>You are responsible for ensuring that you and your employees use this feature lawfully and maintain accurate business, financial and tax records.</p>
                <p>If you are unsure about the correct accounting or tax treatment of a bill correction, cancellation or refund, consult a qualified Chartered Accountant (CA) or GST professional.</p>
              </section>
            </div>
            <footer className="flex items-center gap-3 border-t pt-4 text-xs leading-relaxed text-muted-foreground">
              <img src={bisionnResponsibleUseLogo.url} alt="BISIONN" className="h-auto w-20 max-w-full shrink-0 object-contain" />
              <span aria-hidden="true" className="h-8 w-px shrink-0 bg-border" />
              <span className="min-w-0">Building the Operating System for Every Business</span>
            </footer>
          </DialogContent>
        </Dialog>
  );
}
