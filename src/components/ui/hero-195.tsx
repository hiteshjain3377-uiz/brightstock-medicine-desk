import { useState, useEffect } from "react";
import { ArrowRight, LayoutDashboard, BarChart3, Receipt, ShoppingCart, Boxes } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SOFTWARE_LOGO_URL as SALEzyLogo } from "@/lib/brand";

const tabs = [
  {
    value: "dashboard",
    icon: <LayoutDashboard className="h-4 w-4" />,
    label: "Dashboard",
    image: "/subida-2d418417.webp",
  },
  {
    value: "analytics",
    icon: <BarChart3 className="h-4 w-4" />,
    label: "Analytics",
    image: "/subida-1fa38433.webp",
  },
  {
    value: "pos",
    icon: <Receipt className="h-4 w-4" />,
    label: "POS Billing",
    image: "/subida-d73025f2.webp",
  },
  {
    value: "orders",
    icon: <ShoppingCart className="h-4 w-4" />,
    label: "Bills",
    image: "/subida-e22141a4.webp",
  },
  {
    value: "inventory",
    icon: <Boxes className="h-4 w-4" />,
    label: "Inventory",
    image: "/subida-74b7450e.webp",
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

  const [activeTab, setActiveTab] = useState("dashboard");

  return (
    <section className="relative overflow-hidden">
      {/* Pink background block */}
      <div className="absolute inset-x-6 md:inset-x-12 lg:inset-x-16 top-6 md:top-12 lg:top-16 bottom-[45%] rounded-3xl bg-secondary dark:bg-primary/10 -z-10" />

      {/* Access In button - fixed top right, inside pink block */}
      <div className="absolute top-9 right-8 md:top-16 md:right-16 lg:top-20 lg:right-20 z-10">
        <Button
          variant="default"
          size="sm"
          className="h-7 rounded-full bg-primary px-3 text-[10px] font-bold uppercase tracking-wide text-primary-foreground hover:bg-primary/90 sm:h-10 sm:px-6 sm:text-xs"
          onClick={() => navigate("/admin/login")}
        >
          Access In
        </Button>
      </div>

      <div className="container mx-auto px-4 pt-14 pb-8 md:pt-20 md:pb-12">
        <div className="flex flex-col items-center gap-3 text-center">

          {/* Logo */}
          <img
            src={SALEzyLogo}
            alt="MEDIco by Bisionn"
            className="mt-2 h-12 select-none sm:h-16"
          />

          {/* Heading */}
          <h1 className="max-w-3xl px-2 sm:px-0 text-balance break-words text-[clamp(1rem,5.2vw,1.25rem)] font-semibold tracking-tight sm:text-4xl md:text-4xl lg:text-6xl text-foreground leading-[1.08]">
            Pharmacy{" "}
            <br className="hidden sm:block" />
            Management{" "}
            <br className="sm:hidden" />
            <span className="text-primary">Made Simple</span>
          </h1>

          {/* Subtitle */}
          <p className="max-w-[20rem] text-sm text-muted-foreground sm:max-w-2xl md:text-base leading-relaxed">
            <span className="sm:hidden">
              An all-in-one pharmacy management platform for modern
              pharmacies. Effortlessly manage billing, inventory, customers and
              branches.
            </span>
            <span className="hidden sm:inline">
              An all-in-one pharmacy management platform for modern
              pharmacies. Effortlessly manage billing, inventory, customers and
              branches.
            </span>
          </p>

          {/* CTAs */}
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            <Button
              size="default"
              className="h-8 gap-1.5 rounded-full bg-primary px-[14px] text-[10px] font-bold uppercase tracking-wide text-primary-foreground hover:bg-primary/90 sm:h-10 sm:gap-2 sm:px-6 sm:text-xs"
              onClick={() => navigate("/create-store")}
            >
              Get Started
            </Button>
            <Button
              size="default"
              variant="outline"
              className="h-8 gap-1.5 rounded-full border border-primary/40 bg-transparent px-[14px] text-[10px] font-bold uppercase tracking-wide text-primary hover:bg-primary/10 hover:text-primary sm:h-10 sm:gap-2 sm:px-6 sm:text-xs"
              onClick={() => navigate("/demo/dashboard")}
            >
              View Live Demo
            </Button>

          </div>

          {/* Laptop Mockup - all images in DOM, toggle visibility for instant switching */}
          <div className="mt-3 w-full max-w-6xl">
            <div className="relative mb-6">
              {tabs.map((tab) => (
                <div
                  key={tab.value}
                  className={activeTab === tab.value ? "block" : "hidden"}
                >
                  <div className="relative mx-auto overflow-hidden rounded-2xl">
                    <img
                      src={tab.image}
                      alt={`${tab.label} preview`}
                      className="w-full aspect-[16/10] object-cover object-top"
                      loading="eager"
                      decoding="async"
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Tab pills */}
            <div className="mx-auto mt-2 flex h-auto w-fit max-w-[17rem] flex-wrap justify-center gap-1 p-0 sm:max-w-none sm:gap-1.5">
              {tabs.map((tab) => (
                <button
                  key={tab.value}
                  onClick={() => setActiveTab(tab.value)}
                  className={`flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-medium transition-all sm:gap-2 sm:px-4 sm:py-2 sm:text-sm ${
                    activeTab === tab.value
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:bg-muted"
                  }`}
                >
                  <span className="[&>svg]:h-3 [&>svg]:w-3 sm:[&>svg]:h-4 sm:[&>svg]:w-4">{tab.icon}</span>
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
