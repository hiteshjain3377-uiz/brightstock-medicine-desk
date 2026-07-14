import { useState, useEffect, useRef } from "react";
import { Plus, Edit, Trash2, MoreVertical, ChevronDown, ChevronRight, Leaf, Star, Upload, Download, Search, X, UtensilsCrossed, Package, List, LayoutGrid, Eye, Flame, Pen, Image as ImageIcon } from "lucide-react";
import MenuImageImportDialog, { ExtractedCategory } from "./MenuImageImportDialog";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import * as XLSX from "xlsx";
import PairingAutocomplete from "@/components/cafe/PairingAutocomplete";
import { useCurrency } from "@/hooks/useCurrency";

interface Category {
  id: string;
  name: string;
  description: string | null;
  display_order: number;
  is_active: boolean;
}

interface MenuItem {
  id: string;
  category_id: string;
  name: string;
  description: string | null;
  price: number;
  cost_price: number | null;
  image_url: string | null;
  is_available: boolean;
  is_vegetarian: boolean;
  is_bestseller: boolean;
  preparation_time: number;
  tax_percentage: number;
  recommended_pairing: string[] | null;
}

interface ItemVariant {
  id: string;
  menu_item_id: string;
  name: string;
  price: number;
  is_available: boolean;
}

interface ItemModifier {
  id: string;
  menu_item_id: string;
  name: string;
  price: number;
  is_available: boolean;
  modifier_type: string;
}

interface MenuManagementProps {
  storeId: string;
}

