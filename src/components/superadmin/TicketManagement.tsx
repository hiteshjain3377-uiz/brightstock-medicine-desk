import { useWebpSelection } from "@/hooks/useWebpSelection";
import { prepareUploadedImage, IMAGE_LIMITS } from "@/lib/image-webp";
import { blockAppRefresh } from "@/lib/app-update";
import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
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
import { supabase } from "@/lib/supabase";
import { format, differenceInHours } from "date-fns";

interface TicketData {
  id: string;
  store_id: string;
  store_name: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  created_at: string;
  updated_at: string;
  image_url?: string | null;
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
  const [selectedTicket, setSelectedTicket] = useState<TicketData | null>(null);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [newReply, setNewReply] = useState("");
  const attachment = useWebpSelection(message => toast({ title: "Image conversion failed", description: message, variant: "destructive" }));
  const { file: replyImage, preview: replyImagePreview } = attachment;
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingReplies, setIsLoadingReplies] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [overdueFilter, setOverdueFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const isTicketOverdue = (ticket: TicketData) => {
    if (ticket.status === "resolved" || ticket.status === "closed") return false;
    return differenceInHours(new Date(), new Date(ticket.created_at)) > 24;
  };

  useEffect(() => {
    fetchTickets();
    
    const channel = supabase
      .channel('headadmin-tickets')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'salezy_support_tickets' }, () => fetchTickets())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'salezy_ticket_replies' }, (payload) => {
        if (selectedTicket && payload.new.ticket_id === selectedTicket.id) {
          fetchReplies(selectedTicket.id);
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedTicket, toast]);

  const fetchTickets = async () => {
    setIsLoading(true);

    const { data: localData, error: localError } = await supabase
      .from("salezy_support_tickets" as any)
      .select("*")
      .order("created_at", { ascending: false });

    if (!localError) {
      const localTickets: TicketData[] = ((localData as any[]) || []).map((ticket) => ({
        ...(ticket as TicketData),
      }));
      setTickets(localTickets);
    }

    setIsLoading(false);
  };

  const fetchReplies = async (ticketId: string) => {
    setIsLoadingReplies(true);
    const { data, error } = await supabase
      .from("salezy_ticket_replies" as any)
      .select("*")
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: true });

    if (!error && data) {
      setReplies(data as unknown as Reply[]);
    }
    setIsLoadingReplies(false);
  };

  const handleSendReply = async () => {
    if (uploadingImage || attachment.busy || (!newReply.trim() && !replyImage) || !selectedTicket) return;
    setUploadingImage(true);
    const unblock = blockAppRefresh();
    try {
      let imageUrl: string | null = null;
      if (replyImage) {
        const converted = await prepareUploadedImage(replyImage, { maxSourceBytes: IMAGE_LIMITS.ticket, maxOutputBytes: IMAGE_LIMITS.ticket });
        const fileName = `ticket-reply-${Date.now()}-${crypto.randomUUID()}.webp`;
        const { error } = await supabase.storage.from("salezy-bills").upload(fileName, converted, { contentType: converted.type });
        if (error) throw error;
        imageUrl = supabase.storage.from("salezy-bills").getPublicUrl(fileName).data.publicUrl;
      }
      const { error } = await supabase.from("salezy_ticket_replies" as any).insert({
        ticket_id: selectedTicket.id, message: newReply.trim() || (imageUrl ? "Image attached" : ""),
        is_admin_reply: true, image_url: imageUrl,
      } as any);
      if (error) throw error;
      setNewReply(""); attachment.clear(); await fetchReplies(selectedTicket.id);
    } catch (error) {
      toast({ title: "Reply not sent", description: error instanceof Error ? error.message : "Please try again.", variant: "destructive" });
    } finally { unblock(); setUploadingImage(false); }
  };

  const handleStatusChange = async (ticketId: string, newStatus: string) => {
    const { error } = await supabase
      .from("salezy_support_tickets" as any)
      .update({ status: newStatus } as any)
      .eq("id", ticketId);

    if (error) {
      toast({ title: "Failed to update status", description: error.message, variant: "destructive" });
    } else {
      fetchTickets();
      if (selectedTicket?.id === ticketId) {
        setSelectedTicket(prev => prev ? { ...prev, status: newStatus } : null);
      }
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && !uploadingImage) void attachment.select(file);
    e.target.value = "";
  };
  const clearReplyImage = () => attachment.clear();

  const filteredTickets = tickets.filter((ticket) => {
    const matchesStatus = statusFilter === "all" || ticket.status === statusFilter;
    const matchesPriority = priorityFilter === "all" || ticket.priority === priorityFilter;
    const matchesSearch = searchQuery === "" ||
      ticket.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ticket.store_name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesOverdue =
      overdueFilter === "all" ||
      (overdueFilter === "overdue" && isTicketOverdue(ticket)) ||
      (overdueFilter === "on_time" && !isTicketOverdue(ticket));
    return matchesStatus && matchesPriority && matchesSearch && matchesOverdue;
  });

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "open": return <AlertCircle className="w-4 h-4 text-blue-500" />;
      case "in_progress": return <Clock className="w-4 h-4 text-yellow-500" />;
      case "resolved": return <CheckCircle2 className="w-4 h-4 text-green-500" />;
      default: return <Ticket className="w-4 h-4" />;
    }
  };

  const getPriorityBadge = (priority: string) => {
    const variants: Record<string, string> = {
      high: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
      medium: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
      low: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
    };
    return <Badge className={variants[priority] || ""}>{priority}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Support Tickets</h1>
          <p className="text-muted-foreground text-sm sm:text-base mt-1">Manage and respond to support tickets</p>
        </div>
        <Button onClick={fetchTickets} variant="outline" className="gap-2">
          <RefreshCw className="h-4 w-4" /> Refresh
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Input
            placeholder="Search tickets..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8"
          />
          <Filter className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[130px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="resolved">Resolved</SelectItem>
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="w-[130px]"><SelectValue placeholder="Priority" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Priority</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="low">Low</SelectItem>
          </SelectContent>
        </Select>
        <Select value={overdueFilter} onValueChange={setOverdueFilter}>
          <SelectTrigger className="w-[130px]"><SelectValue placeholder="Overdue" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="overdue">Overdue</SelectItem>
            <SelectItem value="on_time">On Time</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin" /></div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Ticket List */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Tickets ({filteredTickets.length})</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[500px]">
                {filteredTickets.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">No tickets found</div>
                ) : (
                  <div className="divide-y">
                    {filteredTickets.map((ticket) => (
                      <button
                        key={ticket.id}
                        onClick={() => { setSelectedTicket(ticket); fetchReplies(ticket.id); }}
                        className={`w-full text-left p-4 hover:bg-muted/50 transition-colors ${selectedTicket?.id === ticket.id ? "bg-muted" : ""}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {getStatusIcon(ticket.status)}
                            <span className="font-medium text-sm truncate">{ticket.subject}</span>
                          </div>
                          {getPriorityBadge(ticket.priority)}
                        </div>
                        <div className="flex items-center gap-2 mt-1.5">
                          <Store className="w-3 h-3 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground truncate">{ticket.store_name}</span>
                          {isTicketOverdue(ticket) && (
                            <Badge variant="default" className="text-[10px] px-1.5 py-0">Overdue</Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {format(new Date(ticket.created_at), "MMM dd, yyyy HH:mm")}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Ticket Detail */}
          <Card>
            {selectedTicket ? (
              <>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-base">{selectedTicket.subject}</CardTitle>
                      <CardDescription className="mt-1">
                        <span className="flex items-center gap-1">
                          <Store className="w-3 h-3" /> {selectedTicket.store_name}
                        </span>
                      </CardDescription>
                    </div>
                    <Select value={selectedTicket.status} onValueChange={(v) => handleStatusChange(selectedTicket.id, v)}>
                      <SelectTrigger className="w-[130px] h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="open">Open</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="resolved">Resolved</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="bg-muted/50 rounded-lg p-3">
                    <p className="text-sm">{selectedTicket.description}</p>
                    {selectedTicket.image_url && (
                      <img src={selectedTicket.image_url} alt="Ticket attachment" className="mt-2 rounded max-h-48 object-contain" />
                    )}
                    <p className="text-xs text-muted-foreground mt-2">{format(new Date(selectedTicket.created_at), "MMM dd, yyyy HH:mm")}</p>
                  </div>

                  <ScrollArea className="h-[250px]">
                    {isLoadingReplies ? (
                      <div className="flex justify-center py-4"><Loader2 className="w-4 h-4 animate-spin" /></div>
                    ) : replies.length === 0 ? (
                      <div className="text-center text-muted-foreground text-sm py-4">No replies yet</div>
                    ) : (
                      <div className="space-y-3">
                        {replies.map((reply) => (
                          <div key={reply.id} className={`rounded-lg p-3 ${reply.is_admin_reply ? "bg-primary/10 ml-4" : "bg-muted/50 mr-4"}`}>
                            <div className="flex justify-between items-center mb-1">
                              <Badge variant={reply.is_admin_reply ? "default" : "secondary"} className="text-[10px]">
                                {reply.is_admin_reply ? "Admin" : "Store"}
                              </Badge>
                              <span className="text-[10px] text-muted-foreground">{format(new Date(reply.created_at), "MMM dd HH:mm")}</span>
                            </div>
                            <p className="text-sm">{reply.message}</p>
                            {reply.image_url && (
                              <img src={reply.image_url} alt="Reply attachment" className="mt-2 rounded max-h-32 object-contain" />
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>

                  {replyImagePreview && (
                    <div className="relative inline-block">
                      <img src={replyImagePreview} alt="Preview" className="h-16 rounded border" />
                      <Button type="button" size="icon" onClick={clearReplyImage} disabled={uploadingImage || attachment.busy} aria-label="Remove attachment" className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full">
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <Input
                      placeholder="Type your reply..."
                      value={newReply}
                      onChange={(e) => setNewReply(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSendReply()}
                      className="flex-1"
                    />
                    <label className="cursor-pointer">
                      <input type="file" accept="image/*" className="hidden" onChange={handleImageSelect} disabled={uploadingImage || attachment.busy} />
                      <Button type="button" variant="outline" size="icon" asChild>
                        <span><Paperclip className="h-4 w-4" /></span>
                      </Button>
                    </label>
                    <Button onClick={handleSendReply} disabled={(!newReply.trim() && !replyImage) || uploadingImage || attachment.busy}>
                      {uploadingImage || attachment.busy ? <Loader size="sm" className="text-primary-foreground" /> : <Send className="w-4 h-4" />}
                    </Button>
                  </div>
                </CardContent>
              </>
            ) : (
              <CardContent className="flex items-center justify-center h-full min-h-[400px]">
                <div className="text-center text-muted-foreground">
                  <MessageSquare className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>Select a ticket to view details</p>
                </div>
              </CardContent>
            )}
          </Card>
        </div>
      )}
    </div>
  );
};

export default TicketManagement;
