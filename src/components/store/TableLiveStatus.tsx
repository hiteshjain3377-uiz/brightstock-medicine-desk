import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { Users, MapPin, Clock, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface StoreTable {
  id: string;
  table_number: string;
  capacity: number | null;
  status: string | null;
  section: string | null;
}

interface TableLiveStatusProps {
  storeId: string;
}

export const TableLiveStatus = ({ storeId }: TableLiveStatusProps) => {
  const { toast } = useToast();
  const [tables, setTables] = useState<StoreTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  useEffect(() => {
    fetchTables();

    // Real-time subscription
    const channel = supabase
      .channel('table-status-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'SALEzy_store_tables',
          filter: `store_id=eq.${storeId}`,
        },
        (payload) => {
          console.log('Table status change:', payload);
          if (payload.eventType === 'UPDATE') {
            setTables((prev) =>
              prev.map((t) =>
                t.id === payload.new.id ? { ...t, ...payload.new } : t
              )
            );
          } else if (payload.eventType === 'INSERT') {
            setTables((prev) => [...prev, payload.new as StoreTable]);
          } else if (payload.eventType === 'DELETE') {
            setTables((prev) => prev.filter((t) => t.id !== payload.old.id));
          }
          setLastUpdated(new Date());
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [storeId]);

  const fetchTables = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("SALEzy_store_tables")
      .select("*")
      .eq("store_id", storeId)
      .order("table_number");

    if (!error && data) {
      setTables(data);
      setLastUpdated(new Date());
    }
    setLoading(false);
  };

  const updateTableStatus = async (tableId: string, status: string) => {
    const { error } = await supabase
      .from("SALEzy_store_tables")
      .update({ status })
      .eq("id", tableId);

    if (error) {
      toast({ title: "Error updating status", description: error.message, variant: "destructive" });
    } else {
      toast({ title: `Table marked as ${status}` });
    }
  };

  const getStatusColor = (status: string | null) => {
    switch (status) {
      case "available":
        return "bg-emerald-500";
      case "occupied":
        return "bg-red-500";
      case "reserved":
        return "bg-amber-500";
      case "cleaning":
        return "bg-sky-500";
      default:
        return "bg-muted";
    }
  };

  const getStatusBgColor = (status: string | null) => {
    switch (status) {
      case "available":
        return "border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/10";
      case "occupied":
        return "border-red-500/30 bg-red-500/5 hover:bg-red-500/10";
      case "reserved":
        return "border-amber-500/30 bg-amber-500/5 hover:bg-amber-500/10";
      case "cleaning":
        return "border-sky-500/30 bg-sky-500/5 hover:bg-sky-500/10";
      default:
        return "hover:bg-muted";
    }
  };

  const tableCounts = {
    total: tables.length,
    available: tables.filter((t) => t.status === "available").length,
    occupied: tables.filter((t) => t.status === "occupied").length,
    reserved: tables.filter((t) => t.status === "reserved").length,
    cleaning: tables.filter((t) => t.status === "cleaning").length,
  };

  const groupedTables = tables.reduce((acc, table) => {
    const section = table.section || "Unassigned";
    if (!acc[section]) acc[section] = [];
    acc[section].push(table);
    return acc;
  }, {} as Record<string, StoreTable[]>);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold">Live Table Status</h2>
          <p className="text-muted-foreground flex items-center gap-2">
            <Clock className="w-4 h-4" />
            Last updated: {lastUpdated.toLocaleTimeString()}
          </p>
        </div>
        <Button variant="outline" onClick={fetchTables}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Status Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <Card className="border-border">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold">{tableCounts.total}</div>
            <div className="text-xs text-muted-foreground">Total</div>
          </CardContent>
        </Card>
        <Card className="border-emerald-500/30 bg-emerald-500/5">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-emerald-500">{tableCounts.available}</div>
            <div className="text-xs text-emerald-500">Available</div>
          </CardContent>
        </Card>
        <Card className="border-red-500/30 bg-red-500/5">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-red-500">{tableCounts.occupied}</div>
            <div className="text-xs text-red-500">Occupied</div>
          </CardContent>
        </Card>
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-amber-500">{tableCounts.reserved}</div>
            <div className="text-xs text-amber-500">Reserved</div>
          </CardContent>
        </Card>
        <Card className="border-sky-500/30 bg-sky-500/5">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-sky-500">{tableCounts.cleaning}</div>
            <div className="text-xs text-sky-500">Cleaning</div>
          </CardContent>
        </Card>
      </div>

      {/* Tables by Section */}
      {Object.keys(groupedTables).length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="text-muted-foreground">No tables configured</p>
          </CardContent>
        </Card>
      ) : (
        Object.entries(groupedTables).map(([section, sectionTables]) => (
          <div key={section} className="space-y-3">
            <h3 className="text-lg font-semibold capitalize flex items-center gap-2">
              <MapPin className="w-4 h-4" />
              {section}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {sectionTables.map((table) => (
                <Card
                  key={table.id}
                  className={`border transition-colors cursor-pointer ${getStatusBgColor(table.status)}`}
                >
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full ${getStatusColor(table.status)} animate-pulse`} />
                        <span className="font-bold">T{table.table_number}</span>
                      </div>
                    </div>

                    <div className="space-y-1 text-sm mb-3">
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Users className="w-3 h-3" />
                        <span>{table.capacity || 4} seats</span>
                      </div>
                    </div>

                    <Badge variant="outline" className="text-xs capitalize w-full justify-center">
                      {table.status || "available"}
                    </Badge>

                    {/* Quick Status Toggle */}
                    <div className="grid grid-cols-2 gap-1 mt-3">
                      <Button
                        size="sm"
                        variant={table.status === "available" ? "default" : "ghost"}
                        className="text-xs h-7 px-2"
                        onClick={() => updateTableStatus(table.id, "available")}
                      >
                        Free
                      </Button>
                      <Button
                        size="sm"
                        variant={table.status === "occupied" ? "destructive" : "ghost"}
                        className="text-xs h-7 px-2"
                        onClick={() => updateTableStatus(table.id, "occupied")}
                      >
                        Busy
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
};
