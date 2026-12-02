import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BookUser, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { customerKeyForOrder, isNameKey } from "@/lib/customer-name-key";
import { fmtMoney } from "@/lib/money";
import { useCurrency } from "@/hooks/useCurrency";
import { getCurrencyIcon } from "@/lib/currency-icons";

interface OrderRow {
  id: string;
  customer_name: string | null;
  customer_phone: string | null;
  total_amount: number | string | null;
  created_at: string | null;
}

interface ItemRow {
  order_id: string;
  item_name: string | null;
  total_price: number | string | null;
}

interface DirectoryRow {
  key: string;
  name: string;
  number: string;
  totalServices: number;
  lastVisit: string | null;
  totalSpent: number;
  lastService: string;
  lastServiceValue: number;
}

const ITEM_CHUNK = 200;

export const CustomerDirectory = ({ storeId }: { storeId: string }) => {
  const cs = useCurrency(storeId);
  const CurrencyIcon = getCurrencyIcon(cs);
  const [rows, setRows] = useState<DirectoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setFailed(false);
      try {
        const { data, error } = await supabase
          .from("medico_orders")
          .select("id, customer_name, customer_phone, total_amount, created_at")
          .eq("store_id", storeId)
          .neq("status", "deleted")
          .or("customer_phone.neq.,customer_name.neq.");
        if (error) throw error;
        const orders = (data || []) as unknown as OrderRow[];

        // Group orders with the same key the Customers list uses, so one customer is never split.
        const groups = new Map<string, { key: string; count: number; spent: number; last: OrderRow }>();
        for (const order of orders) {
          const key = customerKeyForOrder(order.customer_phone, order.customer_name);
          if (!key) continue;
          const amount = Number(order.total_amount) || 0;
          const group = groups.get(key);
          if (!group) {
            groups.set(key, { key, count: 1, spent: amount, last: order });
            continue;
          }
          group.count += 1;
          group.spent += amount;
          if ((order.created_at || "") > (group.last.created_at || "")) group.last = order;
        }

        // Line items of each customer's most recent order
        const lastIds = Array.from(groups.values()).map((g) => g.last.id);
        const itemsByOrder = new Map<string, ItemRow[]>();
        for (let i = 0; i < lastIds.length; i += ITEM_CHUNK) {
          const { data: items, error: itemsError } = await supabase
            .from("medico_order_items")
            .select("order_id, item_name, total_price")
            .in("order_id", lastIds.slice(i, i + ITEM_CHUNK));
          if (itemsError) throw itemsError;
          for (const item of (items || []) as unknown as ItemRow[]) {
            const list = itemsByOrder.get(item.order_id) || [];
            list.push(item);
            itemsByOrder.set(item.order_id, list);
          }
        }

        const built: DirectoryRow[] = Array.from(groups.values()).map((g) => {
          const names = (itemsByOrder.get(g.last.id) || [])
            .map((it) => String(it.item_name || "").trim())
            .filter(Boolean);
          return {
            key: g.key,
            name: g.last.customer_name?.trim() || "Unknown",
            number: isNameKey(g.key) ? "" : g.key,
            totalServices: g.count,
            lastVisit: g.last.created_at,
            totalSpent: g.spent,
            lastService: names.length ? names.join(", ") : "—",
            lastServiceValue: Number(g.last.total_amount) || 0,
          };
        });
        built.sort((a, b) => (b.lastVisit || "").localeCompare(a.lastVisit || ""));

        if (!cancelled) setRows(built);
      } catch (err) {
        console.error("Error loading customer directory:", err);
        if (!cancelled) {
          setRows([]);
          setFailed(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [storeId]);

  const money = (value: number) => (
    <span className="inline-flex items-center gap-1">
      <CurrencyIcon className="w-3 h-3" />
      {fmtMoney(value, "")}
    </span>
  );

  return (
    <Card className="w-full max-w-full min-w-0">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <BookUser className="w-5 h-5 text-primary" />
          All Customers
        </CardTitle>
        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" />
          {rows.length} customers
        </p>
      </CardHeader>
      <CardContent className="p-0 min-w-0">
        {loading ? (
          <div className="text-center py-10 text-muted-foreground text-sm">Loading customers...</div>
        ) : failed ? (
          <div className="text-center py-10 text-muted-foreground text-sm">
            Could not load the customer directory. Please try again.
          </div>
        ) : rows.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground text-sm">
            No orders yet. Customers will appear here after their first bill.
          </div>
        ) : (
          <div className="w-full max-w-full overflow-x-auto max-h-[560px] overflow-y-auto">
            <Table className="text-xs [&_th]:whitespace-nowrap [&_td]:whitespace-nowrap">
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Number</TableHead>
                  <TableHead className="text-center">Total Services</TableHead>
                  <TableHead className="text-center">Last Visit</TableHead>
                  <TableHead className="text-right">Total Spent</TableHead>
                  <TableHead>Last Service</TableHead>
                  <TableHead className="text-right">Last Service Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.key}>
                    <TableCell className="font-medium">{row.name}</TableCell>
                    <TableCell>
                      {row.number || <span className="text-muted-foreground">No phone</span>}
                    </TableCell>
                    <TableCell className="text-center">{row.totalServices}</TableCell>
                    <TableCell className="text-center">
                      {row.lastVisit ? new Date(row.lastVisit).toLocaleDateString() : "—"}
                    </TableCell>
                    <TableCell className="text-right">{money(row.totalSpent)}</TableCell>
                    <TableCell>
                      <span className="block max-w-[240px] truncate" title={row.lastService}>{row.lastService}</span>
                    </TableCell>
                    <TableCell className="text-right">{money(row.lastServiceValue)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
