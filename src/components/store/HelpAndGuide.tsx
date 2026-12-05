import { useState, useEffect } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from "@/components/ui/accordion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PILL_TABS_LIST, PILL_TAB_TRIGGER } from "@/lib/pill-tabs";
import { Input } from "@/components/ui/input";
import {
  BookOpen, TicketPlus, HelpCircle, Search
} from "lucide-react";
import RaiseTicket from "./RaiseTicket";
import { guideSections } from "@/lib/guide-sections";

interface HelpAndGuideProps {
  storeId?: string;
  storeName?: string;
}

const slugifyTab = (tab: string) =>
  tab
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const HelpAndGuide = ({ storeId, storeName }: HelpAndGuideProps = {}) => {
  const [activeTab, setActiveTab] = useState("guide");
  const [selectedGuide, setSelectedGuide] = useState<string | null>(null);
  const [selectedSubGuide, setSelectedSubGuide] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState("");

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredSections = normalizedQuery
    ? guideSections.filter((section) => {
        if (
          section.title.toLowerCase().includes(normalizedQuery) ||
          section.description.toLowerCase().includes(normalizedQuery)
        ) return true;
        return section.subGuides.some(
          (sg) =>
            sg.tab.toLowerCase().includes(normalizedQuery) ||
            sg.steps.some((s) => s.toLowerCase().includes(normalizedQuery))
        );
      })
    : guideSections;

  useEffect(() => {
    const rawHash = window.location.hash.replace("#guide-", "");
    if (!rawHash) return;

    const [guideId, tabSlug] = rawHash.split(":");
    const guide = guideSections.find((section) => section.id === guideId);
    if (!guide) return;

    setSelectedGuide(guideId);
    setActiveTab("guide");

    if (tabSlug) {
      const matchingSubGuide = guide.subGuides.find((subGuide) => slugifyTab(subGuide.tab) === tabSlug);
      if (matchingSubGuide) {
        setSelectedSubGuide((current) => ({ ...current, [guideId]: matchingSubGuide.tab }));
      }
    }

    setTimeout(() => {
      const element = document.getElementById(`guide-${guideId}`);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 300);
  }, []);

  return (
    <div className="space-y-6">
      <div data-admin-page-header>
        <h1 className="text-xl font-bold">Help & Guide</h1>
        <p className="text-sm text-muted-foreground">Access guides and raise support tickets</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className={PILL_TABS_LIST + " grid max-w-md grid-cols-2"}>
          <TabsTrigger value="guide" className={PILL_TAB_TRIGGER + " items-center gap-2"}>
            <BookOpen className="h-4 w-4" />
            Featured Guide
          </TabsTrigger>
          <TabsTrigger value="tickets" className={PILL_TAB_TRIGGER + " items-center gap-2"}>
            <TicketPlus className="h-4 w-4" />
            Support Tickets
          </TabsTrigger>
        </TabsList>

        <TabsContent value="guide" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-primary" />
                Feature Guides
              </CardTitle>
              <CardDescription>
                Click on any feature to expand it. Each feature has multiple tabs with detailed step-by-step instructions.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="relative mb-4">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search features, steps, or keywords (e.g. wallet, dues, membership)..."
                  className="pl-9"
                />
              </div>
              {filteredSections.length === 0 ? (
                <div className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">
                  No guides match "{searchQuery}". Try a different keyword.
                </div>
              ) : (
              <Accordion
                type="multiple"
                className="w-full"
                defaultValue={selectedGuide ? [selectedGuide] : []}
              >
                {filteredSections.map((section) => {
                  const Icon = section.icon;
                  const activeSubGuide = selectedSubGuide[section.id] ?? section.subGuides[0]?.tab;

                  return (
                    <AccordionItem key={section.id} value={section.id} id={`guide-${section.id}`}>
                      <AccordionTrigger className="flex-1 hover:no-underline">
                        <div className="flex items-center gap-3">
                          <div className="rounded-lg bg-primary/10 p-2">
                            <Icon className="h-4 w-4 text-primary" />
                          </div>
                          <div className="text-left">
                            <span className="font-medium">{section.title}</span>
                            <p className="text-sm font-normal text-muted-foreground">
                              {section.description}
                            </p>
                          </div>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent>
                        <div className="pl-4 pt-2 sm:pl-12">
                          <Tabs
                            value={activeSubGuide}
                            onValueChange={(value) =>
                              setSelectedSubGuide((current) => ({ ...current, [section.id]: value }))
                            }
                            className="w-full"
                          >
                            <TabsList className={PILL_TABS_LIST}>
                              {section.subGuides.map((sub) => (
                                <TabsTrigger key={sub.tab} value={sub.tab} className={PILL_TAB_TRIGGER}>
                                  {sub.tab}
                                </TabsTrigger>
                              ))}
                            </TabsList>
                            {section.subGuides.map((sub) => (
                              <TabsContent key={sub.tab} value={sub.tab}>
                                <div className="space-y-3 rounded-lg bg-muted/30 p-3">
                                  <ol className="space-y-2">
                                    {sub.steps.map((step, index) => (
                                      <li key={index} className="flex gap-3 text-sm">
                                        <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                                          {index + 1}
                                        </span>
                                        <span className="pt-0.5 text-muted-foreground">{step}</span>
                                      </li>
                                    ))}
                                  </ol>
                                </div>
                              </TabsContent>
                            ))}
                          </Tabs>

                          {section.tips && section.tips.length > 0 && (
                            <div className="mt-4 rounded-lg border border-primary/10 bg-primary/5 p-3">
                              <div className="mb-2 flex items-center gap-2">
                                <Badge variant="secondary" className="text-xs">💡 Pro Tips</Badge>
                              </div>
                              <ul className="space-y-1">
                                {section.tips.map((tip, index) => (
                                  <li key={index} className="flex gap-2 text-sm text-muted-foreground">
                                    <span className="text-primary">•</span>
                                    {tip}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tickets" className="mt-6">
          {storeId && storeName ? (
            <RaiseTicket storeId={storeId} storeName={storeName} />
          ) : (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <TicketPlus className="mx-auto mb-4 h-12 w-12 opacity-50" />
                <p>Store information not available to raise tickets.</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};
