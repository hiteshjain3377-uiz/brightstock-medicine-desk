import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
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
      // Fetch stores linked TO this store (where this is primary)
      const { data: linkedToMe, error: error1 } = await supabase
        .from("linked_stores")
        .select(`
          id,
          store:linked_store_id (id, name)
        `)
        .eq("primary_store_id", currentStoreId);

      // Fetch stores that linked this store (where this is linked)
      const { data: linkedFromMe, error: error2 } = await supabase
        .from("linked_stores")
        .select(`
          id,
          store:primary_store_id (id, name)
        `)
        .eq("linked_store_id", currentStoreId);

      if (error1) console.error("Error fetching linked stores:", error1);
      if (error2) console.error("Error fetching parent stores:", error2);

      const allLinked = [
        ...(linkedToMe || []),
        ...(linkedFromMe || [])
      ].map((item: any) => ({
        id: item.id,
        store: item.store
      })) as LinkedStore[];

      // Remove duplicates
      const uniqueStores = allLinked.filter((store, index, self) =>
        index === self.findIndex((s) => s.store.id === store.store.id)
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
