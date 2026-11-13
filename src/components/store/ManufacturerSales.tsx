import { useEffect, useState } from "react";
import { Factory, RefreshCw } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fetchManufacturerCatalog, fetchPharmacyOrders } from "@/lib/pharmacy-report-data";
import { manufacturerSales } from "@/lib/pharmacy-reports";
import { formatReportCurrency } from "@/lib/report-calculations";

export function ManufacturerSales({ storeId, from, to, currency }: { storeId: string; from: Date; to: Date; currency: string }) {
  const [rows, setRows] = useState<ReturnType<typeof manufacturerSales>>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setFailed(false); setRows([]);
    Promise.all([fetchManufacturerCatalog(storeId), fetchPharmacyOrders(storeId, from, to)])
      .then(([items, orders]) => { if (active) setRows(manufacturerSales(items, orders)); })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [storeId, from.getTime(), to.getTime(), retry]);
  const top = rows.slice(0, 10);
  return <Card className="min-w-0">
    <CardHeader><CardTitle className="flex items-start gap-2 text-base sm:text-lg leading-snug">
      <Factory className="h-5 w-5 shrink-0 mt-1" />Top Manufacturers/Brands
    </CardTitle><p className="text-xs text-muted-foreground">{from.toLocaleDateString()} – {to.toLocaleDateString()}</p></CardHeader>
    <CardContent>
      {loading ? <p className="py-10 text-center text-sm text-muted-foreground" role="status">Loading manufacturer sales…</p>
        : failed ? <div className="py-8 text-center space-y-3"><p className="text-sm text-destructive">Manufacturer sales could not be loaded.</p><Button size="sm" variant="outline" onClick={() => setRetry(value => value + 1)}><RefreshCw className="h-4 w-4 mr-2" />Retry</Button></div>
        : top.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">No sales in this period</p>
        : <>
          <div className="h-72 w-full" aria-label="Top ten manufacturers by sales revenue">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top} layout="vertical" margin={{ left: 0, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={11} tickFormatter={value => formatReportCurrency(value, currency)} />
                <YAxis type="category" dataKey="name" width={110} fontSize={11} stroke="hsl(var(--muted-foreground))" tickFormatter={value => value.length > 16 ? `${value.slice(0, 15)}…` : value} />
                <Tooltip content={({ active, payload }) => {
                  const row = payload?.[0]?.payload;
                  return active && row ? <div className="bg-popover text-popover-foreground border border-border rounded-md p-3 shadow-md text-sm max-w-64 break-words"><p className="font-medium">{row.name}</p><p>{formatReportCurrency(row.revenue, currency)} · {row.share.toFixed(1)}%</p><p>{row.bills} bills</p></div> : null;
                }} />
                <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="max-h-80 overflow-auto mt-4">
            <Table><TableHeader><TableRow><TableHead>Manufacturer / Brand</TableHead><TableHead className="text-right">Revenue</TableHead><TableHead className="text-right">Share</TableHead><TableHead className="text-right">Bills</TableHead></TableRow></TableHeader>
              <TableBody>{rows.map(row => <TableRow key={row.name}><TableCell className="font-medium whitespace-normal min-w-36 break-words">{row.name}</TableCell><TableCell className="text-right whitespace-nowrap">{formatReportCurrency(row.revenue, currency)}</TableCell><TableCell className="text-right">{row.share.toFixed(1)}%</TableCell><TableCell className="text-right">{row.bills}</TableCell></TableRow>)}</TableBody>
            </Table>
          </div>
        </>}
    </CardContent>
  </Card>;
}