import { ChevronRight, GitBranch } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { Branch, StoreRecord } from "./types";

interface BranchListProps {
  branches: Branch[];
  stores: StoreRecord[];
  selectedBranchId: string | null;
  onSelect: (branchId: string) => void;
}

export const BranchList = ({ branches, stores, selectedBranchId, onSelect }: BranchListProps) => {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 px-1">
        <GitBranch className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-bold text-foreground">All Branches</h3>
      </div>
      <ScrollArea className="h-[400px]">
        <div className="space-y-1">
          {branches.map((branch) => {
            const count = stores.filter((store) => store.branch_id === branch.id).length;
            const active = branch.id === selectedBranchId;

            return (
              <button
                key={branch.id}
                type="button"
                onClick={() => onSelect(branch.id)}
                className={cn(
                  "group flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left transition-all",
                  active
                    ? "border-primary/40 bg-secondary/30"
                    : "border-transparent hover:border-border hover:bg-muted/30",
                )}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">{branch.name}</p>
                  <p className="flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span>{count} stores</span>
                    <span>•</span>
                    <span>{branch.external_access_enabled ? "Live" : "Private"}</span>
                  </p>
                </div>
                <ChevronRight className={cn("h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform", active && "translate-x-0.5 text-primary")} />
              </button>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
};
