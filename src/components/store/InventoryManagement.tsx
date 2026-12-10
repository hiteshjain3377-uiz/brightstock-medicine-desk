import { getUnsyncedRows, updateRow } from "@/lib/offline/writes";
import { cq, ck } from "@/lib/offline/cached-query";
import { useState, useEffect, useRef, Fragment } from "react";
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
  ChevronDown, ChevronRight, Package, Search, Filter, Plus, Edit2, Trash2, AlertTriangle,
  TrendingUp, PackageX, PackageCheck, RefreshCw, Save, X,
  Download, Upload, Bell, Settings, Leaf, Star, Sparkles, PackageMinus, CalendarClock, Info
} from "lucide-react";

import { cn } from "@/lib/utils";
import { StockOutDialog, type StockOutTarget } from "./StockOutDialog";
import { StockOutHistory } from "./StockOutHistory";
import { BatchStockOutDialog } from "./BatchStockOutDialog";
import { AddMedicineStockDialog } from "./AddMedicineStockDialog";
import { MedicineBatchRows } from "./MedicineBatchRows";
import { isActiveBatch } from "@/lib/medicine-batches";
import { DailyFreshStock } from "./DailyFreshStock";
import { TabInfoDialog } from "@/components/store/TabInfoDialog";
import { readDailyFreshStock, DAILY_FRESH_EVENT } from "@/lib/daily-fresh-stock";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomerReturnsTab } from "./CustomerReturnsTab";
import { SlowMovingStock } from "./SlowMovingStock";
import { getNearExpiryDays, setNearExpiryDays, expiryState, expiryLabel, formatExpiryDate, daysUntilExpiry } from "@/lib/inventory-expiry";
import * as XLSX from "xlsx";
import { useCurrency } from "@/hooks/useCurrency";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { PILL_TABS_LIST, PILL_TAB_TRIGGER } from "@/lib/pill-tabs";
import { formToPackaging, packagingBaseUnits } from "./MedicinePackagingFields";
import { MedicineStockFields } from "./MedicineStockFields";
import { MedicinePaymentFields } from "./MedicinePaymentFields";
import { MedicineVendorFields } from "./MedicineVendorFields";
import { medicinePurchasePayload } from "@/lib/medicine-inventory";
import { type PackOptionDraft } from "./MedicinePackOptionsFields";
import { batchesFromRow, batchPayload, batchTotal, batchExpiryAlerts, type BatchAlert, type MedicineBatch } from "@/lib/medicine-batches";
import { packOptionsFromRow, packOptionsPayload } from "@/lib/medicine-packaging";
import { applyMedicineCategory, packagingFromRow, packagingPayload, formatStock, hasPackaging, type StockEntryMode } from "@/lib/medicine-packaging";
import { medicineDetails, medicineCommercialDetails, medicineHsnError } from "@/lib/medicine-inventory";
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
import { medicineStockStatus, minimumStockError, canEnableMedicine, type MinimumStockUnit } from "@/lib/medicine-low-stock";
import { validateNewMedicineDates } from "@/lib/medicine-entry-validation";
import { medicineExcelWorkbook, medicineExcelExportRow, parseMedicineExcelRow } from "@/lib/medicine-excel";
import { downloadWorkbook } from "@/lib/excel";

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
  batch_number?: string | null;
  minimum_stock?: number | null;
  minimum_stock_unit?: MinimumStockUnit;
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
  cost_price: "",
  tax_mode: "inclusive",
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
  minimum_stock: "",
  minimum_stock_unit: "pack" as MinimumStockUnit,
  payment_status: "full",
  payment_mode: "cash",
  payment_reference: "",
  payment_notes: "",
  amount_paid: "",
  vendor_name: "",
  vendor_type: "",
  receipt_number: "",
  receipt_date: "",
};

type ItemForm = typeof EMPTY_FORM;
type BlockKey = "main" | number;

