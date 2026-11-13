import { getUnsyncedRows, updateRow } from "@/lib/offline/writes";
import { cq, ck } from "@/lib/offline/cached-query";
import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { ExtractorInfoDialog } from "@/components/store/ExtractorInfoDialog";
import geminiLogo from "@/assets/gemini-logo.png.asset.json";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import {
  Package, Search, Filter, Plus, Edit2, Trash2, AlertTriangle,
  TrendingUp, PackageX, PackageCheck, RefreshCw, Save, X,
  Download, Upload, Bell, Settings, Leaf, Star, Sparkles, PackageMinus, CalendarClock, Info
} from "lucide-react";

import { cn } from "@/lib/utils";
import { StockOutDialog, type StockOutTarget } from "./StockOutDialog";
import { StockOutHistory } from "./StockOutHistory";
import { CustomerReturnsTab } from "./CustomerReturnsTab";
import { SlowMovingStock } from "./SlowMovingStock";
import { getNearExpiryDays, setNearExpiryDays, expiryState, expiryLabel, formatExpiryDate, daysUntilExpiry } from "@/lib/inventory-expiry";
import * as XLSX from "xlsx";
import { useCurrency } from "@/hooks/useCurrency";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { MedicineUnitSelect } from "./MedicineUnitSelect";
import { MedicinePackagingFields, formToPackaging, packagingBaseUnits } from "./MedicinePackagingFields";
import { MedicineBatchesFields } from "./MedicineBatchesFields";
import { MedicinePackOptionsFields, type PackOptionDraft } from "./MedicinePackOptionsFields";
import { batchesFromRow, batchPayload, batchTotal, cleanBatches, batchExpiryAlerts, BATCH_EXPIRY_ALERT_DAYS, type MedicineBatch } from "@/lib/medicine-batches";
import { packOptionsFromRow, packOptionsPayload } from "@/lib/medicine-packaging";
import { presetForCategory, packagingFromRow, packagingPayload, formatStock, hasPackaging, type StockEntryMode } from "@/lib/medicine-packaging";
import { medicineDetails } from "@/lib/medicine-inventory";
import { MedicineNameInput } from "./MedicineNameInput";
import { medicineNameKey, previousMedicineDetails } from "@/lib/medicine-suggestions";
import { medicineCategoryChoices, defaultMedicineCategoryName } from "@/lib/medicine-categories";
import { generateUniqueBarcode } from "@/lib/barcode-generator";
import { lookupItemByBarcode, isLookupCandidate } from "@/lib/barcode-lookup";
import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";
import { canUseInventoryVariants } from "@/lib/subscription-plans";
import { VariantChips, VariantStockMatrix, type StockVariant } from "./VariantStockMatrix";
import { saveItemVariants } from "@/lib/variant-persistence";
import { getVariantStockAlerts, totalVariantStock, validateVariantRows, type VariantOption, type VariantRow } from "@/lib/variants";
import { collectVariantRows, EMPTY_VARIANT_DRAFT, hasVariantDraft, validateDates, type VariantDraft, type VariantDates } from "@/lib/variant-entry";
import { getVariantExpiryEntries } from "@/lib/variant-expiry";

interface InventoryItem {
  id: string;
  name: string;
  description: string | null;
  price: number;
  is_veg: boolean;
  is_vegetarian: boolean;
  is_bestseller: boolean;
  is_available: boolean;
  stock: number | null;
  category_id: string;
  category_name?: string;
  expiry_date?: string | null;
  manufacture_date?: string | null;
  packaging?: Record<string, any> | null;
  medicine_batches?: unknown;
  created_at?: string | null;
  manufacturer?: string | null;
  rack_location?: string | null;
}

interface Category {
  id: string;
  name: string;
}

interface InventoryManagementProps {
  storeId: string;
}

type ItemType = "veg" | "nonveg" | "na";

const EMPTY_FORM = {
  form_key: "main",
  name: "",
  category_id: "",
  item_type: "na" as ItemType,
  stock: "",
  purchase_unit: "",
  price: "",
  barcode: "",
  hsn_code: "",
  gst_rate: "",
  sku: "",
  batch_number: "",
  manufacture_date: "",
  expiry_date: "",
  manufacturer: "",
  rack_location: "",
  base_unit: "",
  pack_unit: "",
  units_per_pack: "1",
  packs_per_box: "",
  content_size_value: "",
  content_size_unit: "",
  allow_loose_sale: false,
  stock_mode: "loose" as StockEntryMode,
  stock_qty: "",
  packaging_touched: false,
  original_units_per_pack: "",
  batches: [] as MedicineBatch[],
  had_batches: false,
  pack_options: [] as PackOptionDraft[],
  had_pack_options: false,
};

type ItemForm = typeof EMPTY_FORM;
type BlockKey = "main" | number;

