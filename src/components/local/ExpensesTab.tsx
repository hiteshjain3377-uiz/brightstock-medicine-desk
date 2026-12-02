import { Briefcase, ChevronRight, Package, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface ExpensesTabProps {
  /** Switches the admin dashboard to one of the expense tabs. */
  onNavigate: (tab: string) => void;
}

const SECTIONS = [
  {
    id: "operational-expenses",
    label: "Operational Expenses",
    description: "Rent, utilities, salaries and other running costs.",
    icon: Briefcase,
  },
  {
    id: "inventory-expenses",
    label: "Inventory Expenses",
    description: "Stock purchases, receipts and stock items.",
    icon: Package,
  },
  {
    id: "vendors",
    label: "Vendors",
    description: "Suppliers, payments made and dues owed.",
    icon: Truck,
  },
];

/** Local-plan Expenses tab: overview that opens each expense section on its own admin tab. */
export function ExpensesTab({ onNavigate }: ExpensesTabProps) {
  return (
    <div className="min-w-0 space-y-4">
      <div data-admin-page-header>
        <h2 className="text-xl font-bold sm:text-2xl">Expenses</h2>
        <p className="text-sm text-muted-foreground">
          Pick a section to manage it. Everything is saved on this device.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {SECTIONS.map((s) => (
          <Card key={s.id} className="min-w-0">
            <CardContent className="flex h-full flex-col gap-3 p-4">
              <div className="flex items-center gap-2 font-semibold">
                <s.icon className="h-4 w-4 shrink-0 text-primary" />
                <span className="break-words">{s.label}</span>
              </div>
              <p className="flex-1 text-sm text-muted-foreground">{s.description}</p>
              <Button variant="outline" className="w-full justify-between" onClick={() => onNavigate(s.id)}>
                Open {s.label}
                <ChevronRight className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
