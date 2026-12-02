import { Briefcase, Package, Truck } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ExpensesOperational } from "@/components/local/ExpensesOperational";
import { ExpensesInventory } from "@/components/local/ExpensesInventory";
import { ExpensesVendors } from "@/components/local/ExpensesVendors";

/** Local-plan Expenses tab: operational costs, inventory purchases and vendors, all saved on this device. */
export function ExpensesTab({ storeId }: { storeId: string }) {
  return (
    <div className="min-w-0 space-y-4">
      <div data-admin-page-header>
        <h2 className="text-xl font-bold sm:text-2xl">Expenses</h2>
        <p className="text-sm text-muted-foreground">
          Track operational costs, inventory purchases and vendors. Saved on this device.
        </p>
      </div>

      <Tabs defaultValue="operational" className="min-w-0">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
          <TabsTrigger value="operational" className="gap-2">
            <Briefcase className="h-4 w-4" />
            Operational
          </TabsTrigger>
          <TabsTrigger value="inventory" className="gap-2">
            <Package className="h-4 w-4" />
            Inventory
          </TabsTrigger>
          <TabsTrigger value="vendors" className="gap-2">
            <Truck className="h-4 w-4" />
            Vendors
          </TabsTrigger>
        </TabsList>

        <TabsContent value="operational" className="min-w-0">
          <ExpensesOperational storeId={storeId} />
        </TabsContent>
        <TabsContent value="inventory" className="min-w-0">
          <ExpensesInventory storeId={storeId} />
        </TabsContent>
        <TabsContent value="vendors" className="min-w-0">
          <ExpensesVendors storeId={storeId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
