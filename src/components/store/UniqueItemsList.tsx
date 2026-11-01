import { useState, useEffect } from "react";
import { BranchFilterDropdown } from "./BranchFilterDropdown";
import { supabase } from "@/lib/supabase";

import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Search, PackageX, Download, Printer } from "lucide-react";
import { BarcodeGraphic } from "./BarcodeGraphic";
import { BarcodePrintDialog, type BarcodePrintItem } from "./BarcodePrintDialog";
import { Button } from "@/components/ui/button";
import * as XLSX from "xlsx";

interface UniqueItem {
  name: string;
  category_name: string | null;
  barcode: string | null;
  sku: string | null;
  hsn_code: string | null;
  tax_mode: string | null;
  stock: number;
  price: number | null;
  unit: string | null;
  sources: string[];
}

interface Props {
  storeId: string;
  branches?: Array<{ storeId: string; label: string; prefix?: string | null }>;
  reserveHeaderActions?: boolean;
}

const EXTENDED_COLUMNS = "id, name, category_id, barcode, sku, hsn_code, tax_mode, gst_rate, batch_number, manufacture_date, expiry_date, stock, price, purchase_unit";
const BASE_COLUMNS = "name, category_id";
/** Columns we must never drop, even when a table lacks other extended ones. */
const REQUIRED_COLUMNS = ["name", "category_id"];

/** Extracts the column name PostgREST/Postgres reports as unknown. */
const missingColumnFrom = (error: any): string | null => {
  const msg = `${error?.message ?? ""} ${error?.details ?? ""}`;
  const m =
    msg.match(/Could not find the '([^']+)' column/i) ||
    msg.match(/column "([^"]+)" of relation/i) ||
    msg.match(/column ([a-z0-9_.]+) does not exist/i);
  return m ? m[1].split(".").pop()! : null;
};


