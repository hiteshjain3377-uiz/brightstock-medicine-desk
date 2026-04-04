import { Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Branch, StoreRecord } from "./types";

interface BranchDetailsProps {
  selectedBranch: Branch;
  branchStores: StoreRecord[];
  assignStoreToBranch: (storeId: string, branchId: string | null) => void;
}

export const BranchDetails = ({
  selectedBranch,
  branchStores,
  assignStoreToBranch,
}: BranchDetailsProps) => {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Store className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-bold text-foreground">Connected Stores</h3>
        <span className="text-xs text-muted-foreground">({branchStores.length})</span>
      </div>
      {branchStores.length === 0 ? (
        <p className="text-xs text-muted-foreground">No stores assigned yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="px-4 py-2 text-left text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">Store</th>
                <th className="px-4 py-2 text-left text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">Branch</th>
                <th className="px-4 py-2 text-right text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground"></th>
              </tr>
            </thead>
            <tbody>
              {branchStores.map((store) => (
                <tr key={store.id} className="border-b border-border/50 last:border-0 transition-colors hover:bg-muted/30">
                  <td className="px-4 py-2 font-semibold text-foreground">{store.name}</td>
                  <td className="px-4 py-2 text-xs text-muted-foreground">{selectedBranch.name}</td>
                  <td className="px-4 py-2 text-right">
                    <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => assignStoreToBranch(store.id, null)}>
                      Remove
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};