const invTabClass = PILL_TAB_TRIGGER + " min-w-0 truncate gap-1 px-1.5 text-[11px] sm:gap-2 sm:px-3 sm:text-sm";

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
  const [thresholdUnit, setThresholdUnit] = useState<MinimumStockUnit>("loose");
  const [showAlertConfig, setShowAlertConfig] = useState(false);
  const [alertDismissed, setAlertDismissed] = useState(false);

  // Inline category creation
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDesc, setNewCategoryDesc] = useState("");

  // New item form
  const [formData, setFormData] = useState<ItemForm>({ ...EMPTY_FORM });
  const [extraItems, setExtraItems] = useState<ItemForm[]>([]);
  const [dialogTab, setDialogTab] = useState<"basics" | "payment" | "vendor">("basics");
  const barcodeRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const nameLookups = useRef<Record<string, number>>({});
  const lookupTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const [lookingUp, setLookingUp] = useState<BlockKey | null>(null);
  const [generating, setGenerating] = useState<BlockKey | null>(null);

  // Stock out / expiry
  const [batchTargets, setBatchTargets] = useState<BatchAlert[]>([]);
  const [selectedBatches, setSelectedBatches] = useState<string[]>([]);
  const [expiryWindow, setExpiryWindow] = useState(90);
  const [restockItem, setRestockItem] = useState<InventoryItem | null>(null);
  const [expandedBatches, setExpandedBatches] = useState<string[]>([]);
  const [stockOutTarget, setStockOutTarget] = useState<StockOutTarget | null>(null);
  const [invTab, setInvTab] = useState("inventory");
  const [dailyFreshEnabled, setDailyFreshEnabled] = useState(false);
  useEffect(() => {
    let active = true;
    const load = () => { void readDailyFreshStock(storeId).then(s => { if (active) setDailyFreshEnabled(s.enabled); }).catch(() => { if (active) setDailyFreshEnabled(false); }); };
    const changed = (e: Event) => { if (e instanceof CustomEvent && e.detail === storeId) load(); };
    load(); window.addEventListener(DAILY_FRESH_EVENT, changed);
    return () => { active = false; window.removeEventListener(DAILY_FRESH_EVENT, changed); };
  }, [storeId]);
  useEffect(() => { if (!dailyFreshEnabled && ["daily-stock", "daily-close", "daily-report"].includes(invTab)) setInvTab("inventory"); }, [dailyFreshEnabled, invTab]);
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
    const unit = localStorage.getItem(`inventory_low_stock_unit_${storeId}`);
    setThresholdUnit(unit === "pack" || unit === "box" ? unit : "loose");
    setAlertDismissed(false);
    setNearDays(getNearExpiryDays(storeId));
  }, [storeId]);

  const saveThreshold = (val: number) => {
    setLowStockThreshold(val);
    localStorage.setItem(`inventory_low_stock_threshold_${storeId}`, val.toString());
    localStorage.setItem(`inventory_low_stock_unit_${storeId}`, thresholdUnit);
    setNearExpiryDays(storeId, nearDays);
    setShowAlertConfig(false);
    setAlertDismissed(false);
    toast({ title: `Low stock threshold set to ${val}` });
  };

  const fetchData = async () => {
    setLoading(true);
    const [{ data: cats }, { data: catalogItems }, { data: allItems }] = await Promise.all([
      cq(ck(storeId, "inv:categories"), () => supabase.from("medico_catalog_categories").select("id, name").eq("store_id", storeId).order("display_order"), { fresh: true }),
      cq(ck(storeId, "inv:tracked_items"), () => supabase.from("medico_catalog_items").select("id, name, description, price, is_veg, is_vegetarian, is_bestseller, is_available, stock, category_id, expiry_date, manufacture_date, created_at, batch_number").eq("store_id", storeId).not("stock", "is", null).order("name"), { fresh: true }),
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
    const extras: Record<string, Record<string, any>> = {};
    const batchRows: Record<string, unknown> = {};
    const exportExtras: Record<string, Record<string, any>> = {};
    await Promise.all(["content_size_value", "content_size_unit", "pack_options", "barcode", "hsn_code", "gst_rate", "sku", "purchase_unit"].map(async column => {
      try {
        const { data, error } = await (supabase.from("medico_catalog_items") as any).select(`id, ${column}`).eq("store_id", storeId).not("stock", "is", null);
        if (!error) (data || []).forEach((r: any) => { exportExtras[r.id] = { ...exportExtras[r.id], ...r }; });
      } catch { /* Optional columns on older connected hosts. */ }
    }));
    const minimumRows: Record<string, any> = {};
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
    try {
      const { data: minima, error } = await (supabase.from("medico_catalog_items") as any).select("id, minimum_stock, minimum_stock_unit").eq("store_id", storeId);
      if (!error) (minima || []).forEach((r: any) => { minimumRows[r.id] = r; });
    } catch { /* optional additive host columns */ }
    const enriched = (catalogItems || []).map(item => ({
      ...exportExtras[item.id],
      ...minimumRows[item.id],
      ...item,
      ...(pending.find(r => r.id === item.id) || {}),
      is_veg: item.is_veg ?? item.is_vegetarian ?? false,
      is_vegetarian: item.is_veg ?? item.is_vegetarian ?? false,
      is_bestseller: item.is_bestseller ?? false,
      is_available: pending.find(r => r.id === item.id)?.is_available ?? item.is_available ?? true,
      category_name: categoryMap[item.category_id] || "Uncategorized",
      manufacturer: (pending.find(r => r.id === item.id) as any)?.manufacturer ?? extras[item.id]?.manufacturer ?? null,
      rack_location: (pending.find(r => r.id === item.id) as any)?.rack_location ?? extras[item.id]?.rack_location ?? null,
      packaging: { ...(exportExtras[item.id] || {}), ...(extras[item.id] || {}), ...((pending.find(r => r.id === item.id) as any) || {}) },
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
    const item = items.find(i => i.id === itemId);
    if (!item) return;
    if (available && !canEnableMedicine(item)) {
      toast({ title: "No sellable stock", description: "Stock is 0 or expired. Add sellable stock before turning availability on.", variant: "destructive" });
      return;
    }
    const { error } = await updateRow(storeId, "catalog_items", itemId, { is_available: available });
    if (error) { toast({ title: "Could not change availability", variant: "destructive" }); return; }
    void fetchData();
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
    const stockNum = f.stock_qty !== "" ? packagingBaseUnits(f) : parseFloat(f.stock);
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
      ...medicineCommercialDetails(f),
      ...medicinePurchasePayload(f),
      minimum_stock: f.minimum_stock === "" ? null : Number(f.minimum_stock),
      minimum_stock_unit: f.minimum_stock_unit,
      ...(packed ? packagingPayload(formToPackaging(f)) : {}),
      ...(f.batches.length > 1 ? batchPayload(f.batches) : f.batch_number.trim() && f.expiry_date ? {
        medicine_batches: [{ ...f.batches[0], id: f.batches[0]?.id || crypto.randomUUID(), batch_number: f.batch_number.trim().toUpperCase(), expiry_date: f.expiry_date, manufacture_date: f.manufacture_date || null, qty: stockNum, mrp: Number(f.price), price_units: Number(f.units_per_pack) || 1, status: "active" }],
      } : f.had_batches ? batchPayload(f.batches) : {}),
      ...(packed && (f.pack_options.length || f.had_pack_options)
        ? packOptionsPayload(f.pack_options.map(o => ({ units: Number(o.units), price: Number(o.price), label: o.label }))) : {}),
    };
  };

  const saveCatalogRow = async (payload: Record<string, unknown>, editId?: string) => {
    if (editId) {
      // Stock changes are commands, never an absolute replacement from a stale detail form.
      for (const key of ["stock", "medicine_batches", "batch_number", "expiry_date", "manufacture_date", "is_available"]) delete payload[key];
    }
    const run = () => editId
      ? supabase.from("medico_catalog_items").update(payload as never).eq("id", editId).select("id").maybeSingle()
      : supabase.from("medico_catalog_items").insert(payload as never).select("id").maybeSingle();
    let res: any = await run();
    for (let i = 0; i < 10 && res.error; i++) {
      const msg = `${res.error.message ?? ""} ${res.error.details ?? ""}`;
      const m = msg.match(/Could not find the '([^']+)' column/i) || msg.match(/column "([^"]+)"/i);
      if (!m || !(m[1] in payload) || ["name", "price", "stock", "category_id", "store_id"].includes(m[1])) break;
      if (["minimum_stock", "minimum_stock_unit"].includes(m[1]) && payload.minimum_stock != null) {
        return { id: undefined, error: { message: "Minimum stock needs the connected store update first. Your medicine entries have been kept." } };
      }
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

  const changeMedicineCategory = (key: BlockKey, id: string) => {
    const name = medicineCategoryChoices(categories).find(c => c.id === id)?.name;
    const applyCategory = (f: ItemForm): ItemForm => applyMedicineCategory(f, id, name);
    if (key === "main") setFormData(applyCategory);
    else setExtraItems(list => list.map((f, i) => i === key ? applyCategory(f) : f));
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
      const collected = editItem && canUseVariants ? collectVariantRows(source.rows, draft, basePrice, source.form) : { rows: [], error: null };
      const dateError = editItem ? validateDates(source.form) : validateNewMedicineDates(source.form);
      if (collected.error || dateError) { toast({ title: `${label}: ${collected.error || dateError}`, variant: "destructive" }); return; }
      const rows = collected.rows;
      entries.push({ label, rows, form: index === 0 ? source.form : {
        ...source.form, category_id: pick(source.form.category_id, formData.category_id),
        stock: pick(source.form.stock, rows.length ? "0" : formData.stock), price: basePrice,
        purchase_unit: pick(source.form.purchase_unit, formData.purchase_unit),
        cost_price: pick(source.form.cost_price, formData.cost_price),
        hsn_code: pick(source.form.hsn_code, formData.hsn_code), gst_rate: pick(source.form.gst_rate ?? "", formData.gst_rate),
      } });
    }
    for (const e of entries) {
      if (!editItem) {
        const hsnError = medicineHsnError(e.form.hsn_code);
        if (hsnError) { toast({ title: `${e.label}: ${hsnError}`, variant: "destructive" }); return; }
      }
      if (e.form.base_unit || e.form.stock_qty !== "") {
        const per = Math.floor(Number(e.form.units_per_pack));
        if (!per || per < 1) { toast({ title: `${e.label}: units per pack must be a whole number of at least 1`, variant: "destructive" }); return; }
        e.form = { ...e.form, stock: e.form.stock_qty === "" ? "" : String(packagingBaseUnits(e.form)) };
      }
      const f = e.form;
      const minimumError = minimumStockError(f.minimum_stock);
      if (minimumError) { toast({ title: `${e.label}: ${minimumError}`, variant: "destructive" }); return; }
      if (editItem && f.batches.length > 0 && (Number(f.stock) !== batchTotal(f.batches) || f.batch_number !== editItem.batch_number || f.expiry_date !== editItem.expiry_date)) {
        toast({ title: "This medicine has historical batches", description: "Use Add Stock to receive a batch or Stock Out to reduce it. Medicine edits cannot replace saved stock or batch history.", variant: "destructive" }); return;
      }
      if (e.rows.length) {
        const err = !f.name.trim() || !f.category_id ? "Please fill Name and Category" : validateVariantRows(e.rows);
        if (err) { toast({ title: `${e.label}: ${err}`, variant: "destructive" }); return; }
      } else if (!f.name.trim() || !f.price || !f.category_id || f.stock === "") {
        toast({ title: `Please fill required fields for ${e.label} (Name, Category, Stock, MRP)`, variant: "destructive" });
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
        minimum_stock: d.minimum_stock == null ? "" : String(d.minimum_stock),
        minimum_stock_unit: d.minimum_stock_unit === "loose" || d.minimum_stock_unit === "box" ? d.minimum_stock_unit : "pack",
        manufacturer: d.manufacturer ?? "",
        rack_location: d.rack_location ?? "",
        cost_price: d.cost_price == null ? "" : String(d.cost_price),
        tax_mode: d.tax_mode === "inclusive" ? "inclusive" : "exclusive",
        payment_status: d.payment_status ?? "full",
        payment_mode: d.payment_mode ?? "cash",
        payment_reference: d.payment_reference ?? "",
        payment_notes: d.payment_notes ?? "",
        amount_paid: d.amount_paid == null ? "" : String(Number(d.amount_paid)),
        vendor_name: d.vendor_name ?? "",
        vendor_type: d.vendor_type ?? "",
        receipt_number: d.receipt_number ?? "",
        receipt_date: d.receipt_date ?? "",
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
    const exportData = items.map(item => medicineExcelExportRow(item, item.category_name || categories.find(c => c.id === item.category_id)?.name || ""));
    downloadWorkbook(medicineExcelWorkbook(exportData), "medico_medicines_export.xlsx");
    toast({ title: "Inventory exported!", description: `${exportData.length} medicines exported to Excel` });
  };

  const downloadExcelTemplate = () => {
    downloadWorkbook(medicineExcelWorkbook(), "medico_medicines_template.xlsx");
    toast({ title: "Template downloaded!", description: "Medicine fields and available options are included" });
  };

  const downloadErrorReport = (errors: { row: number; itemName: string; errors: string[] }[]) => {
    const errorData = errors.map(e => ({
      "Row #": e.row,
      "Medicine Name": e.itemName || "(empty)",
      "Errors": e.errors.join("; ")
    }));
    const ws = XLSX.utils.json_to_sheet(errorData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Errors");
    downloadWorkbook(wb, "inventory_upload_errors.xlsx");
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

      const validRows: ReturnType<typeof parseMedicineExcelRow>[] = [];
      const errorRows: { row: number; itemName: string; errors: string[] }[] = [];
      const seenBarcodes = new Set<string>();
      (jsonData as Record<string, unknown>[]).forEach((row, index) => {
        const parsed = parseMedicineExcelRow(row);
        const barcode = parsed.payload.barcode?.toUpperCase();
        if (barcode && seenBarcodes.has(barcode)) parsed.errors.push("Duplicate barcode in upload");
        if (barcode) seenBarcodes.add(barcode);
        if (parsed.errors.length) errorRows.push({ row: index + 2, itemName: parsed.itemName, errors: parsed.errors });
        else validRows.push(parsed);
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

      const saveErrors: { row: number; itemName: string; errors: string[] }[] = [];
      for (const [index, validRow] of validRows.entries()) {
        const categoryKey = validRow.categoryName.toLowerCase();
        let category = categoryByName.get(categoryKey);

        if (!category) {
          const { data: newCat, error: catError } = await supabase.from("medico_catalog_categories")
            .insert({ store_id: storeId, name: validRow.categoryName, display_order: localCategories.length })
            .select().single();
          if (catError) { saveErrors.push({ row: index + 2, itemName: validRow.itemName, errors: [catError.message] }); continue; }
          category = newCat as Category;
          localCategories.push(category);
          categoryByName.set(categoryKey, category);
          categoriesCreated++;
        }

        const { error: itemError } = await saveCatalogRow({ ...validRow.payload, store_id: storeId, category_id: category.id });
        if (!itemError) itemsAdded++;
        else saveErrors.push({ row: index + 2, itemName: validRow.itemName, errors: [itemError.message] });
      }

      setCategories(localCategories);
      if (saveErrors.length) downloadErrorReport(saveErrors);
      toast({
        title: saveErrors.length ? "Upload partially completed" : "Upload successful!",
        description: `Added ${itemsAdded} medicines${categoriesCreated > 0 ? ` and ${categoriesCreated} new categories` : ""}${saveErrors.length ? `. ${saveErrors.length} failed; error report downloaded. Re-upload only failed rows.` : ""}`,
        ...(saveErrors.length ? { variant: "destructive" as const } : {}),
      });
      fetchData();
    } catch (error) {
      console.error("Excel upload error:", error);
      toast({ title: "Upload failed", description: "This file could not be read. Use the Template button, fill it in, and upload the .xlsx file again.", variant: "destructive" });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const stockStatus = (item: InventoryItem) => medicineStockStatus(item, { quantity: lowStockThreshold, unit: thresholdUnit });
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
      (filterStock === "low" && stockStatus(item).state === "low") ||
      (filterStock === "out" && stockStatus(item).state === "out") ||
      (filterStock === "variants" && variantAlerts.some(a => a.itemId === item.id)) ||
      (filterStock === "in" && stockStatus(item).state === "in");
    return matchesSearch && matchesCategory && matchesStock;
  });

  // Stats
  const totalItems = items.length;
  const inStock = items.filter(i => stockStatus(i).state === "in").length;
  const lowStockItems = items.filter(i => stockStatus(i).state === "low");
  const outOfStock = items.filter(i => stockStatus(i).state === "out").length;
  const batchAlerts = batchExpiryAlerts(items, expiryWindow);
  const openStockOut = (item: InventoryItem) => {
    const alerts = batchExpiryAlerts([item], 100000);
    if (alerts.length) { setBatchTargets(alerts); return; }
    setStockOutTarget({
    id: item.id, name: item.name, stock: item.stock, price: Number(item.price) || 0,
    is_available: item.is_available, expired: expiryState(item.expiry_date, nearDays) === "expired",
    });
  };

  return (
    <div className="space-y-6" aria-busy={isUploading}>
      <div className="flex flex-col items-start gap-4">
        <div data-admin-page-header>
          <h2 className="text-xl font-bold">
            Inventory Management
          </h2>
          <p className="text-sm text-muted-foreground">Stock-tracked products only · Auto-deduct on sales</p>
        </div>
        <div className="w-full flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div className="flex gap-2 flex-wrap order-2 lg:order-1">
          <Button size="sm" className="h-9 w-full lg:w-auto" onClick={exportInventoryToExcel}>
            <Download className="w-4 h-4 mr-1" /> Export Excel
          </Button>
          <Button variant="outline" size="sm" onClick={downloadExcelTemplate}>
            <Download className="w-4 h-4 mr-1" /> Template
          </Button>
          <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={isUploading}>
            {isUploading ? <Loader size="sm" className="mr-1" /> : <Upload className="w-4 h-4 mr-1" />} {isUploading ? "Uploading..." : "Bulk Upload"}
          </Button>
          <input ref={fileInputRef} type="file" accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" onChange={handleExcelUpload} className="hidden" />
          <Button variant="outline" size="sm" onClick={() => setShowAlertConfig(true)}>
            <Bell className="w-4 h-4 mr-1" /> Alerts
          </Button>
          
          <Button size="sm" className="w-full sm:w-auto" onClick={() => { resetForm(); setEditItem(null); setAddDialogOpen(true); }}>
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
                MEDIco Local Receipt Scrapper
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
        <div className="flex w-full items-center gap-2">
        <div className="min-w-0 flex-1 md:hidden">
          <Select value={invTab} onValueChange={setInvTab}>
            <SelectTrigger aria-label="Inventory section" className="h-11 w-full text-base"><SelectValue /></SelectTrigger>
            <SelectContent className="text-base">
              <SelectItem value="inventory">Inventory</SelectItem>
              <SelectItem value="low-stock">{`Low Stock${lowStockItems.length > 0 ? ` (${lowStockItems.length})` : ""}`}</SelectItem>
              <SelectItem value="near-expiry">{`Near Expiry${batchAlerts.length > 0 ? ` (${batchAlerts.length})` : ""}`}</SelectItem>
              <SelectItem value="stock-out-history">Stock Out History</SelectItem>
              <SelectItem value="slow-moving">Dead / Slow-Moving Stock</SelectItem>
              <SelectItem value="customer-returns">Customer Returns</SelectItem>
              {dailyFreshEnabled && (
                <>
                  <SelectItem value="daily-stock">Daily Stock</SelectItem>
                  <SelectItem value="daily-close">Daily Close</SelectItem>
                  <SelectItem value="daily-report">Daily Report</SelectItem>
                </>
              )}
            </SelectContent>
          </Select>
        </div>
        <TabsList className={PILL_TABS_LIST + " hidden min-w-0 flex-1 flex-nowrap gap-0.5 md:flex sm:gap-1"}>
          <TabsTrigger value="inventory" className={invTabClass}>Inventory</TabsTrigger>
          <TabsTrigger value="low-stock" className={invTabClass}>Low Stock
            {lowStockItems.length > 0 && <Badge variant="destructive" className="h-5 px-1.5 text-[10px]">{lowStockItems.length}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="near-expiry" className={invTabClass}>
            Near Expiry
            {batchAlerts.length > 0 && (
              <Badge variant="destructive" className="h-5 px-1.5 text-[10px]">{batchAlerts.length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="stock-out-history" className={invTabClass}>Stock Out History</TabsTrigger>
          <TabsTrigger value="slow-moving" className={invTabClass}>Dead / Slow-Moving Stock</TabsTrigger>
          <TabsTrigger value="customer-returns" className={invTabClass}>Customer Returns</TabsTrigger>
          {dailyFreshEnabled && <><TabsTrigger value="daily-stock" className={invTabClass}>Daily Stock</TabsTrigger><TabsTrigger value="daily-close" className={invTabClass}>Daily Close</TabsTrigger><TabsTrigger value="daily-report" className={invTabClass}>Daily Report</TabsTrigger></>}
        </TabsList>
        <TabInfoDialog tab={invTab} />
        </div>
        <TabsContent value="inventory" className="space-y-6 mt-0">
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
              <p className="text-xs text-muted-foreground">Low Stock</p>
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
                <SelectItem value="low">Low Stock</SelectItem>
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
                    <Fragment key={item.id}><TableRow>
                      <TableCell>
                        <div>
                          <div className="flex items-center gap-1"><Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" aria-label={`Batches for ${item.name}`} aria-expanded={expandedBatches.includes(item.id)} onClick={() => setExpandedBatches(ids => ids.includes(item.id) ? ids.filter(id => id !== item.id) : [...ids, item.id])}>{expandedBatches.includes(item.id) ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</Button><p className="font-medium">{item.name}</p></div>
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
                      <TableCell className="font-medium">{(() => { const prices = batchesFromRow(item).filter(b => b.qty > 0 && isActiveBatch(b) && (daysUntilExpiry(b.expiry_date) ?? 0) >= 0).map(b => (b.mrp ?? item.price) / Math.max(1, b.price_units ?? item.packaging?.units_per_pack ?? 1) * (item.packaging?.units_per_pack ?? 1)); return prices.length ? `${cs}${Math.min(...prices).toFixed(2)}${Math.min(...prices) !== Math.max(...prices) ? ` – ${cs}${Math.max(...prices).toFixed(2)}` : ""}` : `${cs}${item.price}`; })()}</TableCell>
                      <TableCell>
                        <Badge variant={stockStatus(item).state === "out" ? "outline" : "secondary"} title={`${item.stock} physical base units`}>
                          {stockStatus(item).stock == null ? "∞ Unlimited" : formatStock(stockStatus(item).stock, packagingFromRow(item.packaging))}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <Switch
                          checked={item.is_available && canEnableMedicine(item)}
                          aria-label={`Availability for ${item.name}`}
                          onCheckedChange={v => handleToggleAvailable(item.id, v)}
                        />
                        {!canEnableMedicine(item) && <p className="text-xs text-destructive mt-1">No sellable stock</p>}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button size="icon" variant="ghost" className="h-8 w-8" title="Add Stock" aria-label={`Add Stock for ${item.name}`} onClick={() => setRestockItem(item)}><Plus className="h-4 w-4" /></Button>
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
                    </TableRow>{expandedBatches.includes(item.id) && <TableRow><TableCell colSpan={8} className="bg-muted/30"><MedicineBatchRows item={item} currency={cs} onAdd={() => setRestockItem(item)} /></TableCell></TableRow>}</Fragment>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
        </TabsContent>

        <TabsContent value="low-stock" className="mt-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-semibold">Low Stock · {lowStockItems.length}</h3>
            <Button variant="outline" size="sm" onClick={() => setShowAlertConfig(true)}><Settings className="h-4 w-4 mr-2" /> Alert Settings</Button>
          </div>
          <Input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search medicines..." aria-label="Search low stock" />
          {loading ? <p className="py-8 text-center text-muted-foreground">Checking stock…</p> :
          <div className="overflow-x-auto border-y border-border">
            <Table><TableHeader><TableRow><TableHead>Medicine Name</TableHead><TableHead>Sellable stock</TableHead><TableHead>Minimum stock</TableHead><TableHead>Status</TableHead><TableHead>Action</TableHead></TableRow></TableHeader>
              <TableBody>{items.filter(i => stockStatus(i).state !== "in" && i.name.toLowerCase().includes(searchQuery.toLowerCase())).map(item => {
                const status = stockStatus(item);
                return <TableRow key={item.id}><TableCell className="font-medium">{item.name}</TableCell><TableCell>{status.stockLabel}</TableCell><TableCell>{status.minimumLabel}{status.inherited && <span className="block text-xs text-muted-foreground">Default threshold</span>}</TableCell><TableCell><Badge variant={status.state === "out" ? "destructive" : "secondary"}>{status.state === "out" ? "Out of stock" : "Low stock"}</Badge></TableCell><TableCell><Button variant="outline" size="sm" className="mr-2" onClick={() => setRestockItem(item)}><Plus className="h-4 w-4 mr-1" />Add Stock</Button><Button variant="outline" size="sm" onClick={() => void openEdit(item)}><Edit2 className="h-4 w-4 mr-1" /> Edit Medicine</Button></TableCell></TableRow>;
              })}</TableBody>
            </Table>
            {!items.some(i => stockStatus(i).state !== "in" && i.name.toLowerCase().includes(searchQuery.toLowerCase())) && <p className="py-8 text-center text-muted-foreground">No low-stock or out-of-stock medicines</p>}
          </div>}
        </TabsContent>

        <TabsContent value="near-expiry" className="mt-0 space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2"><CalendarClock className="w-4 h-4" /> Batches Expiring Within {expiryWindow} Days</CardTitle>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Tabs value={String(expiryWindow)} onValueChange={v => { setExpiryWindow(Number(v)); setSelectedBatches([]); }}><TabsList aria-label="Batch expiry window" className={PILL_TABS_LIST + " w-auto"}>{[15, 30, 60, 90].map(days => <TabsTrigger key={days} value={String(days)} className={PILL_TAB_TRIGGER}>{days} days</TabsTrigger>)}</TabsList></Tabs>
                <Button variant="outline" size="sm" disabled={!selectedBatches.length} onClick={() => setBatchTargets(batchAlerts.filter(a => selectedBatches.includes(`${a.itemId}:${a.batchId}`)))}><PackageMinus className="w-4 h-4 mr-1" /> Stock Out Selected ({selectedBatches.length})</Button>
              </div>
            </CardHeader>
            <CardContent>
              {batchAlerts.length === 0 ? (
                <div className="py-6 text-center text-sm text-muted-foreground">No stocked batches expire within {expiryWindow} days.</div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader><TableRow>
                      <TableHead><Checkbox aria-label="Select all expiry batches" checked={batchAlerts.length > 0 && batchAlerts.every(a => selectedBatches.includes(`${a.itemId}:${a.batchId}`))} onCheckedChange={checked => setSelectedBatches(checked ? batchAlerts.map(a => `${a.itemId}:${a.batchId}`) : [])} /></TableHead><TableHead>Medicine Name</TableHead><TableHead>Batch</TableHead><TableHead>Qty</TableHead><TableHead>Expiry Date</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
                    </TableRow></TableHeader>
                    <TableBody>
                      {batchAlerts.map((a, i) => {
                        const parent = items.find(it => it.id === a.itemId);
                        const qty = parent && hasPackaging(parent.packaging) ? formatStock(a.qty, packagingFromRow(parent.packaging)) : String(a.qty);
                        return (
                          <TableRow key={`${a.itemId}-${a.batch_number}-${i}`}>
                            <TableCell><Checkbox aria-label={`Select ${a.name} batch ${a.batch_number}`} checked={selectedBatches.includes(`${a.itemId}:${a.batchId}`)} onCheckedChange={checked => setSelectedBatches(keys => checked ? [...keys, `${a.itemId}:${a.batchId}`] : keys.filter(key => key !== `${a.itemId}:${a.batchId}`))} /></TableCell>
                            <TableCell className="font-medium">{a.name}</TableCell>
                            <TableCell>{a.batch_number}</TableCell>
                            <TableCell>{qty}</TableCell>
                            <TableCell className="whitespace-nowrap">{formatExpiryDate(a.expiry_date)}</TableCell>
                            <TableCell><Badge variant={a.days < 0 ? "destructive" : "outline"} className={cn("text-xs", a.days >= 0 && a.days <= 30 && "bg-orange-500/10 text-orange-600 border-orange-500/30")}>{expiryLabel(a.expiry_date)}</Badge></TableCell>
                            <TableCell className="text-right"><Button size="sm" variant="outline" onClick={() => setBatchTargets([a])}><PackageMinus className="w-4 h-4 mr-1" /> Stock Out</Button></TableCell>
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
        {dailyFreshEnabled && ([['daily-stock', 'stock'], ['daily-close', 'close'], ['daily-report', 'report']] as const).map(([tab, mode]) => <TabsContent key={tab} value={tab} className="mt-0"><DailyFreshStock storeId={storeId} mode={mode} items={items} onChanged={() => { setHistoryKey(k => k + 1); void fetchData(); }} /></TabsContent>)}
      </Tabs>

      {restockItem && <AddMedicineStockDialog key={restockItem.id} storeId={storeId} item={restockItem} onClose={() => setRestockItem(null)} onDone={() => { setHistoryKey(k => k + 1); void fetchData(); }} />}
      <BatchStockOutDialog storeId={storeId} batches={batchTargets} onClose={() => setBatchTargets([])} onDone={() => { setSelectedBatches([]); setHistoryKey(k => k + 1); void fetchData(); }} />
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
          <Tabs value={dialogTab} onValueChange={v => setDialogTab(v as typeof dialogTab)}>
            <TabsList className={PILL_TABS_LIST + " grid grid-cols-3"}>
              <TabsTrigger value="basics" className={PILL_TAB_TRIGGER + " whitespace-normal"}>Basics</TabsTrigger>
              <TabsTrigger value="payment" className={PILL_TAB_TRIGGER + " whitespace-normal"}>Payment</TabsTrigger>
              <TabsTrigger value="vendor" className={PILL_TAB_TRIGGER + " whitespace-normal"}>Vendor &amp; Receipt</TabsTrigger>
            </TabsList>
            <TabsContent value="basics">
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
                      <Select value={formData.category_id} onValueChange={v => v === "__new__" ? setIsCreatingCategory(true) : changeMedicineCategory("main", v)}>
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

                <MedicineStockFields
                  value={formData}
                  editing={!!editItem}
                  onChange={updatePackaging}
                />

                <div className="contents">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Barcode</Label>
                    {renderBarcodeInput("main", formData.barcode, v => setFormData(f => ({ ...f, barcode: v })))}
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">HSN Code *</Label>
                    <Input value={formData.hsn_code} onChange={e => setFormData(f => ({ ...f, hsn_code: e.target.value }))} placeholder="HSN" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">SKU Code</Label>
                    <Input value={formData.sku} onChange={e => setFormData(f => ({ ...f, sku: e.target.value }))} placeholder="SKU" />
                  </div>
                </div>

                <div className="contents">
                  {<div className="space-y-1.5">
                    <Label htmlFor="medicine-batch-number" className="text-xs">Batch Number{!editItem && " *"}</Label>
                    <Input id="medicine-batch-number" required={!editItem} value={formData.batch_number} onChange={e => setFormData(f => ({ ...f, batch_number: e.target.value }))} placeholder="No." />
                  </div>}
                  <div className="space-y-1.5">
                    <Label htmlFor="medicine-mfg-date" className="text-xs">MFG Date (optional)</Label>
                    <Input id="medicine-mfg-date" type="date" value={formData.manufacture_date} onChange={e => setFormData(f => ({ ...f, manufacture_date: e.target.value }))} />
                  </div>
                  {<div className="space-y-1.5">
                    <Label htmlFor="medicine-expiry-date" className="text-xs">Expiry Date{!editItem && " *"}</Label>
                    <Input id="medicine-expiry-date" required={!editItem} type="date" value={formData.expiry_date} onChange={e => setFormData(f => ({ ...f, expiry_date: e.target.value }))} />
                  </div>}
                </div>

                {editItem && renderVariantsBox("main", variantRows, setVariantRows, formData.price)}
              </div>

              {!editItem && extraItems.map((ex, i) => {
                const upd = (patch: Partial<ItemForm>) => setExtraItems(list => list.map((x, j) => j === i ? { ...x, ...patch } : x));
                return (
                  <div key={ex.form_key} role="group" aria-label={`Additional medicine ${i + 2}`} className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0 border-t border-border pt-4 mt-5">
                    <div className="col-span-full flex items-center justify-between">
                      <span className="text-sm font-semibold">Extra Item {i + 2}</span>
                      <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label={`Remove item ${i + 2}`} onClick={() => { setExtraItems(list => list.filter((_, j) => j !== i)); setExtraVariants(all => all.filter((_, j) => j !== i)); setVariantDrafts(all => { const next = { ...all }; delete next[ex.form_key]; return next; }); }}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                    <div className="contents">
                      <MedicineNameInput value={ex.name} savedNames={allItemNames} label={`Medicine Name ${i + 2}`} onChange={name => upd({ name })} onSelect={name => { void fillPreviousMedicine(i, name); }} />
                      <Select value={ex.category_id || "__shared__"} onValueChange={v => v === "__shared__" ? upd({ category_id: "" }) : changeMedicineCategory(i, v)}>
                        <SelectTrigger aria-label={`Medicine category ${i + 2}`}><SelectValue placeholder="Category (shared)" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__shared__">Category (shared)</SelectItem>
                          {medicineCategoryChoices(categories).map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5"><Label htmlFor={`manufacturer-${ex.form_key}`} className="text-xs">Manufacturer</Label><Input id={`manufacturer-${ex.form_key}`} value={ex.manufacturer} onChange={e => upd({ manufacturer: e.target.value })} placeholder="Manufacturer" /></div>
                    <div className="space-y-1.5"><Label htmlFor={`rack-${ex.form_key}`} className="text-xs">Rack / Location</Label><Input id={`rack-${ex.form_key}`} value={ex.rack_location} onChange={e => upd({ rack_location: e.target.value })} placeholder="e.g. A-12" /></div>
                    <MedicineStockFields value={ex} isExtra onChange={patch => upd({ ...patch, packaging_touched: true })} />
                    <div className="contents">
                      <div className="space-y-1.5"><Label className="text-xs">Barcode</Label>{renderBarcodeInput(i, ex.barcode, v => upd({ barcode: v }))}</div>
                      <div className="space-y-1.5"><Label className="text-xs">HSN Code</Label><Input value={ex.hsn_code} onChange={e => upd({ hsn_code: e.target.value })} placeholder="Shared" /></div>
                      <div className="space-y-1.5"><Label className="text-xs">SKU Code</Label><Input value={ex.sku} onChange={e => upd({ sku: e.target.value })} placeholder="SKU" /></div>
                    </div>
                    <div className="contents">
                      {<div className="space-y-1.5"><Label htmlFor={`batch-${ex.form_key}`} className="text-xs">Batch Number *</Label><Input id={`batch-${ex.form_key}`} required value={ex.batch_number} onChange={e => upd({ batch_number: e.target.value })} placeholder="No." /></div>}
                      <div className="space-y-1.5"><Label htmlFor={`mfg-${ex.form_key}`} className="text-xs">MFG Date (optional)</Label><Input id={`mfg-${ex.form_key}`} type="date" value={ex.manufacture_date} onChange={e => upd({ manufacture_date: e.target.value })} /></div>
                      {<div className="space-y-1.5"><Label htmlFor={`expiry-${ex.form_key}`} className="text-xs">Expiry Date *</Label><Input id={`expiry-${ex.form_key}`} required type="date" value={ex.expiry_date} onChange={e => upd({ expiry_date: e.target.value })} /></div>}
                    </div>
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
                    <Plus className="h-4 w-4 mr-2" /> Add another medicine
                  </Button>
                  {extraItems.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-2">Each item can have its own price and stock. Fields left empty use the values of the first item.</p>
                  )}
                </>
              )}
          </div>
            </TabsContent>
            <TabsContent value="payment">
              <MedicinePaymentFields value={formData} onChange={patch => setFormData(f => ({ ...f, ...patch }))} />
            </TabsContent>
            <TabsContent value="vendor">
              <MedicineVendorFields storeId={storeId} value={formData} onChange={patch => setFormData(f => ({ ...f, ...patch }))} />
            </TabsContent>
          </Tabs>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => { setAddDialogOpen(false); setEditItem(null); resetForm(); }}>Cancel</Button>
            {dialogTab !== "vendor" && <Button variant="secondary" onClick={() => setDialogTab(dialogTab === "basics" ? "payment" : "vendor")}>Next</Button>}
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
              Default for medicines without their own minimum stock. Expired stock is excluded.
            </p>
            <div>
              <Label>Default minimum stock</Label>
              <Input
                type="number"
                min="0"
                step="1"
                value={lowStockThreshold}
                onChange={e => setLowStockThreshold(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Default threshold unit</Label>
              <Select value={thresholdUnit} onValueChange={v => setThresholdUnit(v as MinimumStockUnit)}><SelectTrigger aria-label="Default threshold unit"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="loose">Base units (tablets, bottles…)</SelectItem><SelectItem value="pack">Pack units (strips, packs…)</SelectItem><SelectItem value="box">Boxes</SelectItem></SelectContent></Select>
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