export const UniqueItemsList = ({ storeId, branches = [], reserveHeaderActions = false }: Props) => {
  const [items, setItems] = useState<UniqueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentScopeIds, setCurrentScopeIds] = useState<string[]>([]);
  const [printItem, setPrintItem] = useState<BarcodePrintItem | null>(null);
  const [printOpen, setPrintOpen] = useState(false);
  const [storeName, setStoreName] = useState("");
  useEffect(() => {
    supabase.from("salezy_stores" as never).select("name").eq("id", storeId).maybeSingle()
      .then(({ data }: any) => setStoreName(data?.name || ""));
  }, [storeId]);

  const branchKey = branches.map(b => `${b.storeId}:${b.label}:${b.prefix || ""}`).join("|") + "|" + currentScopeIds.join("|");


  useEffect(() => {
    const allScopes = [
      { id: storeId, label: "This store", prefix: "salezy" },
      ...branches
        .filter(b => b.storeId && b.storeId !== storeId)
        .map(b => ({
          id: b.storeId,
          label: b.label,
          prefix: "salezy",
        })),
    ];

    const scopes = currentScopeIds.length > 0 
      ? allScopes.filter(s => currentScopeIds.includes(s.id))
      : allScopes;


    const fetchUniqueItems = async () => {
      setLoading(true);
      const uniqueMap = new Map<string, UniqueItem>();

      for (const scope of scopes) {
        const itemsTable = `${scope.prefix}_catalog_items`;
        const categoriesTable = `${scope.prefix}_catalog_categories`;

        // Extended inventory columns may not exist on every source-software
        // table. Drop ONLY the column the server reports as unknown and retry —
        // dropping the whole group is why SKU/Barcode/HSN looked empty here.
        let rows: any[] | null = null;
        let cols = EXTENDED_COLUMNS.split(",").map(c => c.trim());
        for (let attempt = 0; attempt < 12; attempt++) {
          const res = await supabase
            .from(itemsTable as never)
            .select(cols.join(", "))
            .eq("store_id", scope.id)
            .order("name");
          if (!res.error) {
            rows = res.data as any[];
            break;
          }
          const missing = missingColumnFrom(res.error);
          if (missing && cols.includes(missing) && !REQUIRED_COLUMNS.includes(missing)) {
            cols = cols.filter(c => c !== missing);
            continue;
          }
          const base = await supabase
            .from(itemsTable as never)
            .select(BASE_COLUMNS)
            .eq("store_id", scope.id)
            .order("name");
          rows = base.error ? null : (base.data as any[]);
          break;
        }
        if (!rows) continue;


        const { data: cats } = await supabase
          .from(categoriesTable as never)
          .select("id, name")
          .eq("store_id", scope.id);
        const catMap = new Map<string, string>(
          ((cats as any[]) || []).map((c: any) => [c.id, c.name]),
        );

        rows.forEach((item: any) => {
          const categoryName = item.category_id ? catMap.get(item.category_id) ?? null : null;
          const key = String(item.name || "").trim().toLowerCase();
          if (!key) return;

          if (!uniqueMap.has(key)) {
            uniqueMap.set(key, {
              name: item.name,
              category_name: categoryName,
              barcode: item.barcode ?? null,
              sku: item.sku ?? null,
              hsn_code: item.hsn_code ?? null,
              tax_mode: item.tax_mode ?? null,
              stock: Number(item.stock) || 0,
              price: item.price != null ? Number(item.price) : null,
              unit: item.purchase_unit ?? null,
              sources: [scope.label],
            });
          } else {
            const existing = uniqueMap.get(key)!;
            if (!existing.category_name) existing.category_name = categoryName;
            if (!existing.barcode) existing.barcode = item.barcode ?? null;
            if (!existing.sku) existing.sku = item.sku ?? null;
            if (!existing.hsn_code) existing.hsn_code = item.hsn_code ?? null;
            if (!existing.tax_mode) existing.tax_mode = item.tax_mode ?? null;
            if (existing.price == null && item.price != null) existing.price = Number(item.price);
            if (!existing.unit) existing.unit = item.purchase_unit ?? null;
            existing.stock += Number(item.stock) || 0;
            if (!existing.sources.includes(scope.label)) existing.sources.push(scope.label);
          }
        });
      }

      setItems(Array.from(uniqueMap.values()).sort((a, b) => a.name.localeCompare(b.name)));
      setLoading(false);
    };

    fetchUniqueItems();

    // Subscribe to real-time updates for auto-refresh (all scoped stores)
    const channels = scopes.map((scope, i) =>
      supabase
        .channel(`unique-items-sync-${i}-${scope.id}-${scope.prefix}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: `${scope.prefix}_catalog_items`,
            filter: `store_id=eq.${scope.id}`,
          },
          () => {
            fetchUniqueItems();
          },
        )
        .subscribe(),
    );

    return () => {
      channels.forEach(c => supabase.removeChannel(c));
    };
  }, [storeId, branchKey]);

  const exportToCSV = () => {
    if (items.length === 0) return;

    const exportData = items.map(item => ({
      "Item Name": item.name,
      "Category": item.category_name || "—",
      "Barcode": item.barcode || "—",
      "SKU": item.sku || "—",
      "HSN Code": item.hsn_code || "—",
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Unique Items");
    XLSX.writeFile(wb, "unique_items_inventory.csv");
  };

  const filtered = items.filter(item =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.sku || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.barcode || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className={reserveHeaderActions ? "flex items-start justify-between gap-4 pr-44 sm:pr-48" : "flex flex-col sm:flex-row sm:items-center justify-between gap-4"}>
        <div className="min-w-0">
          <h2 className="text-2xl font-bold">Unique Items</h2>
          <p className="text-sm text-muted-foreground mt-1">Consolidated list of unique products in your inventory</p>
        </div>
      </div>


      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, SKU or barcode..."
                className="pl-9"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
            <Button
              variant="outline"
              onClick={exportToCSV}
              disabled={items.length === 0}
              className="w-full sm:w-auto"
            >
              <Download className="w-4 h-4 mr-2" />
              Export CSV
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <PackageX className="w-12 h-12 mx-auto mb-3 opacity-40" />
              <p className="font-medium">No unique items found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Barcode Number</TableHead>
                    <TableHead>Barcode</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>HSN Code</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((item) => (
                    <TableRow key={item.name}>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell>{item.category_name || "—"}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {item.barcode || <span className="text-muted-foreground/70">Not set</span>}
                      </TableCell>
                      <TableCell>
                        {item.barcode
                          ? <BarcodeGraphic value={item.barcode} height={30} width={1.1} />
                          : <span className="text-xs text-muted-foreground/70">—</span>}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {item.sku || <span className="font-sans text-muted-foreground/70">Not set</span>}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {item.hsn_code || <span className="font-sans text-muted-foreground/70">Not set</span>}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!item.barcode}
                          onClick={() => {
                            setPrintItem({ name: item.name, barcode: item.barcode!, stock: item.stock, sku: item.sku, hsn: item.hsn_code, unit: item.unit, price: item.price, storeName });
                            setPrintOpen(true);
                          }}
                        >
                          <Printer className="w-3.5 h-3.5 mr-1" /> Print Barcode
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <BarcodePrintDialog open={printOpen} onOpenChange={setPrintOpen} item={printItem} storeId={storeId} />
    </div>
  );
};
