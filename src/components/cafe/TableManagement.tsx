import { useState, useEffect, useRef, useCallback } from "react";
import { Plus, Edit, Trash2, MoreVertical, Utensils, RefreshCw, Lock, Unlock, GripVertical, CalendarDays, Copy, Download } from "lucide-react";
import html2canvas from "html2canvas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { format } from "date-fns";

interface CafeTable {
  id: string;
  table_number: string;
  capacity: number;
  status: string;
  section: string | null;
  shape: string | null;
  position_x: number | null;
  position_y: number | null;
}

interface TableManagementProps {
  storeId: string;
}

const getTableDimensions = (capacity: number, section: string) => {
  if (capacity <= 2) return { w: 90, h: 90 };
  if (capacity <= 4) return { w: 110, h: 110 };
  if (capacity <= 6) return { w: 135, h: 95 };
  if (capacity <= 8) return { w: 160, h: 100 };
  return { w: 185, h: 105 };
};

const getShapeFromTable = (table: CafeTable): "square" | "circle" | "rectangle" => {
  if (table.shape === "square" || table.shape === "circle" || table.shape === "rectangle") return table.shape;
  return "rectangle";
};

const getShapeStylesFromShape = (shape: string) => {
  switch (shape) {
    case "square":
      return { border: "2px solid hsl(var(--table-shape-square-border))", bg: "hsl(var(--table-shape-square-bg))", radius: "16px" };
    case "circle":
      return { border: "2px solid hsl(var(--table-shape-circle-border))", bg: "hsl(var(--table-shape-circle-bg))", radius: "50%" };
    case "rectangle":
    default:
      return { border: "2px solid hsl(var(--table-shape-rectangle-border))", bg: "hsl(var(--table-shape-rectangle-bg))", radius: "16px" };
  }
};

const TableTopPlan = ({ shape, capacity }: { shape: string; capacity: number }) => {
  const normalizedShape = shape === "square" || shape === "circle" || shape === "rectangle" ? shape : "rectangle";
  const styles = getShapeStylesFromShape(normalizedShape);
  const seatCount = Math.min(Math.max(capacity || 2, 2), 12);
  const surfaceStyle = {
    border: `1.5px solid ${normalizedShape === "square" ? "hsl(var(--table-shape-square-border))" : normalizedShape === "circle" ? "hsl(var(--table-shape-circle-border))" : "hsl(var(--table-shape-rectangle-border))"}`,
    background: styles.bg,
    borderRadius: normalizedShape === "circle" ? "999px" : normalizedShape === "square" ? "5px" : "5px",
  };

  if (normalizedShape === "circle") {
    return (
      <div className="relative mb-0.5 h-9 w-12 shrink-0" aria-hidden="true">
        <div className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2" style={surfaceStyle} />
        {Array.from({ length: seatCount }).map((_, index) => {
          const angle = (index / seatCount) * Math.PI * 2 - Math.PI / 2;
          const x = 24 + Math.cos(angle) * 19;
          const y = 18 + Math.sin(angle) * 14;
          return (
            <span
              key={index}
              className="absolute h-1.5 w-1.5 rounded-full border border-muted-foreground/70 bg-background"
              style={{ left: x - 3, top: y - 3 }}
            />
          );
        })}
      </div>
    );
  }

  const isRectangle = normalizedShape === "rectangle";
  const surfaceWidth = isRectangle ? (capacity >= 6 ? 42 : 36) : 28;
  const surfaceHeight = isRectangle ? 18 : 26;
  const topSeats = isRectangle ? Math.ceil(seatCount / 2) : Math.ceil(seatCount / 4);
  const bottomSeats = isRectangle ? Math.floor(seatCount / 2) : Math.ceil(seatCount / 4);
  const sideSeats = isRectangle ? 0 : Math.max(0, seatCount - topSeats - bottomSeats);

  return (
    <div className="relative mb-0.5 h-9 w-14 shrink-0" aria-hidden="true">
      <div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ ...surfaceStyle, width: surfaceWidth, height: surfaceHeight }}
      />
      {Array.from({ length: topSeats }).map((_, index) => (
        <span
          key={`top-${index}`}
          className="absolute h-1.5 w-3 rounded-sm border border-muted-foreground/70 bg-background"
          style={{ left: 28 - surfaceWidth / 2 + ((index + 0.5) * surfaceWidth) / topSeats - 6, top: 2 }}
        />
      ))}
      {Array.from({ length: bottomSeats }).map((_, index) => (
        <span
          key={`bottom-${index}`}
          className="absolute h-1.5 w-3 rounded-sm border border-muted-foreground/70 bg-background"
          style={{ left: 28 - surfaceWidth / 2 + ((index + 0.5) * surfaceWidth) / bottomSeats - 6, bottom: 2 }}
        />
      ))}
      {!isRectangle && Array.from({ length: sideSeats }).map((_, index) => (
        <span
          key={`side-${index}`}
          className="absolute h-3 w-1.5 rounded-sm border border-muted-foreground/70 bg-background"
          style={{
            left: index % 2 === 0 ? 6 : 42,
            top: sideSeats <= 2 ? 13 : 9 + Math.floor(index / 2) * 8,
          }}
        />
      ))}
    </div>
  );
};

