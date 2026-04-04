import { ArrowRight, LayoutDashboard, BarChart3, TrendingUp, Users, Boxes } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { BorderBeam } from "@/components/ui/border-beam";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const tabs = [
  {
    value: "dashboard",
    icon: <LayoutDashboard className="h-4 w-4" />,
    label: "Dashboard",
    image: "/images/dashboard-preview.png",
  },
  {
    value: "analytics",
    icon: <BarChart3 className="h-4 w-4" />,
    label: "Analytics",
    image: "/images/dashboard-preview.png",
  },
  {
    value: "orders",
    icon: <TrendingUp className="h-4 w-4" />,
    label: "Orders",
    image: "/images/dashboard-preview.png",
  },
  {
    value: "customers",
    icon: <Users className="h-4 w-4" />,
    label: "Customers",
    image: "/images/dashboard-preview.png",
  },
  {
    value: "menu",
    icon: <Boxes className="h-4 w-4" />,
    label: "Menu",
    image: "/images/dashboard-preview.png",
  },
];

export const Hero195 = () => {
  const navigate = useNavigate();

  return (
    <section className="py-16 md:py-24">
      <div className="container mx-auto px-4">
        <div className="flex flex-col items-center gap-8 text-center">
          <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl text-foreground">
            Digital Menu Management{" "}
            <span className="text-primary">Made Simple</span>
          </h1>
          <p className="max-w-2xl text-lg text-muted-foreground md:text-xl">
            An all-in-one digital menu and café management platform for modern
            businesses. Effortlessly manage stores, menus, orders and
            operations.
          </p>
          <Button
            size="lg"
            className="gap-2"
            onClick={() => navigate("/admin/login")}
          >
            Get Started
            <ArrowRight className="h-4 w-4" />
          </Button>

          <Tabs defaultValue="dashboard" className="mt-4 w-full max-w-4xl">
            {tabs.map((tab) => (
              <TabsContent key={tab.value} value={tab.value} className="mb-6">
                <div className="relative overflow-hidden rounded-2xl border border-border">
                  <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-primary/30" />
                  <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-px bg-primary/30" />
                  <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-px bg-primary/30" />

                  <img
                    src={tab.image}
                    alt={`${tab.label} preview`}
                    className="w-full aspect-video object-cover"
                    loading="lazy"
                  />

                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-background/80" />
                </div>
              </TabsContent>
            ))}
            <TabsList className="mx-auto flex h-auto w-fit flex-wrap justify-center gap-1 bg-transparent p-0">
              {tabs.map((tab) => (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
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
