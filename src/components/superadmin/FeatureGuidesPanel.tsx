import { useEffect, useState } from "react";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger
} from "@/components/ui/accordion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HelpCircle, Check, Link, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { guideSections } from "@/lib/guide-sections";
import { Input } from "@/components/ui/input";

const slugifyTab = (tab: string) =>
  tab
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const FeatureGuidesPanel = () => {
  const [copiedLinkKey, setCopiedLinkKey] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGuide, setSelectedGuide] = useState<string | null>(null);
  const [selectedSubGuide, setSelectedSubGuide] = useState<Record<string, string>>({});
  const { toast } = useToast();

  useEffect(() => {
    const rawHash = window.location.hash.replace("#guide-", "");
    if (!rawHash) return;

    const [guideId, tabSlug] = rawHash.split(":");
    const guide = guideSections.find((section) => section.id === guideId);
    if (!guide) return;

    setSelectedGuide(guideId);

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

  const copyGuideLink = (guideId: string, tab?: string) => {
    const hash = tab ? `#guide-${guideId}:${slugifyTab(tab)}` : `#guide-${guideId}`;
    const url = `${window.location.origin}/shared/tickets${hash}`;
    const linkKey = tab ? `${guideId}:${slugifyTab(tab)}` : guideId;

    navigator.clipboard.writeText(url).then(() => {
      setCopiedLinkKey(linkKey);
      toast({ title: "Link copied!", description: "This public guide link can be shared externally." });
      setTimeout(() => setCopiedLinkKey(null), 2000);
    });
  };

  const filtered = searchQuery.trim()
    ? guideSections.filter((s) =>
        s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.subGuides.some((sg) => sg.tab.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    : guideSections;

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search guides..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-primary" />
            Feature Guides
          </CardTitle>
          <CardDescription>
            Detailed step-by-step guides for every feature. Share links with store admins for quick help.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-muted-foreground">No guides found for "{searchQuery}"</p>
          ) : (
            <Accordion type="multiple" className="w-full" defaultValue={selectedGuide ? [selectedGuide] : []}>
              {filtered.map((section) => {
                const Icon = section.icon;
                const activeSubGuide = selectedSubGuide[section.id] ?? section.subGuides[0]?.tab;

                return (
                  <AccordionItem key={section.id} value={section.id} id={`guide-${section.id}`}>
                    <AccordionTrigger className="hover:no-underline">
                      <div className="flex items-center gap-3">
                        <div className="rounded-lg bg-primary/10 p-2">
                          <Icon className="h-4 w-4 text-primary" />
                        </div>
                        <div className="text-left">
                          <span className="font-medium">{section.title}</span>
                          <p className="text-sm font-normal text-muted-foreground">{section.description}</p>
                        </div>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-4 pl-4 pt-2 sm:pl-12">
                        <div className="flex items-center justify-end">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="gap-2"
                            onClick={() => copyGuideLink(section.id)}
                            title="Copy full guide link"
                          >
                            {copiedLinkKey === section.id ? (
                              <Check className="h-4 w-4 text-primary" />
                            ) : (
                              <Link className="h-4 w-4 text-muted-foreground" />
                            )}
                            Full guide link
                          </Button>
                        </div>

                        <Tabs
                          value={activeSubGuide}
                          onValueChange={(value) =>
                            setSelectedSubGuide((current) => ({ ...current, [section.id]: value }))
                          }
                          className="w-full"
                        >
                          <TabsList className="flex h-auto flex-wrap gap-1 bg-muted/50 p-1">
                            {section.subGuides.map((sub) => {
                              const tabLinkKey = `${section.id}:${slugifyTab(sub.tab)}`;

                              return (
                                <div key={sub.tab} className="flex items-center gap-1">
                                  <TabsTrigger value={sub.tab} className="text-xs sm:text-sm">
                                    {sub.tab}
                                  </TabsTrigger>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8"
                                    onClick={() => copyGuideLink(section.id, sub.tab)}
                                    title={`Copy ${sub.tab} link`}
                                  >
                                    {copiedLinkKey === tabLinkKey ? (
                                      <Check className="h-4 w-4 text-primary" />
                                    ) : (
                                      <Link className="h-4 w-4 text-muted-foreground" />
                                    )}
                                  </Button>
                                </div>
                              );
                            })}
                          </TabsList>
                          {section.subGuides.map((sub) => (
                            <TabsContent key={sub.tab} value={sub.tab}>
                              <div className="rounded-lg bg-muted/30 p-3">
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
    </div>
  );
};
