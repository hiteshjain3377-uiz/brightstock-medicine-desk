import type { LucideIcon } from "lucide-react";
import { CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * Shared header for every card on Settings → Modules, so all module cards use the same sizes:
 * title text-base semibold, icon 20px, one-line subtitle, pb-4 below the header.
 */
export function ModuleCardHeader({ icon: Icon, title, description }: { icon: LucideIcon; title: string; description?: string }) {
  return (
    <CardHeader className="space-y-1 pb-4">
      <CardTitle className="flex items-center gap-2 text-base font-semibold leading-tight">
        <Icon className="h-5 w-5 shrink-0" />
        <span className="min-w-0 break-words">{title}</span>
      </CardTitle>
      {description && <CardDescription className="text-sm truncate">{description}</CardDescription>}
    </CardHeader>
  );
}
