import { useEffect, useMemo, useState } from "react";
import { endOfDay, format, isWithinInterval, startOfDay } from "date-fns";
import { AlertTriangle, CirclePause, Inbox, Loader2, Mail, MapPin, MessageSquare, Percent, Phone, Search, Target, Users, Workflow } from "lucide-react";
import { SoftwareBadge } from "@/components/superadmin/SoftwareBadge";
import { SoftwareFilter } from "@/components/superadmin/SoftwareFilter";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import QuickDateFilter from "@/components/superadmin/QuickDateFilter";
import { formatLeadStageLabel, getLeadInterestPercentage, getQueryKpis, isFreshLeadWarning, isQueryOverdue } from "@/components/superadmin/query-kpi";

interface DirectorQuery {
  id: string;
  name: string;
  email: string;
  phone_number: string;
  city: string;
  business_name: string;
  message: string | null;
  status: string;
  branch_id: string | null;
  assigned_manager_access_id: string | null;
  assigned_executive_id: string | null;
  lifecycle_state: string;
  lead_stage: string;
  first_contacted_at: string | null;
  created_at: string;
  interest_percentage?: number | null;
  last_comment_preview?: string | null;
  product_slug?: string;
}

interface LookupMaps {
  branches: Record<string, string>;
  managers: Record<string, string>;
  executives: Record<string, string>;
}

interface DateRange {
  from: Date | undefined;
  to: Date | undefined;
}

const lifecycleTone: Record<string, "default" | "secondary" | "outline"> = {
  active: "default",
  hold: "secondary",
  inactive: "outline",
};

const leadStageOptions = ["fresh", "contacted", "qualified", "demo", "follow_up", "negotiation", "closed_won", "closed_lost"] as const;

const KpiCard = ({ label, value, sub, icon: Icon, accent }: { label: string; value: string | number; sub?: string; icon: any; accent?: string }) => (
  <div className="rounded-2xl border border-border/70 bg-card px-4 py-3">
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
        <p className={`mt-1 text-xl font-bold ${accent ?? "text-foreground"}`}>{value}</p>
        {sub && <p className="text-[11px] text-muted-foreground mt-0.5">{sub}</p>}
      </div>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-4 w-4" />
      </div>
    </div>
  </div>
);

