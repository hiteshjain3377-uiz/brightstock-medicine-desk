import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, HashRouter, Routes, Route, Navigate } from "react-router-dom";

const IS_DESKTOP = typeof __APP_TARGET__ !== "undefined" && __APP_TARGET__ === "desktop";
// The installed desktop app loads from a local file host, so it uses hash routes and starts at admin sign-in.
const AppRouter = IS_DESKTOP ? HashRouter : BrowserRouter;
import { ThemeProvider } from "next-themes";
import { lazy, Suspense, ComponentType } from "react";
import Index from "./pages/Index";
import { OfflineBanner } from "./components/offline/OfflineBanner";
import { StoreSignupGate } from "./components/StoreSignupGate";
import { loadRoute } from "@/lib/route-import";
import { RouteLoadBoundary } from "@/components/RouteLoadBoundary";

// Auto-recover from "Failed to fetch dynamically imported module" caused by
// stale hashed chunk names after a redeploy. We force a one-time hard reload
// so the browser fetches the new index.html and current chunk hashes.
function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
) {
  return lazy(() => loadRoute(factory));
}

// Lazy-load heavy / less-frequently-hit routes so the initial bundle is small
// and public links (QR catalog, bill, loyalty card) open fast.
const AdminLogin = lazyWithRetry(() => import("./pages/AdminLogin"));
const AdminDashboard = lazyWithRetry(() => import("./pages/AdminDashboard"));
const DemoDashboard = lazyWithRetry(() => import("./pages/DemoDashboard"));
const DigitalCatalog = lazyWithRetry(() => import("./pages/DigitalMenu"));
const BillView = lazyWithRetry(() => import("./pages/BillView"));
const SubscriptionCheckout = lazyWithRetry(() => import("./pages/SubscriptionCheckout"));
const SubscriptionPage = lazyWithRetry(() => import("./pages/SubscriptionPage"));
const AddonCheckout = lazyWithRetry(() => import("./pages/AddonCheckout"));
const CreateStore = lazyWithRetry(() => import("./pages/CreateStore"));
const StoreSignup = lazyWithRetry(() => import("./pages/StoreSignup"));
const StoreSignupPaymentCallback = lazyWithRetry(() => import("./pages/StoreSignupPaymentCallback"));
const StoreSignupPay = lazyWithRetry(() => import("./pages/StoreSignupPay"));
const LoyaltyBenefits = lazyWithRetry(() => import("./pages/LoyaltyBenefits"));
const AddonsShowcase = lazyWithRetry(() => import("./pages/AddonsShowcase"));
const LoyaltyCard = lazyWithRetry(() => import("./pages/LoyaltyCard"));
const MembershipCard = lazyWithRetry(() => import("./pages/MembershipCard"));
const CustomerWallet = lazyWithRetry(() => import("./pages/CustomerWallet"));
const CounterAppLauncher = lazyWithRetry(() => import("./pages/CounterAppLauncher"));
const EmployeeCashCounter = lazyWithRetry(() => import("./pages/EmployeeCashCounter"));
const SharedInventoryManagement = lazyWithRetry(() => import("./pages/SharedInventoryManagement"));
const SharedOrderManagement = lazyWithRetry(() => import("./pages/SharedOrderManagement"));

const SharedCustomerManagement = lazyWithRetry(() => import("./pages/SharedCustomerManagement"));
const CustomerReservation = lazyWithRetry(() => import("./pages/CustomerReservation"));
const HeadAdminLogin = lazyWithRetry(() => import("./pages/HeadAdminLogin"));
const HeadAdminDashboard = lazyWithRetry(() => import("./pages/HeadAdminDashboard"));
const NotFound = lazyWithRetry(() => import("./pages/NotFound"));
const Unsubscribe = lazyWithRetry(() => import("./pages/Unsubscribe"));
const Privacy = lazyWithRetry(() => import("./pages/Privacy"));
const Terms = lazyWithRetry(() => import("./pages/Terms"));
const Refund = lazyWithRetry(() => import("./pages/Refund"));
const TokenDisplay = lazyWithRetry(() => import("./pages/TokenDisplay"));
const LocalDesktopMaintenance = lazyWithRetry(() => import("./pages/LocalDesktopMaintenance"));

const queryClient = new QueryClient();

const RouteFallback = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="animate-spin w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full" />
  </div>
);

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} forcedTheme="light">
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        {IS_DESKTOP && typeof window !== "undefined" && window.location.hash === "#/maintenance" ? (
          <Suspense fallback={<RouteFallback />}><LocalDesktopMaintenance /></Suspense>
        ) : <><AppRouter>
          <RouteLoadBoundary>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={IS_DESKTOP ? <Navigate to="/admin/login" replace /> : <Index />} />
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="/admin/dashboard" element={<AdminDashboard />} />
              <Route path="/demo/dashboard" element={<DemoDashboard />} />
              <Route path="/catalog/:slug" element={<DigitalCatalog />} />
              <Route path="/bill/:storeSlug/:orderNumber" element={<BillView />} />
              <Route path="/checkout/subscription" element={<SubscriptionCheckout />} />
              <Route path="/subscription" element={<SubscriptionPage />} />
              <Route path="/subscription/checkout" element={<SubscriptionCheckout />} />
              <Route path="/checkout/addons" element={<AddonCheckout />} />
              <Route path="/subscription/addons" element={<AddonCheckout />} />
              <Route path="/create-store" element={<CreateStore />} />
              <Route path="/store-signup" element={<StoreSignupGate><StoreSignup /></StoreSignupGate>} />
              <Route path="/store-signup/pay" element={<StoreSignupPay />} />
              <Route path="/store-signup/payment-callback" element={<StoreSignupPaymentCallback />} />
              <Route path="/loyalty-benefits" element={<LoyaltyBenefits />} />
              <Route path="/addons" element={<AddonsShowcase />} />
              
              <Route path="/loyalty-card/:customerId" element={<LoyaltyCard />} />
              <Route path="/loyalty-card/*" element={<LoyaltyCard />} />
              <Route path="/loyality-card/:customerId" element={<LoyaltyCard />} />
              <Route path="/loyality-card/*" element={<LoyaltyCard />} />
              <Route path="/membership-card/:customerId" element={<MembershipCard />} />
              <Route path="/wallet/:walletId" element={<CustomerWallet />} />
              <Route path="/shared/inventory/:storeId" element={<SharedInventoryManagement />} />
              <Route path="/shared/orders/:storeId" element={<SharedOrderManagement />} />
              
              <Route path="/shared/customers/:storeId" element={<SharedCustomerManagement />} />
              <Route path="/counter-app" element={<CounterAppLauncher />} />
              <Route path="/cash-counter/:storeId/:counterName" element={<EmployeeCashCounter />} />
              <Route path="/reserve/:storeSlug" element={<CustomerReservation />} />
              <Route path="/head-admin/login" element={<HeadAdminLogin />} />
              <Route path="/head-admin/dashboard" element={<HeadAdminDashboard />} />
              <Route path="/unsubscribe" element={<Unsubscribe />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/refund" element={<Refund />} />
              <Route path="/token-display" element={<TokenDisplay />} />
              <Route path="/404" element={<NotFound />} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          </RouteLoadBoundary>
        </AppRouter>
        <OfflineBanner />
        </>}
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
