import { useMemo, useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart3 } from "lucide-react";
import QuickDateFilter from "@/components/superadmin/QuickDateFilter";
import { format, startOfWeek, startOfMonth, eachWeekOfInterval, eachMonthOfInterval, startOfDay, endOfDay, subDays } from "date-fns";

interface StoreGrowthChartProps {
  title?: string;
  subtitle?: string;
}

type GroupMode = "weekly" | "monthly";

const StoreGrowthChart = ({ title = "Stores Added", subtitle = "Stores created over time" }: StoreGrowthChartProps) => {
  const [stores, setStores] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [groupMode, setGroupMode] = useState<GroupMode>("weekly");
  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({
    from: startOfDay(subDays(new Date(), 29)),
    to: endOfDay(new Date()),
  });

  useEffect(() => {
    const fetchStores = async () => {
      setLoading(true);
      const { data: localStores } = await supabase
        .from("stores")
        .select("id, created_at");

      setStores((localStores || []).map((s) => ({ ...s })));
      setLoading(false);
    };

    fetchStores();
  }, []);

  const chartData = useMemo(() => {
    if (!dateRange.from || !dateRange.to || stores.length === 0) return [];

    const from = dateRange.from;
    const to = dateRange.to;

    const filtered = stores.filter((s) => {
      const d = new Date(s.created_at);
      return d >= from && d <= to;
    });

    let buckets: { start: Date; label: string }[] = [];
    if (groupMode === "weekly") {
      const weeks = eachWeekOfInterval({ start: from, end: to }, { weekStartsOn: 1 });
      buckets = weeks.map((w) => ({ start: w, label: format(w, "dd MMM") }));
    } else {
      const months = eachMonthOfInterval({ start: from, end: to });
      buckets = months.map((m) => ({ start: m, label: format(m, "MMM yyyy") }));
    }

    return buckets.map((bucket, idx) => {
      const nextBucket = buckets[idx + 1];
      const bucketEnd = nextBucket ? nextBucket.start : to;

      const row: Record<string, any> = { period: bucket.label };
      row["stores"] = filtered.filter((s) => {
        const d = new Date(s.created_at);
        return d >= bucket.start && d < bucketEnd;
      }).length;
      return row;
    });
  }, [stores, dateRange, groupMode]);

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">Loading store growth data...</CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary" />
              {title}
            </CardTitle>
            <CardDescription className="text-xs">{subtitle}</CardDescription>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Select value={groupMode} onValueChange={(v) => setGroupMode(v as GroupMode)}>
              <SelectTrigger className="w-[110px] h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="mt-2">
          <QuickDateFilter onDateChange={setDateRange} />
        </div>
      </CardHeader>
      <CardContent>
        {chartData.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground text-sm">
            No store data for the selected period
          </div>
        ) : (
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} barCategoryGap="20%">
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="period" tick={{ fontSize: 10 }} className="text-muted-foreground" />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} className="text-muted-foreground" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    color: "hsl(var(--foreground))",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="stores" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} name="Stores" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default StoreGrowthChart;