// Floor plan canvas for a single section
const SectionCanvas = ({
  sectionName,
  tables,
  isLayoutLocked,
  onDragEnd,
  onEdit,
  onDelete,
  onReserve,
  onDuplicate,
}: {
  sectionName: string;
  tables: CafeTable[];
  isLayoutLocked: boolean;
  onDragEnd: (tableId: string, x: number, y: number) => void;
  onEdit: (table: CafeTable) => void;
  onDelete: (id: string) => void;
  onDuplicate: (table: CafeTable) => void;
  onReserve: (table: CafeTable) => void;
}) => {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragStart, setDragStart] = useState({ mx: 0, my: 0, tx: 0, ty: 0 });
  const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>({});

  // Sync positions from props
  useEffect(() => {
    const pos: Record<string, { x: number; y: number }> = {};
    tables.forEach((t, i) => {
      pos[t.id] = {
        x: t.position_x ?? (20 + (i % 4) * 200),
        y: t.position_y ?? (20 + Math.floor(i / 4) * 150),
      };
    });
    setPositions(pos);
  }, [tables]);

  const handleMouseDown = (e: React.MouseEvent, table: CafeTable) => {
    if (isLayoutLocked) return;
    e.preventDefault();
    e.stopPropagation();
    const pos = positions[table.id] || { x: 0, y: 0 };
    setDraggingId(table.id);
    setDragStart({ mx: e.clientX, my: e.clientY, tx: pos.x, ty: pos.y });
  };

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!draggingId) return;
    const dx = e.clientX - dragStart.mx;
    const dy = e.clientY - dragStart.my;
    const newX = Math.max(0, dragStart.tx + dx);
    const newY = Math.max(0, dragStart.ty + dy);
    setPositions(prev => ({ ...prev, [draggingId]: { x: newX, y: newY } }));
  }, [draggingId, dragStart]);

  const handleMouseUp = useCallback(() => {
    if (!draggingId) return;
    const pos = positions[draggingId];
    if (pos) {
      onDragEnd(draggingId, Math.round(pos.x), Math.round(pos.y));
    }
    setDraggingId(null);
  }, [draggingId, positions, onDragEnd]);

  // Touch support
  const handleTouchStart = (e: React.TouchEvent, table: CafeTable) => {
    if (isLayoutLocked) return;
    e.stopPropagation();
    const touch = e.touches[0];
    const pos = positions[table.id] || { x: 0, y: 0 };
    setDraggingId(table.id);
    setDragStart({ mx: touch.clientX, my: touch.clientY, tx: pos.x, ty: pos.y });
  };

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!draggingId) return;
    e.preventDefault();
    const touch = e.touches[0];
    const dx = touch.clientX - dragStart.mx;
    const dy = touch.clientY - dragStart.my;
    const newX = Math.max(0, dragStart.tx + dx);
    const newY = Math.max(0, dragStart.ty + dy);
    setPositions(prev => ({ ...prev, [draggingId]: { x: newX, y: newY } }));
  }, [draggingId, dragStart]);

  const handleTouchEnd = useCallback(() => {
    handleMouseUp();
  }, [handleMouseUp]);

  const canvasHeight = Math.max(
    400,
    ...tables.map(t => {
      const pos = positions[t.id];
      const dim = getTableDimensions(t.capacity, t.section || "indoor");
      return (pos?.y || 0) + dim.h + 40;
    })
  );

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold capitalize flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-primary" />
        {sectionName} Section
        <span className="text-muted-foreground font-normal">({tables.length} tables)</span>
      </h3>
      <div
        ref={canvasRef}
        className={`relative bg-background border-2 border-dashed border-border rounded-xl overflow-hidden touch-none ${
          !isLayoutLocked ? "cursor-crosshair" : ""
        }`}
        style={{ height: canvasHeight, minHeight: 300 }}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Dot grid */}
        <div
          className="absolute inset-0 opacity-[0.06] pointer-events-none"
          style={{
            backgroundImage: "radial-gradient(circle, currentColor 1px, transparent 1px)",
            backgroundSize: "20px 20px",
          }}
        />

        {tables.map(table => {
          const sec = table.section || "indoor";
          const dim = getTableDimensions(table.capacity, sec);
          const styles = getShapeStylesFromShape(table.shape || "rectangle");
          const pos = positions[table.id] || { x: 0, y: 0 };
          const isDragging = draggingId === table.id;

          return (
            <div
              key={table.id}
              className={`absolute group select-none ${isDragging ? "z-50 opacity-90" : "z-10"} ${
                !isLayoutLocked ? "cursor-grab active:cursor-grabbing" : ""
              }`}
              style={{
                left: pos.x,
                top: pos.y,
                width: dim.w,
                height: dim.h,
                transition: isDragging ? "none" : "box-shadow 0.2s, transform 0.15s",
                transform: isDragging ? "scale(1.08)" : "scale(1)",
                filter: isDragging ? "drop-shadow(0 8px 16px rgba(0,0,0,0.15))" : "none",
              }}
              onMouseDown={(e) => handleMouseDown(e, table)}
              onTouchStart={(e) => handleTouchStart(e, table)}
            >
              <div
                className="w-full h-full flex flex-col items-center justify-center gap-0"
                style={{
                  border: styles.border,
                  background: styles.bg,
                  borderRadius: styles.radius,
                }}
              >
                <TableTopPlan shape={table.shape || "rectangle"} capacity={table.capacity} />
                <span className="font-bold text-xs text-foreground leading-tight">T{table.table_number}</span>
                <span className="text-[10px] text-muted-foreground leading-tight">{table.capacity} seats</span>
                <span className="text-[9px] text-muted-foreground capitalize leading-tight">{sec}</span>
              </div>

              {/* Drag indicator */}
              {!isLayoutLocked && (
                <div className="absolute -top-1 left-1/2 -translate-x-1/2 opacity-40 group-hover:opacity-80 transition-opacity">
                  <GripVertical className="w-3.5 h-3.5 text-muted-foreground" />
                </div>
              )}

              {/* Actions - always visible on hover */}
              <div className="absolute -top-2 -right-2 opacity-0 group-hover:opacity-100 transition-opacity z-20">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="secondary" size="icon" className="h-6 w-6 rounded-full shadow-md">
                      <MoreVertical className="w-3 h-3" />
                    </Button>
                  </DropdownMenuTrigger>
                   <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => onEdit(table)}>
                      <Edit className="w-4 h-4 mr-2" /> Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onDuplicate(table)}>
                      <Copy className="w-4 h-4 mr-2" /> Duplicate
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onReserve(table)}>
                      <CalendarDays className="w-4 h-4 mr-2" /> Reserve
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onDelete(table.id)} className="text-destructive">
                      <Trash2 className="w-4 h-4 mr-2" /> Delete
                    </DropdownMenuItem>
                   </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const TableManagement = ({ storeId }: TableManagementProps) => {
  const { toast } = useToast();
  const [tables, setTables] = useState<CafeTable[]>([]);
  const [isAddingTable, setIsAddingTable] = useState(false);
  const [editingTable, setEditingTable] = useState<CafeTable | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLayoutLocked, setIsLayoutLocked] = useState(true);
  const [reservingTable, setReservingTable] = useState<CafeTable | null>(null);
  const [deleteTableId, setDeleteTableId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const planRef = useRef<HTMLDivElement>(null);

  const handleExportPlan = async () => {
    if (!planRef.current) return;
    try {
      setIsExporting(true);
      const bg = getComputedStyle(document.body).backgroundColor || "#ffffff";
      const canvas = await html2canvas(planRef.current, {
        backgroundColor: bg,
        scale: 2,
        useCORS: true,
      });
      const link = document.createElement("a");
      link.download = `floor-plan-${format(new Date(), "yyyy-MM-dd-HHmm")}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
      toast({ title: "Floor plan exported", description: "Saved as PNG to your downloads." });
    } catch (err: any) {
      toast({ title: "Export failed", description: err?.message || "Could not export floor plan", variant: "destructive" });
    } finally {
      setIsExporting(false);
    }
  };

  const [newTable, setNewTable] = useState({
    table_number: "",
    capacity: "4",
    section: "indoor",
    shape: "rectangle" as "square" | "circle" | "rectangle",
  });

  const [reserveForm, setReserveForm] = useState({
    customer_name: "",
    customer_phone: "",
    party_size: 2,
    reservation_date: format(new Date(), "yyyy-MM-dd"),
    time_from: "12:00",
    time_to: "13:30",
    notes: "",
  });

  useEffect(() => {
    fetchTables();
    // Realtime updates for table changes
    const channel = supabase
      .channel("tables-realtime")
      .on("postgres_changes", {
        event: "*", schema: "public", table: "menufy_cafe_tables",
        filter: `store_id=eq.${storeId}`,
      }, () => { fetchTables(); })
      .subscribe();
    // Also listen for reservation changes
    const resChannel = supabase
      .channel("reservations-realtime")
      .on("postgres_changes", {
        event: "*", schema: "public", table: "menufy_table_reservations",
        filter: `store_id=eq.${storeId}`,
      }, () => { fetchTables(); })
      .subscribe();
    // Time-based status refresh — only when tab is visible, every 5 minutes.
    // Realtime already covers actual data changes; this just re-evaluates time windows.
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      fetchTables();
    }, 5 * 60_000);
    return () => {
      supabase.removeChannel(channel);
      supabase.removeChannel(resChannel);
      clearInterval(interval);
    };
  }, [storeId]);

  const fetchTables = async () => {
    setIsLoading(true);
    const { data, error } = await supabase
      .from("menufy_cafe_tables")
      .select("*")
      .eq("store_id", storeId)
      .order("table_number");
    
    if (!error && data) {
      // Fetch today's confirmed reservations to compute dynamic status
      const today = new Date().toISOString().split("T")[0];
      const { data: reservations } = await supabase
        .from("menufy_table_reservations")
        .select("table_id, reservation_time, duration_minutes, status")
        .eq("store_id", storeId)
        .eq("reservation_date", today)
        .eq("status", "confirmed");

      const now = new Date();
      const currentMinutes = now.getHours() * 60 + now.getMinutes();

      // Build a set of table IDs that have an active reservation right now
      const activeReservedTableIds = new Set<string>();
      if (reservations) {
        for (const r of reservations) {
          const [h, m] = r.reservation_time.split(":").map(Number);
          const startMin = h * 60 + m;
          const endMin = startMin + (r.duration_minutes || 90);
          if (currentMinutes >= startMin && currentMinutes < endMin) {
            activeReservedTableIds.add(r.table_id);
          }
        }
      }

      // Override status: only show "reserved" if there's an active reservation now
      const tablesWithDynamicStatus = data.map((t) => ({
        ...t,
        status: activeReservedTableIds.has(t.id) ? "reserved" : 
                (t.status === "reserved" ? "available" : t.status),
      }));

      setTables(tablesWithDynamicStatus);
    }
    setIsLoading(false);
  };

  const handleAddTable = async () => {
    if (!newTable.table_number.trim()) {
      toast({ title: "Table number is required", variant: "destructive" });
      return;
    }
    const finalSection = newTable.section;
    const cap = parseInt(newTable.capacity) || 4;
    const sectionTables = tables.filter(t => (t.section || "indoor") === finalSection);
    const nextX = 20 + (sectionTables.length % 4) * 200;
    const nextY = 20 + Math.floor(sectionTables.length / 4) * 150;
    const { data, error } = await supabase
      .from("menufy_cafe_tables")
      .insert({
        store_id: storeId,
        table_number: newTable.table_number,
        capacity: cap,
        section: finalSection,
        shape: newTable.shape,
        status: "available",
        position_x: nextX,
        position_y: nextY,
      } as any)
      .select()
      .single();
    if (error) {
      toast({ title: "Error adding table", description: error.message, variant: "destructive" });
      return;
    }
    setTables([...tables, data]);
    setNewTable({ table_number: "", capacity: "4", section: "indoor", shape: "rectangle" });
    setIsAddingTable(false);
    toast({ title: "Table added!" });
  };

  const handleUpdateTable = async () => {
    if (!editingTable) return;
    const { error } = await supabase
      .from("menufy_cafe_tables")
      .update({
        table_number: editingTable.table_number,
        capacity: editingTable.capacity,
        section: editingTable.section,
        shape: editingTable.shape,
      } as any)
      .eq("id", editingTable.id);
    if (error) {
      toast({ title: "Error updating table", description: error.message, variant: "destructive" });
      return;
    }
    setTables(tables.map(t => t.id === editingTable.id ? editingTable : t));
    setEditingTable(null);
    toast({ title: "Table updated!" });
  };

  const handleDuplicateTable = async (table: CafeTable) => {
    const sectionTables = tables.filter(t => (t.section || "indoor") === (table.section || "indoor"));
    const nextX = 20 + (sectionTables.length % 4) * 200;
    const nextY = 20 + Math.floor(sectionTables.length / 4) * 150;
    // Generate next table number
    const maxNum = tables.reduce((max, t) => {
      const num = parseInt(t.table_number);
      return !isNaN(num) && num > max ? num : max;
    }, 0);
    const { data, error } = await supabase
      .from("menufy_cafe_tables")
      .insert({
        store_id: storeId,
        table_number: String(maxNum + 1),
        capacity: table.capacity,
        section: table.section,
        shape: table.shape,
        status: "available",
        position_x: nextX,
        position_y: nextY,
      } as any)
      .select()
      .single();
    if (error) {
      toast({ title: "Error duplicating table", description: error.message, variant: "destructive" });
      return;
    }
    setTables([...tables, data]);
    toast({ title: `Table ${data.table_number} duplicated!` });
  };

  const confirmDeleteTable = async () => {
    if (!deleteTableId) return;
    const table = tables.find(t => t.id === deleteTableId);
    if (table?.status === "occupied") {
      toast({ title: "Cannot delete occupied table", variant: "destructive" });
      setDeleteTableId(null);
      return;
    }
    const { error } = await supabase.from("menufy_cafe_tables").delete().eq("id", deleteTableId);
    if (error) {
      toast({ title: "Error deleting table", description: error.message, variant: "destructive" });
    } else {
      setTables(tables.filter(t => t.id !== deleteTableId));
      toast({ title: "Table deleted" });
    }
    setDeleteTableId(null);
  };

  const handleDragEnd = useCallback(async (tableId: string, x: number, y: number) => {
    setTables(prev => prev.map(t => t.id === tableId ? { ...t, position_x: x, position_y: y } : t));
    await supabase
      .from("menufy_cafe_tables")
      .update({ position_x: x, position_y: y })
      .eq("id", tableId);
  }, []);

  const handleGenerateSampleLayout = async () => {
    setIsLoading(true);
    // Delete all existing tables for this store first
    await supabase.from("menufy_cafe_tables").delete().eq("store_id", storeId);

    const sampleTables = [
      // === Row 1: Window-side 2-seater cozy tables ===
      { table_number: "1", capacity: 2, section: "indoor", shape: "circle", position_x: 20, position_y: 20 },
      { table_number: "2", capacity: 2, section: "indoor", shape: "circle", position_x: 140, position_y: 20 },
      { table_number: "3", capacity: 2, section: "indoor", shape: "square", position_x: 260, position_y: 20 },
      { table_number: "4", capacity: 2, section: "indoor", shape: "square", position_x: 380, position_y: 20 },
      { table_number: "5", capacity: 2, section: "indoor", shape: "circle", position_x: 500, position_y: 20 },
      { table_number: "6", capacity: 2, section: "indoor", shape: "circle", position_x: 620, position_y: 20 },
      { table_number: "7", capacity: 2, section: "indoor", shape: "square", position_x: 740, position_y: 20 },
      { table_number: "8", capacity: 2, section: "indoor", shape: "square", position_x: 860, position_y: 20 },

      // === Row 2: 4-seater dining tables (mixed) ===
      { table_number: "9", capacity: 4, section: "indoor", shape: "square", position_x: 20, position_y: 150 },
      { table_number: "10", capacity: 4, section: "indoor", shape: "rectangle", position_x: 170, position_y: 150 },
      { table_number: "11", capacity: 4, section: "indoor", shape: "circle", position_x: 340, position_y: 150 },
      { table_number: "12", capacity: 4, section: "indoor", shape: "square", position_x: 490, position_y: 150 },
      { table_number: "13", capacity: 4, section: "indoor", shape: "rectangle", position_x: 640, position_y: 150 },
      { table_number: "14", capacity: 4, section: "indoor", shape: "circle", position_x: 810, position_y: 150 },

      // === Row 3: More 4-seaters ===
      { table_number: "15", capacity: 4, section: "indoor", shape: "circle", position_x: 20, position_y: 300 },
      { table_number: "16", capacity: 4, section: "indoor", shape: "rectangle", position_x: 170, position_y: 300 },
      { table_number: "17", capacity: 4, section: "indoor", shape: "square", position_x: 340, position_y: 300 },
      { table_number: "18", capacity: 4, section: "indoor", shape: "circle", position_x: 490, position_y: 300 },
      { table_number: "19", capacity: 4, section: "indoor", shape: "rectangle", position_x: 640, position_y: 300 },
      { table_number: "20", capacity: 4, section: "indoor", shape: "square", position_x: 810, position_y: 300 },

      // === Row 4: 6-seater family tables ===
      { table_number: "21", capacity: 6, section: "indoor", shape: "rectangle", position_x: 20, position_y: 450 },
      { table_number: "22", capacity: 6, section: "indoor", shape: "circle", position_x: 200, position_y: 450 },
      { table_number: "23", capacity: 6, section: "indoor", shape: "rectangle", position_x: 380, position_y: 450 },
      { table_number: "24", capacity: 6, section: "indoor", shape: "square", position_x: 560, position_y: 450 },
      { table_number: "25", capacity: 6, section: "indoor", shape: "rectangle", position_x: 730, position_y: 450 },

      // === Row 5: 8-seater group tables ===
      { table_number: "26", capacity: 8, section: "indoor", shape: "rectangle", position_x: 20, position_y: 600 },
      { table_number: "27", capacity: 8, section: "indoor", shape: "rectangle", position_x: 230, position_y: 600 },
      { table_number: "28", capacity: 8, section: "indoor", shape: "circle", position_x: 440, position_y: 600 },
      { table_number: "29", capacity: 8, section: "indoor", shape: "rectangle", position_x: 620, position_y: 600 },

      // === Row 6: VIP / Party 10-12 seater tables ===
      { table_number: "30", capacity: 10, section: "indoor", shape: "rectangle", position_x: 20, position_y: 750 },
      { table_number: "31", capacity: 12, section: "indoor", shape: "rectangle", position_x: 260, position_y: 750 },
      { table_number: "32", capacity: 10, section: "indoor", shape: "rectangle", position_x: 510, position_y: 750 },
      { table_number: "33", capacity: 12, section: "indoor", shape: "rectangle", position_x: 750, position_y: 750 },
    ];

    const inserts = sampleTables.map(t => ({
      store_id: storeId,
      ...t,
      status: "available",
    }));

    const { error } = await supabase.from("menufy_cafe_tables").insert(inserts as any);
    if (error) {
      toast({ title: "Error generating sample", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Sample layout created!", description: "33 tables added to Indoor section" });
      fetchTables();
    }
    setIsLoading(false);
  };

  const sectionGroups = tables.reduce<Record<string, CafeTable[]>>((acc, t) => {
    const sec = t.section || "indoor";
    if (!acc[sec]) acc[sec] = [];
    acc[sec].push(t);
    return acc;
  }, {});

  const sections = ["indoor", "outdoor", "private", "rooftop", "center"];
  const sectionNames = Object.keys(sectionGroups).sort((a, b) => {
    const order = sections.indexOf(a.toLowerCase());
    const orderB = sections.indexOf(b.toLowerCase());
    return (order === -1 ? 999 : order) - (orderB === -1 ? 999 : orderB);
  });

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold">Table Management</h2>
          <p className="text-muted-foreground text-sm">
            {isLayoutLocked ? "Unlock layout to drag & arrange tables" : "✋ Drag tables to arrange your floor plan"}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button
            variant={isLayoutLocked ? "outline" : "default"}
            onClick={() => {
              setIsLayoutLocked(!isLayoutLocked);
              if (isLayoutLocked) {
                toast({ title: "Layout unlocked! Drag tables to rearrange." });
              } else {
                toast({ title: "Layout locked. Positions saved." });
              }
            }}
            size="sm"
          >
            {isLayoutLocked ? <Lock className="w-4 h-4 mr-2" /> : <Unlock className="w-4 h-4 mr-2" />}
            {isLayoutLocked ? "Unlock Layout" : "Lock Layout"}
          </Button>
          <Button variant="outline" size="sm" onClick={fetchTables} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportPlan} disabled={isExporting || tables.length === 0}>
            <Download className={`w-4 h-4 mr-2 ${isExporting ? "animate-pulse" : ""}`} />
            {isExporting ? "Exporting..." : "Export Plan"}
          </Button>
          <Button size="sm" onClick={() => setIsAddingTable(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Table
          </Button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 text-xs">
        {[
          { label: "Square", border: "hsl(var(--table-shape-square-border))", bg: "hsl(var(--table-shape-square-bg))", radius: "4px" },
          { label: "Circle", border: "hsl(var(--table-shape-circle-border))", bg: "hsl(var(--table-shape-circle-bg))", radius: "50%" },
          { label: "Rectangle", border: "hsl(var(--table-shape-rectangle-border))", bg: "hsl(var(--table-shape-rectangle-bg))", radius: "4px" },
        ].map(l => (
          <div key={l.label} className="flex items-center gap-1.5">
            <div className="w-4 h-4 shrink-0" style={{ border: `2px solid ${l.border}`, background: l.bg, borderRadius: l.radius }} />
            <span className="text-muted-foreground">{l.label}</span>
          </div>
        ))}
      </div>

      {/* Floor Plans by Section */}
      {tables.length === 0 ? (
        <div className="text-center py-12 bg-card border border-border rounded-lg">
          <Utensils className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">No tables configured</h3>
          <p className="text-muted-foreground mb-4">Add tables to start managing seating, or generate a sample layout</p>
          <div className="flex gap-3 justify-center flex-wrap">
            <Button onClick={() => setIsAddingTable(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add First Table
            </Button>
            <Button variant="outline" onClick={handleGenerateSampleLayout} disabled={isLoading}>
              <Utensils className="w-4 h-4 mr-2" />
              Generate Sample Layout
            </Button>
          </div>
        </div>
      ) : (
        <div ref={planRef} className="space-y-6 bg-background p-2 rounded-lg">
          {sectionNames.map(sec => (
            <SectionCanvas
              key={sec}
              sectionName={sec}
              tables={sectionGroups[sec]}
              isLayoutLocked={isLayoutLocked}
              onDragEnd={handleDragEnd}
              onEdit={setEditingTable}
              onDelete={(id) => setDeleteTableId(id)}
              onDuplicate={handleDuplicateTable}
              onReserve={(table) => {
                setReservingTable(table);
                setReserveForm({
                  customer_name: "",
                  customer_phone: "",
                  party_size: table.capacity || 2,
                  reservation_date: format(new Date(), "yyyy-MM-dd"),
                  time_from: "12:00",
                  time_to: "13:30",
                  notes: "",
                });
              }}
            />
          ))}
        </div>
      )}

      {/* Add Table Dialog */}
      <Dialog open={isAddingTable} onOpenChange={setIsAddingTable}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Table</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Table Number *</Label>
              <Input
                value={newTable.table_number}
                onChange={e => setNewTable({ ...newTable, table_number: e.target.value })}
                placeholder="e.g., 1, 2, A1"
              />
            </div>
            <div>
              <Label>Seating Capacity</Label>
              <Select value={newTable.capacity} onValueChange={v => setNewTable({ ...newTable, capacity: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[2, 4, 6, 8, 10, 12].map(n => (
                    <SelectItem key={n} value={n.toString()}>{n} seats</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Shape</Label>
              <div className="grid grid-cols-3 gap-2 mt-1.5">
                {([
                  { value: "square" as const, label: "Square", radius: "4px", border: "hsl(var(--table-shape-square-border))", bg: "hsl(var(--table-shape-square-bg))", selectedBorder: "hsl(var(--table-shape-square-selected-border))", selectedBg: "hsl(var(--table-shape-square-selected-bg))" },
                  { value: "circle" as const, label: "Circle", radius: "50%", border: "hsl(var(--table-shape-circle-border))", bg: "hsl(var(--table-shape-circle-bg))", selectedBorder: "hsl(var(--table-shape-circle-selected-border))", selectedBg: "hsl(var(--table-shape-circle-selected-bg))" },
                  { value: "rectangle" as const, label: "Rectangle", radius: "4px", border: "hsl(var(--table-shape-rectangle-border))", bg: "hsl(var(--table-shape-rectangle-bg))", selectedBorder: "hsl(var(--table-shape-rectangle-selected-border))", selectedBg: "hsl(var(--table-shape-rectangle-selected-bg))" },
                ]).map(s => (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => setNewTable({ ...newTable, shape: s.value })}
                    className="flex flex-col items-center gap-1.5 p-3 rounded-lg border-2 transition-all"
                    style={{
                      borderColor: newTable.shape === s.value ? s.selectedBorder : 'hsl(var(--border))',
                      backgroundColor: newTable.shape === s.value ? s.selectedBg : 'transparent',
                    }}
                  >
                    <div
                      className="shrink-0"
                      style={{
                        border: `2px solid ${s.border}`,
                        background: s.bg,
                        borderRadius: s.radius,
                        width: s.value === "rectangle" ? "40px" : "32px",
                        height: "32px",
                      }}
                    />
                    <span className="text-xs font-medium">{s.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label>Section</Label>
              <Select value={newTable.section} onValueChange={v => setNewTable({ ...newTable, section: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {sections.map(s => (
                    <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleAddTable} className="w-full">Add Table</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Table Dialog */}
      <Dialog open={!!editingTable} onOpenChange={() => setEditingTable(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Table</DialogTitle>
          </DialogHeader>
          {editingTable && (
            <div className="space-y-4">
              <div>
                <Label>Table Number</Label>
                <Input
                  value={editingTable.table_number}
                  onChange={e => setEditingTable({ ...editingTable, table_number: e.target.value })}
                />
              </div>
              <div>
                <Label>Seating Capacity</Label>
                <Select value={editingTable.capacity.toString()} onValueChange={v => setEditingTable({ ...editingTable, capacity: parseInt(v) })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[2, 4, 6, 8, 10, 12].map(n => (
                      <SelectItem key={n} value={n.toString()}>{n} seats</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Shape</Label>
                <div className="grid grid-cols-3 gap-2 mt-1.5">
                  {([
                    { value: "square" as const, label: "Square", radius: "4px", border: "hsl(var(--table-shape-square-border))", bg: "hsl(var(--table-shape-square-bg))", selectedBorder: "hsl(var(--table-shape-square-selected-border))", selectedBg: "hsl(var(--table-shape-square-selected-bg))" },
                    { value: "circle" as const, label: "Circle", radius: "50%", border: "hsl(var(--table-shape-circle-border))", bg: "hsl(var(--table-shape-circle-bg))", selectedBorder: "hsl(var(--table-shape-circle-selected-border))", selectedBg: "hsl(var(--table-shape-circle-selected-bg))" },
                    { value: "rectangle" as const, label: "Rectangle", radius: "4px", border: "hsl(var(--table-shape-rectangle-border))", bg: "hsl(var(--table-shape-rectangle-bg))", selectedBorder: "hsl(var(--table-shape-rectangle-selected-border))", selectedBg: "hsl(var(--table-shape-rectangle-selected-bg))" },
                  ]).map(s => {
                    const currentShape = getShapeFromTable(editingTable);
                    return (
                      <button
                        key={s.value}
                        type="button"
                        onClick={() => {
                          setEditingTable({ ...editingTable, shape: s.value });
                        }}
                        className="flex flex-col items-center gap-1.5 p-3 rounded-lg border-2 transition-all"
                        style={{
                          borderColor: currentShape === s.value ? s.selectedBorder : 'hsl(var(--border))',
                          backgroundColor: currentShape === s.value ? s.selectedBg : 'transparent',
                        }}
                      >
                        <div
                          className="shrink-0"
                          style={{
                            border: `2px solid ${s.border}`,
                            background: s.bg,
                            borderRadius: s.radius,
                            width: s.value === "rectangle" ? "40px" : "32px",
                            height: "32px",
                          }}
                        />
                        <span className="text-xs font-medium">{s.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <Label>Section</Label>
                <Select value={editingTable.section || "indoor"} onValueChange={v => setEditingTable({ ...editingTable, section: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {sections.map(s => (
                      <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleUpdateTable} className="w-full">Save Changes</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reserve Table Dialog */}
      <Dialog open={!!reservingTable} onOpenChange={() => setReservingTable(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Reserve Table {reservingTable?.table_number}
              {reservingTable?.section ? ` (${reservingTable.section})` : ""}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Customer Name *</Label>
              <Input
                value={reserveForm.customer_name}
                onChange={e => setReserveForm({ ...reserveForm, customer_name: e.target.value })}
                placeholder="Enter customer name"
              />
            </div>
            <div>
              <Label>Phone</Label>
              <Input
                value={reserveForm.customer_phone}
                onChange={e => setReserveForm({ ...reserveForm, customer_phone: e.target.value })}
                placeholder="Phone number"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Party Size</Label>
                <Input
                  type="number"
                  min={1}
                  value={reserveForm.party_size}
                  onChange={e => setReserveForm({ ...reserveForm, party_size: parseInt(e.target.value) || 1 })}
                />
              </div>
              <div>
                <Label>Date *</Label>
                <Input
                  type="date"
                  value={reserveForm.reservation_date}
                  onChange={e => setReserveForm({ ...reserveForm, reservation_date: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>From Time *</Label>
                <Input
                  type="time"
                  value={reserveForm.time_from}
                  onChange={e => setReserveForm({ ...reserveForm, time_from: e.target.value })}
                />
              </div>
              <div>
                <Label>To Time *</Label>
                <Input
                  type="time"
                  value={reserveForm.time_to}
                  onChange={e => setReserveForm({ ...reserveForm, time_to: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label>Notes</Label>
              <Input
                value={reserveForm.notes}
                onChange={e => setReserveForm({ ...reserveForm, notes: e.target.value })}
                placeholder="Special requests, allergies, etc."
              />
            </div>
            <Button
              className="w-full"
              onClick={async () => {
                if (!reserveForm.customer_name || !reservingTable) {
                  toast({ title: "Customer name is required", variant: "destructive" });
                  return;
                }
                if (reserveForm.time_from >= reserveForm.time_to) {
                  toast({ title: "End time must be after start time", variant: "destructive" });
                  return;
                }
                // Calculate duration
                const [fh, fm] = reserveForm.time_from.split(":").map(Number);
                const [th, tm] = reserveForm.time_to.split(":").map(Number);
                const duration = (th * 60 + tm) - (fh * 60 + fm);

                const { error } = await supabase.from("menufy_table_reservations").insert({
                  store_id: storeId,
                  table_id: reservingTable.id,
                  customer_name: reserveForm.customer_name,
                  customer_phone: reserveForm.customer_phone || null,
                  party_size: reserveForm.party_size,
                  reservation_date: reserveForm.reservation_date,
                  reservation_time: reserveForm.time_from,
                  duration_minutes: duration,
                  notes: reserveForm.notes ? `${reserveForm.notes} | Time: ${reserveForm.time_from} - ${reserveForm.time_to}` : `Time: ${reserveForm.time_from} - ${reserveForm.time_to}`,
                  status: "confirmed",
                });
                if (error) {
                  toast({ title: "Failed to create reservation", description: error.message, variant: "destructive" });
                  return;
                }
                // Status is computed dynamically based on reservation time window
                toast({ title: `Table ${reservingTable.table_number} reserved!` });
                setReservingTable(null);
                fetchTables();
              }}
            >
              Reserve Table
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTableId} onOpenChange={(open) => !open && setDeleteTableId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Table?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete table {tables.find(t => t.id === deleteTableId)?.table_number}. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteTable} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
