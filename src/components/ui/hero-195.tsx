import { useState, useEffect } from "react";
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

  // Preload all tab images on mount for instant switching
  useEffect(() => {
    tabs.forEach((tab) => {
      const img = new Image();
      img.src = tab.image;
    });
  }, []);
  return (
    <section className="relative overflow-hidden">
      {/* Pink background block */}
      <div className="absolute inset-x-6 md:inset-x-12 lg:inset-x-16 top-6 md:top-12 lg:top-16 bottom-[45%] rounded-3xl bg-[hsl(0,60%,95%)] dark:bg-primary/10 -z-10" />

      <div className="container mx-auto px-4 pt-14 pb-8 md:pt-20 md:pb-12">
        <div className="flex flex-col items-center gap-3 text-center">
          {/* Access In button - top right inside container */}
          <div className="w-full flex justify-end -mb-6 sm:-mb-8">
            <Button
              variant="default"
              size="sm"
              className="rounded-full px-6 font-bold uppercase tracking-wider text-xs"
              onClick={() => navigate("/admin/login")}
            >
              Access In
            </Button>
          </div>

          {/* Logo */}
          <img
            src={menufyLogo}
            alt="MENUfy by Bisionn"
            className="h-14 sm:h-16 select-none mt-2"
          />

          {/* Heading */}
          <h1 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl md:text-4xl lg:text-6xl text-foreground leading-[1.1]">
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
          <Tabs defaultValue="dashboard" className="mt-3 w-full max-w-6xl">
            {tabs.map((tab) => (
              <TabsContent key={tab.value} value={tab.value} className="mb-6">
                <div className="relative mx-auto overflow-hidden rounded-2xl">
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
