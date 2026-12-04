import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Plus, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PILL_TABS_LIST, PILL_TAB_TRIGGER } from "@/lib/pill-tabs";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  BASE_UNIT_OPTIONS,
  CONTENT_UNIT_OPTIONS,
  DEFAULT_LOW_STOCK,
  GST_RATE_OPTIONS,
  PACK_UNIT_OPTIONS,
  PURCHASE_UNIT_OPTIONS,
  STOCK_CATEGORIES,
  TAX_MODE_OPTIONS,
  formatStockLabel,
  round2,
  saveStockItem,
  type StockItem,
  type StockItemInput,
  type TaxMode,
} from "@/lib/local-expenses";

type StockMode = "units" | "packs";
type Tab = "basics" | "payment" | "receipt" | "extras";

interface StockForm {
  name: string;
  category: string;
  manufacturer: string;
  rack_location: string;
  base_unit: string;
  pack_unit: string;
  units_per_pack: string;
  content_size: string;
  content_size_unit: string;
  allow_loose_sale: boolean;
  stock_mode: StockMode;
  stock_qty: string;
  mrp: string;
  cost_price: string;
  selling_price: string;
  gst_rate: string;
  tax_mode: TaxMode;
  hsn_code: string;
  purchase_unit: string;
  vendor_name: string;
  invoice_number: string;
  batch_number: string;
  manufacture_date: string;
  expiry_date: string;
  sku: string;
  barcode: string;
  min_stock: string;
  is_available: boolean;
  notes: string;
}

const TABS: { value: Tab; label: string }[] = [
  { value: "basics", label: "Basics" },
  { value: "payment", label: "Payment" },
  { value: "receipt", label: "Vendor & Receipt" },
  { value: "extras", label: "Extras" },
];

const STOCK_MODE_OPTIONS = [
  { value: "units", label: "Units" },
  { value: "packs", label: "Packs" },
];

const strOptions = (list: readonly string[]) => list.map((v) => ({ value: v, label: v }));
const GST_OPTIONS = GST_RATE_OPTIONS.map((r) => ({ value: String(r), label: r === 0 ? "No GST" : `${r}%` }));

const blankForm = (): StockForm => ({
  name: "",
  category: STOCK_CATEGORIES[0],
  manufacturer: "",
  rack_location: "",
  base_unit: "Smallest unit",
  pack_unit: "Pack",
  units_per_pack: "1",
  content_size: "",
  content_size_unit: "ml",
  allow_loose_sale: false,
  stock_mode: "units",
  stock_qty: "",
  mrp: "",
  cost_price: "",
  selling_price: "",
  gst_rate: "0",
  tax_mode: "exclusive",
  hsn_code: "",
  purchase_unit: "Unit",
  vendor_name: "",
  invoice_number: "",
  batch_number: "",
  manufacture_date: "",
  expiry_date: "",
  sku: "",
  barcode: "",
  min_stock: String(DEFAULT_LOW_STOCK),
  is_available: true,
  notes: "",
});

const formFromItem = (item: StockItem): StockForm => ({
  name: item.name,
  category: item.category || STOCK_CATEGORIES[0],
  manufacturer: item.manufacturer,
  rack_location: item.rack_location,
  base_unit: item.base_unit,
  pack_unit: item.pack_unit,
  units_per_pack: String(item.units_per_pack),
  content_size: item.content_size == null ? "" : String(item.content_size),
  content_size_unit: item.content_size_unit || "ml",
  allow_loose_sale: item.allow_loose_sale,
  stock_mode: "units",
  stock_qty: String(item.stock),
  mrp: String(item.mrp),
  cost_price: String(item.cost_price),
  selling_price: String(item.selling_price),
  gst_rate: String(item.gst_rate),
  tax_mode: item.tax_mode,
  hsn_code: item.hsn_code,
  purchase_unit: item.purchase_unit,
  vendor_name: item.vendor_name,
  invoice_number: item.invoice_number,
  batch_number: item.batch_number,
  manufacture_date: item.manufacture_date,
  expiry_date: item.expiry_date,
  sku: item.sku,
  barcode: item.barcode,
  min_stock: String(item.min_stock),
  is_available: item.is_available,
  notes: item.notes,
});

/** Empty optional number counts as 0. */
const optionalNumber = (v: string) => (v.trim() === "" ? 0 : Number(v));
const isValidAmount = (n: number) => Number.isFinite(n) && n >= 0;

function Field({
  id,
  label,
  required,
  className,
  children,
}: {
  id?: string;
  label: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`min-w-0 space-y-1.5 ${className ?? ""}`}>
      <Label htmlFor={id}>
        {label}
        {required ? " *" : ""}
      </Label>
      {children}
    </div>
  );
}

