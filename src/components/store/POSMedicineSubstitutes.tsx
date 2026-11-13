import { useEffect, useMemo, useState } from "react";
import { Info, Plus, RotateCcw, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { loadMedicineReference, medicineReferenceKey, referenceSource, searchReferenceNames, type MedicineReference } from "@/lib/medicine-reference";
import { confirmedSubstituteChoice, findStockedSubstitutes, originalInventoryStatus, stockedMedicineChoices, type MedicineStockItem, type MedicineStockVariant, type MedicineCartQuantity, type StockedSubstitute } from "@/lib/medicine-substitutes";
import { effectiveVariantDates } from "@/lib/variant-entry";

const NOT_PROVIDED = "Data Not Found";
const SAFETY = "Dataset-listed alternative, not a verified equivalent. Pharmacist must verify ingredients, strength, dosage form, release type, prescription requirements and patient suitability before dispensing.";

function ReferenceDetails({ name, record, stock, stockedNames }: { name: string; record: MedicineReference | null; stock?: StockedSubstitute; stockedNames: Set<string> }) {
  const dates = stock?.variant ? effectiveVariantDates(stock.variant, stock.item) : stock?.item;
  const fields = [
    ["Prescription", record ? record.prescription === true ? "Required according to dataset" : record.prescription === false ? "Not required according to dataset" : "Data Not Found" : "Data Not Found"],
    ["Composition", record?.composition || NOT_PROVIDED],
    ["Listed uses", record?.uses.join("; ") || NOT_PROVIDED],
    ["Listed side effects", record?.sideEffects.join("; ") || NOT_PROVIDED],
    ["Chemical class", record?.chemicalClass || NOT_PROVIDED],
    ["Therapeutic class", record?.therapeuticClass || NOT_PROVIDED],
  ];
  return <section className="min-w-0 space-y-4">
    <h3 className="font-semibold text-base break-words">{name}</h3>
    <dl className="space-y-3 text-sm">{fields.map(([label, value]) => <div key={label}><dt className="font-medium text-muted-foreground">{label}</dt><dd className="mt-1 break-words">{value}</dd></div>)}</dl>
    <div className="text-sm"><h4 className="font-medium text-muted-foreground">Dataset-listed substitutes</h4>
      {record?.substitutes.length ? <ul className="mt-1 space-y-1">{record.substitutes.map((name, i) => <li key={`${name}-${i}`} className="break-words">{name} <span className="text-muted-foreground">— {stockedNames.has(medicineReferenceKey(name)) ? "Stocked" : "Not available in this store"}</span></li>)}</ul> : <p className="mt-1">{NOT_PROVIDED}</p>}
    </div>
    {stock && <div className="border-t border-border pt-3 text-sm space-y-1"><h4 className="font-semibold">Your store's stock</h4>
      <p>Stock left: {stock.remaining}{stock.variant ? ` · ${stock.variant.name}` : ""}</p>
      <p>Manufacturer: {stock.item.manufacturer || "Not recorded"}</p><p>Rack: {stock.item.rack_location || "Not recorded"}</p>
      <p>Batch: {stock.item.batch_number || "Not recorded"}</p>
      <p>MFG: {dates?.manufacture_date || "Unknown"}</p>
      <p>Expiry: {dates?.expiry_date || "Unknown"}</p>
    </div>}
  </section>;
}

interface Props {
  storeId: string;
  query: string;
  items: MedicineStockItem[];
  rawItems: MedicineStockItem[];
  variants: MedicineStockVariant[];
  cart: MedicineCartQuantity[];
  currency: string;
  isOnline: boolean;
  hasAvailableMatch: boolean;
  categoryHidden: boolean;
  showAll: () => void;
  onAdd: (item: MedicineStockItem, variant?: MedicineStockVariant) => void;
  onReturnToSearch: () => void;
}

export function POSMedicineSubstitutes({ storeId, query, items, rawItems, variants, cart, currency, isOnline, hasAvailableMatch, categoryHidden, showAll, onAdd, onReturnToSearch }: Props) {
  const [names, setNames] = useState<string[]>([]);
  const [original, setOriginal] = useState<MedicineReference | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [selectedName, setSelectedName] = useState("");
  const [panel, setPanel] = useState<{ name: string; choice?: StockedSubstitute; review: boolean } | null>(null);
  const [detail, setDetail] = useState<MedicineReference | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [detailRetry, setDetailRetry] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const key = medicineReferenceKey(query);
  const active = key.length >= 2 && !hasAvailableMatch;

  useEffect(() => { setSelectedName(""); setPanel(null); }, [key, storeId]);
  useEffect(() => {
    let alive = true;
    setNames([]); setOriginal(null); setError("");
    if (!active) { setLoading(false); return; }
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const matches = await searchReferenceNames(selectedName || query);
        if (!alive) return;
        setNames(matches);
        const exact = matches.find(name => medicineReferenceKey(name) === medicineReferenceKey(selectedName || query));
        if (exact) {
          const record = await loadMedicineReference(exact);
          if (alive) setOriginal(record);
        }
      } catch (err) { if (alive) setError(err instanceof Error ? err.message : "Medicine reference unavailable."); }
      finally { if (alive) setLoading(false); }
    }, 180);
    return () => { alive = false; clearTimeout(timer); };
  }, [active, query, selectedName, storeId, retry]);

  useEffect(() => {
    let alive = true;
    setDetail(null); setDetailError(""); setConfirmed(false);
    if (!panel) return;
    setDetailLoading(true);
    loadMedicineReference(panel.name).then(record => { if (alive) setDetail(record); })
      .catch(err => { if (alive) setDetailError(err instanceof Error ? err.message : "Medicine details unavailable."); })
      .finally(() => { if (alive) setDetailLoading(false); });
    return () => { alive = false; };
  }, [panel, detailRetry]);

  const choices = useMemo(() => original ? findStockedSubstitutes(original, items, variants, cart, storeId) : [], [original, items, variants, cart, storeId]);
  const stockedNames = new Set(stockedMedicineChoices(items, variants, cart, storeId).map(row => medicineReferenceKey(row.item.name)));
  const validChoice = panel?.choice && original ? confirmedSubstituteChoice(confirmed, original, panel.choice, items, variants, cart, storeId) : undefined;
  if (categoryHidden) return <div className="py-4 flex flex-wrap items-center gap-3 text-sm"><p>Matching medicines are in another category.</p><Button variant="outline" size="sm" onClick={showAll}>Show all categories</Button></div>;
  if (!active) return null;

  const openInfo = (name: string, choice?: StockedSubstitute, review = false) => setPanel({ name, choice, review });
  return <section aria-label="Medicine substitutes" className="py-4 space-y-4 min-w-0">
    {!isOnline && <p className="text-sm text-muted-foreground">Offline — availability is based on cached store stock.</p>}
    {loading ? <p role="status" className="text-sm text-muted-foreground">Checking medicine reference…</p> : error ? <div role="alert" className="flex flex-wrap items-center gap-2 text-sm"><p>{error}</p><Button variant="outline" size="sm" onClick={() => setRetry(n => n + 1)}><RotateCcw className="w-4 h-4 mr-2" />Retry</Button></div> : original ? <>
      <div className="flex items-start justify-between gap-3 border-b border-border pb-3"><div className="min-w-0"><p className="text-xs font-medium text-muted-foreground">Requested medicine</p><h3 className="font-semibold break-words">{original.name}</h3><p className="text-sm text-muted-foreground mt-1">{originalInventoryStatus(original.name, rawItems, storeId) === "missing" ? "Not in your inventory" : "In your inventory, but currently unavailable / out of stock"}</p></div><Button variant="ghost" size="icon" className="shrink-0" aria-label={`Information about ${original.name}`} title="Medicine information" onClick={() => openInfo(original.name)}><Info className="w-4 h-4" /></Button></div>
      <h4 className="font-medium text-sm">Dataset-listed substitutes available in your inventory</h4>
      {!original.substitutes.length ? <p className="text-sm text-muted-foreground">No substitutes listed in the dataset for this medicine.</p> : !choices.length ? <p className="text-sm text-muted-foreground">None of its listed substitutes are available in your inventory.</p> : <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">{choices.map(choice => <article key={`${choice.item.id}-${choice.variant?.id || "parent"}`} className="border border-border rounded-md p-4 min-w-0 bg-card space-y-3">
        <div className="flex justify-between gap-2 items-start"><h5 className="font-medium text-sm break-words min-w-0">{choice.item.name}{choice.variant && <span className="block text-muted-foreground text-xs mt-1">{choice.variant.name}</span>}</h5><Button size="icon" variant="ghost" className="shrink-0 h-8 w-8" aria-label={`Information about ${choice.item.name}`} title="Medicine information" onClick={() => openInfo(choice.item.name, choice)}><Info className="w-4 h-4" /></Button></div>
        <div className="flex flex-wrap justify-between gap-2 text-sm"><span className="font-semibold text-primary">{currency}{Number(choice.variant?.price ?? choice.item.price).toFixed(2)}</span><span className="text-muted-foreground">{choice.remaining} left</span></div>
        <div className="text-xs text-muted-foreground break-words"><p>Manufacturer: {choice.item.manufacturer || "Not recorded"}</p><p>Rack: {choice.item.rack_location || "Not recorded"}</p></div>
        <Button variant="outline" className="w-full" onClick={() => openInfo(choice.item.name, choice, true)}><Plus className="w-4 h-4 mr-2" />Review &amp; add</Button>
      </article>)}</div>}
      <p className="text-xs text-muted-foreground flex items-start gap-2"><ShieldAlert className="w-4 h-4 shrink-0" />{SAFETY}</p>
    </> : names.length ? <><h3 className="text-sm font-medium">Select the requested medicine</h3><div className="flex flex-col items-stretch gap-1">{names.map(name => <Button key={name} variant="ghost" className="justify-start h-auto min-h-10 text-left whitespace-normal break-words" onClick={() => setSelectedName(name)}>{name}</Button>)}</div></> : <p className="text-sm text-muted-foreground">No matching medicine in your inventory or the reference dataset.</p>}

    <Dialog open={!!panel} onOpenChange={open => { if (!open) setPanel(null); }}>
      <DialogContent onCloseAutoFocus={event => { event.preventDefault(); onReturnToSearch(); }} className="block space-y-4 w-[calc(100%-2rem)] max-w-3xl max-h-[85dvh] overflow-y-auto" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{panel?.review ? "Review medicine substitute" : "Medicine information"}</DialogTitle></DialogHeader>
        <div className="border border-border bg-muted/40 p-3 rounded-md text-sm flex gap-2 items-start"><ShieldAlert className="text-primary shrink-0 w-5 h-5" /><p>{SAFETY}</p></div>
        {detailLoading ? <p role="status">Loading medicine details…</p> : detailError ? <div role="alert" className="space-y-2"><p>{detailError}</p><Button variant="outline" onClick={() => setDetailRetry(n => n + 1)}>Retry details</Button></div> : panel && <div className={panel.review ? "grid md:grid-cols-2 gap-6" : "grid gap-6"}>
          {panel.review && original && <ReferenceDetails name={original.name} record={original} stockedNames={stockedNames} />}
          <ReferenceDetails name={panel.name} record={detail} stock={panel.choice} stockedNames={stockedNames} />
        </div>}
        <p className="text-xs text-muted-foreground break-words">Source: {referenceSource.source} · Version {referenceSource.version}. Spreadsheet text may be incomplete; unknown fields have not been inferred.</p>
        {panel?.choice && <p className="text-sm font-semibold">Your price: {currency}{Number(panel.choice.variant?.price ?? panel.choice.item.price).toFixed(2)}</p>}
        {panel?.review && <div className="border-t border-border pt-4 space-y-4"><div className="flex items-start gap-3"><Checkbox id="medicine-pharmacist-confirm" checked={confirmed} onCheckedChange={value => setConfirmed(value === true)} disabled={detailLoading || !!detailError} /><Label htmlFor="medicine-pharmacist-confirm" className="text-sm leading-relaxed">I confirm that a pharmacist has reviewed this substitution, including the prescription and patient suitability.</Label></div>
          {!choices.some(choice => choice.item.id === panel.choice?.item.id && choice.variant?.id === panel.choice?.variant?.id) && <p role="alert" className="text-sm text-destructive">This stock is no longer available for substitution.</p>}
          <Button className="w-full sm:w-auto" disabled={!validChoice || detailLoading || !!detailError} onClick={() => { if (!validChoice) return; onAdd(validChoice.item, validChoice.variant); setPanel(null); }}><Plus className="w-4 h-4 mr-2" />Add selected medicine</Button>
        </div>}
      </DialogContent>
    </Dialog>
  </section>;
}