export const MenuManagement = ({ storeId }: MenuManagementProps) => {
  const cs = useCurrency(storeId);

  const { toast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [variants, setVariants] = useState<ItemVariant[]>([]);
  const [modifiers, setModifiers] = useState<ItemModifier[]>([]);
  
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [selectedCategoryForItem, setSelectedCategoryForItem] = useState<string>("");
  
  const [newCategory, setNewCategory] = useState({ name: "", description: "" });
  const [newItem, setNewItem] = useState({
    name: "",
    description: "",
    price: "",
    is_vegetarian: false,
    is_bestseller: false,
    recommended_pairings: "",
  });
  
  // Inline category creation
  const [isCreatingNewCategory, setIsCreatingNewCategory] = useState(false);
  const [inlineNewCategory, setInlineNewCategory] = useState({ name: "", description: "" });
  
  // Customization fields for new item
  const [newItemModifiers, setNewItemModifiers] = useState<{ name: string; price: string }[]>([]);
  const [tempModifier, setTempModifier] = useState({ name: "", price: "" });

  // Variants & Modifiers Dialog
  const [managingItemId, setManagingItemId] = useState<string | null>(null);
  const [newVariant, setNewVariant] = useState({ name: "", price: "" });
  const [newModifier, setNewModifier] = useState({ name: "", price: "", type: "addon" });

  // Search and Excel
  const [searchQuery, setSearchQuery] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "table">("list");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imageImportOpen, setImageImportOpen] = useState(false);

  // Bulk-insert menu items extracted from an image (after admin approval).
  // Skips categories/items that already exist (case-insensitive name match)
  // so re-importing a menu photo never duplicates existing entries.
  const handleApproveImageImport = async (extracted: ExtractedCategory[]) => {
    let itemsAdded = 0;
    let itemsSkipped = 0;
    let categoriesCreated = 0;
    let categoriesReused = 0;
    const localCategories: Category[] = [...categories];
    const categoryByName = new Map<string, Category>(
      localCategories.map((c) => [c.name.trim().toLowerCase(), c]),
    );
    // Existing item names per category_id (lowercased, trimmed) for dedup.
    const itemNamesByCategory = new Map<string, Set<string>>();
    for (const it of menuItems) {
      const cid = it.category_id;
      if (!cid) continue;
      if (!itemNamesByCategory.has(cid)) itemNamesByCategory.set(cid, new Set());
      itemNamesByCategory.get(cid)!.add((it.name || "").trim().toLowerCase());
    }

    for (const cat of extracted) {
      const key = cat.name.trim().toLowerCase();
      let category = categoryByName.get(key);
      if (!category) {
        const { data: newCat, error: catError } = await supabase
          .from("menufy_menu_categories")
          .insert({
            store_id: storeId,
            name: cat.name.trim() || "Menu",
            display_order: localCategories.length,
          })
          .select()
          .single();
        if (catError || !newCat) {
          console.error("Category insert failed", catError);
          throw new Error(`Could not create category "${cat.name}": ${catError?.message ?? "unknown error"}`);
        }
        category = newCat as Category;
        localCategories.push(category);
        categoryByName.set(key, category);
        categoriesCreated++;
      } else {
        categoriesReused++;
      }

      const existingNames =
        itemNamesByCategory.get(category.id) ?? new Set<string>();
      itemNamesByCategory.set(category.id, existingNames);

      for (const it of cat.items) {
        const itemKey = (it.name || "").trim().toLowerCase();
        if (!itemKey) continue;
        if (existingNames.has(itemKey)) {
          itemsSkipped++;
          continue;
        }
        const { data: newItem, error: itemError } = await supabase
          .from("menufy_menu_items")
          .insert({
            store_id: storeId,
            category_id: category.id,
            name: it.name,
            description: it.description || null,
            price: Number(it.price) || 0,
            is_vegetarian: !!it.is_vegetarian,
            is_available: true,
            is_bestseller: false,
            preparation_time: 15,
            tax_percentage: 0,
          })
          .select()
          .single();
        if (itemError) {
          console.error("Item insert failed", itemError, it);
          continue;
        }
        if (newItem) {
          setMenuItems((prev) => [...prev, newItem as MenuItem]);
          existingNames.add(itemKey);
          itemsAdded++;
        }
      }
    }

    setCategories(localCategories);
    setExpandedCategories(new Set(localCategories.map((c) => c.id)));
    const parts: string[] = [];
    parts.push(`Added ${itemsAdded} item${itemsAdded === 1 ? "" : "s"}`);
    if (categoriesCreated > 0) {
      parts.push(
        `${categoriesCreated} new categor${categoriesCreated === 1 ? "y" : "ies"}`,
      );
    }
    const skipParts: string[] = [];
    if (itemsSkipped > 0) {
      skipParts.push(`${itemsSkipped} duplicate item${itemsSkipped === 1 ? "" : "s"}`);
    }
    if (categoriesReused > 0) {
      skipParts.push(
        `${categoriesReused} existing categor${categoriesReused === 1 ? "y" : "ies"} reused`,
      );
    }
    const description =
      parts.join(", ") + (skipParts.length ? `. Skipped: ${skipParts.join(", ")}.` : ".");
    toast({ title: "Menu imported", description });
    fetchMenuData();
  };


  useEffect(() => {
    fetchMenuData();
  }, [storeId]);

  const fetchMenuData = async () => {
    const [catRes, itemRes, varRes, modRes] = await Promise.all([
      supabase.from("menufy_menu_categories").select("*").eq("store_id", storeId).order("display_order"),
      supabase.from("menufy_menu_items").select("*").eq("store_id", storeId).order("display_order"),
      supabase.from("menufy_item_variants").select("*").eq("store_id", storeId),
      supabase.from("menufy_item_modifiers").select("*").eq("store_id", storeId),
    ]);
    
    setCategories(catRes.data || []);
    setMenuItems(itemRes.data || []);
    setVariants(varRes.data || []);
    setModifiers(modRes.data || []);
    
    // Expand all categories by default
    if (catRes.data) {
      setExpandedCategories(new Set(catRes.data.map(c => c.id)));
    }
  };

  const handleAddCategory = async () => {
    if (!newCategory.name.trim()) {
      toast({ title: "Category name is required", variant: "destructive" });
      return;
    }
    
    const { data, error } = await supabase
      .from("menufy_menu_categories")
      .insert({
        store_id: storeId,
        name: newCategory.name,
        description: newCategory.description || null,
        display_order: categories.length,
      })
      .select()
      .single();
    
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      return;
    }
    
    setCategories([...categories, data]);
    setExpandedCategories(prev => new Set([...prev, data.id]));
    setNewCategory({ name: "", description: "" });
    setIsAddingCategory(false);
    toast({ title: "Category added!" });
  };

  const handleUpdateCategory = async () => {
    if (!editingCategory) return;
    
    const { error } = await supabase
      .from("menufy_menu_categories")
      .update({
        name: editingCategory.name,
        description: editingCategory.description,
        is_active: editingCategory.is_active,
      })
      .eq("id", editingCategory.id);
    
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      return;
    }
    
    setCategories(categories.map(c => c.id === editingCategory.id ? editingCategory : c));
    setEditingCategory(null);
    toast({ title: "Category updated!" });
  };

  const handleDeleteCategory = async (id: string) => {
    const itemsInCategory = menuItems.filter(i => i.category_id === id);
    if (itemsInCategory.length > 0) {
      toast({ title: "Cannot delete", description: "Remove all items from this category first", variant: "destructive" });
      return;
    }
    
    const { error } = await supabase.from("menufy_menu_categories").delete().eq("id", id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      return;
    }
    
    setCategories(categories.filter(c => c.id !== id));
    toast({ title: "Category deleted" });
  };

  // Auto-generate recommended pairings based on same category and veg/non-veg matching
  const generateRecommendedPairings = (itemId: string, categoryId: string, isVegetarian: boolean): string[] => {
    const sameCategoryItems = menuItems.filter(item => 
      item.category_id === categoryId && 
      item.id !== itemId &&
      item.is_available
    );
    
    // Filter by veg/non-veg preference - veg items pair with veg, non-veg can pair with both
    const compatibleItems = sameCategoryItems.filter(item => 
      isVegetarian ? item.is_vegetarian : true
    );
    
    // Also add some items from other categories with same veg preference
    const otherCategoryItems = menuItems.filter(item =>
      item.category_id !== categoryId &&
      item.id !== itemId &&
      item.is_available &&
      (isVegetarian ? item.is_vegetarian : true)
    );
    
    // Combine and take top 3-5 items
    const allCompatible = [...compatibleItems, ...otherCategoryItems];
    const selected = allCompatible.slice(0, 4).map(item => item.name);
    
    return selected;
  };

  const handleInlineAddCategory = async () => {
    if (!inlineNewCategory.name.trim()) {
      toast({ title: "Category name is required", variant: "destructive" });
      return;
    }
    
    const { data, error } = await supabase
      .from("menufy_menu_categories")
      .insert({
        store_id: storeId,
        name: inlineNewCategory.name,
        description: inlineNewCategory.description || null,
        display_order: categories.length,
      })
      .select()
      .single();
    
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      return;
    }
    
    setCategories([...categories, data]);
    setExpandedCategories(prev => new Set([...prev, data.id]));
    setSelectedCategoryForItem(data.id);
    setInlineNewCategory({ name: "", description: "" });
    setIsCreatingNewCategory(false);
    toast({ title: "Category added!" });
  };

  const handleAddItem = async () => {
    if (!newItem.name.trim() || !selectedCategoryForItem) {
      toast({ title: "Name and category are required", variant: "destructive" });
      return;
    }
    
    const { data, error } = await supabase
      .from("menufy_menu_items")
      .insert({
        store_id: storeId,
        category_id: selectedCategoryForItem,
        name: newItem.name,
        description: newItem.description || null,
        price: parseFloat(newItem.price) || 0,
        is_available: true,
        display_order: menuItems.length,
        tax_percentage: 0,
        is_vegetarian: newItem.is_vegetarian,
        is_bestseller: newItem.is_bestseller,
      })
      .select()
      .single();
    
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      return;
    }
    
    // Use manual pairings if provided, otherwise auto-generate
    const manualPairings = newItem.recommended_pairings.trim();
    let pairings: string[] = [];
    if (manualPairings) {
      pairings = manualPairings.split(",").map(s => s.trim()).filter(Boolean);
    } else {
      pairings = generateRecommendedPairings(data.id, selectedCategoryForItem, newItem.is_vegetarian);
    }
    if (pairings.length > 0) {
      await supabase
        .from("menufy_menu_items")
        .update({ recommended_pairing: pairings })
        .eq("id", data.id);
      data.recommended_pairing = pairings;
    }
    
    // Add customizations (modifiers) if any, including the pending row if the user clicks Add Item without pressing + first.
    const pendingNewItemModifiers = tempModifier.name.trim()
      ? [...newItemModifiers, { name: tempModifier.name.trim(), price: tempModifier.price }]
      : newItemModifiers;
    if (pendingNewItemModifiers.length > 0) {
      const modifiersToInsert = pendingNewItemModifiers.map(mod => ({
        store_id: storeId,
        menu_item_id: data.id,
        name: mod.name,
        price: parseFloat(mod.price) || 0,
        modifier_type: "addon",
        is_available: true,
      }));
      
      const { data: modData, error: modError } = await supabase
        .from("menufy_item_modifiers")
        .insert(modifiersToInsert)
        .select();
      
      if (modError) {
        toast({ title: "Item saved, but add-ons failed", description: modError.message, variant: "destructive" });
        return;
      }

      if (!modError && modData) {
        setModifiers([...modifiers, ...modData]);
      }
    }
    
    setMenuItems([...menuItems, data]);
    setNewItem({
      name: "",
      description: "",
      price: "",
      is_vegetarian: false,
      is_bestseller: false,
      recommended_pairings: "",
    });
    setNewItemModifiers([]);
    setTempModifier({ name: "", price: "" });
    setSelectedCategoryForItem("");
    setIsAddingItem(false);
    toast({ title: "Item added!" });
  };

  const addTempModifier = () => {
    if (!tempModifier.name.trim()) return;
    setNewItemModifiers([...newItemModifiers, { ...tempModifier }]);
    setTempModifier({ name: "", price: "" });
  };

  const removeTempModifier = (index: number) => {
    setNewItemModifiers(newItemModifiers.filter((_, i) => i !== index));
  };

  const handleUpdateItem = async () => {
    if (!editingItem) return;
    
    const { error } = await supabase
      .from("menufy_menu_items")
      .update({
        name: editingItem.name,
        description: editingItem.description,
        price: editingItem.price,
        cost_price: editingItem.cost_price,
        is_vegetarian: editingItem.is_vegetarian,
        is_bestseller: editingItem.is_bestseller,
        is_available: editingItem.is_available,
        preparation_time: editingItem.preparation_time,
        tax_percentage: editingItem.tax_percentage,
        recommended_pairing: editingItem.recommended_pairing && editingItem.recommended_pairing.length > 0 
          ? editingItem.recommended_pairing 
          : null,
      })
      .eq("id", editingItem.id);
    
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      return;
    }

    let insertedModifier: ItemModifier | null = null;
    if (newModifier.name.trim()) {
      const { data: modData, error: modError } = await supabase
        .from("menufy_item_modifiers")
        .insert({
          store_id: storeId,
          menu_item_id: editingItem.id,
          name: newModifier.name.trim(),
          price: parseFloat(newModifier.price) || 0,
          modifier_type: "addon",
          is_available: true,
        })
        .select()
        .single();

      if (modError) {
        toast({ title: "Item saved, but add-on failed", description: modError.message, variant: "destructive" });
        return;
      }

      insertedModifier = modData;
    }
    
    setMenuItems(menuItems.map(i => i.id === editingItem.id ? editingItem : i));
    if (insertedModifier) {
      setModifiers(prev => [...prev, insertedModifier]);
      setNewModifier({ name: "", price: "", type: "addon" });
    }
    setEditingItem(null);
    toast({ title: insertedModifier ? "Item and add-on updated!" : "Item updated!" });
  };

  const handleDeleteItem = async (id: string) => {
    const { error } = await supabase.from("menufy_menu_items").delete().eq("id", id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      return;
    }
    
    setMenuItems(menuItems.filter(i => i.id !== id));
    setVariants(variants.filter(v => v.menu_item_id !== id));
    setModifiers(modifiers.filter(m => m.menu_item_id !== id));
    toast({ title: "Item deleted" });
  };

  const toggleItemAvailability = async (item: MenuItem) => {
    const { error } = await supabase
      .from("menufy_menu_items")
      .update({ is_available: !item.is_available })
      .eq("id", item.id);
    
    if (!error) {
      setMenuItems(menuItems.map(i => i.id === item.id ? { ...i, is_available: !i.is_available } : i));
      toast({ title: item.is_available ? "Item marked as out of stock" : "Item is now available" });
    }
  };

  const handleAddVariant = async () => {
    if (!managingItemId || !newVariant.name.trim()) return;
    
    const { data, error } = await supabase
      .from("menufy_item_variants")
      .insert({
        store_id: storeId,
        menu_item_id: managingItemId,
        name: newVariant.name,
        price: parseFloat(newVariant.price) || 0,
      })
      .select()
      .single();
    
    if (!error && data) {
      setVariants([...variants, data]);
      setNewVariant({ name: "", price: "" });
      toast({ title: "Variant added!" });
    }
  };

  const handleDeleteVariant = async (id: string) => {
    const { error } = await supabase.from("menufy_item_variants").delete().eq("id", id);
    if (!error) {
      setVariants(variants.filter(v => v.id !== id));
    }
  };

  const handleAddModifier = async () => {
    if (!managingItemId || !newModifier.name.trim()) return;
    
    const { data, error } = await supabase
      .from("menufy_item_modifiers")
      .insert({
        store_id: storeId,
        menu_item_id: managingItemId,
        name: newModifier.name,
        price: parseFloat(newModifier.price) || 0,
        modifier_type: newModifier.type,
        is_available: true,
      })
      .select()
      .single();
    
    if (error) {
      toast({ title: "Add-on failed", description: error.message, variant: "destructive" });
      return;
    }

    if (data) {
      setModifiers([...modifiers, data]);
      setNewModifier({ name: "", price: "", type: "addon" });
      toast({ title: "Add-on added!" });
    }
  };

  const handleDeleteModifier = async (id: string) => {
    const { error } = await supabase.from("menufy_item_modifiers").delete().eq("id", id);
    if (!error) {
      setModifiers(modifiers.filter(m => m.id !== id));
    }
  };

  const toggleCategory = (id: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const getItemsForCategory = (categoryId: string) => {
    return menuItems
      .filter(i => i.category_id === categoryId)
      .filter(i => 
        searchQuery === "" || 
        i.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (i.description && i.description.toLowerCase().includes(searchQuery.toLowerCase()))
      );
  };

  // Filter categories based on search
  const filteredCategories = searchQuery
    ? categories.filter(cat => 
        getItemsForCategory(cat.id).length > 0 || 
        cat.name.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : categories;

  // Export all menu items to Excel
  const exportMenuToExcel = () => {
    if (menuItems.length === 0) {
      toast({ title: "No items to export", description: "Add menu items first", variant: "destructive" });
      return;
    }
    const exportData = menuItems.map(item => {
      const cat = categories.find(c => c.id === item.category_id);
      const itemModifiers = modifiers.filter(m => m.menu_item_id === item.id);
      const itemVariants = variants.filter(v => v.menu_item_id === item.id);
      return {
        "Category": cat?.name || "",
        "Item Name": item.name,
        "Description": item.description || "",
        "Price": item.price,
        "Type (Veg/Non-Veg)": item.is_vegetarian ? "Veg" : "Non-Veg",
        "Available": item.is_available ? "Yes" : "No",
        "Bestseller": item.is_bestseller ? "Yes" : "No",
        "Prep Time (min)": item.preparation_time,
        "Tax %": item.tax_percentage,
        "Variants": itemVariants.map(v => `${v.name}: ${cs}${v.price}`).join(", ") || "",
        "Customization Name 1": itemModifiers[0]?.name || "",
        "Customization Price 1": itemModifiers[0]?.price || "",
        "Customization Name 2": itemModifiers[1]?.name || "",
        "Customization Price 2": itemModifiers[1]?.price || "",
        "Customization Name 3": itemModifiers[2]?.name || "",
        "Customization Price 3": itemModifiers[2]?.price || "",
        "Recommended Pairings": item.recommended_pairing?.join(", ") || "",
      };
    });
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Menu Items");
    ws['!cols'] = [
      { wch: 15 }, { wch: 25 }, { wch: 35 }, { wch: 10 }, { wch: 15 },
      { wch: 10 }, { wch: 10 }, { wch: 14 }, { wch: 8 }, { wch: 30 },
      { wch: 20 }, { wch: 18 }, { wch: 20 }, { wch: 18 }, { wch: 20 }, { wch: 18 }, { wch: 30 },
    ];
    XLSX.writeFile(wb, "menu_items_export.xlsx");
    toast({ title: "Menu exported!", description: `${exportData.length} items exported to Excel` });
  };

  // Download Excel Template
  const downloadExcelTemplate = () => {
    const templateData = [
      {
        "Category": "Beverages",
        "Item Name": "Example Coffee",
        "Description": "A freshly brewed coffee",
        "Price": 150,
        "Type (Veg/Non-Veg)": "Veg",
        "Available": "Yes",
        "Bestseller": "No",
        "Prep Time (min)": 5,
        "Tax %": 5,
        "Customization Name 1": "Extra Sugar",
        "Customization Price 1": 10,
        "Customization Name 2": "Whipped Cream",
        "Customization Price 2": 25,
        "Customization Name 3": "",
        "Customization Price 3": "",
        "Recommended Pairings": "Cookies, Croissant",
      },
      {
        "Category": "",
        "Item Name": "Cold Coffee",
        "Description": "Chilled coffee with ice cream",
        "Price": 180,
        "Type (Veg/Non-Veg)": "Veg",
        "Available": "Yes",
        "Bestseller": "Yes",
        "Prep Time (min)": 7,
        "Tax %": 5,
        "Customization Name 1": "Extra Ice Cream",
        "Customization Price 1": 30,
        "Customization Name 2": "",
        "Customization Price 2": "",
        "Customization Name 3": "",
        "Customization Price 3": "",
        "Recommended Pairings": "",
      },
      {
        "Category": "Snacks",
        "Item Name": "Chicken Burger",
        "Description": "Juicy chicken patty with fresh veggies",
        "Price": 180,
        "Type (Veg/Non-Veg)": "Non-Veg",
        "Available": "Yes",
        "Bestseller": "No",
        "Prep Time (min)": 12,
        "Tax %": 5,
        "Customization Name 1": "Extra Cheese",
        "Customization Price 1": 30,
        "Customization Name 2": "",
        "Customization Price 2": "",
        "Customization Name 3": "",
        "Customization Price 3": "",
        "Recommended Pairings": "Fries, Coke",
      }
    ];

    const ws = XLSX.utils.json_to_sheet(templateData, {
      header: [
        "Category", "Item Name", "Description", "Price", "Type (Veg/Non-Veg)",
        "Available", "Bestseller", "Prep Time (min)", "Tax %",
        "Customization Name 1", "Customization Price 1",
        "Customization Name 2", "Customization Price 2",
        "Customization Name 3", "Customization Price 3",
        "Recommended Pairings",
      ],
    });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Menu Template");

    // Set column widths
    ws['!cols'] = [
      { wch: 15 }, { wch: 25 }, { wch: 35 }, { wch: 10 }, { wch: 18 },
      { wch: 10 }, { wch: 10 }, { wch: 14 }, { wch: 8 },
      { wch: 20 }, { wch: 18 }, { wch: 20 }, { wch: 18 }, { wch: 20 }, { wch: 18 }, { wch: 30 },
    ];

    
    XLSX.writeFile(wb, "menu_template.xlsx");
    toast({ title: "Template downloaded!", description: "Fill in your menu items and upload" });
  };

  // Download error report as Excel
  const downloadErrorReport = (errors: { row: number; itemName: string; errors: string[] }[]) => {
    const errorData = errors.map(e => ({
      "Row #": e.row,
      "Item Name": e.itemName || "(empty)",
      "Errors": e.errors.join("; ")
    }));
    
    const ws = XLSX.utils.json_to_sheet(errorData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Errors");
    XLSX.writeFile(wb, "upload_error_report.xlsx");
  };

  // Handle Excel Upload with Validation
  const handleExcelUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    
    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      if (jsonData.length === 0) {
        toast({ title: "Empty file", description: "No data found in the Excel file", variant: "destructive" });
        setIsUploading(false);
        return;
      }

      // Validation phase
      const validRows: {
        row: any;
        categoryName: string;
        itemName: string;
        description: string | null;
        price: number;
        isVegetarian: boolean;
        isAvailable: boolean;
        isBestseller: boolean;
        prepTime: number;
        taxPct: number;
        variants: { name: string; price: number }[];
        pairings: string[];
      }[] = [];
      const errorRows: { row: number; itemName: string; errors: string[] }[] = [];
      let lastCategoryName = "";
      const validTypes = ["veg", "vegetarian", "non-veg", "nonveg", "non veg"];
      const truthy = (v: any) => {
        const s = (v ?? "").toString().trim().toLowerCase();
        return s === "yes" || s === "true" || s === "y" || s === "1" || s === "available";
      };
      const falsy = (v: any) => {
        const s = (v ?? "").toString().trim().toLowerCase();
        return s === "no" || s === "false" || s === "n" || s === "0";
      };

      (jsonData as any[]).forEach((row, index) => {
        const rowNumber = index + 2;
        const rowErrors: string[] = [];

        let categoryName = row["Category"]?.toString().trim();
        const itemName = row["Item Name"]?.toString().trim();
        const description = row["Description"]?.toString().trim() || null;
        const priceRaw = row["Price"];
        const typeValue = row["Type (Veg/Non-Veg)"]?.toString().trim().toLowerCase();

        if (!categoryName && lastCategoryName) categoryName = lastCategoryName;
        if (categoryName) lastCategoryName = categoryName;

        if (!categoryName) rowErrors.push("Missing Category");
        if (!itemName) rowErrors.push("Missing Item Name");
        if (priceRaw === undefined || priceRaw === null || priceRaw === "") {
          rowErrors.push("Missing Price");
        } else if (isNaN(parseFloat(priceRaw))) {
          rowErrors.push("Invalid Price (must be a number)");
        } else if (parseFloat(priceRaw) < 0) {
          rowErrors.push("Price cannot be negative");
        }
        if (typeValue && !validTypes.includes(typeValue)) {
          rowErrors.push(`Invalid Type "${row["Type (Veg/Non-Veg)"]}" (use Veg or Non-Veg)`);
        }

        if (rowErrors.length > 0) {
          errorRows.push({ row: rowNumber, itemName: itemName || "", errors: rowErrors });
        } else {
          const price = parseFloat(priceRaw) || 0;
          const isVegetarian = typeValue === "veg" || typeValue === "vegetarian";

          const availRaw = row["Available"];
          const isAvailable = availRaw === undefined || availRaw === "" || availRaw === null
            ? true
            : (truthy(availRaw) ? true : (falsy(availRaw) ? false : true));

          const bestRaw = row["Bestseller"];
          const isBestseller = truthy(bestRaw);

          const prepRaw = row["Prep Time (min)"];
          const prepTime = prepRaw !== undefined && prepRaw !== "" && !isNaN(parseFloat(prepRaw))
            ? parseInt(prepRaw) : 0;

          const taxRaw = row["Tax %"];
          const taxPct = taxRaw !== undefined && taxRaw !== "" && !isNaN(parseFloat(taxRaw))
            ? parseFloat(taxRaw) : 0;

          // Variants: "Name: price, Name: price"
          const variantsStr = row["Variants"]?.toString().trim() || "";
          const variants: { name: string; price: number }[] = [];
          if (variantsStr) {
            variantsStr.split(",").forEach((part: string) => {
              const [name, priceStr] = part.split(":").map((s) => s.trim());
              if (name && priceStr !== undefined) {
                const p = parseFloat(priceStr.replace(/[^\d.-]/g, ""));
                if (!isNaN(p)) variants.push({ name, price: p });
              }
            });
          }

          const pairingsStr = row["Recommended Pairings"]?.toString().trim() || "";
          const pairings = pairingsStr
            ? pairingsStr.split(",").map((s: string) => s.trim()).filter(Boolean)
            : [];

          validRows.push({
            row, categoryName: categoryName!, itemName: itemName!, description, price, isVegetarian,
            isAvailable, isBestseller, prepTime, taxPct, variants, pairings,
          });
        }
      });


      // If there are errors, show summary and offer download
      if (errorRows.length > 0) {
        downloadErrorReport(errorRows);
        toast({ 
          title: `Validation failed for ${errorRows.length} row(s)`, 
          description: "Error report downloaded. Fix the issues and re-upload.", 
          variant: "destructive" 
        });
        setIsUploading(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
        return;
      }

      // All rows valid - proceed with import
      let itemsAdded = 0;
      let categoriesCreated = 0;

      const localCategories: Category[] = [...categories];
      const categoryByName = new Map<string, Category>(
        localCategories.map((c) => [c.name.trim().toLowerCase(), c])
      );

      for (const validRow of validRows) {
        const {
          row, categoryName, itemName, description, price, isVegetarian,
          isAvailable, isBestseller, prepTime, taxPct, variants: rowVariants, pairings: rowPairings,
        } = validRow;
        const categoryKey = categoryName.toLowerCase();

        // Find or create category
        let category = categoryByName.get(categoryKey);

        if (!category) {
          const { data: newCat, error: catError } = await supabase
            .from("menufy_menu_categories")
            .insert({
              store_id: storeId,
              name: categoryName,
              display_order: localCategories.length,
            })
            .select()
            .single();

          if (catError) {
            console.error("Error creating category:", catError);
            continue;
          }

          category = newCat as Category;
          localCategories.push(category);
          categoryByName.set(categoryKey, category);
          categoriesCreated++;
        }

        // Create menu item
        const { data: newItem, error: itemError } = await supabase
          .from("menufy_menu_items")
          .insert({
            store_id: storeId,
            category_id: category.id,
            name: itemName,
            description: description,
            price: price,
            is_vegetarian: isVegetarian,
            is_available: isAvailable,
            is_bestseller: isBestseller,
            preparation_time: prepTime,
            tax_percentage: taxPct,
          })
          .select()
          .single();

        if (itemError) {
          console.error("Error creating item:", itemError);
          continue;
        }

        // Pairings: use Excel-provided list if present, else auto-generate
        const pairings = rowPairings.length > 0
          ? rowPairings
          : generateRecommendedPairings(newItem.id, category.id, isVegetarian);
        if (pairings.length > 0) {
          await supabase
            .from("menufy_menu_items")
            .update({ recommended_pairing: pairings })
            .eq("id", newItem.id);
          newItem.recommended_pairing = pairings;
        }

        // Variants from Excel
        if (rowVariants.length > 0) {
          const variantsToInsert = rowVariants.map((v) => ({
            store_id: storeId,
            menu_item_id: newItem.id,
            name: v.name,
            price: v.price,
          }));
          const { data: varData, error: varError } = await supabase
            .from("menufy_item_variants")
            .insert(variantsToInsert)
            .select();
          if (!varError && varData) {
            setVariants((prev) => [...prev, ...varData]);
          }
        }

        setMenuItems(prev => [...prev, newItem]);
        itemsAdded++;


        // Add customizations/modifiers
        const customizations: { name: string; price: number }[] = [];
        for (let i = 1; i <= 5; i++) {
          const customName = row[`Customization Name ${i}`]?.toString().trim();
          const customPrice = parseFloat(row[`Customization Price ${i}`]) || 0;
          if (customName) {
            customizations.push({ name: customName, price: customPrice });
          }
        }

        if (customizations.length > 0) {
          const modifiersToInsert = customizations.map(mod => ({
            store_id: storeId,
            menu_item_id: newItem.id,
            name: mod.name,
            price: mod.price,
            modifier_type: "addon",
            is_available: true,
          }));

          const { data: modData, error: modError } = await supabase
            .from("menufy_item_modifiers")
            .insert(modifiersToInsert)
            .select();

          if (!modError && modData) {
            setModifiers(prev => [...prev, ...modData]);
          }
        }
      }

      setCategories(localCategories);
      setExpandedCategories(new Set(localCategories.map((c) => c.id)));

      toast({ 
        title: "Upload successful!", 
        description: `Added ${itemsAdded} items${categoriesCreated > 0 ? ` and ${categoriesCreated} new categories` : ""}` 
      });
      fetchMenuData();
      
    } catch (error) {
      console.error("Excel upload error:", error);
      toast({ title: "Upload failed", description: "Please check your Excel file format", variant: "destructive" });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const managingItem = managingItemId ? menuItems.find(i => i.id === managingItemId) : null;
  const itemVariants = managingItemId ? variants.filter(v => v.menu_item_id === managingItemId) : [];
  const itemModifiers = managingItemId ? modifiers.filter(m => m.menu_item_id === managingItemId) : [];

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 md:gap-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl md:text-2xl font-bold">Menu Management</h2>
            <p className="text-xs md:text-sm text-muted-foreground">Manage categories, items, variants and add-ons</p>
          </div>
          {/* View Toggle */}
          <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
            <Button
              variant={viewMode === "list" ? "default" : "ghost"}
              size="icon"
              className="h-8 w-8"
              onClick={() => setViewMode("list")}
            >
              <List className="w-4 h-4" />
            </Button>
            <Button
              variant={viewMode === "table" ? "default" : "ghost"}
              size="icon"
              className="h-8 w-8"
              onClick={() => setViewMode("table")}
            >
              <LayoutGrid className="w-4 h-4" />
            </Button>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={exportMenuToExcel} className="text-xs md:text-sm h-8 md:h-9">
            <Download className="w-3.5 h-3.5 md:w-4 md:h-4 mr-1.5" />
            <span className="hidden xs:inline">Export Excel</span>
            <span className="xs:hidden">Export</span>
          </Button>
          <Button variant="outline" size="sm" onClick={downloadExcelTemplate} className="text-xs md:text-sm h-8 md:h-9">
            <Download className="w-3.5 h-3.5 md:w-4 md:h-4 mr-1.5" />
            <span className="hidden xs:inline">Template</span>
            <span className="xs:hidden">DL</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={isUploading} className="text-xs md:text-sm h-8 md:h-9">
            <Upload className="w-3.5 h-3.5 md:w-4 md:h-4 mr-1.5" />
            {isUploading ? "..." : <><span className="hidden xs:inline">Upload</span><span className="xs:hidden">Up</span></>}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            onChange={handleExcelUpload}
            className="hidden"
          />

          {/* Import from Image - temporarily hidden, functionality preserved
          <Button
            variant="outline"
            size="sm"
            onClick={() => setImageImportOpen(true)}
            className="text-xs md:text-sm h-8 md:h-9"
            title="Upload a photo of your menu and let the system extract items automatically"
          >
            <ImageIcon className="w-3.5 h-3.5 md:w-4 md:h-4 mr-1.5" />
            <span className="hidden sm:inline">Import from Image</span>
            <span className="sm:hidden">Img</span>
          </Button>
          */}
          
          
          <Button variant="outline" size="sm" onClick={() => setIsAddingCategory(true)} className="text-xs md:text-sm h-8 md:h-9">
            <Plus className="w-3.5 h-3.5 md:w-4 md:h-4 mr-1" />
            <span className="hidden sm:inline">Add Category</span>
            <span className="sm:hidden">Cat</span>
          </Button>
          <Button size="sm" onClick={() => setIsAddingItem(true)} className="text-xs md:text-sm h-8 md:h-9">
            <Plus className="w-3.5 h-3.5 md:w-4 md:h-4 mr-1" />
            <span className="hidden sm:inline">Add Item</span>
            <span className="sm:hidden">Item</span>
          </Button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search items..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10 bg-background h-9 md:h-10 text-sm"
        />
        {searchQuery && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
            onClick={() => setSearchQuery("")}
          >
            <X className="w-4 h-4" />
          </Button>
        )}
      </div>

      {/* ========== LIST VIEW ========== */}
      {viewMode === "list" && (
        <div className="space-y-3 md:space-y-4">
          {filteredCategories.length === 0 ? (
            <div className="text-center py-8 md:py-12 bg-card border border-border rounded-lg">
              <UtensilsCrossed className="w-10 h-10 md:w-12 md:h-12 mx-auto text-muted-foreground mb-3 md:mb-4" />
              <h3 className="text-base md:text-lg font-semibold mb-2">No menu categories yet</h3>
              <p className="text-xs md:text-sm text-muted-foreground mb-4">Start by adding your first category</p>
              <Button size="sm" onClick={() => setIsAddingCategory(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Add Category
              </Button>
            </div>
          ) : (
            filteredCategories.map(category => {
              const categoryItems = getItemsForCategory(category.id);
              return (
                <div key={category.id} className="bg-card border border-border rounded-lg overflow-hidden">
                  {/* Category Header */}
                  <div 
                    className="flex items-center justify-between px-4 py-3 md:px-5 md:py-4 cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => toggleCategory(category.id)}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      {expandedCategories.has(category.id) ? (
                        <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                      )}
                      <h3 className="font-bold text-sm md:text-base uppercase tracking-wide truncate">{category.name}</h3>
                      <Badge variant="outline" className="text-[10px] md:text-xs shrink-0">{categoryItems.length}</Badge>
                      {!category.is_active && <Badge variant="secondary" className="text-[10px] md:text-xs shrink-0">Hidden</Badge>}
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={e => e.stopPropagation()}>
                        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0">
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setEditingCategory(category)}>
                          <Edit className="w-4 h-4 mr-2" /> Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                          onClick={() => handleDeleteCategory(category.id)}
                          className="text-destructive"
                        >
                          <Trash2 className="w-4 h-4 mr-2" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  {/* Items */}
                  {expandedCategories.has(category.id) && (
                    <div className="border-t border-border">
                      {categoryItems.length === 0 ? (
                        <div className="p-4 md:p-6 text-center text-muted-foreground text-sm">
                          No items in this category
                        </div>
                      ) : (
                        <div className="divide-y divide-border">
                          {categoryItems.map(item => (
                            <div 
                              key={item.id} 
                              className={`flex items-center gap-3 px-4 py-3 md:px-5 md:py-4 transition-colors hover:bg-muted/30 ${!item.is_available ? 'opacity-50' : ''}`}
                            >
                              {/* Item Icon */}
                              <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border ${item.is_vegetarian ? 'border-green-500/30 bg-green-500/10' : 'border-orange-500/30 bg-orange-500/10'}`}>
                                <Package className={`w-5 h-5 ${item.is_vegetarian ? 'text-green-500' : 'text-orange-500'}`} />
                              </div>
                              
                              {/* Item Info */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h4 className="font-semibold text-sm md:text-base uppercase tracking-wide truncate">{item.name}</h4>
                                  {item.is_vegetarian && (
                                    <Badge variant="outline" className="text-[10px] font-medium border-green-500/50 text-green-500 gap-1 px-1.5 py-0">
                                      <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-500" /> Veg
                                    </Badge>
                                  )}
                                  {item.is_bestseller && (
                                    <Star className="w-3.5 h-3.5 text-yellow-500 fill-yellow-500 shrink-0" />
                                  )}
                                </div>
                                {item.description && (
                                  <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{item.description}</p>
                                )}
                                <div className="flex items-center gap-2 mt-1.5">
                                  <button
                                    onClick={() => toggleItemAvailability(item)}
                                    className={`inline-flex items-center gap-1 text-[10px] md:text-xs font-medium ${item.is_available ? 'text-green-500' : 'text-destructive'}`}
                                  >
                                    <Eye className="w-3 h-3" />
                                    {item.is_available ? "In Stock" : "Out of Stock"}
                                  </button>
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <button className="text-muted-foreground hover:text-foreground">
                                        <MoreVertical className="w-3.5 h-3.5" />
                                      </button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="start">
                                      <DropdownMenuItem onClick={() => {
                                        setNewModifier({ name: "", price: "", type: "addon" });
                                        setEditingItem(item);
                                      }}>
                                        <Edit className="w-4 h-4 mr-2" /> Edit Item
                                      </DropdownMenuItem>
                                      <DropdownMenuItem 
                                        onClick={() => handleDeleteItem(item.id)}
                                        className="text-destructive"
                                      >
                                        <Trash2 className="w-4 h-4 mr-2" /> Delete
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              </div>

                              {/* Price */}
                              <div className="text-right shrink-0">
                                <span className="font-bold text-base md:text-lg text-primary">{cs}{item.price}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ========== TABLE VIEW ========== */}
      {viewMode === "table" && (
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          {menuItems.length === 0 ? (
            <div className="text-center py-8 md:py-12">
              <UtensilsCrossed className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
              <h3 className="text-base font-semibold mb-2">No menu items yet</h3>
              <p className="text-sm text-muted-foreground mb-4">Add categories and items to get started</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead className="text-xs font-semibold text-primary uppercase tracking-wider">Item</TableHead>
                    <TableHead className="text-xs font-semibold text-primary uppercase tracking-wider">Category</TableHead>
                    <TableHead className="text-xs font-semibold text-primary uppercase tracking-wider">Price</TableHead>
                    <TableHead className="text-xs font-semibold text-primary uppercase tracking-wider">Veg</TableHead>
                    <TableHead className="text-xs font-semibold text-primary uppercase tracking-wider">Bestseller</TableHead>
                    <TableHead className="text-xs font-semibold text-primary uppercase tracking-wider">Pairings</TableHead>
                    <TableHead className="text-xs font-semibold text-primary uppercase tracking-wider">Available</TableHead>
                    <TableHead className="text-xs font-semibold text-primary uppercase tracking-wider text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {menuItems
                    .filter(i => searchQuery === "" || i.name.toLowerCase().includes(searchQuery.toLowerCase()))
                    .map(item => {
                      const cat = categories.find(c => c.id === item.category_id);
                      return (
                        <TableRow key={item.id} className={`border-border ${!item.is_available ? 'opacity-50' : ''}`}>
                          <TableCell className="font-semibold text-sm uppercase tracking-wide">{item.name}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[10px] md:text-xs font-bold uppercase tracking-wider">
                              {cat?.name || "—"}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-bold text-primary">{cs}{item.price}</TableCell>
                          <TableCell>
                            {item.is_vegetarian && (
                              <div className="w-4 h-4 rounded-full border-2 border-green-500 flex items-center justify-center">
                                <div className="w-2 h-2 rounded-full bg-green-500" />
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            {item.is_bestseller && (
                              <Badge variant="outline" className="text-[10px] border-primary/50 text-primary gap-1">
                                <Flame className="w-3 h-3" /> Best
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {item.recommended_pairing && item.recommended_pairing.length > 0 
                              ? item.recommended_pairing.slice(0, 2).join(", ") 
                              : "—"}
                          </TableCell>
                          <TableCell>
                            <Switch
                              checked={item.is_available}
                              onCheckedChange={() => toggleItemAvailability(item)}
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => {
                                  setNewModifier({ name: "", price: "", type: "addon" });
                                  setEditingItem(item);
                                }}
                              >
                                <Pen className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive hover:text-destructive"
                                onClick={() => handleDeleteItem(item.id)}
                              >
                                <Trash2 className="w-4 h-4" />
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
        </div>
      )}

      {/* Add Category Dialog */}
      <Dialog open={isAddingCategory} onOpenChange={setIsAddingCategory}>
        <DialogContent className="max-w-sm md:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Category</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Category Name *</Label>
              <Input 
                value={newCategory.name}
                onChange={e => setNewCategory({ ...newCategory, name: e.target.value })}
                placeholder="e.g., Beverages, Snacks, Main Course"
              />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea 
                value={newCategory.description}
                onChange={e => setNewCategory({ ...newCategory, description: e.target.value })}
                placeholder="Optional description"
              />
            </div>
            <Button onClick={handleAddCategory} className="w-full">Add Category</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Category Dialog */}
      <Dialog open={!!editingCategory} onOpenChange={() => setEditingCategory(null)}>
        <DialogContent className="max-w-sm md:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Category</DialogTitle>
          </DialogHeader>
          {editingCategory && (
            <div className="space-y-4">
              <div>
                <Label>Category Name</Label>
                <Input 
                  value={editingCategory.name}
                  onChange={e => setEditingCategory({ ...editingCategory, name: e.target.value })}
                />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea 
                  value={editingCategory.description || ""}
                  onChange={e => setEditingCategory({ ...editingCategory, description: e.target.value })}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label>Active (Show in menu)</Label>
                <Switch 
                  checked={editingCategory.is_active}
                  onCheckedChange={v => setEditingCategory({ ...editingCategory, is_active: v })}
                />
              </div>
              <Button onClick={handleUpdateCategory} className="w-full">Save Changes</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add Item Dialog */}
      <Dialog open={isAddingItem} onOpenChange={(open) => {
        setIsAddingItem(open);
        if (!open) {
          setIsCreatingNewCategory(false);
          setInlineNewCategory({ name: "", description: "" });
        }
      }}>
        <DialogContent className="max-w-[calc(100vw-2rem)] md:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Menu Item</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 max-h-[60vh] md:max-h-[70vh] overflow-y-auto pr-2">
            {/* Category Selection with inline creation */}
            <div>
              <Label>Category *</Label>
              {!isCreatingNewCategory ? (
                <div className="space-y-2">
                  <Select value={selectedCategoryForItem} onValueChange={setSelectedCategoryForItem}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map(cat => (
                        <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button 
                    type="button" 
                    variant="outline" 
                    size="sm" 
                    onClick={() => setIsCreatingNewCategory(true)}
                    className="w-full"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Create New Category
                  </Button>
                </div>
              ) : (
                <div className="space-y-2 p-3 border border-border rounded-lg bg-muted/50">
                  <Input 
                    value={inlineNewCategory.name}
                    onChange={e => setInlineNewCategory({ ...inlineNewCategory, name: e.target.value })}
                    placeholder="Category name"
                  />
                  <Input 
                    value={inlineNewCategory.description}
                    onChange={e => setInlineNewCategory({ ...inlineNewCategory, description: e.target.value })}
                    placeholder="Description (optional)"
                  />
                  <div className="flex gap-2">
                    <Button type="button" size="sm" onClick={handleInlineAddCategory} className="flex-1">
                      Create
                    </Button>
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="sm" 
                      onClick={() => {
                        setIsCreatingNewCategory(false);
                        setInlineNewCategory({ name: "", description: "" });
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
            <div>
              <Label>Item Name *</Label>
              <Input 
                value={newItem.name}
                onChange={e => setNewItem({ ...newItem, name: e.target.value })}
                placeholder="e.g., Cappuccino, Veggie Burger"
              />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea 
                value={newItem.description}
                onChange={e => setNewItem({ ...newItem, description: e.target.value })}
                placeholder="Describe the item"
              />
            </div>
            <div>
              <Label>Price ({cs}) *</Label>
              <Input 
                type="number"
                value={newItem.price}
                onChange={e => setNewItem({ ...newItem, price: e.target.value })}
                placeholder="0.00"
              />
            </div>
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <Switch 
                  checked={newItem.is_vegetarian}
                  onCheckedChange={v => setNewItem({ ...newItem, is_vegetarian: v })}
                />
                <Label>Vegetarian</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch 
                  checked={newItem.is_bestseller}
                  onCheckedChange={v => setNewItem({ ...newItem, is_bestseller: v })}
                />
                <Label>Bestseller</Label>
              </div>
            </div>
            
            <PairingAutocomplete
              value={newItem.recommended_pairings}
              onChange={v => setNewItem({ ...newItem, recommended_pairings: v })}
              allItemNames={menuItems.map(i => i.name)}
              currentItemName={newItem.name}
            />
            
            {/* Customization / Add-ons */}
            <div className="border border-border rounded-lg p-3 md:p-4 space-y-3">
              <Label className="text-sm md:text-base font-medium">Customization / Add-ons</Label>
              <p className="text-[10px] md:text-xs text-muted-foreground -mt-2">
                Add toppings or extras with individual prices
              </p>
              
              {newItemModifiers.length > 0 && (
                <div className="space-y-2">
                  {newItemModifiers.map((mod, index) => (
                    <div key={index} className="flex items-center justify-between p-2 bg-muted rounded text-sm">
                      <span className="truncate">{mod.name}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-medium">+{cs}{mod.price || 0}</span>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          type="button"
                          className="h-7 w-7"
                          onClick={() => removeTempModifier(index)}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              
              <div className="flex gap-2">
                <Input 
                  placeholder="e.g., Onion"
                  value={tempModifier.name}
                  onChange={e => setTempModifier({ ...tempModifier, name: e.target.value })}
                  className="flex-1 h-9 text-sm"
                />
                <Input 
                  placeholder={cs}
                  type="number"
                  value={tempModifier.price}
                  onChange={e => setTempModifier({ ...tempModifier, price: e.target.value })}
                  className="w-16 md:w-20 h-9 text-sm"
                />
                <Button type="button" variant="outline" size="sm" onClick={addTempModifier} className="h-9">
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>
            
            <Button onClick={handleAddItem} className="w-full">Add Item</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Item Dialog */}
      <Dialog open={!!editingItem} onOpenChange={(open) => {
        if (!open) {
          setEditingItem(null);
          setNewModifier({ name: "", price: "", type: "addon" });
        }
      }}>
        <DialogContent className="max-w-[calc(100vw-2rem)] md:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Menu Item</DialogTitle>
          </DialogHeader>
          {editingItem && (
            <div className="space-y-4 max-h-[60vh] md:max-h-[70vh] overflow-y-auto pr-2">
              <div>
                <Label>Item Name</Label>
                <Input 
                  value={editingItem.name}
                  onChange={e => setEditingItem({ ...editingItem, name: e.target.value })}
                />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea 
                  value={editingItem.description || ""}
                  onChange={e => setEditingItem({ ...editingItem, description: e.target.value })}
                />
              </div>
              <div>
                <Label>Price ({cs})</Label>
                <Input 
                  type="number"
                  value={editingItem.price}
                  onChange={e => setEditingItem({ ...editingItem, price: parseFloat(e.target.value) || 0 })}
                />
              </div>
              
              {/* Recommended Pairings */}
              <PairingAutocomplete
                value={editingItem.recommended_pairing?.join(", ") || ""}
                onChange={val => {
                  const arr = val ? val.split(",").map(s => s.trim()).filter(Boolean) : [];
                  setEditingItem({ ...editingItem, recommended_pairing: arr.length > 0 ? arr : null });
                }}
                allItemNames={menuItems.map(i => i.name)}
                currentItemName={editingItem.name}
              />
              <div className="flex items-center justify-between">
                <Label>Available</Label>
                <Switch 
                  checked={editingItem.is_available}
                  onCheckedChange={v => setEditingItem({ ...editingItem, is_available: v })}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label>Vegetarian</Label>
                <Switch 
                  checked={editingItem.is_vegetarian}
                  onCheckedChange={v => setEditingItem({ ...editingItem, is_vegetarian: v })}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label>Bestseller</Label>
                <Switch 
                  checked={editingItem.is_bestseller}
                  onCheckedChange={v => setEditingItem({ ...editingItem, is_bestseller: v })}
                />
              </div>

              {/* Customization / Add-ons */}
              <div className="border border-border rounded-lg p-3 md:p-4 space-y-3">
                <Label className="text-sm md:text-base font-medium">Customization / Add-ons</Label>
                <p className="text-[10px] md:text-xs text-muted-foreground -mt-2">
                  Add toppings or extras with individual prices
                </p>

                {modifiers.filter(m => m.menu_item_id === editingItem.id).length > 0 && (
                  <div className="space-y-2">
                    {modifiers.filter(m => m.menu_item_id === editingItem.id).map(mod => (
                      <div key={mod.id} className="flex items-center justify-between p-2 bg-muted rounded text-sm">
                        <span className="truncate">{mod.name}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-medium">+{cs}{mod.price || 0}</span>
                          <Button
                            variant="ghost"
                            size="icon"
                            type="button"
                            className="h-7 w-7"
                            onClick={() => handleDeleteModifier(mod.id)}
                          >
                            <Trash2 className="w-3.5 h-3.5 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <Input
                    placeholder="e.g., Onion"
                    value={newModifier.name}
                    onChange={e => setNewModifier({ ...newModifier, name: e.target.value })}
                    className="flex-1 h-9 text-sm"
                  />
                  <Input
                    placeholder={cs}
                    type="number"
                    value={newModifier.price}
                    onChange={e => setNewModifier({ ...newModifier, price: e.target.value })}
                    className="w-16 md:w-20 h-9 text-sm"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9"
                    onClick={async () => {
                      if (!newModifier.name.trim()) return;
                      const { data, error } = await supabase
                        .from("menufy_item_modifiers")
                        .insert({
                          store_id: storeId,
                          menu_item_id: editingItem.id,
                          name: newModifier.name,
                          price: parseFloat(newModifier.price) || 0,
                          modifier_type: "addon",
                          is_available: true,
                        })
                        .select()
                        .single();
                      if (error) {
                        toast({ title: "Add-on failed", description: error.message, variant: "destructive" });
                        return;
                      }
                      if (!error && data) {
                        setModifiers([...modifiers, data]);
                        setNewModifier({ name: "", price: "", type: "addon" });
                        toast({ title: "Add-on added!" });
                      }
                    }}
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              <Button onClick={handleUpdateItem} className="w-full">Save Changes</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <MenuImageImportDialog
        open={imageImportOpen}
        onOpenChange={setImageImportOpen}
        onApprove={handleApproveImageImport}
      />
    </div>
  );
};
