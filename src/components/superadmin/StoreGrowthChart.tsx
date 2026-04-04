import { useMemo, useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useSoftwareColors } from "@/hooks/useSoftwareColors";
import { supabase } from "@/integrations/supabase/client";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart3, Layers } from "lucide-react";
import QuickDateFilter from "@/components/superadmin/QuickDateFilter";
import { format, startOfWeek, startOfMonth, eachWeekOfInterval, eachMonthOfInterval, startOfDay, endOfDay, subDays } from "date-fns";

interface StoreGrowthChartProps {
  /** Filter scope — pass query constraints */
  scopeFilter?: {
    branchId?: string;
    managerAccessId?: string;
    executiveId?: string;
  };
  title?: string;
  subtitle?: string;
}

type GroupMode = "weekly" | "monthly";

const StoreGrowthChart = ({ scopeFilter, title = "Stores Added by Software", subtitle = "Breakdown of stores created, grouped by software" }: StoreGrowthChartProps) => {
  const { colors: softwareColors, loading: colorsLoading } = useSoftwareColors();
  const [stores, setStores] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [groupMode, setGroupMode] = useState<GroupMode>("weekly");
  const [softwareFilter, setSoftwareFilter] = useState("all");
  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({
    from: startOfDay(subDays(new Date(), 29)),
    to: endOfDay(new Date()),
  });

  useEffect(() => {
    const fetchStores = async () => {
      setLoading(true);

      // If manager scope, first get executive IDs under this manager
      let managerExecIds: string[] = [];
      if (scopeFilter?.managerAccessId) {
        const { data: execs } = await supabase
          .from("branch_executives")
          .select("id")
          .eq("parent_manager_access_id", scopeFilter.managerAccessId);
        managerExecIds = ((execs as any[]) || []).map((e) => e.id);
      }

      // Fetch local stores
      let localQuery = supabase
        .from("stores")
        .select("id, created_at, branch_id, assigned_manager_access_id, created_by_manager_access_id, created_by_executive_id, created_via");

      if (scopeFilter?.branchId) {
        localQuery = localQuery.eq("branch_id", scopeFilter.branchId);
      }
      if (scopeFilter?.managerAccessId) {
        const orParts = [
          `assigned_manager_access_id.eq.${scopeFilter.managerAccessId}`,
          `created_by_manager_access_id.eq.${scopeFilter.managerAccessId}`,
        ];
        managerExecIds.forEach((eid) => {
          orParts.push(`created_by_executive_id.eq.${eid}`);
        });
        localQuery = localQuery.or(orParts.join(","));
      }
      if (scopeFilter?.executiveId) {
        localQuery = localQuery.eq("created_by_executive_id", scopeFilter.executiveId);
      }

      const { data: localStores } = await localQuery;

      // Fetch synced stores for product_slug mapping
      const { data: syncedStores } = await supabase
        .from("synced_stores")
        .select("id, external_store_id, product_slug, created_at, created_by_id, created_by_level");

      // Build a map: local store id -> product_slug from synced_stores
      const syncedMap = new Map(
        ((syncedStores as any[]) || []).map((s) => [s.external_store_id, s.product_slug])
      );

      // Build a set of local store IDs that have a synced counterpart
      const matchedLocalIds = new Set<string>();
      ((syncedStores as any[]) || []).forEach((s) => {
        if (s.external_store_id) matchedLocalIds.add(s.external_store_id);
      });

      // Each local store gets its product_slug from synced_stores if matched,
      // otherwise falls back to "menufy" (the base product)
      const allStores: any[] = ((localStores as any[]) || []).map((s) => ({
        ...s,
        product_slug: syncedMap.get(s.id) || "menufy",
      }));

      // Only use local stores as the source of truth for counts.
      // synced_stores is used solely for product_slug enrichment above.

      setStores(allStores);
      setLoading(false);
    };

    fetchStores();
  }, [scopeFilter?.branchId, scopeFilter?.managerAccessId, scopeFilter?.executiveId]);

  const chartData = useMemo(() => {
    if (!dateRange.from || !dateRange.to || stores.length === 0) return [];

    const from = dateRange.from;
    const to = dateRange.to;

    // Filter by date range and software filter
    const filtered = stores.filter((s) => {
      const d = new Date(s.created_at);
      if (d < from || d > to) return false;
      if (softwareFilter !== "all" && s.product_slug !== softwareFilter) return false;
      return true;
    });

    // Get unique slugs
    const slugs = softwareFilter !== "all"
      ? [softwareFilter]
      : [...new Set(filtered.map((s) => s.product_slug as string))].sort();

    // Create time buckets
    let buckets: { start: Date; label: string }[] = [];
    if (groupMode === "weekly") {
      const weeks = eachWeekOfInterval({ start: from, end: to }, { weekStartsOn: 1 });
      buckets = weeks.map((w) => ({
        start: w,
        label: format(w, "dd MMM"),
      }));
    } else {
      const months = eachMonthOfInterval({ start: from, end: to });
      buckets = months.map((m) => ({
        start: m,
        label: format(m, "MMM yyyy"),
      }));
    }

    return buckets.map((bucket, idx) => {
      const nextBucket = buckets[idx + 1];
      const bucketEnd = nextBucket ? nextBucket.start : to;

      const row: Record<string, any> = { period: bucket.label };
      slugs.forEach((slug) => {
        row[slug] = filtered.filter((s) => {
          const d = new Date(s.created_at);
          return d >= bucket.start && d < bucketEnd && s.product_slug === slug;
        }).length;
      });
      return row;
    });
  }, [stores, dateRange, groupMode, softwareFilter]);

  const activeSlugs = useMemo(() => {
    if (chartData.length === 0) return [];
    const keys = Object.keys(chartData[0]).filter((k) => k !== "period");
    return keys;
  }, [chartData]);

  const getColorForSlug = (slug: string) => {
    const entry = softwareColors.find((c) => c.slug === slug);
    return entry?.brandColor || "#E53935";
  };

  if (loading || colorsLoading) {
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
            <Select value={softwareFilter} onValueChange={setSoftwareFilter}>
              <SelectTrigger className="w-[140px] h-8 text-xs">
                <div className="flex items-center gap-1.5">
                  <Layers className="h-3 w-3 text-muted-foreground" />
                  <SelectValue placeholder="All Softwares" />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Softwares</SelectItem>
                {softwareColors.map((sw) => (
                  <SelectItem key={sw.slug} value={sw.slug}>
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: sw.brandColor }} />
                      {sw.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="mt-2">
          <QuickDateFilter onDateChange={setDateRange} />
        </div>
      </CardHeader>
      <CardContent>
        {/* Legend */}
        {activeSlugs.length > 0 && (
          <div className="flex items-center gap-4 mb-3 flex-wrap justify-end">
            {activeSlugs.map((slug) => (
              <div key={slug} className="flex items-center gap-1.5 text-xs">
                <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: getColorForSlug(slug) }} />
                <span className="text-muted-foreground capitalize">{softwareColors.find((c) => c.slug === slug)?.name || slug}</span>
              </div>
            ))}
          </div>
        )}

        {chartData.length === 0 || activeSlugs.length === 0 ? (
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
                {activeSlugs.map((slug) => (
                  <Bar key={slug} dataKey={slug} fill={getColorForSlug(slug)} radius={[4, 4, 0, 0]} name={softwareColors.find((c) => c.slug === slug)?.name || slug} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default StoreGrowthChart;
