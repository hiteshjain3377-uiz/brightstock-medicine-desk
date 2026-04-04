import { useEffect, useMemo, useState } from "react";
import { endOfDay, format, isWithinInterval, startOfDay } from "date-fns";
import { AlertTriangle, CheckCheck, ChevronDown, CirclePause, Clock3, GitBranch, Loader2, Mail, MapPin, MessageSquare, Phone, Search, Send, Workflow } from "lucide-react";
import { SoftwareBadge } from "@/components/superadmin/SoftwareBadge";
import { SoftwareFilter } from "@/components/superadmin/SoftwareFilter";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import QuickDateFilter from "@/components/superadmin/QuickDateFilter";
import { formatLeadStageLabel, getLeadInterestPercentage, getQueryKpis, isFreshLeadWarning, isQueryOverdue } from "@/components/superadmin/query-kpi";

interface ContactQuery {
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
  sync_source?: "local" | "synced";
}

interface LookupMaps {
  branches: Record<string, string>;
  managers: Record<string, string>;
  executives: Record<string, string>;
}

interface LeadComment {
  id: string;
  query_id: string;
  comment_text: string;
  created_at: string;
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
const lifecycleOptions = ["active", "hold", "inactive"] as const;

const ContactQueriesPanel = () => {
  const { toast } = useToast();
  const [queries, setQueries] = useState<ContactQuery[]>([]);
  const [lookups, setLookups] = useState<LookupMaps>({ branches: {}, managers: {}, executives: {} });
  const [commentsByQuery, setCommentsByQuery] = useState<Record<string, LeadComment[]>>({});
  const [search, setSearch] = useState("");
  const [lifecycleFilter, setLifecycleFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");
  const [overdueFilter, setOverdueFilter] = useState("all");
  const [dateRange, setDateRange] = useState<DateRange>({ from: undefined, to: undefined });
  const [softwareFilter, setSoftwareFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [savingInterestId, setSavingInterestId] = useState<string | null>(null);
  const [savingCommentId, setSavingCommentId] = useState<string | null>(null);
  const [interestDrafts, setInterestDrafts] = useState<Record<string, string>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [openCommentPanels, setOpenCommentPanels] = useState<Record<string, boolean>>({});

  useEffect(() => {
    void fetchLookups();
    void fetchQueries();

    const queryChannel = supabase
      .channel("superadmin-queries")
      .on("postgres_changes", { event: "*", schema: "public", table: "contact_queries" }, () => {
        void fetchQueries();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "synced_leads" }, () => {
        void fetchQueries();
      })
      .subscribe();

    const commentsChannel = supabase
      .channel("superadmin-query-comments")
      .on("postgres_changes", { event: "*", schema: "public", table: "contact_query_comments" }, () => {
        void fetchComments();
        void fetchQueries();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(queryChannel);
      supabase.removeChannel(commentsChannel);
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

  const getHierarchyPath = (item: { branch_id: string | null; assigned_manager_access_id: string | null; assigned_executive_id: string | null }) => {
    const parts: string[] = [];
    if (item.branch_id) parts.push(lookups.branches[item.branch_id] ?? "Unknown Branch");
    if (item.assigned_manager_access_id) parts.push(lookups.managers[item.assigned_manager_access_id] ?? "Unknown Manager");
    if (item.assigned_executive_id) parts.push(lookups.executives[item.assigned_executive_id] ?? "Unknown Executive");
    return parts;
  };

  const fetchQueries = async () => {
    setLoading(true);
    const [{ data: localData, error }, { data: syncedData, error: syncedError }] = await Promise.all([
      supabase
        .from("contact_queries")
        .select("id, name, email, phone_number, city, business_name, message, status, branch_id, assigned_manager_access_id, assigned_executive_id, lifecycle_state, lead_stage, first_contacted_at, created_at, interest_percentage, last_comment_preview")
        .order("created_at", { ascending: false }),
      supabase
        .from("synced_leads" as any)
        .select("external_lead_id, name, email, phone, city, business_name, message, status, lead_stage, lifecycle_state, interest_percentage, product_slug, created_at, updated_at, synced_at, branch_id, assigned_manager_access_id, assigned_executive_id")
        .order("synced_at", { ascending: false }),
    ]);

    setLoading(false);

    if (error) {
      toast({ title: "Failed to load queries", description: error.message, variant: "destructive" });
      return;
    }

    if (syncedError) {
      toast({ title: "Failed to load synced leads", description: syncedError.message, variant: "destructive" });
    }

    const localRows: ContactQuery[] = ((localData as ContactQuery[] | null) ?? []).map((item) => ({
      ...item,
      sync_source: "local",
    }));

    const syncedRows: ContactQuery[] = (((syncedData as any[]) || []).map((item) => ({
      id: item.external_lead_id,
      name: item.name || "Unknown",
      email: item.email || "",
      phone_number: item.phone || "",
      city: item.city || "",
      business_name: item.business_name || "",
      message: item.message || null,
      status: item.status || "new",
      branch_id: item.branch_id ?? null,
      assigned_manager_access_id: item.assigned_manager_access_id ?? null,
      assigned_executive_id: item.assigned_executive_id ?? null,
      lifecycle_state: item.lifecycle_state || (item.status === "closed" ? "inactive" : "active"),
      lead_stage: item.lead_stage || "fresh",
      first_contacted_at: null,
      created_at: item.created_at || item.synced_at,
      interest_percentage: item.interest_percentage ?? null,
      last_comment_preview: null,
      product_slug: item.product_slug,
      sync_source: "synced" as const,
    })) as ContactQuery[]);

    const rows = [...localRows, ...syncedRows].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

    setQueries(rows);
    setInterestDrafts((current) => {
      const next = { ...current };
      rows.forEach((item) => {
        next[item.id] = String(item.interest_percentage ?? getLeadInterestPercentage(item.lead_stage));
      });
      return next;
    });
    void fetchComments();
  };

  const fetchComments = async () => {
    const { data, error } = await supabase
      .from("contact_query_comments" as never)
      .select("id, query_id, comment_text, created_at")
      .order("created_at", { ascending: false });

    if (error) {
      toast({ title: "Failed to load lead comments", description: error.message, variant: "destructive" });
      return;
    }

    const grouped = ((data as LeadComment[] | null) ?? []).reduce<Record<string, LeadComment[]>>((acc, item) => {
      acc[item.query_id] = acc[item.query_id] ? [...acc[item.query_id], item] : [item];
      return acc;
    }, {});

    setCommentsByQuery(grouped);
  };

  const handleQueryUpdate = async (queryId: string, patch: Partial<Pick<ContactQuery, "lifecycle_state" | "lead_stage">>) => {
    const targetQuery = queries.find((item) => item.id === queryId);
    if (targetQuery?.sync_source === "synced") {
      toast({ title: "Read-only synced lead", description: "Synced leads must be updated in the source product.", variant: "destructive" });
      return;
    }

    setUpdatingId(queryId);
    const { data, error } = await supabase
      .from("contact_queries")
      .update(patch)
      .eq("id", queryId)
      .select("id, name, email, phone_number, city, business_name, message, status, branch_id, lifecycle_state, lead_stage, first_contacted_at, created_at, interest_percentage, last_comment_preview")
      .single();

    setUpdatingId(null);

    if (error) {
      toast({ title: "Failed to update lead", description: error.message, variant: "destructive" });
      return;
    }

    setQueries((current) => current.map((item) => (item.id === queryId ? (data as ContactQuery) : item)));
  };

  const handleInterestSave = async (queryId: string, nextValue?: number) => {
    const targetQuery = queries.find((item) => item.id === queryId);
    if (targetQuery?.sync_source === "synced") {
      toast({ title: "Read-only synced lead", description: "Interest can only be changed on local leads.", variant: "destructive" });
      return;
    }

    const rawValue = nextValue ?? Number(interestDrafts[queryId] ?? "0");
    const parsed = Math.max(0, Math.min(100, Math.round(rawValue)));

    setInterestDrafts((current) => ({ ...current, [queryId]: String(parsed) }));
    setSavingInterestId(queryId);
    const { data, error } = await supabase
      .from("contact_queries")
      .update({ interest_percentage: parsed } as never)
      .eq("id", queryId)
      .select("id, name, email, phone_number, city, business_name, message, status, branch_id, lifecycle_state, lead_stage, first_contacted_at, created_at, interest_percentage, last_comment_preview")
      .single();
    setSavingInterestId(null);

    if (error) {
      toast({ title: "Failed to save interest", description: error.message, variant: "destructive" });
      return;
    }

    setQueries((current) => current.map((item) => (item.id === queryId ? (data as ContactQuery) : item)));
  };

  const handleCommentSave = async (queryId: string) => {
    const targetQuery = queries.find((item) => item.id === queryId);
    if (targetQuery?.sync_source === "synced") {
      toast({ title: "Read-only synced lead", description: "Comments can only be added to local leads.", variant: "destructive" });
      return;
    }

    const commentText = commentDrafts[queryId]?.trim();

    if (!commentText) {
      toast({ title: "Comment required", description: "Write the last conversation note before saving.", variant: "destructive" });
      return;
    }

    setSavingCommentId(queryId);
    const { data, error } = await supabase
      .from("contact_query_comments" as never)
      .insert({ query_id: queryId, comment_text: commentText } as never)
      .select("id, query_id, comment_text, created_at")
      .single();
    setSavingCommentId(null);

    if (error) {
      toast({ title: "Failed to save comment", description: error.message, variant: "destructive" });
      return;
    }

    const savedComment = data as LeadComment;

    setCommentsByQuery((current) => ({
      ...current,
      [queryId]: savedComment ? [savedComment, ...(current[queryId] ?? [])] : current[queryId] ?? [],
    }));
    setQueries((current) => current.map((item) => (item.id === queryId ? { ...item, last_comment_preview: commentText } : item)));
    setCommentDrafts((current) => ({ ...current, [queryId]: "" }));
    setOpenCommentPanels((current) => ({ ...current, [queryId]: true }));
    void fetchComments();
    toast({ title: "Conversation note added" });
  };

  const filteredQueries = useMemo(() => {
    const query = search.trim().toLowerCase();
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
        item.last_comment_preview?.toLowerCase().includes(query) ||
        (item.product_slug ?? "").toLowerCase().includes(query);

      return matchesSoftware && matchesLifecycle && matchesStage && matchesOverdue && matchesDate && matchesSearch;
    });
  }, [queries, search, softwareFilter, lifecycleFilter, stageFilter, overdueFilter, dateRange]);

  const stats = useMemo(() => getQueryKpis(filteredQueries), [filteredQueries]);


  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex flex-col gap-3 2xl:flex-row 2xl:items-end 2xl:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground sm:text-3xl">Customer Queries</h1>
            <p className="mt-1 text-sm text-muted-foreground">Track lead state, stage progression, last conversation, and 24-hour first-contact SLA.</p>
          </div>

          <div className="flex w-full flex-col gap-2 2xl:max-w-[920px]">
            <div className="grid w-full gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <div className="relative min-w-0 sm:col-span-2 xl:col-span-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search query, name or ID" className="h-10 w-full rounded-xl pl-9 text-sm" />
              </div>
              <SoftwareFilter value={softwareFilter} onChange={setSoftwareFilter} className="h-10 w-full rounded-xl text-sm" />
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
          </div>
        </div>

        <Card className="border-border/70 bg-card">
          <CardContent className="p-4 sm:p-6">
            <QuickDateFilter onDateChange={setDateRange} />
          </CardContent>
        </Card>
      </div>

      <div className="space-y-2">
        <div className="inline-flex items-center rounded-full border border-border/70 bg-secondary/30 px-3 py-1 text-xs font-medium text-foreground">
          Query stats overview
        </div>
        <p className="text-xs text-muted-foreground">
          These cards show customer query counts only for this queries section.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <Card><CardHeader className="pb-3"><CardDescription>Total Leads</CardDescription><CardTitle className="text-3xl">{stats.total}</CardTitle></CardHeader></Card>
        <Card><CardHeader className="pb-3"><CardDescription>Active</CardDescription><CardTitle className="text-3xl">{stats.active}</CardTitle></CardHeader></Card>
        <Card><CardHeader className="pb-3"><CardDescription>Hold</CardDescription><CardTitle className="text-3xl">{stats.hold}</CardTitle></CardHeader></Card>
        <Card><CardHeader className="pb-3"><CardDescription>Inactive</CardDescription><CardTitle className="text-3xl">{stats.inactive}</CardTitle></CardHeader></Card>
        <Card><CardHeader className="pb-3"><CardDescription>Overdue &gt; 24h</CardDescription><CardTitle className="text-3xl">{stats.overdue}</CardTitle></CardHeader></Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Submitted Queries</CardTitle>
          <CardDescription>Every fresh lead should be reached within 24 hours; use notes to track the last conversation with each lead.</CardDescription>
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
              const isUpdating = updatingId === query.id;
              const warning = isFreshLeadWarning(query);
              const overdue = isQueryOverdue(query);
              const interest = Number(interestDrafts[query.id] ?? query.interest_percentage ?? getLeadInterestPercentage(query.lead_stage));
              const clampedInterest = Number.isFinite(interest) ? Math.max(0, Math.min(100, Math.round(interest))) : 0;
              const comments = commentsByQuery[query.id] ?? [];
              const isCommentsOpen = openCommentPanels[query.id] ?? false;

              return (
                <div key={query.id} className="rounded-2xl border border-border/70 bg-card px-3.5 py-3 shadow-sm">
                  <div className="space-y-2.5">
                    <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h2 className="text-sm font-semibold text-foreground">{query.name}</h2>
                          {query.product_slug ? <SoftwareBadge slug={query.product_slug} /> : null}
                          <Badge variant={lifecycleTone[query.lifecycle_state] ?? "secondary"} className="px-2 py-0 text-[10px] capitalize">{query.lifecycle_state}</Badge>
                          <Badge variant="outline" className="px-2 py-0 text-[10px]">{formatLeadStageLabel(query.lead_stage)}</Badge>
                          {warning ? <Badge variant="secondary" className="gap-1 px-2 py-0 text-[10px]"><AlertTriangle className="h-3 w-3" /> Warning</Badge> : null}
                          {overdue ? <Badge variant="secondary" className="px-2 py-0 text-[10px]">Overdue</Badge> : null}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                          <span className="rounded-full border border-border/70 bg-secondary/20 px-2 py-0.5 font-medium text-foreground/80">ID: {query.id.slice(0, 8)}</span>
                          <span className="inline-flex items-center gap-1"><Clock3 className="h-3 w-3" /> {format(new Date(query.created_at), "dd MMM yyyy, hh:mm a")}</span>
                          {query.first_contacted_at ? (
                            <span className="inline-flex items-center gap-1"><CheckCheck className="h-3 w-3" /> {format(new Date(query.first_contacted_at), "dd MMM yyyy, hh:mm a")}</span>
                          ) : (
                            <span className="inline-flex items-center gap-1">{warning ? <AlertTriangle className="h-3 w-3 text-primary" /> : null}Awaiting first contact</span>
                          )}
                        </div>
                        {(() => {
                          const path = getHierarchyPath(query);
                          if (path.length === 0) return <p className="text-[11px] text-muted-foreground italic flex items-center gap-1"><GitBranch className="h-3 w-3" /> Unassigned</p>;
                          return (
                            <div className="flex flex-wrap items-center gap-1 text-[11px]">
                              <GitBranch className="h-3 w-3 text-muted-foreground" />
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

                      <div className="grid w-full gap-1 text-[11px] text-muted-foreground sm:grid-cols-2 lg:w-auto lg:min-w-[380px] xl:grid-cols-2">
                        <div className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" /> {query.email}</div>
                        <div className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> {query.phone_number}</div>
                        <div className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {query.city}</div>
                        <div className="flex items-center gap-1.5"><MessageSquare className="h-3.5 w-3.5" /> {query.business_name}</div>
                      </div>
                    </div>

                    <div className="grid gap-2 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
                      <div className="space-y-2">
                        {query.message ? <p className="max-w-4xl text-xs leading-5 text-foreground/90">{query.message}</p> : null}

                        <div className="rounded-xl border border-border/70 px-3 py-2">
                          <button
                            type="button"
                            onClick={() => setOpenCommentPanels((current) => ({ ...current, [query.id]: !isCommentsOpen }))}
                            className="flex w-full items-center justify-between gap-2 text-left"
                          >
                            <div className="flex items-center gap-2">
                              <div className="rounded-full border border-border/70 bg-secondary/30 p-1.5 text-primary">
                                <MessageSquare className="h-3.5 w-3.5" />
                              </div>
                              <div>
                                <p className="text-xs font-medium text-foreground">Conversation inbox</p>
                                <p className="text-[11px] text-muted-foreground">
                                  {comments.length > 0 ? `${comments.length} comment${comments.length > 1 ? "s" : ""} saved` : "Open to add and view comments"}
                                </p>
                              </div>
                            </div>
                            <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${isCommentsOpen ? "rotate-180" : ""}`} />
                          </button>

                          {isCommentsOpen ? (
                            <div className="mt-2.5 space-y-2.5 border-t border-border/60 pt-2.5">
                              <div>
                                <p className="text-xs font-medium text-foreground">Conversation comments</p>
                                <p className="text-[11px] text-muted-foreground">Track the last conversation and keep full history for this lead.</p>
                              </div>

                              <Textarea
                                placeholder={query.sync_source === "synced" ? "Comments are disabled for synced leads" : "Add last conversation details, next action, objections, or follow-up notes..."}
                                value={commentDrafts[query.id] ?? ""}
                                onChange={(event) => setCommentDrafts((current) => ({ ...current, [query.id]: event.target.value }))}
                                className="min-h-[64px] text-xs"
                                disabled={query.sync_source === "synced"}
                              />
                              <Button type="button" size="sm" onClick={() => void handleCommentSave(query.id)} disabled={savingCommentId === query.id || query.sync_source === "synced"} className="h-7 px-3 text-[11px]">
                                {savingCommentId === query.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                                Add comment
                              </Button>

                              {query.last_comment_preview ? (
                                <div className="rounded-xl bg-secondary/30 px-3 py-2 text-[11px] text-foreground">
                                  <span className="font-medium">Last conversation:</span> {query.last_comment_preview}
                                </div>
                              ) : null}

                              <div className="space-y-2">
                                {comments.length === 0 ? (
                                  <p className="text-[11px] text-muted-foreground">No conversation comments yet.</p>
                                ) : (
                                  comments.map((comment) => (
                                    <div key={comment.id} className="rounded-xl border border-border/70 px-3 py-2">
                                      <p className="text-xs leading-5 text-foreground">{comment.comment_text}</p>
                                      <p className="mt-1 text-[10px] text-muted-foreground">{format(new Date(comment.created_at), "dd MMM yyyy, hh:mm a")}</p>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="space-y-2 rounded-xl border border-border/70 px-3 py-2.5">
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-xs font-medium text-foreground">Interest level</span>
                            <span className="text-[11px] text-muted-foreground">{clampedInterest}%</span>
                          </div>
                          <div className="relative">
                            <Progress value={clampedInterest} className="h-1.5" />
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={1}
                              value={clampedInterest}
                              onChange={(event) => setInterestDrafts((current) => ({ ...current, [query.id]: event.target.value }))}
                              onMouseUp={() => void handleInterestSave(query.id, clampedInterest)}
                              onTouchEnd={() => void handleInterestSave(query.id, clampedInterest)}
                              onKeyUp={(event) => {
                                if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(event.key)) {
                                  void handleInterestSave(query.id, Number((event.currentTarget as HTMLInputElement).value));
                                }
                              }}
                              disabled={savingInterestId === query.id || query.sync_source === "synced"}
                              aria-label={`Interest level for ${query.name}`}
                              className="absolute inset-0 h-1.5 w-full cursor-pointer appearance-none bg-transparent [&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:bg-transparent [&::-webkit-slider-thumb]:mt-[-5px] [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-background [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:shadow-sm [&::-moz-range-track]:h-1.5 [&::-moz-range-track]:bg-transparent [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-background [&::-moz-range-thumb]:bg-primary"
                            />
                          </div>
                          <p className="text-[10px] text-muted-foreground">Hold and drag the bar to set interest.</p>
                        </div>

                        <div className="grid gap-2 sm:grid-cols-2">
                          <Select value={query.lifecycle_state} disabled={isUpdating || query.sync_source === "synced"} onValueChange={(value) => void handleQueryUpdate(query.id, { lifecycle_state: value })}>
                            <SelectTrigger className="h-8 text-[11px]">
                              <div className="flex items-center gap-1.5"><CirclePause className="h-3.5 w-3.5" /><SelectValue placeholder="Lead state" /></div>
                            </SelectTrigger>
                            <SelectContent>
                              {lifecycleOptions.map((state) => (
                                <SelectItem key={state} value={state}>{state.charAt(0).toUpperCase() + state.slice(1)}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>

                          <Select value={query.lead_stage} disabled={isUpdating || query.sync_source === "synced"} onValueChange={(value) => void handleQueryUpdate(query.id, { lead_stage: value })}>
                            <SelectTrigger className="h-8 text-[11px]">
                              <div className="flex items-center gap-1.5"><Workflow className="h-3.5 w-3.5" /><SelectValue placeholder="Lead stage" /></div>
                            </SelectTrigger>
                            <SelectContent>
                              {leadStageOptions.map((stage) => (
                                <SelectItem key={stage} value={stage}>{formatLeadStageLabel(stage)}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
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

export default ContactQueriesPanel;
