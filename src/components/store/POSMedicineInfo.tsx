import { useEffect, useState } from "react";
import { Info, RotateCcw, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { loadMedicineReference, referenceSource, type MedicineReference } from "@/lib/medicine-reference";

const NOT_PROVIDED = "Not provided in spreadsheet";

export function POSMedicineInfo({ name, onReturnToSearch }: { name: string; onReturnToSearch: () => void }) {
  const [open, setOpen] = useState(false);
  const [record, setRecord] = useState<MedicineReference | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setRecord(null);
    setError("");
    setLoading(true);
    loadMedicineReference(name)
      .then(value => { if (active) setRecord(value); })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : "Medicine information unavailable."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open, name, retry]);

  const fields = [
    ["Composition", record?.composition || NOT_PROVIDED],
    ["Use cases", record?.uses.join("; ") || NOT_PROVIDED],
    ["Action", NOT_PROVIDED],
    ["Therapeutic class", record?.therapeuticClass || NOT_PROVIDED],
    ["Chemical class", record?.chemicalClass || NOT_PROVIDED],
    ["Side effects", record?.sideEffects.join("; ") || NOT_PROVIDED],
    ["Prescription", record?.prescription === true ? "Required according to spreadsheet" : record?.prescription === false ? "Not required according to spreadsheet" : NOT_PROVIDED],
  ];

  return <>
    <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-primary" aria-label={`Information about ${name}`} title="Medicine information" onClick={() => setOpen(true)}>
      <Info className="h-4 w-4" />
    </Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="block w-[calc(100%-2rem)] max-w-lg max-h-[85dvh] overflow-y-auto space-y-4" aria-describedby={undefined} onCloseAutoFocus={event => { event.preventDefault(); onReturnToSearch(); }}>
        <DialogHeader><DialogTitle>Medicine information</DialogTitle></DialogHeader>
        <h3 className="font-semibold text-base break-words">{name}</h3>
        {loading ? <p role="status" className="text-sm text-muted-foreground">Loading medicine details…</p> : error ? <div role="alert" className="space-y-3 text-sm"><p>{error}</p><Button variant="outline" size="sm" onClick={() => setRetry(value => value + 1)}><RotateCcw className="h-4 w-4 mr-2" />Retry</Button></div> : <>
          {!record && <p className="text-sm text-muted-foreground">No exact medicine-name match in the spreadsheet. Details from similarly named medicines have not been used.</p>}
          <dl className="space-y-4 text-sm">{fields.map(([label, value]) => <div key={label}><dt className="font-medium text-muted-foreground">{label}</dt><dd className="mt-1 break-words">{value}</dd></div>)}</dl>
          <p className="text-xs text-muted-foreground">The supplied spreadsheet does not include an action field.</p>
        </>}
        <div className="flex items-start gap-2 border-t border-border pt-3 text-xs text-muted-foreground"><ShieldAlert className="h-4 w-4 shrink-0 text-primary" /><p>Reference information only. A pharmacist must verify prescription requirements and patient suitability before dispensing.</p></div>
        <p className="text-xs text-muted-foreground break-words">Source: {referenceSource.source} · Version {referenceSource.version}. Missing information is not inferred.</p>
      </DialogContent>
    </Dialog>
  </>;
}