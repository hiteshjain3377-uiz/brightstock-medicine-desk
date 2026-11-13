import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Building2 } from "lucide-react";

interface Branch {
  id: string;
  name: string;
}

interface Props {
  primaryStoreId: string;
  connectedStoreIds: string[];
  connectedBranches?: Array<{ storeId: string; label: string }>;
  onBranchChange: (storeIds: string[]) => void;
  className?: string;
  placeholder?: string;
}

export function BranchFilterDropdown({ 
  primaryStoreId, 
  connectedStoreIds, 
  connectedBranches = [],
  onBranchChange,
  className,
  placeholder = "All Branches"
}: Props) {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedId, setSelectedId] = useState<string>("all");

  useEffect(() => {
    const loadBranches = async () => {
      const allIds = Array.from(new Set([primaryStoreId, ...connectedStoreIds].filter(Boolean)));
      if (allIds.length === 0) return;

      const { data } = await supabase
        .from("medico_stores")
        .select("id, name")
        .in("id", allIds);

      const namesById = new Map((data || []).map(branch => [branch.id, branch.name]));
      connectedBranches.forEach(branch => {
        if (branch.storeId && branch.label) namesById.set(branch.storeId, branch.label);
      });

      const resolved = allIds
        .filter(id => id !== primaryStoreId) // Remove primary store from list
        .map(id => ({
          id,
          name: namesById.get(id) || "Connected branch",
        }));

      if (resolved.length > 0) {
        const sorted = resolved.sort((a, b) => a.name.localeCompare(b.name));
        setBranches(sorted);
      } else {
        setBranches([]);
      }
    };
    loadBranches();
  }, [primaryStoreId, connectedStoreIds, connectedBranches]);

  const handleChange = (val: string) => {
    setSelectedId(val);
    if (val === "all") {
      onBranchChange([primaryStoreId, ...connectedStoreIds]);
    } else {
      onBranchChange([val]);
    }
  };

  if (connectedStoreIds.length === 0) return null;

  return (
    <div className={className}>
      <Select value={selectedId} onValueChange={handleChange}>
        <SelectTrigger className="w-[200px] h-9">
          <Building2 className="w-4 h-4 mr-2 text-muted-foreground" />
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{placeholder}</SelectItem>
          {branches.map((b) => (
            <SelectItem key={b.id} value={b.id}>
              {b.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
