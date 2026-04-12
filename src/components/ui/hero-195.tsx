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
    <section className="relative overflow-hidden">
      {/* Pink background block */}
      <div className="absolute inset-x-4 md:inset-x-8 top-0 bottom-[30%] rounded-3xl bg-[hsl(0,60%,95%)] dark:bg-primary/10 -z-10" />

      <div className="container mx-auto px-4 pt-10 pb-8 md:pt-16 md:pb-12">
        <div className="flex flex-col items-center gap-6 text-center">
          {/* Logo */}
          <img
            src={menufyLogo}
            alt="MENUfy by Bisionn"
            className="h-14 sm:h-16 select-none"
          />

          {/* Access In button - top right */}
          <Button
            variant="default"
            size="sm"
            className="absolute top-6 right-8 md:top-10 md:right-16 rounded-full px-6 font-bold uppercase tracking-wider text-xs"
            onClick={() => navigate("/admin/login")}
          >
            Access In
          </Button>

          {/* Heading */}
          <h1 className="max-w-4xl text-4xl font-extrabold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl text-foreground leading-[1.1]">
            Digital Menu{" "}
            <br className="hidden sm:block" />
            Management{" "}
            <span className="text-primary">Made Simple</span>
          </h1>

          {/* Subtitle */}
          <p className="max-w-2xl text-sm text-muted-foreground md:text-base leading-relaxed">
            An all-in-one digital menu and café management platform for modern
            businesses. Effortlessly manage stores, menus, orders and
            operations.
          </p>

          {/* CTA */}
          <Button
            size="lg"
            className="gap-2 rounded-full px-8 font-bold uppercase tracking-wider"
            onClick={() => navigate("/admin/login")}
          >
            Get Started
          </Button>

          {/* Laptop Mockup with Tabs */}
          <Tabs defaultValue="dashboard" className="mt-6 w-full max-w-5xl">
            {tabs.map((tab) => (
              <TabsContent key={tab.value} value={tab.value} className="mb-6">
                {/* Laptop frame */}
                <div className="relative mx-auto max-w-4xl">
                  {/* Screen */}
                  <div className="relative rounded-t-xl border-[6px] border-[#2a2a2a] dark:border-[#444] bg-[#2a2a2a] overflow-hidden shadow-2xl">
                    <img
                      src={tab.image}
                      alt={`${tab.label} preview`}
                      className="w-full aspect-[16/10] object-cover object-top"
                      loading="lazy"
                    />
                  </div>
                  {/* Laptop base/chin */}
                  <div className="relative mx-auto h-5 w-[105%] -ml-[2.5%] bg-gradient-to-b from-[#c0c0c0] to-[#a0a0a0] dark:from-[#555] dark:to-[#444] rounded-b-xl flex items-center justify-center">
                    <span className="text-[8px] font-bold tracking-[0.3em] text-[#666] dark:text-[#888] uppercase">Bisionn</span>
                  </div>
                  {/* Shadow under laptop */}
                  <div className="mx-auto mt-1 h-3 w-[80%] rounded-full bg-black/10 dark:bg-black/30 blur-md" />
                </div>
              </TabsContent>
            ))}

            {/* Tab pills */}
            <TabsList className="mx-auto flex h-auto w-fit flex-wrap justify-center gap-1.5 bg-transparent p-0 mt-2">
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
