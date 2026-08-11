import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Package, Search, Filter, Plus, Edit2, Trash2, AlertTriangle,
  TrendingUp, PackageX, PackageCheck, RefreshCw, Save, X,
  Download, Upload, Bell, Settings, Leaf, Star, Sparkles
} from "lucide-react";

import { cn } from "@/lib/utils";
import * as XLSX from "xlsx";
import PairingAutocomplete from "@/components/store/PairingAutocomplete";
import { useCurrency } from "@/hooks/useCurrency";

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
  recommended_pairing: string[] | null;
  category_id: string;
  category_name?: string;
}

interface Category {
  id: string;
  name: string;
}

interface InventoryManagementProps {
  storeId: string;
}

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
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "",
    category_id: "",
    is_vegetarian: false,
    is_bestseller: false,
    stock: "",
    recommended_pairing: "",
  });

  // Load threshold from localStorage
  useEffect(() => {
    const saved = localStorage.getItem(`inventory_low_stock_threshold_${storeId}`);
    if (saved) setLowStockThreshold(parseInt(saved));
  }, [storeId]);

  const saveThreshold = (val: number) => {
    setLowStockThreshold(val);
    localStorage.setItem(`inventory_low_stock_threshold_${storeId}`, val.toString());
    setShowAlertConfig(false);
    setAlertDismissed(false);
    toast({ title: `Low stock threshold set to ${val}` });
  };

  const fetchData = async () => {
    setLoading(true);
    const [{ data: cats }, { data: catalogItems }, { data: allItems }] = await Promise.all([
      supabase.from("SALEzy_catalog_categories").select("id, name").eq("store_id", storeId).order("display_order"),
      supabase.from("SALEzy_catalog_items").select("id, name, description, price, is_veg, is_vegetarian, is_bestseller, is_available, stock, recommended_pairing, category_id").eq("store_id", storeId).not("stock", "is", null).order("name"),
      supabase.from("SALEzy_catalog_items").select("name").eq("store_id", storeId).order("name"),
    ]);
    setAllItemNames((allItems || []).map(i => i.name));

    const categoryMap: Record<string, string> = {};
    (cats || []).forEach(c => { categoryMap[c.id] = c.name; });
    setCategories(cats || []);

    const enriched = (catalogItems || []).map(item => ({
      ...item,
      is_veg: item.is_veg ?? item.is_vegetarian ?? false,
      is_vegetarian: item.is_veg ?? item.is_vegetarian ?? false,
      is_bestseller: item.is_bestseller ?? false,
      is_available: item.is_available ?? true,
      category_name: categoryMap[item.category_id] || "Uncategorized",
    }));
    setItems(enriched);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [storeId]);

  // Auto recommend pairings based on category
  const getAutoPairings = (categoryId: string, currentId?: string): string[] => {
    const sameCategory = items.filter(i => i.category_id === categoryId && i.id !== currentId && i.is_bestseller);
    const otherBestsellers = items.filter(i => i.category_id !== categoryId && i.is_bestseller && i.id !== currentId);
    const pairings = [...sameCategory.slice(0, 1), ...otherBestsellers.slice(0, 2)].map(i => i.name);
    return pairings;
  };

  const handleStockUpdate = async (itemId: string, newStock: string) => {
    const stockVal = newStock === "" ? null : parseInt(newStock);
    const { error } = await supabase.from("SALEzy_catalog_items").update({
      stock: stockVal,
      is_available: stockVal === null || stockVal > 0
    }).eq("id", itemId);
    if (error) {
      toast({ title: "Failed to update stock", variant: "destructive" });
    } else {
      toast({ title: "Stock updated" });
      fetchData();
    }
    setEditingStock(null);
  };
  const handleInlineAddCategory = async () => {
    if (!newCategoryName.trim()) {
      toast({ title: "Category name is required", variant: "destructive" });
      return;
    }
    const { data, error } = await supabase.from("SALEzy_catalog_categories")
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
    await supabase.from("SALEzy_catalog_items").update({ is_available: available }).eq("id", itemId);
    fetchData();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const { error } = await supabase.from("SALEzy_catalog_items").delete().eq("id", deleteTarget.id);
    if (error) {
      toast({ title: "Failed to delete item", variant: "destructive" });
    } else {
      toast({ title: `"${deleteTarget.name}" deleted` });
      fetchData();
    }
    setDeleteTarget(null);
  };

  const resetForm = () => {
    setFormData({ name: "", description: "", price: "", category_id: "", is_vegetarian: false, is_bestseller: false, stock: "", recommended_pairing: "" });
  };

  const handleSaveItem = async () => {
    if (!formData.name || !formData.price || !formData.category_id || formData.stock === "") {
      toast({ title: "Please fill required fields (Name, Price, Category, Stock)", variant: "destructive" });
      return;
    }

    const autoPairings = getAutoPairings(formData.category_id, editItem?.id);
    const manualPairings = formData.recommended_pairing
      ? formData.recommended_pairing.split(",").map(s => s.trim()).filter(Boolean)
      : [];
    const finalPairings = manualPairings.length > 0 ? manualPairings : autoPairings;

    const payload = {
      store_id: storeId,
      name: formData.name,
      description: formData.description || null,
      price: parseFloat(formData.price),
      category_id: formData.category_id,
      is_veg: formData.is_vegetarian,
      is_vegetarian: formData.is_vegetarian,
      is_bestseller: formData.is_bestseller,
      stock: parseInt(formData.stock),
      recommended_pairing: finalPairings.length > 0 ? finalPairings : null,
      is_available: parseInt(formData.stock) > 0,
    };

    if (editItem) {
      const { error } = await supabase.from("SALEzy_catalog_items").update(payload).eq("id", editItem.id);
      if (error) { toast({ title: "Failed to update", variant: "destructive" }); return; }
      toast({ title: "Item updated" });
    } else {
      const { error } = await supabase.from("SALEzy_catalog_items").insert(payload);
      if (error) { toast({ title: "Failed to add item", variant: "destructive" }); return; }
      toast({ title: "Item added to inventory" });
    }

    setAddDialogOpen(false);
    setEditItem(null);
    resetForm();
    fetchData();
  };

  const openEdit = (item: InventoryItem) => {
    setEditItem(item);
    setFormData({
      name: item.name,
      description: item.description || "",
      price: item.price.toString(),
      category_id: item.category_id,
      is_vegetarian: item.is_vegetarian,
      is_bestseller: item.is_bestseller,
      stock: item.stock !== null ? item.stock.toString() : "",
      recommended_pairing: item.recommended_pairing?.join(", ") || "",
    });
    setAddDialogOpen(true);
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
      "Recommended Pairings": item.recommended_pairing?.join(", ") || "",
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
        "Recommended Pairings": "Samosa, Cookie",
      },
      {
        "Category": "",
        "Item Name": "Cold Coffee",
        "Description": "Chilled coffee with ice cream",
        "Price": 180,
        "Stock": 30,
        "Type (Veg/Non-Veg)": "Veg",
        "Bestseller (Yes/No)": "Yes",
        "Recommended Pairings": "",
      },
      {
        "Category": "Snacks",
        "Item Name": "Chicken Burger",
        "Description": "Juicy chicken patty with fresh veggies",
        "Price": 220,
        "Stock": 25,
        "Type (Veg/Non-Veg)": "Non-Veg",
        "Bestseller (Yes/No)": "No",
        "Recommended Pairings": "Cold Coffee",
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

      const validRows: { row: any; categoryName: string; itemName: string; description: string | null; price: number; stock: number; isVegetarian: boolean; isBestseller: boolean; pairings: string[] }[] = [];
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
        const pairingsRaw = row["Recommended Pairings"]?.toString().trim() || "";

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
            pairings: pairingsRaw ? pairingsRaw.split(",").map((s: string) => s.trim()).filter(Boolean) : [],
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
          const { data: newCat, error: catError } = await supabase.from("SALEzy_catalog_categories")
            .insert({ store_id: storeId, name: validRow.categoryName, display_order: localCategories.length })
            .select().single();
          if (catError) continue;
          category = newCat as Category;
          localCategories.push(category);
          categoryByName.set(categoryKey, category);
          categoriesCreated++;
        }

        const { error: itemError } = await supabase.from("SALEzy_catalog_items").insert({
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
          recommended_pairing: validRow.pairings.length > 0 ? validRow.pairings : null,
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
  const filtered = items.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description || "").toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = filterCategory === "all" || item.category_id === filterCategory;
    const matchesStock = filterStock === "all" ||
      (filterStock === "low" && item.stock !== null && item.stock > 0 && item.stock <= lowStockThreshold) ||
      (filterStock === "out" && item.stock !== null && item.stock <= 0) ||
      (filterStock === "in" && (item.stock === null || item.stock > lowStockThreshold));
    return matchesSearch && matchesCategory && matchesStock;
  });

  // Stats
  const totalItems = items.length;
  const inStock = items.filter(i => i.stock === null || i.stock > lowStockThreshold).length;
  const lowStockItems = items.filter(i => i.stock !== null && i.stock > 0 && i.stock <= lowStockThreshold);
  const outOfStock = items.filter(i => i.stock !== null && i.stock <= 0).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">
            Inventory Management
          </h2>
          <p className="text-sm text-muted-foreground mt-1">Stock-tracked products only · Auto-deduct on sales</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={exportInventoryToExcel}>
            <Download className="w-4 h-4 mr-1" /> Export Excel
          </Button>
          <Button variant="outline" size="sm" onClick={downloadExcelTemplate}>
            <Download className="w-4 h-4 mr-1" /> Template
          </Button>
          <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={isUploading}>
            <Upload className="w-4 h-4 mr-1" /> {isUploading ? "Uploading..." : "Bulk Upload"}
          </Button>
          <input ref={fileInputRef} type="file" accept=".xlsx,.xls" onChange={handleExcelUpload} className="hidden" />
          <Button variant="outline" size="sm" onClick={() => setShowAlertConfig(true)}>
            <Bell className="w-4 h-4 mr-1" /> Alerts
          </Button>
          
          <Button variant="outline" size="sm" onClick={fetchData}>
            <RefreshCw className="w-4 h-4 mr-1" /> Refresh
          </Button>
          <Button size="sm" onClick={() => { resetForm(); setEditItem(null); setAddDialogOpen(true); }}>
            <Plus className="w-4 h-4 mr-1" /> Add Item
          </Button>
        </div>
      </div>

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
                {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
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
                    <TableHead>Item</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead className="text-center">Veg</TableHead>
                    <TableHead className="text-center">Bestseller</TableHead>
                    <TableHead>Stock</TableHead>
                    <TableHead>Pairings</TableHead>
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
                          {item.description && (
                            <p className="text-xs text-muted-foreground line-clamp-1 max-w-[200px]">{item.description}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-xs">{item.category_name}</Badge>
                      </TableCell>
                      <TableCell className="font-medium">{cs}{item.price}</TableCell>
                      <TableCell className="text-center">
                        {item.is_vegetarian ? (
                          <span className="inline-block w-4 h-4 border-2 border-green-600 rounded-sm">
                            <span className="block w-2 h-2 bg-green-600 rounded-full m-auto mt-0.5" />
                          </span>
                        ) : (
                          <span className="inline-block w-4 h-4 border-2 border-red-600 rounded-sm">
                            <span className="block w-2 h-2 bg-red-600 rounded-full m-auto mt-0.5" />
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {item.is_bestseller && (
                          <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/20 text-xs">
                            <TrendingUp className="w-3 h-3 mr-1" /> Best
                          </Badge>
                        )}
                      </TableCell>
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
                            {item.stock === null ? "∞ Unlimited" : item.stock}
                          </button>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1 max-w-[150px]">
                          {(item.recommended_pairing || []).slice(0, 2).map((p, i) => (
                            <Badge key={i} variant="outline" className="text-[10px] px-1.5">{p}</Badge>
                          ))}
                          {(item.recommended_pairing || []).length > 2 && (
                            <Badge variant="outline" className="text-[10px] px-1.5">+{(item.recommended_pairing || []).length - 2}</Badge>
                          )}
                          {(!item.recommended_pairing || item.recommended_pairing.length === 0) && (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <Switch
                          checked={item.is_available}
                          onCheckedChange={v => handleToggleAvailable(item.id, v)}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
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

      {/* Add/Edit Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={v => { if (!v) { setAddDialogOpen(false); setEditItem(null); resetForm(); } }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editItem ? "Edit Item" : "Add Inventory Item"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Item Name *</Label>
              <Input value={formData.name} onChange={e => setFormData(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Paneer Butter Masala" />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={formData.description} onChange={e => setFormData(f => ({ ...f, description: e.target.value }))} placeholder="Brief description..." rows={2} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Price ({cs}) *</Label>
                <Input type="number" value={formData.price} onChange={e => setFormData(f => ({ ...f, price: e.target.value }))} placeholder="0" />
              </div>
              <div>
                <Label>Category *</Label>
                {!isCreatingCategory ? (
                  <div className="space-y-2">
                    <Select value={formData.category_id} onValueChange={v => setFormData(f => ({ ...f, category_id: v }))}>
                      <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                      <SelectContent>
                        {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Button type="button" variant="outline" size="sm" onClick={() => setIsCreatingCategory(true)} className="w-full">
                      <Plus className="w-4 h-4 mr-1" /> New Category
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2 p-3 border border-border rounded-lg bg-muted/50">
                    <Input value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} placeholder="Category name" />
                    <Input value={newCategoryDesc} onChange={e => setNewCategoryDesc(e.target.value)} placeholder="Description (optional)" />
                    <div className="flex gap-2">
                      <Button type="button" size="sm" onClick={handleInlineAddCategory} className="flex-1">Create</Button>
                      <Button type="button" variant="outline" size="sm" onClick={() => { setIsCreatingCategory(false); setNewCategoryName(""); setNewCategoryDesc(""); }}>Cancel</Button>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div>
              <Label>Stock Quantity *</Label>
              <Input type="number" value={formData.stock} onChange={e => setFormData(f => ({ ...f, stock: e.target.value }))} placeholder="Enter stock count" min="0" />
            </div>
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <Switch checked={formData.is_vegetarian} onCheckedChange={v => setFormData(f => ({ ...f, is_vegetarian: v }))} />
                <Label>Vegetarian</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={formData.is_bestseller} onCheckedChange={v => setFormData(f => ({ ...f, is_bestseller: v }))} />
                <Label>Bestseller</Label>
              </div>
            </div>
            <PairingAutocomplete
              value={formData.recommended_pairing}
              onChange={v => setFormData(f => ({ ...f, recommended_pairing: v }))}
              allItemNames={allItemNames}
              currentItemName={editItem?.name || formData.name}
            />
            {formData.category_id && !formData.recommended_pairing && (
              <p className="text-xs text-muted-foreground mt-1">
                Auto: {getAutoPairings(formData.category_id, editItem?.id).join(", ") || "No suggestions yet"}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setAddDialogOpen(false); setEditItem(null); resetForm(); }}>Cancel</Button>
            <Button onClick={handleSaveItem}>{editItem ? "Update" : "Add Item"}</Button>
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
    </div>
  );
};
