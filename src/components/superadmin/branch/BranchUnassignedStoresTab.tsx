import { useState } from "react";
import { Check, ChevronsUpDown, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";
import type { Branch, StoreRecord } from "./types";

interface BranchUnassignedStoresTabProps {
  selectedBranch: Branch | null;
  branches: Branch[];
  stores: StoreRecord[];
  assignStoreToBranch: (storeId: string, branchId: string | null) => void;
}

export const BranchUnassignedStoresTab = ({
  selectedBranch,
  branches,
  stores,
  assignStoreToBranch,
}: BranchUnassignedStoresTabProps) => {
  const [openStoreId, setOpenStoreId] = useState<string | null>(null);
  const unassignedStores = stores.filter((store) => !store.branch_id);

  if (!selectedBranch) {
    return (
      <Card className="border-border/70 bg-card shadow-card">
        <CardContent className="flex min-h-[220px] flex-col items-center justify-center gap-3 p-6 text-center">
          <div className="rounded-3xl border border-border/70 bg-secondary/30 p-4 text-primary">
            <Store className="h-6 w-6" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-foreground">No branch selected</h3>
            <p className="mt-1 text-sm text-muted-foreground">Select a branch first, then assign unassigned stores to it.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden rounded-[28px] border-border/70 bg-card shadow-card">
      <CardHeader className="border-b border-border/60 bg-secondary/20">
        <CardTitle className="flex items-center gap-2 text-xl">
          <Store className="h-5 w-5 text-primary" />
          Unassigned Stores
        </CardTitle>
        <CardDescription>Assign stores with no branch to any branch using the dropdown.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 p-6">
        {unassignedStores.length === 0 ? (
          <p className="text-sm text-muted-foreground">No unassigned stores available.</p>
        ) : (
          unassignedStores.map((store) => (
            <div
              key={store.id}
              className="flex flex-col gap-4 rounded-3xl border border-border/70 bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-foreground">{store.name}</p>
                <p className="text-xs text-muted-foreground">Not assigned to any branch</p>
              </div>

              <Popover open={openStoreId === store.id} onOpenChange={(open) => setOpenStoreId(open ? store.id : null)}>
                <PopoverTrigger asChild>
                  <Button variant="outline" role="combobox" className="w-full justify-between rounded-2xl sm:w-[220px]">
                    Assign
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[260px] p-0" align="end">
                  <Command>
                    <CommandInput placeholder="Search branch..." />
                    <CommandList>
                      <CommandEmpty>No branch found.</CommandEmpty>
                      <CommandGroup>
                        {branches.map((branch) => (
                          <CommandItem
                            key={branch.id}
                            value={branch.name}
                            onSelect={() => {
                              void assignStoreToBranch(store.id, branch.id);
                              setOpenStoreId(null);
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                branch.id === selectedBranch.id ? "opacity-100" : "opacity-0",
                              )}
                            />
                            {branch.name}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
};