export const InventoryManagement = ({ storeId }: InventoryManagementProps) => {
  const cs = useCurrency(storeId);

  const { toast } = useToast();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [allItemNames, setAllItemNames] = useState<string[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterStock, setFilterStock] = useState("all");
  const [editingStock, setEditingStock] = useState<{ id: string; value: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<InventoryItem | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Low stock alert config
  const [lowStockThreshold, setLowStockThreshold] = useState(10);
  const [showAlertConfig, setShowAlertConfig] = useState(false);
  const [alertDismissed, setAlertDismissed] = useState(false);

  // Inline category creation
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDesc, setNewCategoryDesc] = useState("");

  // New item form
  const [formData, setFormData] = useState<ItemForm>({ ...EMPTY_FORM });
  const [extraItems, setExtraItems] = useState<ItemForm[]>([]);
  const [dialogTab, setDialogTab] = useState<"basics" | "extras">("basics");
  const barcodeRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const nameLookups = useRef<Record<string, number>>({});
  const lookupTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const [lookingUp, setLookingUp] = useState<BlockKey | null>(null);
  const [generating, setGenerating] = useState<BlockKey | null>(null);

  // Stock out / expiry
  const [stockOutTarget, setStockOutTarget] = useState<StockOutTarget | null>(null);
  const [invTab, setInvTab] = useState("inventory");
  const [historyKey, setHistoryKey] = useState(0);
  const [nearDays, setNearDays] = useState(() => getNearExpiryDays(storeId));
  const { tier } = useSubscriptionTier(storeId);
  const canUseVariants = canUseInventoryVariants(tier);
  const [variantsByItem, setVariantsByItem] = useState<Record<string, StockVariant[]>>({});
  const EMPTY_DRAFT = EMPTY_VARIANT_DRAFT;
  const [variantDrafts, setVariantDrafts] = useState<Record<string, VariantDraft>>({});
  const [extraVariants, setExtraVariants] = useState<VariantRow[][]>([]);
  const [variantOptions, setVariantOptions] = useState<VariantOption[]>([]);
  const [variantRows, setVariantRows] = useState<VariantRow[]>([]);
  const [matrixItem, setMatrixItem] = useState<{ name: string; variants: StockVariant[]; dates: VariantDates } | null>(null);

  // Load threshold from localStorage
  useEffect(() => {
    const saved = localStorage.getItem(`inventory_low_stock_threshold_${storeId}`);
    setLowStockThreshold(saved && Number.isFinite(Number(saved)) && Number(saved) >= 0 ? Number(saved) : 10);
    setAlertDismissed(false);
    setNearDays(getNearExpiryDays(storeId));
  }, [storeId]);

  const saveThreshold = (val: number) => {
    setLowStockThreshold(val);
    localStorage.setItem(`inventory_low_stock_threshold_${storeId}`, val.toString());
    setNearExpiryDays(storeId, nearDays);
    setShowAlertConfig(false);
    setAlertDismissed(false);
    toast({ title: `Low stock threshold set to ${val}` });
  };

  const fetchData = async () => {
    setLoading(true);
    const [{ data: cats }, { data: catalogItems }, { data: allItems }] = await Promise.all([
      cq(ck(storeId, "inv:categories"), () => supabase.from("medico_catalog_categories").select("id, name").eq("store_id", storeId).order("display_order"), { fresh: true }),
      cq(ck(storeId, "inv:tracked_items"), () => supabase.from("medico_catalog_items").select("id, name, description, price, is_veg, is_vegetarian, is_bestseller, is_available, stock, category_id, expiry_date, manufacture_date, created_at").eq("store_id", storeId).not("stock", "is", null).order("name"), { fresh: true }),
      cq(ck(storeId, "inv:item_names"), () => supabase.from("medico_catalog_items").select("name").eq("store_id", storeId).order("name"), { fresh: true }),
    ]);
    setAllItemNames((allItems || []).map(i => i.name));
    const { data: vars } = await cq(ck(storeId, "inv:variants"), () => supabase.from("medico_item_variants").select("*").eq("store_id", storeId).order("display_order"), { fresh: true });
    const grouped: Record<string, StockVariant[]> = {};
    ((vars || []) as any[]).forEach(v => { (grouped[v.catalog_item_id] ||= []).push(v); });
    setVariantsByItem(grouped);

    const categoryMap: Record<string, string> = {};
    (cats || []).forEach(c => { categoryMap[c.id] = c.name; });
    setCategories(cats || []);

    const pending = await getUnsyncedRows(storeId, "catalog_items");
    // Optional read: hosts awaiting the medicine-fields update simply show "—".
    const extras: Record<string, { manufacturer?: string | null; rack_location?: string | null }> = {};
    const batchRows: Record<string, unknown> = {};
    try {
      const { data: ex, error: exErr } = await (supabase.from("medico_catalog_items") as any).select("id, manufacturer, rack_location, base_unit, pack_unit, units_per_pack, packs_per_box, allow_loose_sale").eq("store_id", storeId).not("stock", "is", null);
      const { data: bx, error: bxErr } = await (supabase.from("medico_catalog_items") as any).select("id, medicine_batches").eq("store_id", storeId).not("stock", "is", null);
      if (!bxErr) (bx || []).forEach((r: any) => { batchRows[r.id] = r.medicine_batches; });
      if (!exErr) (ex || []).forEach((r: any) => { extras[r.id] = r; });
      else {
        const { data: ex2 } = await (supabase.from("medico_catalog_items") as any).select("id, manufacturer, rack_location").eq("store_id", storeId).not("stock", "is", null);
        (ex2 || []).forEach((r: any) => { extras[r.id] = r; });
      }
    } catch { /* column not available yet */ }
    const enriched = (catalogItems || []).map(item => ({
      ...item,
      ...(pending.find(r => r.id === item.id) || {}),
      is_veg: item.is_veg ?? item.is_vegetarian ?? false,
      is_vegetarian: item.is_veg ?? item.is_vegetarian ?? false,
      is_bestseller: item.is_bestseller ?? false,
      is_available: pending.find(r => r.id === item.id)?.is_available ?? item.is_available ?? true,
      category_name: categoryMap[item.category_id] || "Uncategorized",
      manufacturer: (pending.find(r => r.id === item.id) as any)?.manufacturer ?? extras[item.id]?.manufacturer ?? null,
      rack_location: (pending.find(r => r.id === item.id) as any)?.rack_location ?? extras[item.id]?.rack_location ?? null,
      packaging: { ...(extras[item.id] || {}), ...((pending.find(r => r.id === item.id) as any) || {}) },
      medicine_batches: (pending.find(r => r.id === item.id) as any)?.medicine_batches ?? batchRows[item.id] ?? null,
    }));
    setItems(enriched);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [storeId]);

  // Refresh sales-driven variant stock while this store's inventory is mounted.
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible" && !addDialogOpen) void fetchData(); };
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [storeId, addDialogOpen]);


  const handleStockUpdate = async (itemId: string, newStock: string) => {
    const stockVal = newStock === "" ? null : parseInt(newStock);
    const { error, queued } = await updateRow(storeId, "catalog_items", itemId, {
      stock: stockVal,
      is_available: stockVal === null || stockVal > 0
    });
    if (error) {
      toast({ title: "Failed to update stock", variant: "destructive" });
    } else {
      toast({ title: queued ? "Stock change saved on this device" : "Stock updated" });
      fetchData();
    }
    setEditingStock(null);
  };
  const handleInlineAddCategory = async () => {
    if (!newCategoryName.trim()) {
      toast({ title: "Category name is required", variant: "destructive" });
      return;
    }
    const { data, error } = await supabase.from("medico_catalog_categories")
      .insert({ store_id: storeId, name: newCategoryName.trim(), description: newCategoryDesc.trim() || null, display_order: categories.length })
      .select().single();
    if (error) {
      toast({ title: "Failed to create category", variant: "destructive" });
      return;
    }
    setCategories(prev => [...prev, data as Category]);
    setFormData(f => ({ ...f, category_id: data.id }));
    setIsCreatingCategory(false);
    setNewCategoryName("");
    setNewCategoryDesc("");
    toast({ title: `Category "${data.name}" created` });
  };

  const handleToggleAvailable = async (itemId: string, available: boolean) => {
    await supabase.from("medico_catalog_items").update({ is_available: available }).eq("id", itemId);
    fetchData();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const { error } = await supabase.from("medico_catalog_items").delete().eq("id", deleteTarget.id);
    if (error) {
      toast({ title: "Failed to delete item", variant: "destructive" });
    } else {
      toast({ title: `"${deleteTarget.name}" deleted` });
      fetchData();
    }
    setDeleteTarget(null);
  };

  const resetForm = () => {
    nameLookups.current = {};
    setFormData({ ...EMPTY_FORM });
    setExtraItems([]);
    setDialogTab("basics");
    setVariantDrafts({});
    setExtraVariants([]);
    setVariantOptions([]);
    setVariantRows([]);
  };

  const fillPreviousMedicine = async (key: BlockKey, name: string) => {
    if (editItem) return;
    const savedName = allItemNames.find(value => medicineNameKey(value) === medicineNameKey(name));
    if (!savedName) return;
    const request = (nameLookups.current[String(key)] || 0) + 1;
    nameLookups.current[String(key)] = request;
    const { data, error } = await cq(ck(storeId, "inv:medicine_previous", savedName), () => supabase.from("medico_catalog_items").select("*").eq("store_id", storeId).eq("name", savedName).order("created_at", { ascending: false }).limit(1).maybeSingle(), { fresh: true });
    if (error || !data || nameLookups.current[String(key)] !== request) return;
    const patch = previousMedicineDetails(data as Record<string, unknown>);
    const apply = (form: ItemForm) => medicineNameKey(form.name) === medicineNameKey(name) ? { ...form, ...patch } : form;
    if (key === "main") setFormData(apply);
    else setExtraItems(list => list.map((form, index) => index === key ? apply(form) : form));
  };

  // ---- Barcode auto-fill / generation ----
  const applyLookup = async (key: BlockKey, code: string) => {
    if (!isLookupCandidate(code)) return;
    setLookingUp(key);
    const res = await lookupItemByBarcode(code, storeId);
    setLookingUp(null);
    if (!res) return;
    const readCurrent = key === "main" ? formData : extraItems[key as number];
    const catId = res.category_id && categories.some(c => c.id === res.category_id)
      ? res.category_id
      : categories.find(c => c.name.trim().toLowerCase() === (res.category_name || "").trim().toLowerCase())?.id || "";
    const patch: Partial<ItemForm> = {};
    const put = (k: keyof ItemForm, v: string) => { if (v) (patch as any)[k] = v; };
    put("name", res.name); put("price", res.price); put("purchase_unit", res.purchase_unit);
    put("sku", res.sku); put("hsn_code", res.hsn_code); put("batch_number", res.batch_number);
    put("manufacture_date", res.manufacture_date); put("expiry_date", res.expiry_date);
    put("category_id", catId);
    if (res.item_type) patch.item_type = res.item_type;
    void readCurrent;
    const stillSame = (b: ItemForm) => b.barcode.trim() === code.trim();
    if (key === "main") setFormData(f => stillSame(f) ? { ...f, ...patch } : f);
    else setExtraItems(list => list.map((x, j) => j === key && stillSame(x) ? { ...x, ...patch } : x));
    toast({ title: "Details filled from barcode", description: res.name });
  };

  const onBarcodeChange = (key: BlockKey, value: string, set: (v: string) => void) => {
    set(value);
    const k = String(key);
    clearTimeout(lookupTimers.current[k]);
    lookupTimers.current[k] = setTimeout(() => applyLookup(key, value), 350);
    // Auto-open the next "Extra Item" block once a barcode is entered in the last block.
    clearTimeout(lookupTimers.current[`next-${k}`]);
    if (!editItem && value.trim().length >= 6) {
      lookupTimers.current[`next-${k}`] = setTimeout(() => {
        setExtraItems(list => {
          const isLast = key === "main" ? list.length === 0 : key === list.length - 1;
          if (!isLast) return list;
          const idx = list.length;
          setTimeout(() => barcodeRefs.current[String(idx)]?.focus(), 60);
          return [...list, { ...EMPTY_FORM, form_key: crypto.randomUUID() }];
        });
      }, 700);
    }
  };

  const handleGenerate = async (key: BlockKey, set: (v: string) => void) => {
    setGenerating(key);
    const code = await generateUniqueBarcode([formData.barcode, ...extraItems.map(x => x.barcode)]);
    setGenerating(null);
    set(code);
  };

  const renderBarcodeInput = (key: BlockKey, value: string, set: (v: string) => void) => (
    <div className="relative">
      <Input
        ref={el => { barcodeRefs.current[String(key)] = el; }}
        value={value}
        onChange={e => onBarcodeChange(key, e.target.value, set)}
        placeholder="Paste to auto-fill"
        className="pr-9"
      />
      <Button type="button" size="icon" title="Generate unique barcode (BSN + 10 digits)"
        className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
        disabled={generating === key}
        onClick={() => handleGenerate(key, set)}>
        {lookingUp === key || generating === key ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
      </Button>
    </div>
  );

  const buildPayload = (f: ItemForm): Record<string, unknown> => {
    const packed = !!f.base_unit;
    const stockNum = packed && f.stock_qty !== "" ? packagingBaseUnits(f) : parseFloat(f.stock);
    const vegFlag = f.item_type === "veg" ? true : f.item_type === "nonveg" ? false : null;
    return {
      store_id: storeId,
      name: f.name.trim(),
      price: parseFloat(f.price),
      category_id: f.category_id,
      is_veg: vegFlag,
      is_vegetarian: vegFlag,
      stock: stockNum,
      is_available: stockNum > 0,
      purchase_unit: f.purchase_unit || null,
      barcode: f.barcode.trim() || null,
      hsn_code: f.hsn_code.trim() || null,
      gst_rate: f.gst_rate === "" || f.gst_rate == null ? null : Number(f.gst_rate),
      sku: f.sku.trim() || null,
      batch_number: f.batch_number.trim() || null,
      manufacture_date: f.manufacture_date || null,
      expiry_date: f.expiry_date || null,
      ...medicineDetails(f),
      ...(packed ? packagingPayload(formToPackaging(f)) : {}),
      ...(cleanBatches(f.batches).length || f.had_batches ? batchPayload(f.batches) : {}),
      ...(packed && (f.pack_options.length || f.had_pack_options)
        ? packOptionsPayload(f.pack_options.map(o => ({ units: Number(o.units), price: Number(o.price), label: o.label }))) : {}),
    };
  };

  const saveCatalogRow = async (payload: Record<string, unknown>, editId?: string) => {
    const run = () => editId
      ? supabase.from("medico_catalog_items").update(payload as never).eq("id", editId).select("id").maybeSingle()
      : supabase.from("medico_catalog_items").insert(payload as never).select("id").maybeSingle();
    let res: any = await run();
    for (let i = 0; i < 10 && res.error; i++) {
      const msg = `${res.error.message ?? ""} ${res.error.details ?? ""}`;
      const m = msg.match(/Could not find the '([^']+)' column/i) || msg.match(/column "([^"]+)"/i);
      if (!m || !(m[1] in payload) || ["name", "price", "stock", "category_id", "store_id"].includes(m[1])) break;
      const PACK_COLS = ["base_unit", "pack_unit", "units_per_pack", "packs_per_box", "content_size_value", "content_size_unit", "allow_loose_sale"];
      if (PACK_COLS.includes(m[1]) && (Number(payload.units_per_pack) > 1 || payload.allow_loose_sale)) {
        return { id: undefined, error: { message: "Strip/loose packing needs the connected store service update first. Your entries have been kept." } };
      }
      if ((m[1] === "medicine_batches" || m[1] === "pack_options") && Array.isArray(payload[m[1]]) && (payload[m[1]] as unknown[]).length) {
        return { id: undefined, error: { message: "Batches and extra pack sizes need the connected store service update first. Your entries have been kept." } };
      }
      if (["manufacturer", "rack_location"].includes(m[1]) && payload[m[1]]) {
        return { id: undefined, error: { message: "Manufacturer and rack location need the connected store service update first. Your entries have been kept." } };
      }
      delete payload[m[1]];
      res = await run();
    }
    return { id: (editId ?? res.data?.id) as string | undefined, error: res.error };
  };

  const changeMainCategory = (id: string) => {
    const name = medicineCategoryChoices(categories).find(c => c.id === id)?.name;
    const preset = presetForCategory(name);
    setFormData(f => {
      const next = { ...f, category_id: id };
      const apply = !f.packaging_touched || !f.base_unit || window.confirm("Apply new category defaults for the packing fields?");
      if (!apply) return next;
      const pr = preset ?? { base_unit: "Piece", pack_unit: "Box", units_per_pack: 1, allow_loose_sale: false, content_size_unit: null };
      return { ...next, base_unit: pr.base_unit, pack_unit: pr.pack_unit, units_per_pack: String(pr.units_per_pack), allow_loose_sale: pr.allow_loose_sale,
        content_size_unit: pr.content_size_unit ?? "", packs_per_box: "", packaging_touched: false,
        stock_mode: (pr.units_per_pack > 1 ? "pack" : "loose") as StockEntryMode };
    });
  };

  const updatePackaging = (patch: Partial<ItemForm>) => {
    if (patch.units_per_pack !== undefined && formData.original_units_per_pack && patch.units_per_pack !== formData.original_units_per_pack
      && Number(formData.stock_qty) > 0 && patch.units_per_pack !== "" && formData.units_per_pack === formData.original_units_per_pack) {
      toast({ title: "Pack size changed", description: `Total stock stays ${formData.stock_qty} ${formData.base_unit || "units"}; strip/pack counts will be recalculated.` });
    }
    setFormData(f => ({ ...f, ...patch, packaging_touched: true }));
  };

  const handleSaveItem = async () => {
    const pick = (a: string, b: string) => (a && a.trim() !== "" ? a : b);
    const entries: { form: ItemForm; rows: VariantRow[]; label: string }[] = [];
    const sources = [{ form: formData, rows: variantRows, key: "main" }, ...(editItem ? [] : extraItems.map((form, i) => ({ form, rows: extraVariants[i] || [], key: form.form_key })))];
    for (const [index, source] of sources.entries()) {
      const draft = variantDrafts[source.key] || EMPTY_DRAFT;
      if (index > 0 && !source.form.name.trim() && !source.rows.length && !hasVariantDraft(draft)) continue;
      const label = source.form.name.trim() || `Item ${index + 1}`;
      const basePrice = index === 0 ? source.form.price : pick(source.form.price, formData.price);
      const collected = canUseVariants ? collectVariantRows(source.rows, draft, basePrice, source.form) : { rows: [], error: null };
      const dateError = validateDates(source.form);
      if (collected.error || dateError) { toast({ title: `${label}: ${collected.error || dateError}`, variant: "destructive" }); return; }
      const rows = collected.rows;
      entries.push({ label, rows, form: index === 0 ? source.form : {
        ...source.form, category_id: pick(source.form.category_id, formData.category_id),
        stock: pick(source.form.stock, rows.length ? "0" : formData.stock), price: basePrice,
        purchase_unit: pick(source.form.purchase_unit, formData.purchase_unit),
        hsn_code: pick(source.form.hsn_code, formData.hsn_code), gst_rate: pick(source.form.gst_rate ?? "", formData.gst_rate),
      } });
    }
    for (const e of entries) {
      if (e.form.base_unit || (e.form.form_key === "main" && e.form.stock_qty !== "")) {
        const per = Math.floor(Number(e.form.units_per_pack));
        if (!per || per < 1) { toast({ title: `${e.label}: units per pack must be a whole number of at least 1`, variant: "destructive" }); return; }
        e.form = { ...e.form, stock: e.form.stock_qty === "" ? "" : String(packagingBaseUnits(e.form)) };
      }
      const f = e.form;
      if (e.rows.length) {
        const err = !f.name.trim() || !f.category_id ? "Please fill Name and Category" : validateVariantRows(e.rows);
        if (err) { toast({ title: `${e.label}: ${err}`, variant: "destructive" }); return; }
      } else if (!f.name.trim() || !f.price || !f.category_id || f.stock === "") {
        toast({ title: `Please fill required fields for ${e.label} (Name, Category, Stock, Selling Price)`, variant: "destructive" });
        return;
      }
    }
    const codes = entries.flatMap(e => [e.form.barcode, ...e.rows.map(r => r.barcode)]).map(c => c.trim().toUpperCase()).filter(Boolean);
    if (new Set(codes).size !== codes.length) {
      toast({ title: "Two items or variants have the same barcode", variant: "destructive" });
      return;
    }
    if (entries.some(e => e.rows.some(r => r.use_item_dates === false))) {
      const { error } = await supabase.from("medico_item_variants").select("manufacture_date, expiry_date, use_item_dates" as never).eq("store_id", storeId).limit(1);
      if (error) {
        toast({ title: "Variant dates could not be saved", description: "The connected store must support variant dates. Your entries are still here; retry after the store update or connection is restored.", variant: "destructive" });
        return;
      }
    }
    let saved = 0;
    const resolvedCategories = new Map<string, string>();
    for (const [idx, e] of entries.entries()) {
      const defaultName = defaultMedicineCategoryName(e.form.category_id);
      if (defaultName) {
        let categoryId = resolvedCategories.get(defaultName) ?? categories.find(c => c.name.trim().toLowerCase() === defaultName.toLowerCase())?.id;
        if (!categoryId) {
          const { data, error } = await supabase.from("medico_catalog_categories")
            .insert({ store_id: storeId, name: defaultName, display_order: categories.length + resolvedCategories.size })
            .select("id, name").single();
          if (error || !data) {
            toast({ title: `Could not save category ${defaultName}`, description: "Your medicine entries have been kept. Please retry.", variant: "destructive" });
            if (saved) void fetchData();
            return;
          }
          categoryId = data.id;
          setCategories(previous => [...previous, data as Category]);
        }
        resolvedCategories.set(defaultName, categoryId);
        e.form = { ...e.form, category_id: categoryId };
      }
      let payload: Record<string, unknown>;
      if (e.rows.length) {
        const total = totalVariantStock(e.rows.map(r => ({ stock: r.stock })));
        const price = e.form.price !== "" ? Number(e.form.price) : Math.min(...e.rows.map(r => Number(r.price) || 0));
        const opts: VariantOption[] = idx === 0 && variantOptions.length > 1 ? variantOptions : [{ name: "Variant", values: e.rows.map(r => r.name) }];
        payload = { ...buildPayload({ ...e.form, stock: String(total), price: String(price) }), has_variants: true, variant_options: opts };
      } else {
        payload = buildPayload(e.form);
      }
      const res = await saveCatalogRow(payload, idx === 0 ? editItem?.id : undefined);
      if (res.error || !res.id) {
        toast({ title: `Failed to save ${e.label}`, description: res.error?.message, variant: "destructive" });
        if (saved) fetchData();
        return;
      }
      const hadVariants = idx === 0 && editItem && (variantsByItem[editItem.id] || []).length > 0;
      if (e.rows.length || hadVariants) {
        const vres: any = await saveItemVariants(storeId, res.id, e.rows);
        if (vres.error) {
          toast({ title: `${e.label}: variants could not be saved`, description: vres.error.message, variant: "destructive" });
          void fetchData();
          return;
        }
      }
      saved++;
    }
    toast({ title: editItem ? "Item updated" : saved > 1 ? `${saved} items added to inventory` : "Item added to inventory" });
    setAddDialogOpen(false);
    setEditItem(null);
    resetForm();
    fetchData();
  };

  const allVariantBarcodes = () => [formData.barcode, ...extraItems.map(x => x.barcode), ...variantRows.map(r => r.barcode), ...extraVariants.flat().map(r => r.barcode), ...Object.values(variantDrafts).map(d => d.barcode)];
  const renderVariantsBox = (key: string, rows: VariantRow[], setRows: (fn: (r: VariantRow[]) => VariantRow[]) => void, basePrice: string) => {
    const d = variantDrafts[key] || EMPTY_DRAFT;
    const setD = (patch: Partial<VariantDraft>) => setVariantDrafts(m => ({ ...m, [key]: { ...(m[key] || EMPTY_DRAFT), ...patch } }));
    const itemDates = key === "main" ? formData : extraItems.find(item => item.form_key === key) || EMPTY_FORM;
    const dateFields = (value: VariantDates, update: (patch: VariantDates) => void, label: string) => (
      <div className="w-full space-y-2">
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <Switch checked={value.use_item_dates !== false} onCheckedChange={checked => update({ use_item_dates: checked })} aria-label={`Use item dates for ${label}`} /> Use item dates
        </label>
        {value.use_item_dates === false && <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs text-muted-foreground">Variant MFG Date<Input type="date" value={value.manufacture_date || ""} onChange={e => update({ manufacture_date: e.target.value })} aria-label={`MFG date for ${label}`} /></label>
          <label className="text-xs text-muted-foreground">Variant Expiry Date<Input type="date" value={value.expiry_date || ""} onChange={e => update({ expiry_date: e.target.value })} aria-label={`Expiry date for ${label}`} /></label>
        </div>}
      </div>
    );
    const add = () => {
      if (!hasVariantDraft(d)) { toast({ title: "Enter a variant name", variant: "destructive" }); return; }
      const result = collectVariantRows(rows, d, basePrice, itemDates);
      if (result.error) { toast({ title: result.error, variant: "destructive" }); return; }
      setRows(() => result.rows);
      setVariantDrafts(m => ({ ...m, [key]: EMPTY_DRAFT }));
    };
    return (
      <div className="col-span-full min-w-0 border-t border-border pt-4 space-y-3">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold">Variants <span className="text-xs font-normal text-muted-foreground">(optional)</span></p>
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label="About variants" title="About variants">
                <Info className="h-4 w-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80 max-w-[calc(100vw-2rem)] space-y-2 text-sm" align="start">
              <p className="font-semibold">When to use variants</p>
              <p>Use variants when the same item comes in different sizes, colours or package weights: for example, a T-shirt in M and L, or Rice in 1kg and 5kg packs.</p>
              <p>Each variant keeps its own price, stock, barcode and low-stock alert. Rice 1kg and Rice 5kg can also have different MFG and expiry dates. Scanning its barcode in POS selects that specific variant.</p>
              <p className="text-muted-foreground">Variants are optional and available on Starter and Pro. Leave this section empty for an item with no variations.</p>
            </PopoverContent>
          </Popover>
          {!canUseVariants && <span className="text-xs text-muted-foreground">Starter or Pro plan required</span>}
        </div>
        {rows.map((r, i) => (
          <div key={r.id ?? i} className="flex flex-wrap items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
            <span className="flex-1 min-w-24 font-medium break-words">{r.name}</span>
            <label className="text-xs text-muted-foreground">Stock
              <Input className="h-8 w-20 mt-1" type="number" min="0" step="any" value={r.stock} aria-label={`Stock for ${r.name}`}
                onChange={e => setRows(list => list.map((v, j) => j === i ? { ...v, stock: e.target.value } : v))} />
            </label>
            <label className="text-xs text-muted-foreground">Alert at ≤
              <Input className="h-8 w-24 mt-1" type="number" min="0" step="1" value={r.low_stock_threshold} placeholder={String(lowStockThreshold)} aria-label={`Low-stock threshold for ${r.name}`}
                onChange={e => setRows(list => list.map((v, j) => j === i ? { ...v, low_stock_threshold: e.target.value } : v))} />
            </label>
            {r.barcode && <span className="text-xs text-muted-foreground hidden sm:inline">{r.barcode}</span>}
            <span className="font-medium">{cs}{r.price}</span>
            {dateFields(r, patch => setRows(list => list.map((v, j) => j === i ? { ...v, ...patch } : v)), r.name)}
            <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label={`Remove ${r.name}`}
              onClick={() => setRows(list => list.filter((_, j) => j !== i))}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        ))}
        {canUseVariants && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <Input value={d.name} onChange={e => setD({ name: e.target.value })} placeholder="e.g. Pack of 10, 100ml" aria-label="Variant name" />
            <Input type="number" min="0" step="any" value={d.price} onChange={e => setD({ price: e.target.value })} placeholder={`${cs} Price`} aria-label="Variant price" />
            <Input type="number" min="0" step="any" value={d.stock} onChange={e => setD({ stock: e.target.value })} placeholder="Stock" aria-label="Variant stock" />
            <label className="text-xs text-muted-foreground">Alert at ≤
              <Input type="number" min="0" step="1" value={d.low_stock_threshold} onChange={e => setD({ low_stock_threshold: e.target.value })} placeholder={String(lowStockThreshold)} aria-label="Variant low-stock threshold" />
            </label>
            <div className="relative">
              <Input value={d.barcode} onChange={e => setD({ barcode: e.target.value })} placeholder="Paste barcode" aria-label="Variant barcode" className="pr-10" />
              <Button type="button" size="icon" className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7" aria-label="Generate variant barcode" title="Generate unique variant barcode" onClick={async () => {
                try { setD({ barcode: await generateUniqueBarcode(allVariantBarcodes()) }); }
                catch { toast({ title: "Could not generate barcode", variant: "destructive" }); }
              }}><Sparkles className="h-3.5 w-3.5" /></Button>
            </div>
            <Button type="button" variant="outline" size="icon" aria-label="Add variant" onClick={add}>
              <Plus className="h-4 w-4" />
            </Button>
            <div className="col-span-full">{dateFields(d, setD, "new variant")}</div>
          </div>
        )}
      </div>
    );
  };

  const openEdit = async (item: InventoryItem) => {
    resetForm();
    setEditItem(item);
    setDialogTab("basics");
    const base = {
      ...EMPTY_FORM,
      name: item.name,
      price: item.price.toString(),
      category_id: item.category_id,
      item_type: (item.is_veg === true ? "veg" : item.is_veg === false && (item as any).is_veg !== null ? "nonveg" : "na") as ItemType,
      stock: item.stock !== null ? item.stock.toString() : "",
    };
    setFormData(base);
    const existing = variantsByItem[item.id] || [];
    setVariantRows(existing.map((v: any) => ({
      id: v.id, name: v.name, option_values: v.option_values || { Variant: v.name },
      price: String(v.price ?? ""), cost_price: v.cost_price == null ? "" : String(v.cost_price),
      stock: v.stock == null ? "" : String(v.stock), barcode: v.barcode ?? "", sku: v.sku ?? "",
      low_stock_threshold: v.low_stock_threshold == null ? "" : String(v.low_stock_threshold),
      manufacture_date: v.manufacture_date || "", expiry_date: v.expiry_date || "", use_item_dates: v.use_item_dates !== false,
    })));
    setAddDialogOpen(true);
    const { data } = await cq(ck(storeId, "inv:item", item.id), () => supabase.from("medico_catalog_items").select("*").eq("id", item.id).maybeSingle(), { fresh: true });
    if (data) {
      const d = data as any;
      setFormData(f => ({
        ...f,
        item_type: d.is_veg === true ? "veg" : d.is_veg === false ? "nonveg" : "na",
        purchase_unit: d.purchase_unit ?? "",
        barcode: d.barcode ?? "",
        hsn_code: d.hsn_code ?? "",
        gst_rate: d.gst_rate == null ? "" : String(Number(d.gst_rate)),
        sku: d.sku ?? "",
        batch_number: d.batch_number ?? "",
        manufacture_date: d.manufacture_date ?? "",
        expiry_date: d.expiry_date ?? "",
        manufacturer: d.manufacturer ?? "",
        rack_location: d.rack_location ?? "",
        batches: batchesFromRow(d), had_batches: batchesFromRow(d).length > 0,
        pack_options: packOptionsFromRow(d).map(o => ({ units: String(o.units), price: String(o.price), label: o.label })), had_pack_options: packOptionsFromRow(d).length > 0,
        ...(hasPackaging(d) ? (() => { const pk = packagingFromRow(d); return {
          base_unit: pk.base_unit, pack_unit: pk.pack_unit, units_per_pack: String(pk.units_per_pack),
          packs_per_box: pk.packs_per_box ? String(pk.packs_per_box) : "", content_size_value: pk.content_size_value == null ? "" : String(pk.content_size_value),
          content_size_unit: pk.content_size_unit ?? "", allow_loose_sale: pk.allow_loose_sale, packaging_touched: true,
          original_units_per_pack: String(pk.units_per_pack), stock_mode: "loose" as StockEntryMode, stock_qty: d.stock == null ? "" : String(d.stock),
        }; })() : { stock_qty: d.stock == null ? "" : String(d.stock), stock_mode: "loose" as StockEntryMode }),
      }));
      if (Array.isArray(d.variant_options) && d.variant_options.length) setVariantOptions(d.variant_options);
      else {
        const ex = variantsByItem[item.id] || [];
        if (ex.length) setVariantOptions([{ name: "Variant", values: ex.map(v => v.name) }]);
      }
    }
  };

  // ---- Excel Bulk Upload/Download ----
  const exportInventoryToExcel = () => {
    if (items.length === 0) {
      toast({ title: "No items to export", description: "Add inventory items first", variant: "destructive" });
      return;
    }
    const exportData = items.map(item => ({
      "Category": item.category_name || categories.find(c => c.id === item.category_id)?.name || "",
      "Item Name": item.name,
      "Description": item.description || "",
      "Price": item.price,
      "Stock": item.stock !== null ? item.stock : "N/A",
      "Type (Veg/Non-Veg)": item.is_vegetarian ? "Veg" : "Non-Veg",
      "Bestseller (Yes/No)": item.is_bestseller ? "Yes" : "No",
      "Available": item.is_available ? "Yes" : "No",
    }));
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Inventory Items");
    ws['!cols'] = [
      { wch: 15 }, { wch: 25 }, { wch: 35 }, { wch: 10 },
      { wch: 10 }, { wch: 18 }, { wch: 18 }, { wch: 10 }, { wch: 30 },
    ];
    XLSX.writeFile(wb, "inventory_items_export.xlsx");
    toast({ title: "Inventory exported!", description: `${exportData.length} items exported to Excel` });
  };

  const downloadExcelTemplate = () => {
    const templateData = [
      {
        "Category": "Beverages",
        "Item Name": "Example Coffee",
        "Description": "A freshly brewed coffee",
        "Price": 150,
        "Stock": 50,
        "Type (Veg/Non-Veg)": "Veg",
        "Bestseller (Yes/No)": "No",
      },
      {
        "Category": "",
        "Item Name": "Cold Coffee",
        "Description": "Chilled coffee with ice cream",
        "Price": 180,
        "Stock": 30,
        "Type (Veg/Non-Veg)": "Veg",
        "Bestseller (Yes/No)": "Yes",
      },
      {
        "Category": "Snacks",
        "Item Name": "Chicken Burger",
        "Description": "Juicy chicken patty with fresh veggies",
        "Price": 220,
        "Stock": 25,
        "Type (Veg/Non-Veg)": "Non-Veg",
        "Bestseller (Yes/No)": "No",
      },
    ];

    const ws = XLSX.utils.json_to_sheet(templateData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Inventory Template");
    ws['!cols'] = [
      { wch: 15 }, { wch: 25 }, { wch: 35 }, { wch: 10 },
      { wch: 10 }, { wch: 18 }, { wch: 18 }, { wch: 30 },
    ];
    XLSX.writeFile(wb, "inventory_template.xlsx");
    toast({ title: "Template downloaded!", description: "Fill in your inventory items and upload" });
  };

  const downloadErrorReport = (errors: { row: number; itemName: string; errors: string[] }[]) => {
    const errorData = errors.map(e => ({
      "Row #": e.row,
      "Item Name": e.itemName || "(empty)",
      "Errors": e.errors.join("; ")
    }));
    const ws = XLSX.utils.json_to_sheet(errorData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Errors");
    XLSX.writeFile(wb, "inventory_upload_errors.xlsx");
  };

  const handleExcelUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setIsUploading(true);

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      if (jsonData.length === 0) {
        toast({ title: "Empty file", description: "No data found in the Excel file", variant: "destructive" });
        setIsUploading(false);
        return;
      }

      const validRows: { row: any; categoryName: string; itemName: string; description: string | null; price: number; stock: number; isVegetarian: boolean; isBestseller: boolean; }[] = [];
      const errorRows: { row: number; itemName: string; errors: string[] }[] = [];
      let lastCategoryName = "";

      (jsonData as any[]).forEach((row, index) => {
        const rowNumber = index + 2;
        const rowErrors: string[] = [];

        let categoryName = row["Category"]?.toString().trim();
        const itemName = row["Item Name"]?.toString().trim();
        const description = row["Description"]?.toString().trim() || null;
        const priceRaw = row["Price"];
        const stockRaw = row["Stock"];
        const typeValue = row["Type (Veg/Non-Veg)"]?.toString().trim().toLowerCase();
        const bestsellerVal = row["Bestseller (Yes/No)"]?.toString().trim().toLowerCase();

        if (!categoryName && lastCategoryName) categoryName = lastCategoryName;
        if (categoryName) lastCategoryName = categoryName;

        if (!categoryName) rowErrors.push("Missing Category");
        if (!itemName) rowErrors.push("Missing Item Name");
        if (priceRaw === undefined || priceRaw === null || priceRaw === "") {
          rowErrors.push("Missing Price");
        } else if (isNaN(parseFloat(priceRaw)) || parseFloat(priceRaw) < 0) {
          rowErrors.push("Invalid Price");
        }
        if (stockRaw === undefined || stockRaw === null || stockRaw === "") {
          rowErrors.push("Missing Stock");
        } else if (isNaN(parseInt(stockRaw)) || parseInt(stockRaw) < 0) {
          rowErrors.push("Invalid Stock (must be a non-negative number)");
        }

        if (rowErrors.length > 0) {
          errorRows.push({ row: rowNumber, itemName: itemName || "", errors: rowErrors });
        } else {
          validRows.push({
            row,
            categoryName: categoryName!,
            itemName: itemName!,
            description,
            price: parseFloat(priceRaw),
            stock: parseInt(stockRaw),
            isVegetarian: typeValue === "veg" || typeValue === "vegetarian",
            isBestseller: bestsellerVal === "yes" || bestsellerVal === "y",
          });
        }
      });

      if (errorRows.length > 0) {
        downloadErrorReport(errorRows);
        toast({ title: `Validation failed for ${errorRows.length} row(s)`, description: "Error report downloaded. Fix and re-upload.", variant: "destructive" });
        setIsUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }

      // Import valid rows
      let itemsAdded = 0;
      let categoriesCreated = 0;
      const localCategories = [...categories];
      const categoryByName = new Map(localCategories.map(c => [c.name.trim().toLowerCase(), c]));

      for (const validRow of validRows) {
        const categoryKey = validRow.categoryName.toLowerCase();
        let category = categoryByName.get(categoryKey);

        if (!category) {
          const { data: newCat, error: catError } = await supabase.from("medico_catalog_categories")
            .insert({ store_id: storeId, name: validRow.categoryName, display_order: localCategories.length })
            .select().single();
          if (catError) continue;
          category = newCat as Category;
          localCategories.push(category);
          categoryByName.set(categoryKey, category);
          categoriesCreated++;
        }

        const { error: itemError } = await supabase.from("medico_catalog_items").insert({
          store_id: storeId,
          category_id: category.id,
          name: validRow.itemName,
          description: validRow.description,
          price: validRow.price,
          stock: validRow.stock,
          is_veg: validRow.isVegetarian,
          is_vegetarian: validRow.isVegetarian,
          is_bestseller: validRow.isBestseller,
          is_available: validRow.stock > 0,
        });
        if (!itemError) itemsAdded++;
      }

      setCategories(localCategories);
      toast({
        title: "Upload successful!",
        description: `Added ${itemsAdded} items${categoriesCreated > 0 ? ` and ${categoriesCreated} new categories` : ""}`
      });
      fetchData();
    } catch (error) {
      console.error("Excel upload error:", error);
      toast({ title: "Upload failed", description: "Please check your Excel file format", variant: "destructive" });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Filtering
  const variantAlerts = canUseVariants ? getVariantStockAlerts(items, variantsByItem, lowStockThreshold) : [];
  const visibleVariantAlerts = variantAlerts.filter(a =>
    (filterCategory === "all" || a.categoryId === filterCategory) &&
    `${a.itemName} ${a.variantName}`.toLowerCase().includes(searchQuery.toLowerCase()));
  const variantAlertSignature = variantAlerts.map(a => `${a.variantId}:${a.stock}:${a.threshold}`).join("|");
  useEffect(() => { setAlertDismissed(false); }, [variantAlertSignature]);
  const filtered = items.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (canUseVariants && (variantsByItem[item.id] || []).some(v => v.name.toLowerCase().includes(searchQuery.toLowerCase()))) ||
      (item.description || "").toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = filterCategory === "all" || item.category_id === filterCategory;
    const matchesStock = filterStock === "all" ||
      (filterStock === "low" && item.stock !== null && item.stock > 0 && item.stock <= lowStockThreshold) ||
      (filterStock === "out" && item.stock !== null && item.stock <= 0) ||
      (filterStock === "variants" && variantAlerts.some(a => a.itemId === item.id)) ||
      (filterStock === "in" && (item.stock === null || item.stock > lowStockThreshold));
    return matchesSearch && matchesCategory && matchesStock;
  });

  // Stats
  const totalItems = items.length;
  const inStock = items.filter(i => i.stock === null || i.stock > lowStockThreshold).length;
  const lowStockItems = items.filter(i => i.stock !== null && i.stock > 0 && i.stock <= lowStockThreshold);
  const outOfStock = items.filter(i => i.stock !== null && i.stock <= 0).length;
  const nearExpiryItems = getVariantExpiryEntries(items, canUseVariants ? variantsByItem : {}, nearDays);
  const batchAlerts = batchExpiryAlerts(items);
  const openStockOut = (item: InventoryItem) => setStockOutTarget({
    id: item.id, name: item.name, stock: item.stock, price: Number(item.price) || 0,
    is_available: item.is_available, expired: expiryState(item.expiry_date, nearDays) === "expired",
  });

  return (
    <div className="space-y-6" aria-busy={isUploading}>
      <div className="flex flex-col items-start gap-4">
        <div data-admin-page-header>
          <h2 className="text-2xl font-bold">
            Inventory Management
          </h2>
          <p className="text-sm text-muted-foreground mt-1">Stock-tracked products only · Auto-deduct on sales</p>
        </div>
        <div className="w-full flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div className="flex gap-2 flex-wrap order-2 lg:order-1">
          <Button variant="outline" size="sm" onClick={exportInventoryToExcel}>
            <Download className="w-4 h-4 mr-1" /> Export Excel
          </Button>
          <Button variant="outline" size="sm" onClick={downloadExcelTemplate}>
            <Download className="w-4 h-4 mr-1" /> Template
          </Button>
          <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={isUploading}>
            {isUploading ? <Loader size="sm" className="mr-1" /> : <Upload className="w-4 h-4 mr-1" />} {isUploading ? "Uploading..." : "Bulk Upload"}
          </Button>
          <input ref={fileInputRef} type="file" accept=".xlsx,.xls" onChange={handleExcelUpload} className="hidden" />
          <Button variant="outline" size="sm" onClick={() => setShowAlertConfig(true)}>
            <Bell className="w-4 h-4 mr-1" /> Alerts
          </Button>
          
          <Button size="sm" onClick={() => { resetForm(); setEditItem(null); setAddDialogOpen(true); }}>
            <Plus className="w-4 h-4 mr-1" /> Add Medicine
          </Button>
        </div>
          <div className="flex flex-col items-start lg:items-end gap-1 order-1 lg:order-2">
            <div className="flex items-center gap-1">
              <span className="text-[10px] md:text-xs font-normal text-muted-foreground">SUPPORTED BY</span>
              <img src={geminiLogo.url} alt="Gemini" className="h-3.5 w-auto" />
            </div>
            <div className="flex items-center gap-1">
              <a
                href="https://gemini.google.com/app"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center rounded-md border border-primary/70 bg-transparent px-3 md:px-2 text-xs md:text-[11px] font-medium text-primary transition-colors hover:bg-primary/5"
              >
                MEDIco Receipt Scrapper
              </a>
              <ExtractorInfoDialog />
            </div>
          </div>
        </div>
      </div>

      {isUploading && (
        <div className="flex items-center justify-center gap-3 border-y border-border py-3">
          <Loader aria-label="Uploading inventory Excel sheet" />
          <span className="text-sm text-muted-foreground">Uploading inventory…</span>
        </div>
      )}

      <Tabs value={invTab} onValueChange={setInvTab} className="space-y-6">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="inventory">Inventory</TabsTrigger>
          {canUseVariants && <TabsTrigger value="variant-alerts" className="gap-1.5">
            Variant Alerts
            {variantAlerts.length > 0 && <Badge variant="destructive" className="h-5 px-1.5 text-[10px]">{variantAlerts.length}</Badge>}
          </TabsTrigger>}
          <TabsTrigger value="near-expiry" className="gap-1.5">
            Near Expiry
            {nearExpiryItems.length + batchAlerts.length > 0 && (
              <Badge variant="destructive" className="h-5 px-1.5 text-[10px]">{nearExpiryItems.length + batchAlerts.length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="stock-out-history">Stock Out History</TabsTrigger>
          <TabsTrigger value="slow-moving">Dead / Slow-Moving Stock</TabsTrigger>
          <TabsTrigger value="customer-returns">Customer Returns</TabsTrigger>
        </TabsList>
        <TabsContent value="inventory" className="space-y-6 mt-0">
      {variantAlerts.length > 0 && !alertDismissed && (
        <div className="border-y border-border bg-accent/10 px-4 py-3 flex flex-wrap items-center gap-3">
          <Bell className="h-5 w-5 text-accent shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="font-semibold">{variantAlerts.length} variant{variantAlerts.length === 1 ? "" : "s"} need replenishing</p>
            <p className="text-sm text-muted-foreground break-words">{variantAlerts.slice(0, 3).map(a => `${a.itemName} · ${a.variantName}: ${a.stock} left`).join("; ")}</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => setInvTab("variant-alerts")}>View variant alerts</Button>
        </div>
      )}
      {/* Low Stock Alert Banner */}
      {lowStockItems.length > 0 && !alertDismissed && (
        <Card className="border-yellow-500/50 bg-yellow-500/5">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-yellow-500/20 flex items-center justify-center shrink-0 mt-0.5">
                <Bell className="w-5 h-5 text-yellow-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-yellow-700 dark:text-yellow-400">
                  ⚠️ Low Stock Alert — {lowStockItems.length} item{lowStockItems.length > 1 ? "s" : ""} below {lowStockThreshold} units
                </p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {lowStockItems.slice(0, 8).map(item => (
                    <Badge key={item.id} variant="outline" className="border-yellow-500/30 text-yellow-700 dark:text-yellow-400 text-xs">
                      {item.name} ({item.stock})
                    </Badge>
                  ))}
                  {lowStockItems.length > 8 && (
                    <Badge variant="outline" className="border-yellow-500/30 text-yellow-700 text-xs">
                      +{lowStockItems.length - 8} more
                    </Badge>
                  )}
                </div>
              </div>
              <div className="flex gap-1 shrink-0">
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setShowAlertConfig(true)} title="Configure threshold">
                  <Settings className="w-3.5 h-3.5" />
                </Button>
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setAlertDismissed(true)} title="Dismiss">
                  <X className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4 pb-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Package className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{totalItems}</p>
              <p className="text-xs text-muted-foreground">Total Items</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center">
              <PackageCheck className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{inStock}</p>
              <p className="text-xs text-muted-foreground">In Stock</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-yellow-500/10 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-yellow-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{lowStockItems.length}</p>
              <p className="text-xs text-muted-foreground">Low Stock (≤{lowStockThreshold})</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <PackageX className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{outOfStock}</p>
              <p className="text-xs text-muted-foreground">Out of Stock</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Search items..." className="pl-9" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
            </div>
            <Select value={filterCategory} onValueChange={setFilterCategory}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <Filter className="w-4 h-4 mr-2" />
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {medicineCategoryChoices(categories).map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterStock} onValueChange={setFilterStock}>
              <SelectTrigger className="w-full sm:w-[160px]">
                <SelectValue placeholder="Stock Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Stock</SelectItem>
                <SelectItem value="in">In Stock</SelectItem>
                <SelectItem value="low">Low Stock (≤{lowStockThreshold})</SelectItem>
                <SelectItem value="out">Out of Stock</SelectItem>
                {canUseVariants && <SelectItem value="variants">Variants need stock</SelectItem>}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Inventory Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <PackageX className="w-12 h-12 mx-auto mb-3 opacity-40" />
              <p className="font-medium">No items found</p>
              <p className="text-sm">Try adjusting your filters or add a new item</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Medicine Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Manufacturer</TableHead>
                    <TableHead>Rack</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Stock</TableHead>
                    <TableHead className="text-center">Available</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(item => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{item.name}</p>
                          {variantsByItem[item.id]?.length ? (
                            <>
                              <VariantChips variants={variantsByItem[item.id]} threshold={lowStockThreshold} />
                              <Button type="button" variant="link" className="h-auto p-0 mt-1 text-[11px] font-medium"
                                onClick={() => setMatrixItem({ name: item.name, variants: variantsByItem[item.id], dates: item })}>
                                {variantsByItem[item.id].length} variants · View stock
                              </Button>
                            </>
                          ) : null}
                          {item.description && (
                            <p className="text-xs text-muted-foreground line-clamp-1 max-w-[200px]">{item.description}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-xs">{item.category_name}</Badge>
                      </TableCell>
                      <TableCell className="text-sm">{(item as any).manufacturer || "—"}</TableCell>
                      <TableCell className="text-sm whitespace-nowrap">{(item as any).rack_location || "—"}</TableCell>
                      <TableCell className="font-medium">{cs}{item.price}</TableCell>
                      <TableCell>
                        {editingStock?.id === item.id ? (
                          <div className="flex items-center gap-1">
                            <Input
                              type="number"
                              className="w-20 h-8 text-sm"
                              value={editingStock.value}
                              onChange={e => setEditingStock({ id: item.id, value: e.target.value })}
                              onKeyDown={e => e.key === "Enter" && handleStockUpdate(item.id, editingStock.value)}
                              autoFocus
                            />
                            <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => handleStockUpdate(item.id, editingStock.value)}>
                              <Save className="w-3 h-3" />
                            </Button>
                            <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditingStock(null)}>
                              <X className="w-3 h-3" />
                            </Button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setEditingStock({ id: item.id, value: item.stock?.toString() || "" })}
                            className={cn(
                              "px-2 py-1 rounded text-sm font-medium cursor-pointer hover:opacity-80 transition",
                              item.stock === null ? "bg-muted text-muted-foreground" :
                              item.stock <= 0 ? "bg-primary/10 text-primary" :
                              item.stock <= lowStockThreshold ? "bg-yellow-500/10 text-yellow-700" :
                              "bg-green-500/10 text-green-700"
                            )}
                          >
                            <span title={item.stock === null ? undefined : `${item.stock} total units`}>{item.stock === null ? "∞ Unlimited" : hasPackaging(item.packaging) ? formatStock(item.stock, packagingFromRow(item.packaging)) : item.stock}</span>
                          </button>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <Switch
                          checked={item.is_available}
                          onCheckedChange={v => handleToggleAvailable(item.id, v)}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button size="icon" variant="ghost" className="h-8 w-8" title="Stock out" disabled={(item.stock ?? 0) <= 0} onClick={() => openStockOut(item)}>
                            <PackageMinus className="w-4 h-4" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(item)}>
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-8 w-8 text-primary hover:text-primary" onClick={() => setDeleteTarget({ id: item.id, name: item.name })}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
        </TabsContent>

        {canUseVariants && <TabsContent value="variant-alerts" className="mt-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-semibold">Variant replenishment · {variantAlerts.length}</h3>
            <Button variant="outline" size="sm" onClick={() => void fetchData()} disabled={loading}>
              <RefreshCw className="h-4 w-4 mr-2" /> Refresh stock
            </Button>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <Input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search products or variants..." aria-label="Search variant alerts" />
            <Select value={filterCategory} onValueChange={setFilterCategory}>
              <SelectTrigger className="sm:w-48"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All Categories</SelectItem>
                {medicineCategoryChoices(categories).map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {loading ? <p className="py-8 text-center text-muted-foreground">Checking stock…</p> : visibleVariantAlerts.length === 0 ?
            <p className="py-8 text-center text-muted-foreground">{variantAlerts.length ? "No matching variant alerts" : "No variants need replenishing"}</p> :
            <div className="overflow-x-auto border-y border-border">
              <Table>
                <TableHeader><TableRow><TableHead>Item / Variant</TableHead><TableHead>Stock left</TableHead><TableHead>Alert at ≤</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
                <TableBody>{visibleVariantAlerts.map(a => <TableRow key={a.variantId}>
                  <TableCell><p className="font-medium">{a.itemName}</p><p className="text-sm text-muted-foreground">{a.variantName}</p></TableCell>
                  <TableCell className="font-semibold">{a.stock}</TableCell><TableCell>{a.threshold}</TableCell>
                  <TableCell><Badge variant={a.state === "out" ? "destructive" : "secondary"}>{a.state === "out" ? "Sold out" : "Low stock"}</Badge></TableCell>
                  <TableCell className="text-right"><Button variant="outline" size="sm" onClick={() => {
                    const item = items.find(i => i.id === a.itemId);
                    if (item) void openEdit(item);
                  }}><Edit2 className="h-4 w-4 mr-1" /> Update stock</Button></TableCell>
                </TableRow>)}</TableBody>
              </Table>
            </div>}
        </TabsContent>}

        <TabsContent value="near-expiry" className="mt-0 space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2"><CalendarClock className="w-4 h-4" /> Batches Expiring Within {BATCH_EXPIRY_ALERT_DAYS} Days</CardTitle>
              <CardDescription>Stocked batches that expire within {BATCH_EXPIRY_ALERT_DAYS} days or have already expired. Billing sells the earliest-expiring batch first and skips expired batches.</CardDescription>
            </CardHeader>
            <CardContent>
              {batchAlerts.length === 0 ? (
                <div className="py-6 text-center text-sm text-muted-foreground">No batches expire within {BATCH_EXPIRY_ALERT_DAYS} days. Add batches from Edit Medicine.</div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader><TableRow>
                      <TableHead>Medicine Name</TableHead><TableHead>Batch</TableHead><TableHead>Qty</TableHead><TableHead>Expiry Date</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
                    </TableRow></TableHeader>
                    <TableBody>
                      {batchAlerts.map((a, i) => {
                        const parent = items.find(it => it.id === a.itemId);
                        const qty = parent && hasPackaging(parent.packaging) ? formatStock(a.qty, packagingFromRow(parent.packaging)) : String(a.qty);
                        return (
                          <TableRow key={`${a.itemId}-${a.batch_number}-${i}`}>
                            <TableCell className="font-medium">{a.name}</TableCell>
                            <TableCell>{a.batch_number}</TableCell>
                            <TableCell>{qty}</TableCell>
                            <TableCell className="whitespace-nowrap">{formatExpiryDate(a.expiry_date)}</TableCell>
                            <TableCell><Badge variant={a.days < 0 ? "destructive" : "outline"} className={cn("text-xs", a.days >= 0 && a.days <= 30 && "bg-orange-500/10 text-orange-600 border-orange-500/30")}>{expiryLabel(a.expiry_date)}</Badge></TableCell>
                            <TableCell className="text-right"><Button size="sm" variant="ghost" onClick={() => { if (parent) void openEdit(parent); }}><Edit2 className="w-4 h-4 mr-1" /> Edit</Button></TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2"><CalendarClock className="w-4 h-4" /> Near Expiry Items</CardTitle>
              <CardDescription>
                Items expiring within {nearDays} day{nearDays === 1 ? "" : "s"}, and items already expired. They stay in inventory and billing until you stock them out.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {nearExpiryItems.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">No items are near expiry. Add an expiry date to items from Edit Item.</div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Medicine Name</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Stock</TableHead>
                        <TableHead>Expiry Date</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {nearExpiryItems.map(item => {
                        const st = expiryState(item.expiry_date, nearDays);
                        return (
                          <TableRow key={item.id}>
                            <TableCell className="font-medium">{item.name}{item.variantName && <span className="block text-xs text-muted-foreground">{item.variantName}</span>}</TableCell>
                            <TableCell><Badge variant="secondary" className="text-xs">{item.category_name}</Badge></TableCell>
                            <TableCell>{item.stock ?? "—"}</TableCell>
                            <TableCell className="whitespace-nowrap">{formatExpiryDate(item.expiry_date)}</TableCell>
                            <TableCell>
                              <Badge
                                variant={st === "expired" ? "destructive" : "outline"}
                                className={cn("text-xs", st === "near" && "bg-orange-500/10 text-orange-600 border-orange-500/30")}
                              >
                                {expiryLabel(item.expiry_date)}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-2">
                                {!item.variantName && <Button size="sm" variant="outline" disabled={(item.stock ?? 0) <= 0} onClick={() => { const parent = items.find(i => i.id === item.itemId); if (parent) openStockOut(parent); }}>
                                  <PackageMinus className="w-4 h-4 mr-1" /> Stock Out
                                </Button>}
                                <Button size="sm" variant="ghost" onClick={() => { const parent = items.find(i => i.id === item.itemId); if (parent) void openEdit(parent); }}>
                                  <Edit2 className="w-4 h-4 mr-1" /> Edit
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="slow-moving" className="mt-0">
          <SlowMovingStock storeId={storeId} items={items} />
        </TabsContent>

        <TabsContent value="customer-returns" className="mt-0">
          <CustomerReturnsTab storeId={storeId} onChanged={fetchData} />
        </TabsContent>

        <TabsContent value="stock-out-history" className="mt-0">
          <StockOutHistory storeId={storeId} refreshKey={historyKey} />
        </TabsContent>
      </Tabs>

      <StockOutDialog
        storeId={storeId}
        item={stockOutTarget}
        onClose={() => setStockOutTarget(null)}
        onDone={(id, newStock, available) => {
          setItems(prev => prev.map(i => i.id === id ? { ...i, stock: newStock, is_available: available } : i));
          setHistoryKey(k => k + 1);
        }}
      />

      {/* Add/Edit Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={v => { if (!v) { setAddDialogOpen(false); setEditItem(null); resetForm(); } }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-3xl max-h-[90dvh] overflow-y-auto" onOpenAutoFocus={e => { e.preventDefault(); document.getElementById("medicine-name")?.focus(); }}>
          <DialogHeader>
            <DialogTitle>{editItem ? "Edit Item" : "Add Medicine"}</DialogTitle>
          </DialogHeader>
          <div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
                <div className="contents">
                  <div className="space-y-1.5">
                    <Label htmlFor="medicine-name" className="text-xs">Medicine Name *</Label>
                    <MedicineNameInput id="medicine-name" autoFocus value={formData.name} savedNames={allItemNames} onChange={name => setFormData(f => ({ ...f, name }))} onSelect={name => { void fillPreviousMedicine("main", name); }} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Category *</Label>
                    {!isCreatingCategory ? (
                      <Select value={formData.category_id} onValueChange={v => v === "__new__" ? setIsCreatingCategory(true) : changeMainCategory(v)}>
                        <SelectTrigger aria-label="Medicine category"><SelectValue placeholder="Category" /></SelectTrigger>
                        <SelectContent>
                          {medicineCategoryChoices(categories).map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                          <SelectItem value="__new__">--- Other (Custom) ---</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <div className="space-y-2 p-2 border border-border rounded-lg bg-muted/50">
                        <Input value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} placeholder="Category name" />
                        <div className="flex gap-2">
                          <Button type="button" size="sm" onClick={handleInlineAddCategory} className="flex-1">Create</Button>
                          <Button type="button" variant="outline" size="sm" onClick={() => { setIsCreatingCategory(false); setNewCategoryName(""); setNewCategoryDesc(""); }}>Cancel</Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="medicine-manufacturer" className="text-xs">Manufacturer</Label>
                  <Input id="medicine-manufacturer" value={formData.manufacturer} onChange={e => setFormData(f => ({ ...f, manufacturer: e.target.value }))} placeholder="Manufacturer" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="medicine-rack" className="text-xs">Rack / Location</Label>
                  <Input id="medicine-rack" value={formData.rack_location} onChange={e => setFormData(f => ({ ...f, rack_location: e.target.value }))} placeholder="e.g. A-12" />
                </div>

                <MedicineBatchesFields
                  batches={formData.batches}
                  baseUnit={formData.base_unit || formData.purchase_unit || "Unit"}
                  onChange={next => setFormData(f => { const t = String(batchTotal(next)); return { ...f, batches: next, ...(next.length ? { stock: t, stock_qty: t, stock_mode: "loose" as StockEntryMode } : {}) }; })}
                />

                {formData.base_unit && <MedicinePackOptionsFields
                  options={formData.pack_options}
                  baseUnit={formData.base_unit}
                  packUnit={formData.pack_unit}
                  onChange={next => setFormData(f => ({ ...f, pack_options: next }))}
                />}

                <MedicinePackagingFields
                  value={formData}
                  price={formData.price}
                  editing={!!editItem}
                  onChange={updatePackaging}
                  priceInput={<Input type="number" min="0" step="any" value={formData.price} onChange={e => setFormData(f => ({ ...f, price: e.target.value }))} placeholder="Price" aria-label="MRP" />}
                />

                <div className="contents">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Barcode</Label>
                    {renderBarcodeInput("main", formData.barcode, v => setFormData(f => ({ ...f, barcode: v })))}
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">HSN Code</Label>
                    <Input value={formData.hsn_code} onChange={e => setFormData(f => ({ ...f, hsn_code: e.target.value }))} placeholder="HSN" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">SKU Code</Label>
                    <Input value={formData.sku} onChange={e => setFormData(f => ({ ...f, sku: e.target.value }))} placeholder="SKU" />
                  </div>
                </div>

                <div className="contents">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Tax %</Label>
                    <Input type="number" min="0" max="100" step="any" value={formData.gst_rate} onChange={e => setFormData(f => ({ ...f, gst_rate: e.target.value }))} placeholder="Store default" />
                    <p className="text-[11px] text-muted-foreground">Leave empty to use the store GST % from Settings.</p>
                  </div>
                </div>

                <div className="contents">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Batch Number</Label>
                    <Input value={formData.batch_number} onChange={e => setFormData(f => ({ ...f, batch_number: e.target.value }))} placeholder="No." />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">MFG Date</Label>
                    <Input type="date" value={formData.manufacture_date} onChange={e => setFormData(f => ({ ...f, manufacture_date: e.target.value }))} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Expiry Date</Label>
                    <Input type="date" value={formData.expiry_date} onChange={e => setFormData(f => ({ ...f, expiry_date: e.target.value }))} />
                  </div>
                </div>

                {renderVariantsBox("main", variantRows, setVariantRows, formData.price)}
              </div>

              {!editItem && extraItems.map((ex, i) => {
                const upd = (patch: Partial<ItemForm>) => setExtraItems(list => list.map((x, j) => j === i ? { ...x, ...patch } : x));
                return (
                  <div key={ex.form_key} className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0 border-t border-border pt-4 mt-5">
                    <div className="col-span-full flex items-center justify-between">
                      <span className="text-sm font-semibold">Extra Item {i + 2}</span>
                      <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label={`Remove item ${i + 2}`} onClick={() => { setExtraItems(list => list.filter((_, j) => j !== i)); setExtraVariants(all => all.filter((_, j) => j !== i)); setVariantDrafts(all => { const next = { ...all }; delete next[ex.form_key]; return next; }); }}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                    <div className="contents">
                      <MedicineNameInput value={ex.name} savedNames={allItemNames} label={`Medicine Name ${i + 2}`} onChange={name => upd({ name })} onSelect={name => { void fillPreviousMedicine(i, name); }} />
                      <Select value={ex.category_id || "__shared__"} onValueChange={v => upd({ category_id: v === "__shared__" ? "" : v })}>
                        <SelectTrigger><SelectValue placeholder="Category (shared)" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__shared__">Category (shared)</SelectItem>
                          {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5"><Label htmlFor={`manufacturer-${ex.form_key}`} className="text-xs">Manufacturer</Label><Input id={`manufacturer-${ex.form_key}`} value={ex.manufacturer} onChange={e => upd({ manufacturer: e.target.value })} placeholder="Manufacturer" /></div>
                    <div className="space-y-1.5"><Label htmlFor={`rack-${ex.form_key}`} className="text-xs">Rack / Location</Label><Input id={`rack-${ex.form_key}`} value={ex.rack_location} onChange={e => upd({ rack_location: e.target.value })} placeholder="e.g. A-12" /></div>
                    <div className="contents">
                      <div className="space-y-1.5"><Label className="text-xs">Stock</Label><Input type="number" min="0" step="any" value={ex.stock} onChange={e => upd({ stock: e.target.value })} placeholder="Shared" /></div>
                      <div className="space-y-1.5"><Label className="text-xs">Unit</Label><MedicineUnitSelect value={ex.purchase_unit} onChange={v => upd({ purchase_unit: v })} /></div>
                      <div className="space-y-1.5"><Label className="text-xs">Selling Price/MRP ({cs})</Label><Input type="number" min="0" step="any" value={ex.price} onChange={e => upd({ price: e.target.value })} placeholder="Shared" /></div>
                    </div>
                    <div className="contents">
                      <div className="space-y-1.5"><Label className="text-xs">Barcode</Label>{renderBarcodeInput(i, ex.barcode, v => upd({ barcode: v }))}</div>
                      <div className="space-y-1.5"><Label className="text-xs">HSN Code</Label><Input value={ex.hsn_code} onChange={e => upd({ hsn_code: e.target.value })} placeholder="Shared" /></div>
                      <div className="space-y-1.5"><Label className="text-xs">SKU Code</Label><Input value={ex.sku} onChange={e => upd({ sku: e.target.value })} placeholder="SKU" /></div>
                    </div>
                    <div className="contents">
                      <div className="space-y-1.5"><Label className="text-xs">Tax %</Label><Input type="number" min="0" max="100" step="any" value={ex.gst_rate ?? ""} onChange={e => upd({ gst_rate: e.target.value })} placeholder="Shared" /></div>
                    </div>
                    <div className="contents">
                      <div className="space-y-1.5"><Label className="text-xs">Batch Number</Label><Input value={ex.batch_number} onChange={e => upd({ batch_number: e.target.value })} placeholder="Shared" /></div>
                      <div className="space-y-1.5"><Label className="text-xs">MFG Date</Label><Input type="date" value={ex.manufacture_date} onChange={e => upd({ manufacture_date: e.target.value })} /></div>
                      <div className="space-y-1.5"><Label className="text-xs">Expiry Date</Label><Input type="date" value={ex.expiry_date} onChange={e => upd({ expiry_date: e.target.value })} /></div>
                    </div>
                    {renderVariantsBox(ex.form_key, extraVariants[i] || [], fn => setExtraVariants(all => { const n = [...all]; n[i] = fn(n[i] || []); return n; }), ex.price || formData.price)}
                  </div>
                );
              })}

              {!editItem && (
                <>
                  <Button type="button" variant="outline" className="mt-3" onClick={() => {
                    const idx = extraItems.length;
                    setExtraItems(list => [...list, { ...EMPTY_FORM, form_key: crypto.randomUUID() }]);
                    setTimeout(() => barcodeRefs.current[String(idx)]?.focus(), 50);
                  }}>
                    <Plus className="h-4 w-4 mr-2" /> Add another item
                  </Button>
                  {extraItems.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-2">Each item can have its own price and stock. Fields left empty use the values of the first item.</p>
                  )}
                </>
              )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => { setAddDialogOpen(false); setEditItem(null); resetForm(); }}>Cancel</Button>
            <Button onClick={handleSaveItem}>{editItem ? "Update" : "Add Medicine"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Alert Threshold Config */}
      <Dialog open={showAlertConfig} onOpenChange={setShowAlertConfig}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell className="w-5 h-5" /> Low Stock Alert Settings
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Items with stock at or below this threshold will trigger an alert banner.
            </p>
            <div>
              <Label>Threshold (units)</Label>
              <Input
                type="number"
                min="1"
                value={lowStockThreshold}
                onChange={e => setLowStockThreshold(parseInt(e.target.value) || 1)}
              />
            </div>
            <div>
              <Label>Near expiry alert (days before expiry)</Label>
              <Input
                type="number"
                min="0"
                value={nearDays}
                onChange={e => setNearDays(Math.max(0, parseInt(e.target.value) || 0))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAlertConfig(false)}>Cancel</Button>
            <Button onClick={() => saveThreshold(lowStockThreshold)}>Save Threshold</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={v => { if (!v) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteTarget?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove this item from your inventory, catalog, and POS. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-primary text-primary-foreground hover:bg-primary/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <VariantStockMatrix open={!!matrixItem} onOpenChange={o => !o && setMatrixItem(null)}
        itemName={matrixItem?.name ?? ""} variants={matrixItem?.variants ?? []} threshold={lowStockThreshold} itemDates={matrixItem?.dates} nearDays={nearDays} />
    </div>
  );
};
