import { ArrowRight, LayoutDashboard, BarChart3, Receipt, Users, Boxes } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import menufyLogo from "@/assets/menufy-logo.png";

const tabs = [
  {
    value: "dashboard",
    icon: <LayoutDashboard className="h-4 w-4" />,
    label: "Dashboard",
    image: "/images/dashboard-preview.webp",
  },
  {
    value: "analytics",
    icon: <BarChart3 className="h-4 w-4" />,
    label: "Analytics",
    image: "/images/analytics-preview.webp",
  },
  {
    value: "pos",
    icon: <Receipt className="h-4 w-4" />,
    label: "POS Billing",
    image: "/images/pos-preview.webp",
  },
  {
    value: "tables",
    icon: <Users className="h-4 w-4" />,
    label: "Table Management",
    image: "/images/tables-preview.webp",
  },
  {
    value: "inventory",
    icon: <Boxes className="h-4 w-4" />,
    label: "Inventory",
    image: "/images/inventory-preview.webp",
  },
];

export const Hero195 = () => {
  const navigate = useNavigate();

  return (
    <section className="relative overflow-hidden pt-6 md:pt-8">
      <div className="container mx-auto px-4 pb-8 md:pb-12">
        <div className="relative mx-auto flex w-full max-w-7xl flex-col items-center text-center">
          <div className="absolute inset-x-2 top-0 h-[27rem] rounded-[2rem] bg-[hsl(0,60%,95%)] dark:bg-primary/10 sm:inset-x-4 sm:h-[29rem] md:inset-x-6 md:h-[31rem] lg:inset-x-10 lg:h-[40rem] -z-10" />

          <div className="flex w-full max-w-[70rem] justify-end px-4 pt-10 sm:px-6 md:px-8 lg:px-10">
            <Button
              variant="default"
              size="sm"
              className="rounded-full px-5 py-2 font-bold uppercase tracking-wider text-xs sm:px-6"
              onClick={() => navigate("/admin/login")}
            >
              Access In
            </Button>
          </div>

          <img
            src={menufyLogo}
            alt="MENUfy by Bisionn"
            className="mt-4 h-14 select-none sm:h-16"
          />

          <h1 className="mt-4 max-w-[18rem] text-[3rem] font-semibold leading-[0.95] tracking-tight text-foreground sm:max-w-[22rem] sm:text-[4rem] md:max-w-[28rem] md:text-[4.75rem] lg:max-w-3xl lg:text-6xl">
            Digital Menu
            <br />
            Management <span className="text-primary">Made Simple</span>
          </h1>

          <p className="mt-4 max-w-[20rem] text-sm leading-relaxed text-muted-foreground sm:max-w-[26rem] sm:text-base md:max-w-[34rem] lg:max-w-2xl">
            An all-in-one digital menu and café management platform for modern
            businesses. Effortlessly manage stores, menus, orders and operations.
          </p>

          <Button
            size="lg"
            className="mt-5 gap-2 rounded-full px-8 font-bold uppercase tracking-wider"
            onClick={() => navigate("/admin/login")}
          >
            Get Started
          </Button>

          <Tabs defaultValue="dashboard" className="mt-6 w-full max-w-6xl">
            {tabs.map((tab) => (
              <TabsContent key={tab.value} value={tab.value} className="mb-5 md:mb-6">
                <div className="relative mx-auto w-[88%] overflow-hidden rounded-2xl sm:w-[82%] md:w-[78%] lg:w-full">
                  <img
                    src={tab.image}
                    alt={`${tab.label} preview`}
                    className="w-full aspect-[16/10] object-cover object-top"
                    loading="eager"
                    decoding="async"
                    fetchPriority={tab.value === "dashboard" ? "high" : "low"}
                  />
                </div>
              </TabsContent>
            ))}

            <TabsList className="mx-auto flex h-auto w-fit max-w-[21rem] flex-wrap justify-center gap-2 bg-transparent p-0 sm:max-w-none">
              {tabs.map((tab) => (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all"
                >
                  {tab.icon}
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      </div>
    </section>
  );
};
