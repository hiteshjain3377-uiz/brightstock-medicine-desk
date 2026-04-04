import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import Index from "./pages/Index";
import SuperAdminLogin from "./pages/SuperAdminLogin";
import SuperAdminDashboard from "./pages/SuperAdminDashboard";
import AdminLogin from "./pages/AdminLogin";
import AdminDashboard from "./pages/AdminDashboard";
import DigitalMenu from "./pages/DigitalMenu";
import BillView from "./pages/BillView";
import SubscriptionCheckout from "./pages/SubscriptionCheckout";
import SubscriptionPage from "./pages/SubscriptionPage";
import CreateStore from "./pages/CreateStore";
import LoyaltyBenefits from "./pages/LoyaltyBenefits";
import EmployeeCashCounter from "./pages/EmployeeCashCounter";
import SharedMenuManagement from "./pages/SharedMenuManagement";
import SharedInventoryManagement from "./pages/SharedInventoryManagement";
import SharedOrderManagement from "./pages/SharedOrderManagement";
import SharedKitchenDisplay from "./pages/SharedKitchenDisplay";
import SharedFinancialAccounting from "./pages/SharedFinancialAccounting";
import SharedReservationManagement from "./pages/SharedReservationManagement";
import CustomerReservation from "./pages/CustomerReservation";

import SharedTicketManagement from "./pages/SharedTicketManagement";
import HeadAdminLogin from "./pages/HeadAdminLogin";
import HeadAdminDashboard from "./pages/HeadAdminDashboard";
import NotFound from "./pages/NotFound";
import { OfflineIndicator } from "./components/OfflineIndicator";

const queryClient = new QueryClient();

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} forcedTheme="light">
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/super-admin/login" element={<SuperAdminLogin />} />
            <Route path="/super-admin/dashboard" element={<SuperAdminDashboard />} />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
            <Route path="/menu/:slug" element={<DigitalMenu />} />
            <Route path="/bill/:storeSlug/:orderNumber" element={<BillView />} />
            <Route path="/checkout/subscription" element={<SubscriptionCheckout />} />
            <Route path="/subscription" element={<SubscriptionPage />} />
            <Route path="/subscription/checkout" element={<SubscriptionCheckout />} />
            <Route path="/create-store" element={<CreateStore />} />
            <Route path="/loyalty-benefits" element={<LoyaltyBenefits />} />
            <Route path="/shared/menu/:storeId" element={<SharedMenuManagement />} />
            <Route path="/shared/inventory/:storeId" element={<SharedInventoryManagement />} />
            <Route path="/shared/orders/:storeId" element={<SharedOrderManagement />} />
            <Route path="/shared/kitchen/:storeId" element={<SharedKitchenDisplay />} />
            <Route path="/shared/accounting/:storeId" element={<SharedFinancialAccounting />} />
            <Route path="/shared/reservations/:storeId" element={<SharedReservationManagement />} />
            <Route path="/cash-counter/:storeId/:counterName" element={<EmployeeCashCounter />} />
            <Route path="/reserve/:storeSlug" element={<CustomerReservation />} />

            <Route path="/head-admin/login" element={<HeadAdminLogin />} />
            <Route path="/head-admin/dashboard" element={<HeadAdminDashboard />} />
            <Route path="/director" element={<SharedTicketManagement />} />
            <Route path="/shared/tickets" element={<SharedTicketManagement />} />
            <Route path="/shared/tickets/:branchSlug" element={<SharedTicketManagement />} />
            <Route path="/shared/management" element={<SharedTicketManagement />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
        <OfflineIndicator />
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