function PlainSelect({
  id,
  value,
  onValueChange,
  options,
}: {
  id?: string;
  value: string;
  onValueChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger id={id} className="w-full text-base">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function ExpensesAddItem({
  storeId,
  open,
  onOpenChange,
  item,
  onSaved,
}: {
  storeId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: StockItem | null;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const [form, setForm] = useState<StockForm>(blankForm);
  const [tab, setTab] = useState<Tab>("basics");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(item ? formFromItem(item) : blankForm());
    setTab("basics");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item?.id]);

  const set = <K extends keyof StockForm>(key: K, value: StockForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  // Packing & stock, derived live from the form.
  const unitsRaw = Number(form.units_per_pack);
  const unitsPerPack = Number.isInteger(unitsRaw) && unitsRaw >= 1 ? unitsRaw : 1;
  const qtyNum = Number(form.stock_qty) || 0;
  const baseStock = round2(form.stock_mode === "packs" ? qtyNum * unitsPerPack : qtyNum);
  const stockPreview = formatStockLabel({
    stock: baseStock,
    units_per_pack: unitsPerPack,
    pack_unit: form.pack_unit,
    base_unit: form.base_unit,
  });

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const problem = !form.name.trim()
      ? "Enter the item name."
      : !(Number.isInteger(unitsRaw) && unitsRaw >= 1)
        ? "Units per pack must be a whole number, 1 or more."
        : form.mrp.trim() === "" || !isValidAmount(Number(form.mrp))
          ? "Enter a valid MRP per unit."
          : !isValidAmount(optionalNumber(form.cost_price))
            ? "Enter a valid cost price."
            : !isValidAmount(optionalNumber(form.selling_price))
              ? "Enter a valid selling price."
              : !isValidAmount(optionalNumber(form.stock_qty))
                ? "Enter a valid stock quantity."
                : !isValidAmount(optionalNumber(form.min_stock))
                  ? "Enter a valid low-stock level."
                  : !isValidAmount(optionalNumber(form.content_size))
                    ? "Enter a valid content size."
                    : "";
    if (problem) {
      toast({ title: "Check the item", description: problem, variant: "destructive" });
      return;
    }

    const input: StockItemInput = {
      name: form.name.trim(),
      category: form.category,
      manufacturer: form.manufacturer.trim(),
      rack_location: form.rack_location.trim(),
      base_unit: form.base_unit,
      pack_unit: form.pack_unit,
      units_per_pack: unitsPerPack,
      content_size: form.content_size.trim() === "" ? null : round2(Number(form.content_size)),
      content_size_unit: form.content_size.trim() === "" ? "" : form.content_size_unit,
      allow_loose_sale: form.allow_loose_sale,
      mrp: round2(Number(form.mrp)),
      cost_price: round2(optionalNumber(form.cost_price)),
      selling_price: round2(optionalNumber(form.selling_price)),
      gst_rate: Number(form.gst_rate) || 0,
      tax_mode: form.tax_mode,
      hsn_code: form.hsn_code.trim(),
      purchase_unit: form.purchase_unit,
      vendor_name: form.vendor_name.trim(),
      invoice_number: form.invoice_number.trim(),
      batch_number: form.batch_number.trim(),
      manufacture_date: form.manufacture_date,
      expiry_date: form.expiry_date,
      sku: form.sku.trim(),
      barcode: form.barcode.trim(),
      stock: baseStock,
      min_stock: round2(optionalNumber(form.min_stock)),
      is_available: form.is_available,
      notes: form.notes.trim(),
    };

    setSaving(true);
    try {
      await saveStockItem(storeId, input, item?.id);
      toast({ title: item ? "Item updated" : "Item added" });
      onOpenChange(false);
      onSaved();
    } catch (err) {
      toast({ title: "Could not save item", description: String(err), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] min-w-0 overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{item ? "Edit Inventory Item" : "Add Inventory Item"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="min-w-0">
          <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="min-w-0">
            <TabsList className={PILL_TABS_LIST + " grid grid-cols-2 sm:grid-cols-4"}>
              {TABS.map((t) => (
                <TabsTrigger key={t.value} value={t.value} type="button" className={PILL_TAB_TRIGGER + " whitespace-normal"}>
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>

            <TabsContent value="basics" className="mt-4 min-w-0">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field id="stock-name" label="Item name" required className="sm:col-span-2">
                  <Input
                    id="stock-name"
                    placeholder="e.g. Paracetamol 500mg Tablet"
                    className="w-full text-base"
                    value={form.name}
                    onChange={(e) => set("name", e.target.value)}
                  />
                </Field>
                <Field id="stock-category" label="Category">
                  <PlainSelect
                    id="stock-category"
                    value={form.category}
                    onValueChange={(v) => set("category", v)}
                    options={strOptions(STOCK_CATEGORIES)}
                  />
                </Field>
                <Field id="stock-manufacturer" label="Manufacturer">
                  <Input
                    id="stock-manufacturer"
                    placeholder="Manufacturer"
                    className="w-full text-base"
                    value={form.manufacturer}
                    onChange={(e) => set("manufacturer", e.target.value)}
                  />
                </Field>
                <Field id="stock-rack" label="Rack / Location">
                  <Input
                    id="stock-rack"
                    placeholder="e.g. A-12"
                    className="w-full text-base"
                    value={form.rack_location}
                    onChange={(e) => set("rack_location", e.target.value)}
                  />
                </Field>

                <div className="min-w-0 space-y-4 rounded-lg border p-4 sm:col-span-2">
                  <p className="text-sm font-semibold">Packing &amp; stock</p>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field id="stock-base-unit" label="Base unit">
                      <PlainSelect
                        id="stock-base-unit"
                        value={form.base_unit}
                        onValueChange={(v) => set("base_unit", v)}
                        options={strOptions(BASE_UNIT_OPTIONS)}
                      />
                    </Field>
                    <Field id="stock-pack-unit" label="Pack unit">
                      <PlainSelect
                        id="stock-pack-unit"
                        value={form.pack_unit}
                        onValueChange={(v) => set("pack_unit", v)}
                        options={strOptions(PACK_UNIT_OPTIONS)}
                      />
                    </Field>
                    <Field id="stock-units-per-pack" label="Units per pack" required>
                      <Input
                        id="stock-units-per-pack"
                        type="number"
                        inputMode="numeric"
                        min="1"
                        step="1"
                        className="w-full text-base"
                        value={form.units_per_pack}
                        onChange={(e) => set("units_per_pack", e.target.value)}
                      />
                    </Field>
                    <Field id="stock-content-size" label="Content size (optional)">
                      <div className="flex min-w-0 gap-2">
                        <Input
                          id="stock-content-size"
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="any"
                          placeholder="e.g. 100"
                          className="min-w-0 flex-1 text-base"
                          value={form.content_size}
                          onChange={(e) => set("content_size", e.target.value)}
                        />
                        <div className="w-24 shrink-0">
                          <PlainSelect
                            value={form.content_size_unit}
                            onValueChange={(v) => set("content_size_unit", v)}
                            options={strOptions(CONTENT_UNIT_OPTIONS)}
                          />
                        </div>
                      </div>
                    </Field>

                    <div className="flex min-w-0 items-start gap-3 sm:col-span-2">
                      <Switch
                        id="stock-loose"
                        checked={form.allow_loose_sale}
                        onCheckedChange={(v) => set("allow_loose_sale", v)}
                        className="mt-0.5"
                      />
                      <div className="min-w-0">
                        <Label htmlFor="stock-loose">Allow loose sale</Label>
                        <p className="text-xs text-muted-foreground">
                          Lets you sell part of a pack, e.g. 4 tablets from a strip.
                        </p>
                      </div>
                    </div>

                    <Field id="stock-mode" label="Add stock as">
                      <PlainSelect
                        id="stock-mode"
                        value={form.stock_mode}
                        onValueChange={(v) => set("stock_mode", v as StockMode)}
                        options={STOCK_MODE_OPTIONS}
                      />
                    </Field>
                    <Field id="stock-qty" label="Stock quantity">
                      <Input
                        id="stock-qty"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        placeholder="Qty"
                        className="w-full text-base"
                        value={form.stock_qty}
                        onChange={(e) => set("stock_qty", e.target.value)}
                      />
                    </Field>
                    <p className="rounded-md bg-muted px-3 py-2 text-sm sm:col-span-2">{stockPreview} in stock.</p>
                  </div>
                </div>

                <Field id="stock-mrp" label="MRP per unit (₹)" required>
                  <Input
                    id="stock-mrp"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    placeholder="Price"
                    className="w-full text-base"
                    value={form.mrp}
                    onChange={(e) => set("mrp", e.target.value)}
                  />
                </Field>
              </div>
            </TabsContent>

            <TabsContent value="payment" className="mt-4 min-w-0">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field id="stock-cost" label="Cost per unit (₹)">
                  <Input
                    id="stock-cost"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    placeholder="Price"
                    className="w-full text-base"
                    value={form.cost_price}
                    onChange={(e) => set("cost_price", e.target.value)}
                  />
                </Field>
                <Field id="stock-selling" label="Selling price per unit (₹)">
                  <Input
                    id="stock-selling"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    placeholder="Price"
                    className="w-full text-base"
                    value={form.selling_price}
                    onChange={(e) => set("selling_price", e.target.value)}
                  />
                </Field>
                <Field id="stock-gst" label="GST %">
                  <PlainSelect
                    id="stock-gst"
                    value={form.gst_rate}
                    onValueChange={(v) => set("gst_rate", v)}
                    options={GST_OPTIONS}
                  />
                </Field>
                <Field id="stock-tax-mode" label="Tax mode">
                  <PlainSelect
                    id="stock-tax-mode"
                    value={form.tax_mode}
                    onValueChange={(v) => set("tax_mode", v as TaxMode)}
                    options={TAX_MODE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
                  />
                </Field>
                <Field id="stock-hsn" label="HSN code">
                  <Input
                    id="stock-hsn"
                    placeholder="HSN"
                    className="w-full text-base"
                    value={form.hsn_code}
                    onChange={(e) => set("hsn_code", e.target.value)}
                  />
                </Field>
                <Field id="stock-purchase-unit" label="Purchase unit">
                  <PlainSelect
                    id="stock-purchase-unit"
                    value={form.purchase_unit}
                    onValueChange={(v) => set("purchase_unit", v)}
                    options={strOptions(PURCHASE_UNIT_OPTIONS)}
                  />
                </Field>
              </div>
            </TabsContent>

            <TabsContent value="receipt" className="mt-4 min-w-0">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field id="stock-vendor" label="Vendor / supplier" className="sm:col-span-2">
                  <Input
                    id="stock-vendor"
                    placeholder="Supplier name"
                    className="w-full text-base"
                    value={form.vendor_name}
                    onChange={(e) => set("vendor_name", e.target.value)}
                  />
                </Field>
                <Field id="stock-invoice" label="Invoice / receipt no.">
                  <Input
                    id="stock-invoice"
                    placeholder="Optional"
                    className="w-full text-base"
                    value={form.invoice_number}
                    onChange={(e) => set("invoice_number", e.target.value)}
                  />
                </Field>
                <Field id="stock-batch" label="Batch no.">
                  <Input
                    id="stock-batch"
                    placeholder="Batch"
                    className="w-full text-base"
                    value={form.batch_number}
                    onChange={(e) => set("batch_number", e.target.value)}
                  />
                </Field>
                <Field id="stock-mfg" label="Mfg date">
                  <Input
                    id="stock-mfg"
                    type="date"
                    className="w-full text-base"
                    value={form.manufacture_date}
                    onChange={(e) => set("manufacture_date", e.target.value)}
                  />
                </Field>
                <Field id="stock-exp" label="Exp date">
                  <Input
                    id="stock-exp"
                    type="date"
                    className="w-full text-base"
                    value={form.expiry_date}
                    onChange={(e) => set("expiry_date", e.target.value)}
                  />
                </Field>
              </div>
            </TabsContent>

            <TabsContent value="extras" className="mt-4 min-w-0">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field id="stock-sku" label="SKU">
                  <Input
                    id="stock-sku"
                    placeholder="SKU"
                    className="w-full text-base"
                    value={form.sku}
                    onChange={(e) => set("sku", e.target.value)}
                  />
                </Field>
                <Field id="stock-barcode" label="Barcode">
                  <Input
                    id="stock-barcode"
                    placeholder="Barcode"
                    className="w-full text-base"
                    value={form.barcode}
                    onChange={(e) => set("barcode", e.target.value)}
                  />
                </Field>
                <Field id="stock-min" label="Low-stock alert at (units)">
                  <Input
                    id="stock-min"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    className="w-full text-base"
                    value={form.min_stock}
                    onChange={(e) => set("min_stock", e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">Shows a warning when stock is at or below this.</p>
                </Field>
                <div className="flex min-w-0 items-start gap-3">
                  <Switch
                    id="stock-available"
                    checked={form.is_available}
                    onCheckedChange={(v) => set("is_available", v)}
                    className="mt-0.5"
                  />
                  <div className="min-w-0">
                    <Label htmlFor="stock-available">Available for sale</Label>
                    <p className="text-xs text-muted-foreground">Turn off to hide this item from sales.</p>
                  </div>
                </div>
                <Field id="stock-notes" label="Notes" className="sm:col-span-2">
                  <Textarea
                    id="stock-notes"
                    rows={3}
                    placeholder="Optional notes"
                    className="w-full text-base"
                    value={form.notes}
                    onChange={(e) => set("notes", e.target.value)}
                  />
                </Field>
              </div>
            </TabsContent>
          </Tabs>

          <DialogFooter className="mt-6 flex-col gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
              <X className="mr-2 h-4 w-4" />
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="w-full sm:w-auto">
              {item ? <Save className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}
              {item ? "Save changes" : "Add Item"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
