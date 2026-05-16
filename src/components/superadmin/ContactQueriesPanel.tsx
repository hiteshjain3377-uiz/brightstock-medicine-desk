import { useEffect, useMemo, useState } from "react";
import { endOfDay, format, isWithinInterval, startOfDay } from "date-fns";
import { AlertTriangle, CheckCheck, ChevronDown, CirclePause, Clock3, Loader2, Mail, MapPin, MessageSquare, Phone, Search, Send, Workflow } from "lucide-react";
import { maskPhoneNumber } from "@/lib/phone-mask";
import { supabase } from "@/lib/supabase";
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
  const [commentsByQuery, setCommentsByQuery] = useState<Record<string, LeadComment[]>>({});
  const [search, setSearch] = useState("");
  const [lifecycleFilter, setLifecycleFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");
  const [overdueFilter, setOverdueFilter] = useState("all");
  const [dateRange, setDateRange] = useState<DateRange>({ from: undefined, to: undefined });
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [savingInterestId, setSavingInterestId] = useState<string | null>(null);
  const [savingCommentId, setSavingCommentId] = useState<string | null>(null);
  const [interestDrafts, setInterestDrafts] = useState<Record<string, string>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [openCommentPanels, setOpenCommentPanels] = useState<Record<string, boolean>>({});

  useEffect(() => {
    void fetchQueries();

    const queryChannel = supabase
      .channel("superadmin-queries")
      .on("postgres_changes", { event: "*", schema: "public", table: "menufy_contact_queries" }, () => {
        void fetchQueries();
      })
      .subscribe();

    const commentsChannel = supabase
      .channel("superadmin-query-comments")
      .on("postgres_changes", { event: "*", schema: "public", table: "menufy_contact_query_comments" }, () => {
        void fetchComments();
        void fetchQueries();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(queryChannel);
      supabase.removeChannel(commentsChannel);
    };
  }, []);

  const fetchQueries = async () => {
    setLoading(true);
    const { data: localData, error } = await supabase
      .from("menufy_contact_queries")
      .select("id, name, email, phone_number, city, business_name, message, status, lifecycle_state, lead_stage, first_contacted_at, created_at, interest_percentage, last_comment_preview")
      .order("created_at", { ascending: false });

    setLoading(false);

    if (error) {
      toast({ title: "Failed to load queries", description: error.message, variant: "destructive" });
      return;
    }

    const rows: ContactQuery[] = (localData as ContactQuery[] | null) ?? [];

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
      .from("menufy_contact_query_comments" as never)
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
    setUpdatingId(queryId);
    const { data, error } = await supabase
      .from("menufy_contact_queries")
      .update(patch)
      .eq("id", queryId)
      .select("id, name, email, phone_number, city, business_name, message, status, lifecycle_state, lead_stage, first_contacted_at, created_at, interest_percentage, last_comment_preview")
      .single();

    setUpdatingId(null);

    if (error) {
      toast({ title: "Failed to update lead", description: error.message, variant: "destructive" });
      return;
    }

    setQueries((current) => current.map((item) => (item.id === queryId ? (data as ContactQuery) : item)));
  };

  const handleInterestSave = async (queryId: string, nextValue?: number) => {
    const rawValue = nextValue ?? Number(interestDrafts[queryId] ?? "0");
    const parsed = Math.max(0, Math.min(100, Math.round(rawValue)));

    setInterestDrafts((current) => ({ ...current, [queryId]: String(parsed) }));
    setSavingInterestId(queryId);
    const { data, error } = await supabase
      .from("menufy_contact_queries")
      .update({ interest_percentage: parsed } as never)
      .eq("id", queryId)
      .select("id, name, email, phone_number, city, business_name, message, status, lifecycle_state, lead_stage, first_contacted_at, created_at, interest_percentage, last_comment_preview")
      .single();
    setSavingInterestId(null);

    if (error) {
      toast({ title: "Failed to save interest", description: error.message, variant: "destructive" });
      return;
    }

    setQueries((current) => current.map((item) => (item.id === queryId ? (data as ContactQuery) : item)));
  };

  const handleCommentSave = async (queryId: string) => {
    const commentText = commentDrafts[queryId]?.trim();

    if (!commentText) {
      toast({ title: "Comment required", description: "Write the last conversation note before saving.", variant: "destructive" });
      return;
    }

    setSavingCommentId(queryId);
    const { data, error } = await supabase
      .from("menufy_contact_query_comments" as never)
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

      return matchesLifecycle && matchesStage && matchesOverdue && matchesDate && matchesSearch;
    });
  }, [queries, search, lifecycleFilter, stageFilter, overdueFilter, dateRange]);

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
            <div className="grid w-full gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <div className="relative min-w-0 sm:col-span-2 xl:col-span-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search query, name or ID" className="h-10 w-full rounded-xl pl-9 text-sm" />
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
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Card className="border-border/70 bg-card"><CardContent className="p-4 text-center"><p className="text-2xl font-bold text-foreground">{stats.total}</p><p className="text-[11px] text-muted-foreground">Total Leads</p></CardContent></Card>
          <Card className="border-border/70 bg-card"><CardContent className="p-4 text-center"><p className="text-2xl font-bold text-blue-500">{stats.active}</p><p className="text-[11px] text-muted-foreground">Active</p></CardContent></Card>
          <Card className="border-border/70 bg-card"><CardContent className="p-4 text-center"><p className="text-2xl font-bold text-amber-500">{stats.hold}</p><p className="text-[11px] text-muted-foreground">On Hold</p></CardContent></Card>
          <Card className="border-border/70 bg-card"><CardContent className="p-4 text-center"><p className="text-2xl font-bold text-green-500">{stats.converted}</p><p className="text-[11px] text-muted-foreground">Converted</p></CardContent></Card>
          <Card className="border-border/70 bg-card"><CardContent className="p-4 text-center"><p className="text-2xl font-bold text-red-500">{stats.inactive}</p><p className="text-[11px] text-muted-foreground">Inactive</p></CardContent></Card>
          <Card className="border-border/70 bg-card"><CardContent className="p-4 text-center"><p className="text-2xl font-bold text-orange-500">{stats.overdue}</p><p className="text-[11px] text-muted-foreground">Overdue</p></CardContent></Card>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : filteredQueries.length === 0 ? (
        <Card className="border-border/70 bg-card">
          <CardContent className="p-8 text-center">
            <MessageSquare className="mx-auto mb-3 h-10 w-10 text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground">No queries found</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredQueries.map((item) => {
            const overdue = isQueryOverdue(item);
            const freshWarning = isFreshLeadWarning(item);
            const comments = commentsByQuery[item.id] ?? [];
            const commentOpen = openCommentPanels[item.id] ?? false;
            const interestValue = Number(interestDrafts[item.id] ?? item.interest_percentage ?? 15);

            return (
              <Card
                key={item.id}
                className={`border-border/70 bg-card transition-colors hover:border-primary/30 ${overdue ? "border-l-4 border-l-orange-500" : ""}`}
              >
                <CardContent className="p-4 sm:p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex-1 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-foreground">{item.name}</h3>
                        <Badge variant={lifecycleTone[item.lifecycle_state] ?? "outline"} className="text-[10px]">
                          {item.lifecycle_state === "active" ? "Active" : item.lifecycle_state === "hold" ? "Hold" : "Inactive"}
                        </Badge>
                        <Badge variant="outline" className="text-[10px]">{formatLeadStageLabel(item.lead_stage)}</Badge>
                        {overdue && (
                          <Badge variant="destructive" className="gap-1 text-[10px]">
                            <AlertTriangle className="h-3 w-3" /> Overdue
                          </Badge>
                        )}
                        {freshWarning && !overdue && (
                          <Badge variant="secondary" className="gap-1 text-[10px]">
                            <Clock3 className="h-3 w-3" /> Aging
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><Mail className="h-3 w-3" /> {item.email}</span>
                        <span className="flex items-center gap-1"><Phone className="h-3 w-3" /> {maskPhoneNumber(item.phone_number)}</span>
                        <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {item.city}</span>
                        <span className="font-medium text-foreground/70">{item.business_name}</span>
                      </div>

                      {item.message && (
                        <p className="text-xs text-muted-foreground italic line-clamp-2">&quot;{item.message}&quot;</p>
                      )}

                      {item.last_comment_preview && (
                        <div className="flex items-start gap-1.5 rounded-lg bg-muted/40 px-3 py-2">
                          <MessageSquare className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
                          <p className="text-xs text-muted-foreground line-clamp-2">{item.last_comment_preview}</p>
                        </div>
                      )}

                      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                        <span>{format(new Date(item.created_at), "dd MMM yyyy, hh:mm a")}</span>
                        <span className="text-muted-foreground/40">•</span>
                        <span className="font-mono text-muted-foreground/60">{item.id.slice(0, 8)}</span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 sm:items-end sm:min-w-[180px]">
                      {/* Interest slider */}
                      <div className="w-full space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-muted-foreground">Interest</span>
                          <div className="flex items-center gap-1">
                            {savingInterestId === item.id && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
                            <span className="text-xs font-semibold text-foreground">{interestValue}%</span>
                          </div>
                        </div>
                        <Progress value={interestValue} className="h-1.5" />
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={interestValue}
                          onChange={(event) => setInterestDrafts((cur) => ({ ...cur, [item.id]: event.target.value }))}
                          onMouseUp={() => handleInterestSave(item.id)}
                          onTouchEnd={() => handleInterestSave(item.id)}
                          className="w-full h-1 accent-primary cursor-pointer"
                        />
                      </div>

                      {/* Stage selector */}
                      <Select
                        value={item.lead_stage}
                        onValueChange={(value) => handleQueryUpdate(item.id, { lead_stage: value })}
                        disabled={updatingId === item.id}
                      >
                        <SelectTrigger className="h-8 w-full rounded-lg text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {leadStageOptions.map((stage) => (
                            <SelectItem key={stage} value={stage} className="text-xs">{formatLeadStageLabel(stage)}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      {/* Lifecycle selector */}
                      <Select
                        value={item.lifecycle_state}
                        onValueChange={(value) => handleQueryUpdate(item.id, { lifecycle_state: value })}
                        disabled={updatingId === item.id}
                      >
                        <SelectTrigger className="h-8 w-full rounded-lg text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {lifecycleOptions.map((state) => (
                            <SelectItem key={state} value={state} className="text-xs capitalize">{state}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      {/* Comment toggle */}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 gap-1 text-[11px]"
                        onClick={() => setOpenCommentPanels((cur) => ({ ...cur, [item.id]: !commentOpen }))}
                      >
                        <ChevronDown className={`h-3 w-3 transition-transform ${commentOpen ? "rotate-180" : ""}`} />
                        Notes ({comments.length})
                      </Button>
                    </div>
                  </div>

                  {/* Comment panel */}
                  {commentOpen && (
                    <div className="mt-4 space-y-3 border-t border-border/50 pt-4">
                      <div className="flex gap-2">
                        <Textarea
                          placeholder="Add a conversation note..."
                          value={commentDrafts[item.id] ?? ""}
                          onChange={(event) => setCommentDrafts((cur) => ({ ...cur, [item.id]: event.target.value }))}
                          rows={2}
                          className="flex-1 text-sm resize-none"
                        />
                        <Button
                          size="sm"
                          className="h-auto px-3"
                          disabled={savingCommentId === item.id || !commentDrafts[item.id]?.trim()}
                          onClick={() => handleCommentSave(item.id)}
                        >
                          {savingCommentId === item.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        </Button>
                      </div>
                      {comments.length > 0 && (
                        <div className="space-y-2 max-h-40 overflow-y-auto">
                          {comments.map((comment) => (
                            <div key={comment.id} className="flex items-start gap-2 rounded-lg bg-muted/30 px-3 py-2">
                              <MessageSquare className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
                              <div className="flex-1 min-w-0">
                                <p className="text-xs text-foreground">{comment.comment_text}</p>
                                <p className="text-[10px] text-muted-foreground mt-0.5">{format(new Date(comment.created_at), "dd MMM, hh:mm a")}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ContactQueriesPanel;
