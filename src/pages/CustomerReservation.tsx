import { SOFTWARE_PRIMARY_COLOR, SOFTWARE_SURFACE_COLOR } from "@/lib/brand";
import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { maskPhoneNumber } from "@/lib/phone-mask";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { CalendarIcon, Clock, Users, CheckCircle2, UtensilsCrossed, MapPin, Phone } from "lucide-react";
import { format, addDays, isBefore, startOfDay } from "date-fns";
import { cn } from "@/lib/utils";

interface StoreInfo {
  id: string;
  name: string;
  address: string | null;
  contact_number: string | null;
  logo_url: string | null;
  catalog_primary_color: string | null;
}

interface AvailableTable {
  id: string;
  table_number: string;
  capacity: number | null;
  section: string | null;
}

const timeSlots: string[] = [];
for (let h = 8; h <= 22; h++) {
  for (let m = 0; m < 60; m += 30) {
    const hh = h.toString().padStart(2, "0");
    const mm = m.toString().padStart(2, "0");
    timeSlots.push(`${hh}:${mm}`);
  }
}

const CustomerReservation = () => {
  const { storeSlug } = useParams<{ storeSlug: string }>();
  const { toast } = useToast();

  const [store, setStore] = useState<StoreInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [availableTables, setAvailableTables] = useState<AvailableTable[]>([]);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [partySize, setPartySize] = useState("2");
  const [date, setDate] = useState<Date>(addDays(new Date(), 0));
  const [time, setTime] = useState("12:00");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (storeSlug) loadStore();
  }, [storeSlug]);

  useEffect(() => {
    if (store && date && time) {
      fetchAvailableTables();
    }
  }, [store, date, time, partySize]);

  const loadStore = async () => {
    const { data } = await supabase
      .from("medico_stores")
      .select("id, name, address, contact_number, logo_url, catalog_primary_color")
      .eq("slug", storeSlug!)
      .eq("status", "active")
      .single();

    if (!data) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    setStore(data);
    setLoading(false);
  };

  const fetchAvailableTables = async () => {
    if (!store) return;
    const dateStr = format(date, "yyyy-MM-dd");
    const size = parseInt(partySize);

    // Get all tables that can fit the party
    const { data: allTables } = await supabase
      .from("medico_store_tables")
      .select("id, table_number, capacity, section")
      .eq("store_id", store.id)
      .gte("capacity", size)
      .order("capacity", { ascending: true });

    if (!allTables) {
      setAvailableTables([]);
      return;
    }

    // Get reservations for that date/time to exclude occupied tables
    const { data: existingReservations } = await supabase
      .from("medico_table_reservations")
      .select("table_id, reservation_time, duration_minutes")
      .eq("store_id", store.id)
      .eq("reservation_date", dateStr)
      .in("status", ["confirmed"]);

    const occupiedTableIds = new Set<string>();
    if (existingReservations) {
      const selectedMinutes = parseInt(time.split(":")[0]) * 60 + parseInt(time.split(":")[1]);
      for (const res of existingReservations) {
        const resMinutes = parseInt(res.reservation_time.split(":")[0]) * 60 + parseInt(res.reservation_time.split(":")[1]);
        const resDuration = res.duration_minutes || 90;
        // Check overlap: selected time falls within existing reservation window
        if (selectedMinutes >= resMinutes - 30 && selectedMinutes < resMinutes + resDuration) {
          occupiedTableIds.add(res.table_id);
        }
      }
    }

    setAvailableTables(allTables.filter((t) => !occupiedTableIds.has(t.id)));
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast({ title: "Please enter your name", variant: "destructive" });
      return;
    }
    if (!phone.trim() || phone.trim().length < 10) {
      toast({ title: "Please enter a valid phone number", variant: "destructive" });
      return;
    }
    if (availableTables.length === 0) {
      toast({ title: "No tables available for this time", variant: "destructive" });
      return;
    }

    setSubmitting(true);

    // Auto-assign the best fitting table
    const bestTable = availableTables[0];
    const dateStr = format(date, "yyyy-MM-dd");

    const { error } = await supabase.from("medico_table_reservations").insert({
      store_id: store!.id,
      table_id: bestTable.id,
      customer_name: name.trim(),
      customer_phone: phone.trim(),
      party_size: parseInt(partySize),
      reservation_date: dateStr,
      reservation_time: time,
      duration_minutes: 90,
      notes: notes.trim() || null,
      status: "confirmed",
    });

    setSubmitting(false);

    if (error) {
      toast({ title: "Failed to make reservation", description: error.message, variant: "destructive" });
      return;
    }

    setSuccess(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <UtensilsCrossed className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-xl font-bold">Store not found</p>
            <p className="text-muted-foreground mt-2">This reservation link may be invalid.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (success) {
    const primaryColor = store?.catalog_primary_color || "#dc2626";
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-8 pb-8 text-center space-y-4">
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center mx-auto"
              style={{ backgroundColor: `${primaryColor}15` }}
            >
              <CheckCircle2 className="w-10 h-10" style={{ color: primaryColor }} />
            </div>
            <div>
              <h2 className="text-2xl font-bold">Reservation Confirmed!</h2>
              <p className="text-muted-foreground mt-1">at {store?.name}</p>
            </div>
            <div className="bg-muted/50 rounded-lg p-4 text-left space-y-2">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Name</span>
                <span className="text-sm font-medium">{name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Date</span>
                <span className="text-sm font-medium">{format(date, "PPP")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Time</span>
                <span className="text-sm font-medium">{time}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Guests</span>
                <span className="text-sm font-medium">{partySize}</span>
              </div>
            </div>
            {store?.contact_number && (
              <p className="text-xs text-muted-foreground">
                For changes, call <a href={`tel:${store.contact_number}`} className="underline font-medium">{maskPhoneNumber(store.contact_number)}</a>
              </p>
            )}
            <Button
              variant="outline"
              onClick={() => {
                setSuccess(false);
                setName("");
                setPhone("");
                setNotes("");
                setPartySize("2");
                setTime("12:00");
                setDate(new Date());
              }}
            >
              Make Another Reservation
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const primaryColor = store?.catalog_primary_color || SOFTWARE_PRIMARY_COLOR;
  const today = startOfDay(new Date());

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#faf9f7" }}>
      {/* Header */}
      <div className="pt-8 pb-4 px-4">
        <div className="max-w-md mx-auto text-center">
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: primaryColor }}>
            {store?.name}
          </h1>
          {store?.address && (
            <p className="text-xs text-muted-foreground mt-1 flex items-center justify-center gap-1">
              <MapPin className="w-3 h-3" />
              {store.address}
            </p>
          )}
        </div>
      </div>

      {/* Divider */}
      <div className="max-w-md mx-auto px-6">
        <div className="h-px w-full" style={{ backgroundColor: `${primaryColor}20` }} />
      </div>

      {/* Form */}
      <div className="max-w-md mx-auto px-6 py-6 space-y-6">
        <div className="text-center">
          <h2 className="text-lg font-semibold text-foreground">Reserve a Table</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Book your spot in just a few seconds</p>
        </div>

        <div className="space-y-5">
          {/* Name */}
          <div className="space-y-1.5">
            <Label htmlFor="name" className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Your Name *</Label>
            <Input
              id="name"
              placeholder="Enter your full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              className="h-11 rounded-lg border-border/60 bg-background shadow-sm"
            />
          </div>

          {/* Phone */}
          <div className="space-y-1.5">
            <Label htmlFor="phone" className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Phone Number *</Label>
            <div className="relative">
              <Phone className="w-4 h-4 absolute left-3 top-3.5 text-muted-foreground/60" />
              <Input
                id="phone"
                placeholder="Enter your phone number"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/[^0-9+\-\s]/g, ""))}
                className="pl-10 h-11 rounded-lg border-border/60 bg-background shadow-sm"
                maxLength={15}
              />
            </div>
          </div>

          {/* Party Size */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Number of Guests *</Label>
            <Select value={partySize} onValueChange={setPartySize}>
              <SelectTrigger className="h-11 rounded-lg border-border/60 bg-background shadow-sm">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-muted-foreground/60" />
                  <SelectValue />
                </div>
              </SelectTrigger>
              <SelectContent>
                {[1, 2, 3, 4, 5, 6, 7, 8, 10, 12].map((n) => (
                  <SelectItem key={n} value={n.toString()}>
                    {n} {n === 1 ? "Guest" : "Guests"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Date */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Date *</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-full justify-start gap-2 font-normal h-11 rounded-lg border-border/60 bg-background shadow-sm">
                  <CalendarIcon className="w-4 h-4 text-muted-foreground/60" />
                  {format(date, "PPP")}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={date}
                  onSelect={(d) => d && setDate(d)}
                  disabled={(d) => isBefore(d, today)}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Time */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Preferred Time *</Label>
            <Select value={time} onValueChange={setTime}>
              <SelectTrigger className="h-11 rounded-lg border-border/60 bg-background shadow-sm">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-muted-foreground/60" />
                  <SelectValue />
                </div>
              </SelectTrigger>
              <SelectContent>
                {timeSlots.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Available tables indicator */}
          <div
            className={cn(
              "rounded-xl px-4 py-3 text-sm flex items-center gap-2.5 font-medium",
              availableTables.length > 0
                ? "text-emerald-700"
                : "text-red-600"
            )}
            style={{
              backgroundColor: availableTables.length > 0 ? "#ecfdf5" : "#ddedfc",
              border: `1px solid ${availableTables.length > 0 ? "#bbf7d0" : "#ddedfc"}`,
            }}
          >
            {availableTables.length > 0 ? (
              <>
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                {availableTables.length} table{availableTables.length > 1 ? "s" : ""} available for {partySize} guest{parseInt(partySize) > 1 ? "s" : ""}
              </>
            ) : (
              <>
                <Clock className="w-4 h-4 flex-shrink-0" />
                No tables available. Try a different time or date.
              </>
            )}
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="notes" className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Special Requests <span className="normal-case font-normal">(optional)</span></Label>
            <Textarea
              id="notes"
              placeholder="Birthday celebration, high chair needed, window seat preferred..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={500}
              rows={3}
              className="rounded-lg border-border/60 bg-background shadow-sm"
            />
          </div>

          {/* Submit */}
          <Button
            className="w-full h-12 text-base font-bold rounded-xl shadow-md text-white"
            style={{ backgroundColor: primaryColor }}
            onClick={handleSubmit}
            disabled={submitting || availableTables.length === 0}
          >
            {submitting ? (
              <div className="animate-spin w-5 h-5 border-2 border-white border-t-transparent rounded-full" />
            ) : (
              "Confirm Reservation"
            )}
          </Button>

          <p className="text-xs text-center text-muted-foreground pb-4">
            Your reservation will be confirmed instantly. Duration: ~90 minutes.
          </p>
        </div>
      </div>
    </div>
  );
};

export default CustomerReservation;
