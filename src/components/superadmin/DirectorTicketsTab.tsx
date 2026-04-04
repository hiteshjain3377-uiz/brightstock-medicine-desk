import { useEffect, useMemo, useState } from "react";
import { format, differenceInHours } from "date-fns";
import { AlertCircle, AlertTriangle, CheckCircle2, Clock, Download, Loader2, Percent, RefreshCw, Search, Store, Ticket, Users } from "lucide-react";
import { SoftwareBadge } from "@/components/superadmin/SoftwareBadge";
import { SoftwareFilter } from "@/components/superadmin/SoftwareFilter";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { exportSheetsToExcel } from "@/lib/excel";

interface DirectorTicket {
  id: string;
  store_id: string;
  store_name: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  branch_id: string | null;
  assigned_manager_access_id: string | null;
  assigned_executive_id: string | null;
  created_at: string;
  updated_at: string;
  product_slug?: string;
}

interface LookupMaps {
  branches: Record<string, string>;
  managers: Record<string, string>;
  executives: Record<string, string>;
}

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

const DirectorTicketsTab = () => {
  const [tickets, setTickets] = useState<DirectorTicket[]>([]);
  const [lookups, setLookups] = useState<LookupMaps>({ branches: {}, managers: {}, executives: {} });
  const [selectedTicket, setSelectedTicket] = useState<DirectorTicket | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [overdueFilter, setOverdueFilter] = useState("all");
  const [softwareFilter, setSoftwareFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const getTicketDisplayId = (ticket: DirectorTicket) => `TKT-${ticket.id.slice(0, 8).toUpperCase()}`;

  const isOverdue = (ticket: DirectorTicket) => {
    if (ticket.status === "resolved" || ticket.status === "closed") return false;
    return differenceInHours(new Date(), new Date(ticket.created_at)) > 24;
  };

  useEffect(() => {
    void fetchLookups();
    void fetchTickets();

    const channel = supabase
      .channel("director-readonly-tickets")
      .on("postgres_changes", { event: "*", schema: "public", table: "support_tickets" }, () => {
        void fetchTickets();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "synced_tickets" }, () => {
        void fetchTickets();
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

  const fetchTickets = async () => {
    setLoading(true);

    const [{ data: localData }, { data: syncedData }] = await Promise.all([
      supabase
        .from("support_tickets")
        .select("id, store_id, store_name, subject, description, priority, status, branch_id, assigned_manager_access_id, assigned_executive_id, created_at, updated_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("synced_tickets")
        .select("id, external_store_id, store_name, subject, description, priority, status, product_slug, branch_id, assigned_manager_access_id, assigned_executive_id, created_at, updated_at, synced_at")
        .order("created_at", { ascending: false }),
    ]);

    const localTickets: DirectorTicket[] = (localData ?? []).map((t: any) => ({ ...t, store_id: t.store_id ?? "", branch_id: t.branch_id ?? null, assigned_manager_access_id: t.assigned_manager_access_id ?? null, assigned_executive_id: t.assigned_executive_id ?? null }));

    const localIds = new Set(localTickets.map((t) => t.id));
    const syncedTickets: DirectorTicket[] = (syncedData ?? [])
      .filter((s: any) => !localIds.has(s.id))
      .map((s: any) => ({
        id: s.id,
        store_id: s.external_store_id ?? "",
        store_name: s.store_name ?? "Unknown",
        subject: s.subject ?? "",
        description: s.description ?? "",
        priority: s.priority ?? "medium",
        status: s.status ?? "open",
        branch_id: s.branch_id ?? null,
        assigned_manager_access_id: s.assigned_manager_access_id ?? null,
        assigned_executive_id: s.assigned_executive_id ?? null,
        created_at: s.created_at ?? s.synced_at ?? new Date().toISOString(),
        updated_at: s.updated_at ?? s.synced_at ?? s.created_at ?? new Date().toISOString(),
        product_slug: s.product_slug ?? "",
      }));

    const nextTickets = [...localTickets, ...syncedTickets].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
    setTickets(nextTickets);
    setSelectedTicket((current) => nextTickets.find((ticket) => ticket.id === current?.id) ?? nextTickets[0] ?? null);
    setLoading(false);
  };

  const getHierarchyPath = (item: { branch_id: string | null; assigned_manager_access_id: string | null; assigned_executive_id: string | null }) => {
    const parts: string[] = [];
    if (item.branch_id) parts.push(lookups.branches[item.branch_id] ?? "Unknown Branch");
    if (item.assigned_manager_access_id) parts.push(lookups.managers[item.assigned_manager_access_id] ?? "Unknown Manager");
    if (item.assigned_executive_id) parts.push(lookups.executives[item.assigned_executive_id] ?? "Unknown Executive");
    return parts;
  };

  const filteredTickets = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return tickets.filter((ticket) => {
      const matchesSoftware = softwareFilter === "all" || (ticket.product_slug ?? "") === softwareFilter;
      const matchesStatus = statusFilter === "all" || ticket.status === statusFilter;
      const matchesPriority = priorityFilter === "all" || ticket.priority === priorityFilter;
      const matchesOverdue = overdueFilter === "all" || (overdueFilter === "overdue" ? isOverdue(ticket) : !isOverdue(ticket));
      const ticketDisplayId = getTicketDisplayId(ticket).toLowerCase();
      const matchesSearch =
        !query ||
        ticket.id.toLowerCase().includes(query) ||
        ticketDisplayId.includes(query) ||
        ticket.subject.toLowerCase().includes(query) ||
        ticket.store_name.toLowerCase().includes(query) ||
        ticket.description.toLowerCase().includes(query);

      return matchesSoftware && matchesStatus && matchesPriority && matchesOverdue && matchesSearch;
    });
  }, [tickets, searchQuery, softwareFilter, statusFilter, priorityFilter, overdueFilter]);

  const stats = useMemo(
    () => ({
      total: filteredTickets.length,
      open: filteredTickets.filter((ticket) => ticket.status === "open").length,
      inProgress: filteredTickets.filter((ticket) => ticket.status === "in_progress").length,
      resolved: filteredTickets.filter((ticket) => ticket.status === "resolved" || ticket.status === "closed").length,
      overdue: filteredTickets.filter(isOverdue).length,
    }),
    [filteredTickets],
  );

  const handleExportExcel = () => {
    exportSheetsToExcel(
      [
        {
          name: "Filtered Tickets",
          data: filteredTickets.map((ticket) => ({
            ID: ticket.id,
            "Ticket ID": getTicketDisplayId(ticket),
            "Assigned Branch ID": ticket.branch_id ?? "Unassigned",
            Store: ticket.store_name,
            Subject: ticket.subject,
            Description: ticket.description,
            Priority: ticket.priority,
            Status: ticket.status,
            Overdue: isOverdue(ticket) ? "Yes" : "No",
            Created: format(new Date(ticket.created_at), "dd MMM yyyy, hh:mm a"),
            Updated: format(new Date(ticket.updated_at), "dd MMM yyyy, hh:mm a"),
          })),
          cols: [
            { wch: 38 },
            { wch: 18 },
            { wch: 24 },
            { wch: 28 },
            { wch: 42 },
            { wch: 14 },
            { wch: 16 },
            { wch: 12 },
            { wch: 22 },
            { wch: 22 },
          ],
        },
      ],
      `director_tickets_${format(new Date(), "ddMMyyyy_HHmm")}.xlsx`,
    );
  };

  const getStatusBadge = (status: string) => (
    <Badge variant="outline" className="capitalize">
      {status.replace("_", " ")}
    </Badge>
  );

  const getPriorityBadge = (priority: string) => (
    <Badge variant="secondary" className="capitalize">
      {priority}
    </Badge>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground sm:text-3xl">Support Tickets</h2>
          <p className="mt-1 text-sm text-muted-foreground">Read-only visibility into all support tickets across every branch.</p>
        </div>

        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" className="gap-2" onClick={() => void fetchTickets()}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
          <Button type="button" className="gap-2" onClick={handleExportExcel}>
            <Download className="h-4 w-4" />
            Export Excel
          </Button>
        </div>
      </div>

      <div className="space-y-1.5">
        <Badge variant="outline" className="text-[10px]">Ticket stats overview</Badge>
      </div>
      <div className="mb-3 grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Assigned" value={stats.total} icon={Users} />
        <KpiCard label="Resolved" value={stats.resolved} icon={CheckCircle2} />
        <KpiCard label="Delayed" value={stats.overdue} icon={AlertTriangle} accent={stats.overdue > 0 ? "text-destructive" : undefined} />
        <KpiCard label="Delayed %" value={`${stats.total > 0 ? Math.round((stats.overdue / stats.total) * 100) : 0}%`} icon={Percent} accent={stats.total > 0 && Math.round((stats.overdue / stats.total) * 100) > 20 ? "text-destructive" : undefined} />
        <KpiCard label="Open" value={stats.open} icon={AlertCircle} />
        <KpiCard label="In Progress" value={stats.inProgress} icon={Clock} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Card className="overflow-hidden rounded-[28px] border-border/70 shadow-card">
          <CardHeader className="space-y-4 border-b border-border/60 bg-secondary/20">
            <div>
              <CardTitle>All Tickets</CardTitle>
              <CardDescription>Visible only — replying is disabled here.</CardDescription>
            </div>
            <div className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search by subject, store, description, or ticket ID" className="pl-9" />
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="Filter status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All status</SelectItem>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="resolved">Resolved</SelectItem>
                    <SelectItem value="closed">Closed</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="Filter priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All priority</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <Select value={overdueFilter} onValueChange={setOverdueFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="Overdue" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All tickets</SelectItem>
                    <SelectItem value="overdue">Overdue only</SelectItem>
                    <SelectItem value="not_overdue">Not overdue</SelectItem>
                  </SelectContent>
                </Select>
                <SoftwareFilter value={softwareFilter} onChange={setSoftwareFilter} />
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            <ScrollArea className="h-[520px]">
              {loading ? (
                <div className="flex items-center justify-center gap-2 px-4 py-12 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading tickets...
                </div>
              ) : filteredTickets.length === 0 ? (
                <div className="px-4 py-12 text-center text-sm text-muted-foreground">No tickets found.</div>
              ) : (
                <div className="space-y-2 p-3">
                  {filteredTickets.map((ticket) => (
                    <button
                      key={ticket.id}
                      type="button"
                      onClick={() => setSelectedTicket(ticket)}
                      className={`w-full rounded-2xl border p-4 text-left transition-colors ${selectedTicket?.id === ticket.id ? "border-primary/40 bg-secondary/20" : "border-border/70 bg-card hover:bg-secondary/10"}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">{ticket.subject}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <Badge variant="outline" className="font-medium tracking-[0.12em]">
                              {getTicketDisplayId(ticket)}
                            </Badge>
                            <span className="flex min-w-0 items-center gap-2">
                              <Store className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{ticket.store_name}</span>
                            </span>
                            {ticket.product_slug ? <SoftwareBadge slug={ticket.product_slug} /> : null}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                            {(() => {
                              const path = getHierarchyPath(ticket);
                              if (path.length === 0) return <span className="italic text-muted-foreground">Unassigned</span>;
                              return path.map((name, i) => (
                                <span key={i} className="flex items-center gap-0.5">
                                  {i > 0 && <span className="text-muted-foreground">→</span>}
                                  <Badge variant="outline" className="text-[9px] py-0 px-1">{name}</Badge>
                                </span>
                              ));
                            })()}
                          </div>
                        </div>
                        {getStatusBadge(ticket.status)}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        <Card className="rounded-[28px] border-border/70 shadow-card">
          {selectedTicket ? (
            <>
              <CardHeader className="border-b border-border/60">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle className="text-xl">{selectedTicket.subject}</CardTitle>
                    <CardDescription className="mt-1 space-y-1">
                      <span className="block font-medium text-foreground/90">{getTicketDisplayId(selectedTicket)}</span>
                      <span>
                        {selectedTicket.store_name} • {format(new Date(selectedTicket.created_at), "dd MMM yyyy, hh:mm a")}
                      </span>
                    </CardDescription>
                   </div>
                   <div className="flex flex-wrap items-center gap-2">
                      {selectedTicket.product_slug ? <SoftwareBadge slug={selectedTicket.product_slug} /> : null}
                     {getPriorityBadge(selectedTicket.priority)}
                     {getStatusBadge(selectedTicket.status)}
                   </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6 p-6">
                <div className="rounded-2xl border border-border/70 bg-secondary/20 p-4">
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Description</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-foreground">{selectedTicket.description}</p>
                </div>
                <div className="rounded-2xl border border-border/70 bg-secondary/10 p-4">
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Assigned Hierarchy</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {(() => {
                      const path = getHierarchyPath(selectedTicket);
                      if (path.length === 0) return <span className="text-sm italic text-muted-foreground">Unassigned</span>;
                      return path.map((name, i) => (
                        <span key={i} className="flex items-center gap-1">
                          {i > 0 && <span className="text-muted-foreground font-bold">→</span>}
                          <Badge variant="outline" className="text-xs">{name}</Badge>
                        </span>
                      ));
                    })()}
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="rounded-2xl border border-border/70 p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Created</p>
                    <p className="mt-2 text-sm font-medium text-foreground">{format(new Date(selectedTicket.created_at), "dd MMM yyyy, hh:mm a")}</p>
                  </div>
                  <div className="rounded-2xl border border-border/70 p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Last Updated</p>
                    <p className="mt-2 text-sm font-medium text-foreground">{format(new Date(selectedTicket.updated_at), "dd MMM yyyy, hh:mm a")}</p>
                  </div>
                  <div className="rounded-2xl border border-border/70 p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">SLA Status</p>
                    <p className="mt-2 text-sm font-medium text-foreground">{isOverdue(selectedTicket) ? "Overdue" : "On track"}</p>
                  </div>
                </div>
              </CardContent>
            </>
          ) : (
            <CardContent className="flex min-h-[520px] items-center justify-center p-6 text-center text-muted-foreground">
              Select a ticket to view details.
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  );
};

export default DirectorTicketsTab;
