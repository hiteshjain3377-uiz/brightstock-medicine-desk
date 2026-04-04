import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatSoftwareLabel } from "@/lib/software-label";
import { Layers } from "lucide-react";

interface SoftwareOption {
  slug: string;
  name: string;
}

interface SoftwareFilterProps {
  value: string;
  onChange: (slug: string) => void;
  className?: string;
}

export const useSoftwareOptions = () => {
  const [options, setOptions] = useState<SoftwareOption[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase
        .from("connected_products" as any)
        .select("product_slug, product_name, is_active")
        .eq("is_active", true)
        .order("product_name");

      if (data) {
        setOptions(
          (data as any[]).map((p) => ({
            slug: p.product_slug,
            name: p.product_name,
          }))
        );
      }
      setLoading(false);
    };
    fetch();
  }, []);

  return { options, loading };
};

export const SoftwareFilter = ({ value, onChange, className }: SoftwareFilterProps) => {
  const { options, loading } = useSoftwareOptions();

  if (loading || options.length === 0) return null;

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={className ?? "w-[200px] h-9"}>
        <div className="flex items-center gap-2">
          <Layers className="h-3.5 w-3.5 text-muted-foreground" />
          <SelectValue placeholder="All Softwares" />
        </div>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">All Softwares</SelectItem>
        {options.map((opt) => (
          <SelectItem key={opt.slug} value={opt.slug}>
            {formatSoftwareLabel(opt.slug)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
