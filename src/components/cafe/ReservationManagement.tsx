import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { Plus, CalendarIcon, MoreVertical, Edit, Trash2, CheckCircle, XCircle, Clock, Users, Phone, Link2, Copy } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { maskPhoneNumber } from "@/lib/phone-mask";

interface ReservationManagementProps {
  storeId: string;
}

interface Reservation {
  id: string;
  customer_name: string;
  customer_phone: string | null;
  party_size: number;
  reservation_date: string;
  reservation_time: string;
  duration_minutes: number | null;
  status: string | null;
  notes: string | null;
  table_id: string;
  store_id: string;
  created_at: string;
}

interface CafeTable {
  id: string;
  table_number: string;
  capacity: number | null;
  section: string | null;
}

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  confirmed: { label: "Confirmed", variant: "default" },
  cancelled: { label: "Cancelled", variant: "destructive" },
  completed: { label: "Completed", variant: "secondary" },
  "no-show": { label: "No Show", variant: "outline" },
};

export const ReservationManagement = ({ storeId }: ReservationManagementProps) => {
  const { toast } = useToast();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [tables, setTables] = useState<CafeTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [storeSlug, setStoreSlug] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingReservation, setEditingReservation] = useState<Reservation | null>(null);
  const [filterDate, setFilterDate] = useState<Date>(new Date());
  const [filterStatus, setFilterStatus] = useState<string>("all");

  const [form, setForm] = useState({
    customer_name: "",
    customer_phone: "",
    party_size: 2,
    reservation_date: format(new Date(), "yyyy-MM-dd"),
    reservation_time: "12:00",
    duration_minutes: 90,
    table_id: "",
    notes: "",
  });

  useEffect(() => {
    fetchTables();
    fetchStoreSlug();
  }, [storeId]);

  useEffect(() => {
    fetchReservations();
  }, [storeId, filterDate, filterStatus]);

  useEffect(() => {
    const channel = supabase
      .channel("reservations-realtime")
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "menufy_table_reservations",
        filter: `store_id=eq.${storeId}`,
      }, () => {
        fetchReservations();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [storeId, filterDate, filterStatus]);

  const fetchStoreSlug = async () => {
    const { data } = await supabase
      .from("menufy_stores")
      .select("slug")
      .eq("id", storeId)
      .single();
    if (data?.slug) setStoreSlug(data.slug);
  };

  const copyReservationLink = () => {
    if (!storeSlug) return;
    const link = `${window.location.origin}/reserve/${storeSlug}`;
    navigator.clipboard.writeText(link);
    toast({ title: "Reservation link copied!", description: link });
  };

  const fetchTables = async () => {
    const { data } = await supabase
      .from("menufy_cafe_tables")
      .select("id, table_number, capacity, section")
      .eq("store_id", storeId)
      .order("table_number");
    if (data) setTables(data);
  };

  const fetchReservations = async () => {
    setLoading(true);
    const dateStr = format(filterDate, "yyyy-MM-dd");
    let query = supabase
      .from("menufy_table_reservations")
      .select("*")
      .eq("store_id", storeId)
      .eq("reservation_date", dateStr)
      .order("reservation_time", { ascending: true });

    if (filterStatus !== "all") {
      query = query.eq("status", filterStatus);
    }

    const { data, error } = await query;
    if (error) {
      toast({ title: "Error fetching reservations", variant: "destructive" });
    } else {
      setReservations(data || []);
    }
    setLoading(false);
  };

  const getTableLabel = (tableId: string) => {
    const t = tables.find((t) => t.id === tableId);
    return t ? `${t.table_number}${t.section ? ` (${t.section})` : ""}` : "Unknown";
  };

  const resetForm = () => {
    setForm({
      customer_name: "",
      customer_phone: "",
      party_size: 2,
      reservation_date: format(filterDate, "yyyy-MM-dd"),
      reservation_time: "12:00",
      duration_minutes: 90,
      table_id: "",
      notes: "",
    });
    setEditingReservation(null);
  };

  const openCreateDialog = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openEditDialog = (r: Reservation) => {
    setEditingReservation(r);
    setForm({
      customer_name: r.customer_name,
      customer_phone: r.customer_phone || "",
      party_size: r.party_size,
      reservation_date: r.reservation_date,
      reservation_time: r.reservation_time,
      duration_minutes: r.duration_minutes || 90,
      table_id: r.table_id,
      notes: r.notes || "",
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.customer_name || !form.table_id) {
      toast({ title: "Customer name and table are required", variant: "destructive" });
      return;
    }

    const payload = {
      store_id: storeId,
      customer_name: form.customer_name,
      customer_phone: form.customer_phone || null,
      party_size: form.party_size,
      reservation_date: form.reservation_date,
      reservation_time: form.reservation_time,
      duration_minutes: form.duration_minutes,
      table_id: form.table_id,
      notes: form.notes || null,
    };

    if (editingReservation) {
      const { error } = await supabase
        .from("menufy_table_reservations")
        .update(payload)
        .eq("id", editingReservation.id);
      if (error) {
        toast({ title: "Failed to update reservation", variant: "destructive" });
        return;
      }
      toast({ title: "Reservation updated" });
    } else {
      const { error } = await supabase
        .from("menufy_table_reservations")
        .insert(payload);
      if (error) {
        toast({ title: "Failed to create reservation", variant: "destructive" });
        return;
      }
      toast({ title: "Reservation created" });
    }

    setDialogOpen(false);
    resetForm();
    fetchReservations();
  };

  const updateStatus = async (id: string, status: string) => {
    const { error } = await supabase
      .from("menufy_table_reservations")
      .update({ status })
      .eq("id", id);
    if (error) {
      toast({ title: "Failed to update status", variant: "destructive" });
    } else {
      toast({ title: `Reservation ${status}` });
      fetchReservations();
    }
  };

  const deleteReservation = async (id: string) => {
    const { error } = await supabase
      .from("menufy_table_reservations")
      .delete()
      .eq("id", id);
    if (error) {
      toast({ title: "Failed to delete reservation", variant: "destructive" });
    } else {
      toast({ title: "Reservation deleted" });
      fetchReservations();
    }
  };

  const confirmed = reservations.filter((r) => r.status === "confirmed").length;
  const totalGuests = reservations.reduce((s, r) => s + r.party_size, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Reservations</h2>
          <p className="text-muted-foreground text-sm">Manage table reservations and bookings</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          {storeSlug && (
            <Button variant="outline" onClick={copyReservationLink} className="gap-2 flex-1 sm:flex-none min-w-0">
              <Link2 className="w-4 h-4 shrink-0" />
              <span className="truncate">Copy Reservation Link</span>
            </Button>
          )}
          <Button onClick={openCreateDialog} className="gap-2 flex-1 sm:flex-none min-w-0">
            <Plus className="w-4 h-4 shrink-0" />
            <span className="truncate">New Reservation</span>
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <CalendarIcon className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total</p>
              <p className="text-xl font-bold">{reservations.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Confirmed</p>
              <p className="text-xl font-bold">{confirmed}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <Users className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Guests</p>
              <p className="text-xl font-bold">{totalGuests}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-orange-500/10 flex items-center justify-center">
              <Clock className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Upcoming</p>
              <p className="text-xl font-bold">
                {reservations.filter((r) => r.status === "confirmed" && r.reservation_time >= format(new Date(), "HH:mm")).length}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="gap-2 justify-start w-full sm:w-auto">
              <CalendarIcon className="w-4 h-4 shrink-0" />
              <span className="truncate">{format(filterDate, "PPP")}</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={filterDate}
              onSelect={(d) => d && setFilterDate(d)}
              initialFocus
            />
          </PopoverContent>
        </Popover>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-full sm:w-[160px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="confirmed">Confirmed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="no-show">No Show</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center p-8">
              <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full" />
            </div>
          ) : reservations.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground">
              <CalendarIcon className="w-12 h-12 mx-auto mb-3 opacity-40" />
              <p className="font-medium">No reservations found</p>
              <p className="text-sm">Create a new reservation to get started</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Guests</TableHead>
                    <TableHead>Table</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reservations.map((r) => {
                    const sc = statusConfig[r.status || "confirmed"];
                    return (
                      <TableRow key={r.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{r.customer_name}</p>
                            {r.customer_phone && (
                              <p className="text-xs text-muted-foreground flex items-center gap-1">
                                <Phone className="w-3 h-3" /> {maskPhoneNumber(r.customer_phone)}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="font-mono">{r.reservation_time}</TableCell>
                        <TableCell>
                          <span className="flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-muted-foreground" />
                            {r.party_size}
                          </span>
                        </TableCell>
                        <TableCell>{getTableLabel(r.table_id)}</TableCell>
                        <TableCell>{r.duration_minutes || 90} min</TableCell>
                        <TableCell>
                          <Badge variant={sc?.variant || "default"}>{sc?.label || r.status}</Badge>
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => openEditDialog(r)}>
                                <Edit className="w-4 h-4 mr-2" /> Edit
                              </DropdownMenuItem>
                              {r.status === "confirmed" && (
                                <>
                                  <DropdownMenuItem onClick={() => updateStatus(r.id, "completed")}>
                                    <CheckCircle className="w-4 h-4 mr-2" /> Mark Completed
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => updateStatus(r.id, "no-show")}>
                                    <XCircle className="w-4 h-4 mr-2" /> No Show
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => updateStatus(r.id, "cancelled")} className="text-destructive">
                                    <XCircle className="w-4 h-4 mr-2" /> Cancel
                                  </DropdownMenuItem>
                                </>
                              )}
                              {r.status === "cancelled" && (
                                <DropdownMenuItem onClick={() => updateStatus(r.id, "confirmed")}>
                                  <CheckCircle className="w-4 h-4 mr-2" /> Re-confirm
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem onClick={() => deleteReservation(r.id)} className="text-destructive">
                                <Trash2 className="w-4 h-4 mr-2" /> Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingReservation ? "Edit Reservation" : "New Reservation"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Customer Name *</Label>
              <Input
                value={form.customer_name}
                onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                placeholder="Enter customer name"
              />
            </div>
            <div>
              <Label>Phone</Label>
              <Input
                value={form.customer_phone}
                onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                placeholder="Phone number"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Party Size *</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.party_size}
                  onChange={(e) => setForm({ ...form, party_size: parseInt(e.target.value) || 1 })}
                />
              </div>
              <div>
                <Label>Duration (min)</Label>
                <Input
                  type="number"
                  min={15}
                  step={15}
                  value={form.duration_minutes}
                  onChange={(e) => setForm({ ...form, duration_minutes: parseInt(e.target.value) || 90 })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Date *</Label>
                <Input
                  type="date"
                  value={form.reservation_date}
                  onChange={(e) => setForm({ ...form, reservation_date: e.target.value })}
                />
              </div>
              <div>
                <Label>Time *</Label>
                <Input
                  type="time"
                  value={form.reservation_time}
                  onChange={(e) => setForm({ ...form, reservation_time: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label>Table *</Label>
              <Select value={form.table_id} onValueChange={(v) => setForm({ ...form, table_id: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a table" />
                </SelectTrigger>
                <SelectContent>
                  {tables.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.table_number} — {t.capacity} seats{t.section ? ` (${t.section})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Special requests, allergies, etc."
                rows={2}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleSave}>
                {editingReservation ? "Update" : "Create"} Reservation
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