const DirectorQueriesTab = () => {
  const [queries, setQueries] = useState<DirectorQuery[]>([]);
  const [lookups, setLookups] = useState<LookupMaps>({ branches: {}, managers: {}, executives: {} });
  const [searchQuery, setSearchQuery] = useState("");
  const [lifecycleFilter, setLifecycleFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");
  const [overdueFilter, setOverdueFilter] = useState("all");
  const [softwareFilter, setSoftwareFilter] = useState("all");
  const [dateRange, setDateRange] = useState<DateRange>({ from: undefined, to: undefined });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void fetchLookups();
    void fetchQueries();

    const channel = supabase
      .channel("director-readonly-queries")
      .on("postgres_changes", { event: "*", schema: "public", table: "contact_queries" }, () => {
        void fetchQueries();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "synced_leads" }, () => {
        void fetchQueries();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchLookups = async () => {
    const [{ data: branchData }, { data: managerData }, { data: execData }] = await Promise.all([
      supabase.from("branches").select("id, name"),
      supabase.from("manager_external_accesses").select("id, name"),
      supabase.from("branch_executives").select("id, name"),
    ]);
    setLookups({
      branches: Object.fromEntries((branchData ?? []).map((b: any) => [b.id, b.name])),
      managers: Object.fromEntries((managerData ?? []).map((m: any) => [m.id, m.name])),
      executives: Object.fromEntries((execData ?? []).map((e: any) => [e.id, e.name])),
    });
  };

  const fetchQueries = async () => {
    setLoading(true);

    const [{ data: localData }, { data: syncedData }] = await Promise.all([
      supabase
        .from("contact_queries")
        .select("id, name, email, phone_number, city, business_name, message, status, branch_id, assigned_manager_access_id, assigned_executive_id, lifecycle_state, lead_stage, first_contacted_at, created_at, interest_percentage, last_comment_preview")
        .order("created_at", { ascending: false }),
      supabase
        .from("synced_leads")
        .select("id, name, email, phone, business_name, city, status, lead_stage, message, lifecycle_state, interest_percentage, created_at, product_slug, branch_id, assigned_manager_access_id, assigned_executive_id")
        .order("created_at", { ascending: false }),
    ]);

    const localQueries: DirectorQuery[] = (localData ?? []).map((q: any) => ({ ...q, assigned_manager_access_id: q.assigned_manager_access_id ?? null, assigned_executive_id: q.assigned_executive_id ?? null })) as DirectorQuery[];
    const localIds = new Set(localQueries.map((q) => q.id));

    const syncedQueries: DirectorQuery[] = (syncedData ?? [])
      .filter((s: any) => !localIds.has(s.id))
      .map((s: any) => ({
        id: s.id,
        name: s.name ?? "",
        email: s.email ?? "",
        phone_number: s.phone ?? "",
        city: s.city ?? "",
        business_name: s.business_name ?? "",
        message: s.message ?? null,
        status: s.status ?? "new",
        branch_id: s.branch_id ?? null,
        assigned_manager_access_id: s.assigned_manager_access_id ?? null,
        assigned_executive_id: s.assigned_executive_id ?? null,
        lifecycle_state: s.lifecycle_state ?? "active",
        lead_stage: s.lead_stage ?? "fresh",
        first_contacted_at: null,
        created_at: s.created_at,
        interest_percentage: s.interest_percentage ?? 15,
        last_comment_preview: null,
        product_slug: s.product_slug ?? "",
      }));

    const merged = [...localQueries, ...syncedQueries].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
    setQueries(merged);
    setLoading(false);
  };

  const getHierarchyPath = (item: { branch_id: string | null; assigned_manager_access_id: string | null; assigned_executive_id: string | null }) => {
    const parts: string[] = [];
    if (item.branch_id) parts.push(lookups.branches[item.branch_id] ?? "Unknown Branch");
    if (item.assigned_manager_access_id) parts.push(lookups.managers[item.assigned_manager_access_id] ?? "Unknown Manager");
    if (item.assigned_executive_id) parts.push(lookups.executives[item.assigned_executive_id] ?? "Unknown Executive");
    return parts;
  };

  const filteredQueries = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const from = dateRange.from ? startOfDay(dateRange.from) : undefined;
    const to = dateRange.to ? endOfDay(dateRange.to) : undefined;
    const hasRange = Boolean(from && to);

    return queries.filter((item) => {
      const matchesSoftware = softwareFilter === "all" || (item.product_slug ?? "") === softwareFilter;
      const matchesLifecycle = lifecycleFilter === "all" || item.lifecycle_state === lifecycleFilter;
      const matchesStage = stageFilter === "all" || item.lead_stage === stageFilter;
      const matchesOverdue = overdueFilter === "all" || (overdueFilter === "overdue" ? isQueryOverdue(item) : !isQueryOverdue(item));
      const matchesDate = !hasRange || !from || !to || isWithinInterval(new Date(item.created_at), { start: from, end: to });
      const matchesSearch =
        !query ||
        item.id.toLowerCase().includes(query) ||
        item.id.slice(0, 8).toLowerCase().includes(query) ||
        item.name.toLowerCase().includes(query) ||
        item.email.toLowerCase().includes(query) ||
        item.phone_number.toLowerCase().includes(query) ||
        item.city.toLowerCase().includes(query) ||
        item.business_name.toLowerCase().includes(query) ||
        item.message?.toLowerCase().includes(query) ||
        item.last_comment_preview?.toLowerCase().includes(query);

      return matchesSoftware && matchesLifecycle && matchesStage && matchesOverdue && matchesDate && matchesSearch;
    });
  }, [queries, searchQuery, softwareFilter, lifecycleFilter, stageFilter, overdueFilter, dateRange]);

  const stats = useMemo(() => getQueryKpis(filteredQueries), [filteredQueries]);


  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex flex-col gap-3 2xl:flex-row 2xl:items-end 2xl:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground sm:text-3xl">Customer Queries</h2>
            <p className="mt-1 text-sm text-muted-foreground">Track lead state, stage progression, last conversation, and 24-hour first-contact SLA.</p>
          </div>

          <div className="flex w-full flex-col gap-2 2xl:max-w-[920px]">
            <div className="grid w-full gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <div className="relative min-w-0 sm:col-span-2 xl:col-span-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search query, name or ID" className="h-10 w-full rounded-xl pl-9 text-sm" />
              </div>
              <Select value={lifecycleFilter} onValueChange={setLifecycleFilter}>
                <SelectTrigger className="h-10 w-full rounded-xl text-sm">
                  <SelectValue placeholder="Filter state" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All states</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="hold">Hold</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
              <Select value={stageFilter} onValueChange={setStageFilter}>
                <SelectTrigger className="h-10 w-full rounded-xl text-sm">
                  <SelectValue placeholder="Filter stage" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All stages</SelectItem>
                  {leadStageOptions.map((stage) => (
                    <SelectItem key={stage} value={stage}>{formatLeadStageLabel(stage)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={overdueFilter} onValueChange={setOverdueFilter}>
                <SelectTrigger className="h-10 w-full rounded-xl text-sm">
                  <SelectValue placeholder="Overdue" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All queries</SelectItem>
                  <SelectItem value="overdue">Overdue only</SelectItem>
                  <SelectItem value="not_overdue">Not overdue</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2">
              <SoftwareFilter value={softwareFilter} onChange={setSoftwareFilter} className="h-10 w-full rounded-xl text-sm" />
            </div>
          </div>
        </div>

        <Card className="border-border/70 bg-card">
          <CardContent className="p-4 sm:p-6">
            <QuickDateFilter onDateChange={setDateRange} />
          </CardContent>
        </Card>
      </div>

      <div className="space-y-1.5">
        <Badge variant="outline" className="text-[10px]">Lead stats overview</Badge>
      </div>
      <div className="mb-3 grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Assigned" value={stats.total} icon={MessageSquare} />
        <KpiCard label="Converted" value={stats.converted} sub={`${stats.conversionPct}% conversion`} icon={Target} accent={stats.converted > 0 ? "text-[hsl(var(--green-subtle-foreground))]" : undefined} />
        <KpiCard label="Conversion %" value={`${stats.conversionPct}%`} icon={Percent} />
        <KpiCard label="Delayed" value={stats.overdue} icon={AlertTriangle} accent={stats.overdue > 0 ? "text-destructive" : undefined} />
        <KpiCard label="Active" value={stats.active} icon={Workflow} />
        <KpiCard label="Hold" value={stats.hold} icon={CirclePause} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Submitted Queries</CardTitle>
          <CardDescription>Read-only director view of all submitted leads and their latest conversation status.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-border/70 px-4 py-12 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading queries...
            </div>
          ) : filteredQueries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border/70 px-4 py-12 text-center text-sm text-muted-foreground">No queries found.</div>
          ) : (
            filteredQueries.map((query) => {
              const warning = isFreshLeadWarning(query);
              const overdue = isQueryOverdue(query);
              const interest = query.interest_percentage ?? getLeadInterestPercentage(query.lead_stage);

              return (
                <div key={query.id} className="rounded-2xl border border-border/70 bg-card px-4 py-4 shadow-sm">
                  <div className="space-y-3">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-base font-semibold text-foreground">{query.name}</h3>
                          <Badge variant={lifecycleTone[query.lifecycle_state] ?? "secondary"} className="capitalize">{query.lifecycle_state}</Badge>
                          <Badge variant="outline">{formatLeadStageLabel(query.lead_stage)}</Badge>
                          <Badge variant="outline" className="font-medium text-xs">ID: {query.id.slice(0, 8)}</Badge>
                          {query.product_slug ? <SoftwareBadge slug={query.product_slug} /> : null}
                          {warning ? <Badge variant="secondary" className="gap-1"><AlertTriangle className="h-3.5 w-3.5" /> Fresh</Badge> : null}
                          {overdue ? <Badge variant="secondary">Overdue</Badge> : null}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          <span>{format(new Date(query.created_at), "dd MMM yyyy, hh:mm a")}</span>
                          <span>{query.first_contacted_at ? `First contact ${format(new Date(query.first_contacted_at), "dd MMM yyyy, hh:mm a")}` : "Awaiting first contact"}</span>
                        </div>
                        {(() => {
                          const path = getHierarchyPath(query);
                          if (path.length === 0) return <p className="text-[11px] text-muted-foreground italic">Unassigned</p>;
                          return (
                            <div className="flex flex-wrap items-center gap-1 text-[11px]">
                              <span className="font-medium text-muted-foreground">Assigned:</span>
                              {path.map((name, i) => (
                                <span key={i} className="flex items-center gap-1">
                                  {i > 0 && <span className="text-muted-foreground">→</span>}
                                  <Badge variant="outline" className="text-[10px] py-0 px-1.5">{name}</Badge>
                                </span>
                              ))}
                            </div>
                          );
                        })()}
                      </div>

                      <div className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-2 lg:min-w-[340px]">
                        <div className="flex items-center gap-2"><Mail className="h-4 w-4 shrink-0" /> <span className="truncate">{query.email}</span></div>
                        <div className="flex items-center gap-2"><Phone className="h-4 w-4 shrink-0" /> <span className="truncate">{query.phone_number}</span></div>
                        <div className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0" /> <span className="truncate">{query.city}</span></div>
                        <div className="flex items-center gap-2"><MessageSquare className="h-4 w-4 shrink-0" /> <span className="truncate">{query.business_name}</span></div>
                      </div>
                    </div>

                    {query.message ? <p className="text-sm leading-7 text-foreground/90">{query.message}</p> : null}

                    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
                      <div className="rounded-2xl border border-border/70 bg-secondary/10 p-3 text-sm text-foreground">
                        <span className="font-medium">Last conversation:</span> {query.last_comment_preview ?? "No conversation note saved yet."}
                      </div>
                      <div className="rounded-2xl border border-border/70 p-4">
                        <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                          <span className="font-medium text-foreground">Interest level</span>
                          <span className="text-muted-foreground">{interest}%</span>
                        </div>
                        <Progress value={interest} className="h-2.5" />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default DirectorQueriesTab;
