import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Globe, Plus, Trash2, X, Check } from "lucide-react";

interface Aggregator {
  id: string;
  name: string;
  is_active: boolean;
}

export const FoodAggregatorsCard = ({ storeId }: { storeId: string }) => {
  const { toast } = useToast();
  const [aggregators, setAggregators] = useState<Aggregator[]>([]);
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Aggregator | null>(null);

  useEffect(() => {
    fetchAggregators();
  }, [storeId]);

  const fetchAggregators = async () => {
    const { data } = await supabase
      .from("SALEzy_food_aggregators")
      .select("id, name, is_active")
      .eq("store_id", storeId)
      .order("created_at");
    setAggregators((data as Aggregator[]) || []);
  };

  const addAggregator = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const { error } = await supabase
      .from("SALEzy_food_aggregators")
      .insert({ store_id: storeId, name: trimmed } as any);
    if (!error) {
      toast({ title: `"${trimmed}" added` });
      setNewName("");
      setAdding(false);
      fetchAggregators();
    }
  };

  const toggleAggregator = async (agg: Aggregator) => {
    await supabase
      .from("SALEzy_food_aggregators")
      .update({ is_active: !agg.is_active } as any)
      .eq("id", agg.id);
    fetchAggregators();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await supabase.from("SALEzy_food_aggregators").delete().eq("id", deleteTarget.id);
    toast({ title: `"${deleteTarget.name}" removed` });
    setDeleteTarget(null);
    fetchAggregators();
  };

  return (
    <>
      <Card className="md:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5" />
            Food Aggregators
          </CardTitle>
          <CardDescription>
            Add your food delivery platforms (e.g., Zomato, Swiggy, Uber Eats) to use them in POS phone orders
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {aggregators.length > 0 ? (
            <div className="space-y-2">
              {aggregators.map((agg) => (
                <div key={agg.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <Globe className="w-4 h-4 text-muted-foreground" />
                    <span className="font-medium text-sm">{agg.name}</span>
                    {!agg.is_active && (
                      <Badge variant="secondary" className="text-xs">Disabled</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={agg.is_active}
                      onCheckedChange={() => toggleAggregator(agg)}
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-destructive hover:text-destructive"
                      onClick={() => setDeleteTarget(agg)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              No food aggregators added yet. Add your first one below.
            </p>
          )}

          {adding ? (
            <div className="flex gap-2 items-end">
              <div className="flex-1 space-y-1">
                <Label className="text-xs">Platform Name</Label>
                <Input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Zomato, Swiggy, Uber Eats"
                  className="h-9"
                  autoFocus
                  onKeyDown={(e) => e.key === "Enter" && addAggregator()}
                />
              </div>
              <Button size="sm" className="h-9" onClick={addAggregator}>
                <Check className="w-4 h-4" />
              </Button>
              <Button size="sm" variant="ghost" className="h-9" onClick={() => { setAdding(false); setNewName(""); }}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          ) : (
            <Button size="sm" variant="outline" className="gap-2" onClick={() => setAdding(true)}>
              <Plus className="w-4 h-4" /> Add Platform
            </Button>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={!!deleteTarget} onOpenChange={(v) => { if (!v) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteTarget?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove this food aggregator. Existing orders tagged with this platform will keep their label.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
