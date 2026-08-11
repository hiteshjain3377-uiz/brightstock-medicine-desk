import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Store, ChevronDown, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownCatalog,
  DropdownCatalogContent,
  DropdownCatalogItem,
  DropdownCatalogTrigger,
  DropdownCatalogSeparator,
  DropdownCatalogLabel,
} from "@/components/ui/dropdown-catalog";
import { cn } from "@/lib/utils";
import { StoreSwitchDialog } from "./StoreSwitchDialog";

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
  const [linkedStores, setLinkedStores] = useState<LinkedStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [switchDialogOpen, setSwitchDialogOpen] = useState(false);
  const [targetStore, setTargetStore] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    fetchLinkedStores();
  }, [currentStoreId]);

  const fetchLinkedStores = async () => {
    try {
      const { data: linkedToMe, error: error1 } = await supabase
        .from("SALEzy_linked_stores")
        .select("id, linked_store_id")
        .eq("primary_store_id", currentStoreId);

      const { data: linkedFromMe, error: error2 } = await supabase
        .from("SALEzy_linked_stores")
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
          .from("SALEzy_stores")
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
    setTargetStore(store);
    setSwitchDialogOpen(true);
  };

  // If no linked stores, don't show dropdown
  if (!loading && linkedStores.length === 0) {
    return null;
  }

  if (collapsed) {
    return (
      <>
        <DropdownCatalog>
          <DropdownCatalogTrigger asChild>
            <Button variant="ghost" size="icon" className="w-full">
              <Store className="w-4 h-4" />
            </Button>
          </DropdownCatalogTrigger>
          <DropdownCatalogContent side="right" align="start" className="w-56">
            <DropdownCatalogLabel>Switch Store</DropdownCatalogLabel>
            <DropdownCatalogSeparator />
            <DropdownCatalogItem disabled className="flex items-center justify-between">
              <span className="truncate">{currentStoreName}</span>
              <Check className="w-4 h-4 text-primary" />
            </DropdownCatalogItem>
            {linkedStores.map((linked) => (
              <DropdownCatalogItem
                key={linked.store.id}
                onClick={() => handleSwitchStore(linked.store)}
                className="cursor-pointer"
              >
                <span className="truncate">{linked.store.name}</span>
              </DropdownCatalogItem>
            ))}
          </DropdownCatalogContent>
        </DropdownCatalog>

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
      <DropdownCatalog>
        <DropdownCatalogTrigger asChild>
          <Button variant="ghost" className="w-full justify-between px-2 h-auto py-1">
            <div className="flex items-center gap-2 min-w-0">
              <Store className="w-4 h-4 shrink-0 text-muted-foreground" />
              <span className="text-xs font-normal text-muted-foreground truncate">
                {currentStoreName}
              </span>
            </div>
            <ChevronDown className="w-3 h-3 shrink-0 text-muted-foreground" />
          </Button>
        </DropdownCatalogTrigger>
        <DropdownCatalogContent align="start" className="w-56">
          <DropdownCatalogLabel>Switch Store</DropdownCatalogLabel>
          <DropdownCatalogSeparator />
          <DropdownCatalogItem disabled className="flex items-center justify-between">
            <span className="truncate">{currentStoreName}</span>
            <Check className="w-4 h-4 text-primary" />
          </DropdownCatalogItem>
          {linkedStores.map((linked) => (
            <DropdownCatalogItem
              key={linked.store.id}
              onClick={() => handleSwitchStore(linked.store)}
              className="cursor-pointer"
            >
              <span className="truncate">{linked.store.name}</span>
            </DropdownCatalogItem>
          ))}
        </DropdownCatalogContent>
      </DropdownCatalog>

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
