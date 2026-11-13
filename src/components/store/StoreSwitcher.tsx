import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Store, ChevronDown, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { StoreSwitchDialog } from "./StoreSwitchDialog";
import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";

interface StoreSwitcherProps {
  currentStoreId: string;
  currentStoreName: string;
  collapsed?: boolean;
}

interface LinkedStore {
  id: string;
  store: {
    id: string;
    name: string;
  };
}

export const StoreSwitcher = ({ currentStoreId, currentStoreName, collapsed = false }: StoreSwitcherProps) => {
  const { hasFeature, tier } = useSubscriptionTier(currentStoreId);
  const [linkedStores, setLinkedStores] = useState<LinkedStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [switchDialogOpen, setSwitchDialogOpen] = useState(false);
  const [targetStore, setTargetStore] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    if (!hasFeature("Multi-Store Management")) { setLinkedStores([]); return; }
    fetchLinkedStores();
  }, [currentStoreId, tier]);

  const fetchLinkedStores = async () => {
    try {
      const { data: linkedToMe, error: error1 } = await supabase
        .from("medico_linked_stores")
        .select("id, linked_store_id")
        .eq("primary_store_id", currentStoreId);

      const { data: linkedFromMe, error: error2 } = await supabase
        .from("medico_linked_stores")
        .select("id, primary_store_id")
        .eq("linked_store_id", currentStoreId);

      if (error1) console.error("Error fetching linked stores:", error1);
      if (error2) console.error("Error fetching parent stores:", error2);

      const otherIds = Array.from(
        new Set([
          ...((linkedToMe || []) as any[]).map((r) => r.linked_store_id),
          ...((linkedFromMe || []) as any[]).map((r) => r.primary_store_id),
        ])
      ).filter(Boolean);

      let storesById: Record<string, { id: string; name: string }> = {};
      if (otherIds.length > 0) {
        const { data: stores } = await supabase
          .from("medico_stores")
          .select("id, name")
          .in("id", otherIds);
        storesById = Object.fromEntries(
          (stores || []).map((s: any) => [s.id, s as { id: string; name: string }])
        );
      }

      const allLinked: LinkedStore[] = [
        ...((linkedToMe || []) as any[]).map((r) => ({
          id: r.id,
          store: storesById[r.linked_store_id],
        })),
        ...((linkedFromMe || []) as any[]).map((r) => ({
          id: r.id,
          store: storesById[r.primary_store_id],
        })),
      ].filter((x) => x.store);

      const uniqueStores = allLinked.filter(
        (store, index, self) => index === self.findIndex((s) => s.store.id === store.store.id)
      );

      setLinkedStores(uniqueStores);
    } catch (error) {
      console.error("Error fetching linked stores:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchStore = (store: { id: string; name: string }) => {
    if (!hasFeature("Multi-Store Management")) return;
    setTargetStore(store);
    setSwitchDialogOpen(true);
  };

  // If no linked stores, don't show dropdown
  if (!hasFeature("Multi-Store Management") || (!loading && linkedStores.length === 0)) {
    return null;
  }

  if (collapsed) {
    return (
      <>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="w-full">
              <Store className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" align="start" className="w-56">
            <DropdownMenuLabel>Switch Store</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled className="flex items-center justify-between">
              <span className="truncate">{currentStoreName}</span>
              <Check className="w-4 h-4 text-primary" />
            </DropdownMenuItem>
            {linkedStores.map((linked) => (
              <DropdownMenuItem
                key={linked.store.id}
                onClick={() => handleSwitchStore(linked.store)}
                className="cursor-pointer"
              >
                <span className="truncate">{linked.store.name}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {targetStore && (
          <StoreSwitchDialog
            open={switchDialogOpen}
            onOpenChange={setSwitchDialogOpen}
            currentStoreId={currentStoreId}
            currentStoreName={currentStoreName}
            targetStore={targetStore}
          />
        )}
      </>
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="w-full justify-between px-2 h-auto py-1">
            <div className="flex items-center gap-2 min-w-0">
              <Store className="w-4 h-4 shrink-0 text-muted-foreground" />
              <span className="text-xs font-normal text-muted-foreground truncate">
                {currentStoreName}
              </span>
            </div>
            <ChevronDown className="w-3 h-3 shrink-0 text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          <DropdownMenuLabel>Switch Store</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled className="flex items-center justify-between">
            <span className="truncate">{currentStoreName}</span>
            <Check className="w-4 h-4 text-primary" />
          </DropdownMenuItem>
          {linkedStores.map((linked) => (
            <DropdownMenuItem
              key={linked.store.id}
              onClick={() => handleSwitchStore(linked.store)}
              className="cursor-pointer"
            >
              <span className="truncate">{linked.store.name}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {targetStore && (
        <StoreSwitchDialog
          open={switchDialogOpen}
          onOpenChange={setSwitchDialogOpen}
          currentStoreId={currentStoreId}
          currentStoreName={currentStoreName}
          targetStore={targetStore}
        />
      )}
    </>
  );
};
