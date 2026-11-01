import { useWebpSelection } from "@/hooks/useWebpSelection";
import { prepareUploadedImage, IMAGE_LIMITS } from "@/lib/image-webp";
import { blockAppRefresh } from "@/lib/app-update";
import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TicketPlus, Send, MessageSquare, Clock, CheckCircle2, AlertCircle, Loader2, ImagePlus, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { format } from "date-fns";
import { syncTicketById } from "@/lib/superadmin-sync";

interface RaiseTicketProps {
  storeId: string;
  storeName: string;
}

interface Ticket {
  id: string;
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
}

const RaiseTicket = ({ storeId, storeName }: RaiseTicketProps) => {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState("new");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [newReply, setNewReply] = useState("");
  const [isLoadingReplies, setIsLoadingReplies] = useState(false);
  const attachment = useWebpSelection(message => toast({ title: "Image conversion failed", description: message, variant: "destructive" }));
  const { file: imageFile, preview: imagePreview } = attachment;
  const replyFileInputRef = useRef<HTMLInputElement>(null);
  const replyAttachment = useWebpSelection(message => toast({ title: "Image conversion failed", description: message, variant: "destructive" }));
  const { file: replyImage, preview: replyImagePreview } = replyAttachment;
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [latestAdminReplyAt, setLatestAdminReplyAt] = useState<Record<string, string>>({});
  const lastSeenKey = `SALEzy-ticket-lastseen-${storeId}`;
  const [lastSeen, setLastSeen] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem(`SALEzy-ticket-lastseen-${storeId}`) || "{}");
    } catch {
      return {};
    }
  });

  const hasUnreadReply = (ticketId: string) => {
    const latest = latestAdminReplyAt[ticketId];
    if (!latest) return false;
    const seen = lastSeen[ticketId];
    return !seen || new Date(seen) < new Date(latest);
  };

  const markTicketSeen = (ticketId: string, seenAt?: string) => {
    const latest = latestAdminReplyAt[ticketId];
    const timestamp = seenAt || latest || new Date().toISOString();
    setLastSeen((prev) => {
      const next = { ...prev, [ticketId]: timestamp };
      try {
        localStorage.setItem(lastSeenKey, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const [newTicket, setNewTicket] = useState({
    subject: "",
    description: "",
    priority: "medium"
  });

  useEffect(() => {
    fetchTickets();
    
    const channel = supabase
      .channel('admin-ticket-updates')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'salezy_support_tickets', filter: `store_id=eq.${storeId}` },
        () => fetchTickets()
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'salezy_ticket_replies' },
        (payload) => {
          const row = payload.new as { ticket_id: string; is_admin_reply: boolean; created_at: string };
          if (row.is_admin_reply) {
            setLatestAdminReplyAt((prev) => ({ ...prev, [row.ticket_id]: row.created_at }));
          }
          if (selectedTicket && row.ticket_id === selectedTicket.id) {
            fetchReplies(selectedTicket.id);
            if (row.is_admin_reply) markTicketSeen(selectedTicket.id);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [storeId, selectedTicket]);

  const fetchTickets = async () => {
    const { data, error } = await supabase
      .from("salezy_support_tickets")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    if (!error && data) {
      setTickets(data);
      const ids = data.map((t) => t.id);
      if (ids.length) {
        const { data: adminReplies } = await supabase
          .from("salezy_ticket_replies")
          .select("ticket_id, created_at")
          .in("ticket_id", ids)
          .eq("is_admin_reply", true)
          .order("created_at", { ascending: false });
        if (adminReplies) {
          const map: Record<string, string> = {};
          for (const r of adminReplies as { ticket_id: string; created_at: string }[]) {
            if (!map[r.ticket_id]) map[r.ticket_id] = r.created_at;
          }
          setLatestAdminReplyAt(map);
        }
      }
    }
  };

  const fetchReplies = async (ticketId: string, markSeen = false) => {
    setIsLoadingReplies(true);
    const { data, error } = await supabase
      .from("salezy_ticket_replies")
      .select("*")
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: true });

    if (!error && data) {
      setReplies(data);
      const latestAdminReply = [...data]
        .reverse()
        .find((reply) => reply.is_admin_reply);
      if (markSeen && latestAdminReply) {
        markTicketSeen(ticketId, latestAdminReply.created_at);
      }
    }
    setIsLoadingReplies(false);
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && !isSubmitting) void attachment.select(file);
    e.target.value = "";
  };

  const removeImage = () => { attachment.clear(); if (fileInputRef.current) fileInputRef.current.value = ""; };

  const uploadImage = async (): Promise<string | null> => {
    if (!imageFile) return null;
    setIsUploading(true);
    try {
      const converted = await prepareUploadedImage(imageFile, { maxSourceBytes: IMAGE_LIMITS.ticket, maxOutputBytes: IMAGE_LIMITS.ticket });
      const fileName = `${storeId}/${Date.now()}-${crypto.randomUUID()}.webp`;
      const { error } = await supabase.storage.from("salezy-bills").upload(fileName, converted, { contentType: converted.type });
      if (error) throw error;
      return supabase.storage.from("salezy-bills").getPublicUrl(fileName).data.publicUrl;
    } finally { setIsUploading(false); }
  };

  const handleSubmitTicket = async () => {
    if (isSubmitting || attachment.busy) return;
    if (!newTicket.subject.trim() || !newTicket.description.trim()) {
      toast({
        title: "Missing information",
        description: "Please fill in both subject and description.",
        variant: "destructive"
      });
      return;
    }

    setIsSubmitting(true);
    const unblock = blockAppRefresh();
    try {
    let imageUrl: string | null = null;
    if (imageFile) {
      imageUrl = await uploadImage();
    }

    const { data: createdTicket, error } = await supabase.from("salezy_support_tickets").insert({
      store_id: storeId,
      store_name: storeName,
      subject: newTicket.subject,
      description: newTicket.description,
      priority: newTicket.priority,
      status: "open",
      image_url: imageUrl
    }).select("id").single();

    if (error) {
      toast({
        title: "Error",
        description: "Failed to submit ticket. Please try again.",
        variant: "destructive"
      });
    } else {
      if (createdTicket?.id) {
        void syncTicketById("head-admin", createdTicket.id);
      }

      toast({
        title: "Ticket submitted!",
        description: "Our support team will respond soon."
      });
      setNewTicket({ subject: "", description: "", priority: "medium" });
      removeImage();
      setActiveTab("tickets");
      fetchTickets();
    }
    } catch (error) {
      toast({ title: "Ticket not sent", description: error instanceof Error ? error.message : "Image upload failed. Please retry.", variant: "destructive" });
    } finally { unblock(); setIsSubmitting(false); }
  };

  const handleReplyImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && !isSendingReply) void replyAttachment.select(file);
    e.target.value = "";
  };

  const handleSendReply = async () => {
    if (isSendingReply || replyAttachment.busy || (!newReply.trim() && !replyImage) || !selectedTicket) return;
    setIsSendingReply(true);
    const unblock = blockAppRefresh();
    try {
      let imageUrl: string | null = null;
      if (replyImage) {
        const converted = await prepareUploadedImage(replyImage, { maxSourceBytes: IMAGE_LIMITS.ticket, maxOutputBytes: IMAGE_LIMITS.ticket });
        const { data, error } = await supabase.storage.from("salezy-bills")
          .upload(`ticket-reply-store-${Date.now()}-${crypto.randomUUID()}.webp`, converted, { contentType: converted.type });
        if (error) throw error;
        imageUrl = supabase.storage.from("salezy-bills").getPublicUrl(data.path).data.publicUrl;
      }
      const { error } = await supabase.from("salezy_ticket_replies").insert({
        ticket_id: selectedTicket.id, message: newReply || "📎 Image attached", is_admin_reply: false, image_url: imageUrl,
      });
      if (error) throw error;
      setNewReply(""); replyAttachment.clear(); await fetchReplies(selectedTicket.id);
    } catch (error) {
      toast({ title: "Reply not sent", description: error instanceof Error ? error.message : "Please try again.", variant: "destructive" });
    } finally { unblock(); setIsSendingReply(false); }
  };

  const viewTicketDetails = (ticket: Ticket) => {
    setSelectedTicket(ticket);
    fetchReplies(ticket.id, true);
    markTicketSeen(ticket.id);
  };

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { variant: "default" | "secondary" | "destructive" | "outline", icon: React.ReactNode }> = {
      open: { variant: "default", icon: <AlertCircle className="w-3 h-3" /> },
      in_progress: { variant: "secondary", icon: <Clock className="w-3 h-3" /> },
      resolved: { variant: "outline", icon: <CheckCircle2 className="w-3 h-3" /> },
      closed: { variant: "outline", icon: <CheckCircle2 className="w-3 h-3" /> }
    };
    const config = statusConfig[status] || statusConfig.open;
    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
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

  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TicketPlus className="w-5 h-5 text-primary" />
          Support Tickets
        </CardTitle>
        <CardDescription>
          Raise support tickets and track their status
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="new">New Ticket</TabsTrigger>
            <TabsTrigger value="tickets" className="relative">
              My Tickets ({tickets.length})
              {tickets.some((t) => hasUnreadReply(t.id)) && (
                <span className="relative ml-2 flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="new" className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="subject">Subject</Label>
              <Input
                id="subject"
                placeholder="Brief summary of your issue"
                value={newTicket.subject}
                onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
              />
            </div>



            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Describe your issue in detail..."
                rows={5}
                value={newTicket.description}
                onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
              />
            </div>

            {/* Image Upload Section */}
            <div className="space-y-2">
              <Label>Attach Screenshot (Optional)</Label>
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                onChange={handleImageSelect}
                disabled={isSubmitting || attachment.busy}
                className="hidden"
              />
              
              {attachment.busy && <Loader size="sm" className="text-primary" />}
              {imagePreview ? (
                <div className="relative inline-block">
                  <img 
                    src={imagePreview} 
                    alt="Preview" 
                    className="max-w-[200px] max-h-[150px] rounded-lg border border-border object-cover"
                  />
                  <Button
                    type="button"
                    variant="default"
                    size="icon"
                    className="absolute -top-2 -right-2 h-6 w-6"
                    onClick={removeImage}
                    disabled={isSubmitting || attachment.busy}
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting || attachment.busy}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2"
                >
                  <ImagePlus className="w-4 h-4" />
                  Add Screenshot
                </Button>
              )}
              <p className="text-xs text-muted-foreground">Max file size: 5MB</p>
            </div>

            <Button onClick={handleSubmitTicket} disabled={isSubmitting || isUploading || attachment.busy} className="w-full">
              {isUploading ? <Loader size="sm" className="mr-2 text-primary-foreground" /> : isSubmitting ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Send className="w-4 h-4 mr-2" />
              )}
              {isUploading ? "Uploading..." : "Submit Ticket"}
            </Button>
          </TabsContent>

          <TabsContent value="tickets" className="mt-4">
            {selectedTicket ? (
              <div className="space-y-4">
                <Button variant="ghost" size="sm" onClick={() => setSelectedTicket(null)}>
                  ← Back to tickets
                </Button>
                
                <div className="border border-border rounded-lg p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <h3 className="font-semibold">{selectedTicket.subject}</h3>
                    <div className="flex gap-2">
                      {getPriorityBadge(selectedTicket.priority)}
                      {getStatusBadge(selectedTicket.status)}
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">{selectedTicket.description}</p>
                  
                  {selectedTicket.image_url && (
                    <div className="mt-2">
                      <a href={selectedTicket.image_url} target="_blank" rel="noopener noreferrer">
                        <img 
                          src={selectedTicket.image_url} 
                          alt="Ticket attachment" 
                          className="max-w-[300px] max-h-[200px] rounded-lg border border-border object-cover hover:opacity-90 transition-opacity"
                        />
                      </a>
                    </div>
                  )}
                  
                  <p className="text-xs text-muted-foreground">
                    Created: {format(new Date(selectedTicket.created_at), "PPp")}
                  </p>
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
                        No replies yet. Support team will respond soon.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {replies.map((reply) => (
                          <div
                            key={reply.id}
                            className={`p-3 rounded-lg text-sm ${
                              reply.is_admin_reply
                                ? "bg-primary/10 border border-primary/20 ml-0 mr-8"
                                : "bg-muted ml-8 mr-0"
                            }`}
                          >
                            <div className="flex justify-between items-start mb-1">
                              <span className="font-medium text-xs">
                                {reply.is_admin_reply ? "Support Team" : "You"}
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

                  {selectedTicket.status !== "closed" && (
                    <div className="p-3 border-t border-border space-y-2">
                      {replyImagePreview && (
                        <div className="relative inline-block">
                          <img src={replyImagePreview} alt="Preview" className="max-w-[120px] max-h-[80px] rounded-md border border-border object-cover" />
                          <Button type="button" variant="default" size="icon" className="absolute -top-2 -right-2 h-5 w-5" onClick={replyAttachment.clear} disabled={isSendingReply || replyAttachment.busy}>
                            <X className="w-3 h-3" />
                          </Button>
                        </div>
                      )}
                      <div className="flex gap-2">
                        <input type="file" ref={replyFileInputRef} accept="image/*" onChange={handleReplyImageSelect} className="hidden" />
                        <Button type="button" variant="ghost" size="icon" disabled={isSendingReply || replyAttachment.busy} onClick={() => replyFileInputRef.current?.click()} className="shrink-0">
                          <ImagePlus className="w-4 h-4" />
                        </Button>
                        <Input
                          placeholder="Type your reply..."
                          value={newReply}
                          onChange={(e) => setNewReply(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && !isSendingReply && handleSendReply()}
                        />
                        <Button size="icon" onClick={handleSendReply} disabled={isSendingReply || replyAttachment.busy}>
                          {isSendingReply || replyAttachment.busy ? <Loader size="sm" className="text-primary-foreground" /> : <Send className="w-4 h-4" />}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {tickets.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <TicketPlus className="w-10 h-10 mx-auto mb-2 opacity-50" />
                    <p>No tickets raised yet</p>
                    <Button variant="link" onClick={() => setActiveTab("new")}>
                      Create your first ticket
                    </Button>
                  </div>
                ) : (
                  tickets.map((ticket) => (
                    <div
                      key={ticket.id}
                      className="border border-border rounded-lg p-4 hover:bg-muted/30 cursor-pointer transition-colors"
                      onClick={() => viewTicketDetails(ticket)}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          {hasUnreadReply(ticket.id) && (
                            <span
                              className="relative flex h-2.5 w-2.5"
                              title="New reply from support team"
                              aria-label="New reply"
                            >
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
                            </span>
                          )}
                          <h4 className="font-medium">{ticket.subject}</h4>
                          {ticket.image_url && (
                            <Badge variant="outline" className="text-xs">
                              <ImagePlus className="w-3 h-3 mr-1" />
                              Image
                            </Badge>
                          )}
                        </div>
                        <div className="flex gap-2">
                          {getPriorityBadge(ticket.priority)}
                          {getStatusBadge(ticket.status)}
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-1">
                        {ticket.description}
                      </p>
                      <p className="text-xs text-muted-foreground mt-2">
                        {format(new Date(ticket.created_at), "PPp")}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};

export default RaiseTicket;
