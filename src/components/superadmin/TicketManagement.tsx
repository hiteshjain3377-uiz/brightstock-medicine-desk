import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GitBranch } from "lucide-react";
import { SoftwareBadge } from "@/components/superadmin/SoftwareBadge";
import { SoftwareFilter } from "@/components/superadmin/SoftwareFilter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { 
  Ticket, Send, MessageSquare, Clock, CheckCircle2, AlertCircle, 
  Loader2, Store, Filter, RefreshCw, AlertTriangle, ImageIcon, Paperclip, X
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { format, differenceInHours } from "date-fns";

interface TicketData {
  id: string;
  store_id: string;
  store_name: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  branch_id?: string | null;
  assigned_manager_access_id?: string | null;
  assigned_executive_id?: string | null;
  created_at: string;
  updated_at: string;
  image_url?: string | null;
  product_slug?: string;
  sync_source?: "local" | "synced";
}

interface LookupMaps {
  branches: Record<string, string>;
  managers: Record<string, string>;
  executives: Record<string, string>;
}

interface Reply {
  id: string;
  message: string;
  is_admin_reply: boolean;
  created_at: string;
  image_url?: string | null;
}

const TicketManagement = () => {
  const { toast } = useToast();
  const [tickets, setTickets] = useState<TicketData[]>([]);
  const [lookups, setLookups] = useState<LookupMaps>({ branches: {}, managers: {}, executives: {} });
  const [selectedTicket, setSelectedTicket] = useState<TicketData | null>(null);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [newReply, setNewReply] = useState("");
  const [replyImage, setReplyImage] = useState<File | null>(null);
  const [replyImagePreview, setReplyImagePreview] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingReplies, setIsLoadingReplies] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [overdueFilter, setOverdueFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [softwareFilter, setSoftwareFilter] = useState("all");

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

  const getHierarchyPath = (item: { branch_id?: string | null; assigned_manager_access_id?: string | null; assigned_executive_id?: string | null }) => {
    const parts: string[] = [];
    if (item.branch_id) parts.push(lookups.branches[item.branch_id] ?? "Unknown Branch");
    if (item.assigned_manager_access_id) parts.push(lookups.managers[item.assigned_manager_access_id] ?? "Unknown Manager");
    if (item.assigned_executive_id) parts.push(lookups.executives[item.assigned_executive_id] ?? "Unknown Executive");
    return parts;
  };

  const isTicketOverdue = (ticket: TicketData) => {
    if (ticket.status === "resolved" || ticket.status === "closed") return false;
    return differenceInHours(new Date(), new Date(ticket.created_at)) > 24;
  };

  useEffect(() => {
    fetchLookups();
    fetchTickets();
    
    const channel = supabase
      .channel('superadmin-tickets')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'support_tickets' },
        () => fetchTickets()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'synced_tickets' },
        () => fetchTickets()
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'ticket_replies' },
        (payload) => {
          if (selectedTicket && payload.new.ticket_id === selectedTicket.id) {
            fetchReplies(selectedTicket.id);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedTicket, toast]);

  const fetchTickets = async () => {
    setIsLoading(true);

    const [{ data: localData, error: localError }, { data: syncedData, error: syncedError }] = await Promise.all([
      supabase
        .from("support_tickets")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("synced_tickets" as any)
        .select("external_ticket_id, external_store_id, store_name, subject, description, priority, status, product_slug, created_at, updated_at, synced_at, branch_id, assigned_manager_access_id, assigned_executive_id")
        .order("synced_at", { ascending: false }),
    ]);

    if (!localError || !syncedError) {
      const localTickets: TicketData[] = (localData || []).map((ticket) => ({
        ...(ticket as TicketData),
        sync_source: "local",
      }));

      const syncedTickets: TicketData[] = ((syncedData as any[]) || []).map((ticket) => ({
        id: ticket.external_ticket_id,
        store_id: ticket.external_store_id || "",
        store_name: ticket.store_name || "Synced Store",
        subject: ticket.subject || "No subject",
        description: ticket.description || "",
        priority: ticket.priority || "medium",
        status: ticket.status || "open",
        branch_id: ticket.branch_id ?? null,
        assigned_manager_access_id: ticket.assigned_manager_access_id ?? null,
        assigned_executive_id: ticket.assigned_executive_id ?? null,
        created_at: ticket.updated_at || ticket.synced_at || ticket.created_at,
        updated_at: ticket.updated_at || ticket.synced_at || ticket.created_at,
        image_url: null,
        product_slug: ticket.product_slug,
        sync_source: "synced",
      }));

      const merged = [...localTickets, ...syncedTickets].sort(
        (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      );

      setTickets(merged);
    }

    setIsLoading(false);
  };

  const fetchReplies = async (ticketId: string) => {
    if (selectedTicket?.sync_source === "synced") {
      setReplies([]);
      setIsLoadingReplies(false);
      return;
    }

    setIsLoadingReplies(true);
    const { data, error } = await supabase
      .from("ticket_replies")
      .select("*")
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: true });

    if (!error && data) {
      setReplies(data);
    }
    setIsLoadingReplies(false);
  };

  const handleSendReply = async () => {
    if ((!newReply.trim() && !replyImage) || !selectedTicket) return;

    if (selectedTicket.sync_source === "synced") {
      toast({ title: "Read-only synced ticket", description: "Synced tickets can be viewed here but not replied to from this page.", variant: "destructive" });
      return;
    }

    let imageUrl: string | null = null;

    if (replyImage) {
      setUploadingImage(true);
      const fileExt = replyImage.name.split('.').pop();
      const fileName = `ticket-reply-${Date.now()}.${fileExt}`;
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("bills")
        .upload(fileName, replyImage);
      
      if (uploadError) {
        toast({ title: "Image upload failed", description: uploadError.message, variant: "destructive" });
        setUploadingImage(false);
        return;
      }

      const { data: urlData } = supabase.storage.from("bills").getPublicUrl(fileName);
      imageUrl = urlData.publicUrl;
      setUploadingImage(false);
    }

    const { error } = await supabase.from("ticket_replies").insert({
      ticket_id: selectedTicket.id,
      message: newReply || (imageUrl ? "📎 Image attached" : ""),
      is_admin_reply: true,
      image_url: imageUrl
    } as any);

    if (!error) {
      setNewReply("");
      setReplyImage(null);
      setReplyImagePreview(null);
      fetchReplies(selectedTicket.id);
      toast({
        title: "Reply sent",
        description: "Your reply has been sent to the store admin."
      });
    }
  };

  const handleReplyImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "File too large", description: "Max 5MB allowed", variant: "destructive" });
      return;
    }
    setReplyImage(file);
    setReplyImagePreview(URL.createObjectURL(file));
  };

  const removeReplyImage = () => {
    setReplyImage(null);
    if (replyImagePreview) URL.revokeObjectURL(replyImagePreview);
    setReplyImagePreview(null);
  };

  const handleUpdateStatus = async (ticketId: string, newStatus: string) => {
    const targetTicket = tickets.find((ticket) => ticket.id === ticketId);
    if (targetTicket?.sync_source === "synced") {
      toast({ title: "Read-only synced ticket", description: "Status for synced tickets must be changed in the source product.", variant: "destructive" });
      return;
    }

    const { error } = await supabase
      .from("support_tickets")
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq("id", ticketId);

    if (!error) {
      fetchTickets();
      if (selectedTicket?.id === ticketId) {
        setSelectedTicket({ ...selectedTicket, status: newStatus });
      }
      toast({
        title: "Status updated",
        description: `Ticket status changed to ${newStatus.replace("_", " ")}.`
      });
    }
  };

  const viewTicketDetails = (ticket: TicketData) => {
    setSelectedTicket(ticket);
    fetchReplies(ticket.id);
  };

  const filteredTickets = tickets.filter(ticket => {
    const matchesSoftware = softwareFilter === "all" || (ticket.product_slug ?? "") === softwareFilter;
    const matchesStatus = statusFilter === "all" || ticket.status === statusFilter;
    const matchesPriority = priorityFilter === "all" || ticket.priority === priorityFilter;
    const matchesOverdue = overdueFilter === "all" || (overdueFilter === "overdue" ? isTicketOverdue(ticket) : !isTicketOverdue(ticket));
    const matchesSearch = 
      ticket.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ticket.store_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ticket.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (ticket.product_slug ?? "").toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSoftware && matchesStatus && matchesPriority && matchesOverdue && matchesSearch;
  });

  const overdueTickets = tickets.filter(isTicketOverdue);

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { className: string, icon: React.ReactNode }> = {
      open: { className: "bg-blue-500/20 text-blue-600 border-blue-500/30", icon: <AlertCircle className="w-3 h-3" /> },
      in_progress: { className: "bg-yellow-500/20 text-yellow-600 border-yellow-500/30", icon: <Clock className="w-3 h-3" /> },
      resolved: { className: "bg-green-500/20 text-green-600 border-green-500/30", icon: <CheckCircle2 className="w-3 h-3" /> },
      closed: { className: "bg-muted text-muted-foreground", icon: <CheckCircle2 className="w-3 h-3" /> }
    };
    const config = statusConfig[status] || statusConfig.open;
    return (
      <Badge variant="outline" className={`flex items-center gap-1 ${config.className}`}>
        {config.icon}
        {status.replace("_", " ").charAt(0).toUpperCase() + status.replace("_", " ").slice(1)}
      </Badge>
    );
  };

  const getPriorityBadge = (priority: string) => {
    const colors: Record<string, string> = {
      low: "bg-green-500/20 text-green-600 border-green-500/30",
      medium: "bg-yellow-500/20 text-yellow-600 border-yellow-500/30",
      high: "bg-red-500/20 text-red-600 border-red-500/30"
    };
    return (
      <Badge variant="outline" className={colors[priority] || colors.medium}>
        {priority.charAt(0).toUpperCase() + priority.slice(1)}
      </Badge>
    );
  };

  const ticketStats = {
    total: tickets.length,
    open: tickets.filter(t => t.status === "open").length,
    inProgress: tickets.filter(t => t.status === "in_progress").length,
    resolved: tickets.filter(t => t.status === "resolved" || t.status === "closed").length
  };

  return (
    <div className="space-y-6">

      {/* Overdue Alert */}
      {overdueTickets.length > 0 && (
        <Alert variant="destructive" className="border-red-500/50 bg-red-500/10">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle className="font-semibold">⚠️ Overdue Tickets Alert</AlertTitle>
          <AlertDescription className="mt-1">
            <span className="font-medium">{overdueTickets.length} ticket{overdueTickets.length > 1 ? "s" : ""}</span> {overdueTickets.length > 1 ? "have" : "has"} been open for more than 24 hours without resolution.
            <div className="mt-2 flex flex-wrap gap-2">
              {overdueTickets.slice(0, 5).map((t) => (
                <Badge 
                  key={t.id} 
                  variant="outline" 
                  className="bg-red-500/20 text-red-700 border-red-500/30 cursor-pointer hover:bg-red-500/30"
                  onClick={() => viewTicketDetails(t)}
                >
                  {t.store_name}: {t.subject.slice(0, 30)}{t.subject.length > 30 ? "..." : ""} ({Math.floor(differenceInHours(new Date(), new Date(t.created_at)))}h)
                </Badge>
              ))}
              {overdueTickets.length > 5 && (
                <Badge variant="outline" className="bg-red-500/20 text-red-700 border-red-500/30">
                  +{overdueTickets.length - 5} more
                </Badge>
              )}
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Stats Cards */}
      <div className="space-y-2">
        <div className="inline-flex items-center rounded-full border border-border/70 bg-secondary/30 px-3 py-1 text-xs font-medium text-foreground">
          Ticket stats overview
        </div>
        <p className="text-xs text-muted-foreground">
          These cards show support ticket counts only for this tickets section.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total</p>
                <p className="text-2xl font-bold">{ticketStats.total}</p>
              </div>
              <Ticket className="w-8 h-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Open</p>
                <p className="text-2xl font-bold text-blue-600">{ticketStats.open}</p>
              </div>
              <AlertCircle className="w-8 h-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">In Progress</p>
                <p className="text-2xl font-bold text-yellow-600">{ticketStats.inProgress}</p>
              </div>
              <Clock className="w-8 h-8 text-yellow-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Resolved</p>
                <p className="text-2xl font-bold text-green-600">{ticketStats.resolved}</p>
              </div>
              <CheckCircle2 className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card className={overdueTickets.length > 0 ? "border-red-500/50 bg-red-500/5" : ""}>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Overdue</p>
                <p className={`text-2xl font-bold ${overdueTickets.length > 0 ? "text-red-600" : ""}`}>{overdueTickets.length}</p>
              </div>
              <AlertTriangle className={`w-8 h-8 ${overdueTickets.length > 0 ? "text-red-500" : "text-muted-foreground"}`} />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Tickets List */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">All Tickets</CardTitle>
            <div className="space-y-2 mt-2">
              <Input
                placeholder="Search tickets..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <div className="flex gap-2">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="flex-1">
                    <Filter className="w-3 h-3 mr-1" />
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="resolved">Resolved</SelectItem>
                    <SelectItem value="closed">Closed</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                  <SelectTrigger className="flex-1">
                    <SelectValue placeholder="Priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Priority</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Select value={overdueFilter} onValueChange={setOverdueFilter}>
                <SelectTrigger className="w-full">
                  <AlertTriangle className="w-3 h-3 mr-2" />
                  <SelectValue placeholder="Overdue" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All tickets</SelectItem>
                  <SelectItem value="overdue">Overdue only</SelectItem>
                  <SelectItem value="not_overdue">Not overdue</SelectItem>
                </SelectContent>
              </Select>
              <SoftwareFilter value={softwareFilter} onChange={setSoftwareFilter} className="w-full" />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[500px]">
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : filteredTickets.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Ticket className="w-10 h-10 mx-auto mb-2 opacity-50" />
                  <p>No tickets found</p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {filteredTickets.map((ticket) => {
                    const overdue = isTicketOverdue(ticket);
                    return (
                      <div
                        key={ticket.id}
                        className={`p-4 cursor-pointer transition-colors hover:bg-muted/50 ${
                          selectedTicket?.id === ticket.id ? "bg-muted" : ""
                        } ${overdue ? "border-l-4 border-l-red-500" : ""}`}
                        onClick={() => viewTicketDetails(ticket)}
                      >
                        <div className="flex items-start justify-between mb-1">
                          <h4 className="font-medium text-sm line-clamp-1">{ticket.subject}</h4>
                          {getPriorityBadge(ticket.priority)}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                          <Store className="w-3 h-3" />
                          {ticket.store_name}
                          {ticket.product_slug && <SoftwareBadge slug={ticket.product_slug} />}
                          {ticket.image_url && <ImageIcon className="w-3 h-3 text-primary" />}
                        </div>
                        {(() => {
                          const path = getHierarchyPath(ticket);
                          if (path.length > 0) return (
                            <div className="flex flex-wrap items-center gap-1 text-[10px] text-muted-foreground mb-2">
                              <GitBranch className="w-3 h-3 shrink-0" />
                              {path.map((name, i) => (
                                <span key={i} className="flex items-center gap-0.5">
                                  {i > 0 && <span>→</span>}
                                  <span>{name}</span>
                                </span>
                              ))}
                            </div>
                          );
                          return null;
                        })()}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getStatusBadge(ticket.status)}
                            {overdue && (
                              <Badge variant="outline" className="bg-red-500/20 text-red-600 border-red-500/30 text-[10px] px-1.5">
                                <AlertTriangle className="w-2.5 h-2.5 mr-0.5" />
                                {Math.floor(differenceInHours(new Date(), new Date(ticket.created_at)))}h
                              </Badge>
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(ticket.created_at), "MMM d")}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Ticket Details */}
        <Card className="lg:col-span-2">
          {selectedTicket ? (
            <>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg">{selectedTicket.subject}</CardTitle>
                    <CardDescription className="flex items-center gap-2 mt-1">
                      <Store className="w-4 h-4" />
                      {selectedTicket.store_name}
                      {selectedTicket.product_slug && <SoftwareBadge slug={selectedTicket.product_slug} />}
                      <span>•</span>
                      {format(new Date(selectedTicket.created_at), "PPp")}
                    </CardDescription>
                    {(() => {
                      const path = getHierarchyPath(selectedTicket);
                      if (path.length === 0) return <p className="text-[11px] text-muted-foreground italic flex items-center gap-1 mt-1"><GitBranch className="h-3 w-3" /> Unassigned</p>;
                      return (
                        <div className="flex flex-wrap items-center gap-1 text-[11px] mt-1">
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
                  <div className="flex items-center gap-2">
                    {isTicketOverdue(selectedTicket) && (
                      <Badge variant="outline" className="bg-red-500/20 text-red-600 border-red-500/30">
                        <AlertTriangle className="w-3 h-3 mr-1" />
                        Overdue ({Math.floor(differenceInHours(new Date(), new Date(selectedTicket.created_at)))}h)
                      </Badge>
                    )}
                    {getPriorityBadge(selectedTicket.priority)}
                    <Select
                      value={selectedTicket.status}
                      disabled={selectedTicket.sync_source === "synced"}
                      onValueChange={(v) => handleUpdateStatus(selectedTicket.id, v)}
                    >
                      <SelectTrigger className="w-36">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="open">Open</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="resolved">Resolved</SelectItem>
                        <SelectItem value="closed">Closed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {isTicketOverdue(selectedTicket) && (
                  <Alert variant="destructive" className="border-red-500/50 bg-red-500/10">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Overdue Ticket</AlertTitle>
                    <AlertDescription>
                      This ticket has been open for {Math.floor(differenceInHours(new Date(), new Date(selectedTicket.created_at)))} hours without resolution. Please prioritize this ticket.
                    </AlertDescription>
                  </Alert>
                )}

                <div className="bg-muted/30 rounded-lg p-4">
                  <h4 className="font-medium text-sm mb-2">Description</h4>
                  <p className="text-sm text-muted-foreground">{selectedTicket.description}</p>
                  
                  {selectedTicket.image_url && (
                    <div className="mt-3">
                      <h4 className="font-medium text-sm mb-2">Attachment</h4>
                      <a href={selectedTicket.image_url} target="_blank" rel="noopener noreferrer">
                        <img 
                          src={selectedTicket.image_url} 
                          alt="Ticket attachment" 
                          className="max-w-[400px] max-h-[250px] rounded-lg border border-border object-cover hover:opacity-90 transition-opacity"
                        />
                      </a>
                    </div>
                  )}
                </div>

                <div className="border border-border rounded-lg">
                  <div className="p-3 border-b border-border bg-muted/30">
                    <h4 className="font-medium flex items-center gap-2">
                      <MessageSquare className="w-4 h-4" />
                      Conversation
                    </h4>
                  </div>
                  
                  <ScrollArea className="h-[250px] p-3">
                    {isLoadingReplies ? (
                      <div className="flex justify-center py-4">
                        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                      </div>
                    ) : replies.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-4">
                        No replies yet. Send the first reply below.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {replies.map((reply) => (
                          <div
                            key={reply.id}
                            className={`p-3 rounded-lg text-sm ${
                              reply.is_admin_reply
                                ? "bg-primary/10 border border-primary/20 ml-8 mr-0"
                                : "bg-muted ml-0 mr-8"
                            }`}
                          >
                            <div className="flex justify-between items-start mb-1">
                              <span className="font-medium text-xs">
                                {reply.is_admin_reply ? "You (Support)" : "Store Admin"}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {format(new Date(reply.created_at), "p")}
                              </span>
                            </div>
                            <p>{reply.message}</p>
                            {(reply as any).image_url && (
                              <a href={(reply as any).image_url} target="_blank" rel="noopener noreferrer" className="mt-2 block">
                                <img src={(reply as any).image_url} alt="Attachment" className="max-w-[200px] max-h-[150px] rounded-md border border-border object-cover" />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>

                  <div className="p-3 border-t border-border space-y-2">
                      {selectedTicket.sync_source === "synced" && (
                        <p className="text-xs text-muted-foreground">This ticket is synced from another product and is read-only here.</p>
                      )}
                    {replyImagePreview && (
                      <div className="relative inline-block">
                        <img src={replyImagePreview} alt="Preview" className="h-16 w-16 object-cover rounded-md border border-border" />
                        <button onClick={removeReplyImage} className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center">
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                    <div className="flex gap-2">
                      <Input
                        placeholder={selectedTicket.sync_source === "synced" ? "Replies are disabled for synced tickets" : "Type your reply..."}
                        value={newReply}
                        onChange={(e) => setNewReply(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && !uploadingImage && handleSendReply()}
                        disabled={selectedTicket.sync_source === "synced"}
                      />
                      <input type="file" id="reply-image-upload" accept="image/*" className="hidden" onChange={handleReplyImageSelect} />
                      <Button variant="outline" size="icon" disabled={selectedTicket.sync_source === "synced"} onClick={() => document.getElementById('reply-image-upload')?.click()} title="Attach image">
                        <Paperclip className="w-4 h-4" />
                      </Button>
                      <Button onClick={handleSendReply} disabled={uploadingImage || selectedTicket.sync_source === "synced"}>
                        {uploadingImage ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                        Send
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-[500px] text-muted-foreground">
              <Ticket className="w-12 h-12 mb-3 opacity-50" />
              <p>Select a ticket to view details</p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

export default TicketManagement;
