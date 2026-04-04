import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Check, Copy, ExternalLink, AlertCircle, CheckCircle2, Smartphone, Settings, Link2, Key, Bell, Eye, EyeOff, Save, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface PlatformSetupGuideProps {
  storeId: string;
}

interface PlatformSettings {
  zomato_api_key: string;
  swiggy_api_key: string;
  other_platform_name: string;
  other_platform_api_key: string;
}

export const PlatformSetupGuide = ({ storeId }: PlatformSetupGuideProps) => {
  const { toast } = useToast();
  const [copiedItem, setCopiedItem] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showZomatoKey, setShowZomatoKey] = useState(false);
  const [showSwiggyKey, setShowSwiggyKey] = useState(false);
  const [showOtherKey, setShowOtherKey] = useState(false);
  const [settings, setSettings] = useState<PlatformSettings>({
    zomato_api_key: "",
    swiggy_api_key: "",
    other_platform_name: "",
    other_platform_api_key: "",
  });

  const webhookUrl = `https://tewfojyrukvynfnnullq.supabase.co/functions/v1/receive-platform-order`;

  useEffect(() => {
    fetchSettings();
  }, [storeId]);

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase
        .from("stores")
        .select("zomato_api_key, swiggy_api_key, other_platform_name, other_platform_api_key")
        .eq("id", storeId)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setSettings({
          zomato_api_key: (data as any).zomato_api_key || "",
          swiggy_api_key: (data as any).swiggy_api_key || "",
          other_platform_name: (data as any).other_platform_name || "",
          other_platform_api_key: (data as any).other_platform_api_key || "",
        });
      }
    } catch (error) {
      console.error("Error fetching platform settings:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from("stores")
        .update({
          zomato_api_key: settings.zomato_api_key || null,
          swiggy_api_key: settings.swiggy_api_key || null,
          other_platform_name: settings.other_platform_name || null,
          other_platform_api_key: settings.other_platform_api_key || null,
        } as any)
        .eq("id", storeId);

      if (error) throw error;

      toast({
        title: "Settings saved",
        description: "Platform integration settings have been updated",
      });
    } catch (error) {
      console.error("Error saving platform settings:", error);
      toast({
        title: "Error",
        description: "Failed to save settings",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (field: keyof PlatformSettings, value: string) => {
    setSettings((prev) => ({ ...prev, [field]: value }));
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedItem(label);
    toast({ title: "Copied!", description: `${label} copied to clipboard` });
    setTimeout(() => setCopiedItem(null), 2000);
  };

  const platforms = [
    {
      id: "zomato",
      name: "Zomato",
      color: "bg-red-500",
      headerKey: "zomato",
      steps: [
        {
          title: "Register as Zomato Partner",
          description: "If you haven't already, register your restaurant on Zomato for Restaurants (Zomato Partner Portal).",
          link: "https://www.zomato.com/partner-with-us",
          linkText: "Visit Zomato Partner Portal"
        },
        {
          title: "Request Order Management API Access",
          description: "Contact your Zomato account manager or support team. Specifically request the 'Order Management API' access - this is the API that allows you to receive and manage orders.",
          tip: "Zomato provides 3 types of APIs. You only need the Order Management API for this integration."
        },
        {
          title: "Provide Your Webhook URL",
          description: "Share the following webhook URL with Zomato support team. They will configure this in their system to send order notifications.",
          copyValue: webhookUrl,
          copyLabel: "Webhook URL"
        },
        {
          title: "Get Your Order Management API Key",
          description: "Zomato will provide you with an Order Management API key. Enter this key in the 'Platform API Keys' section above on this page.",
        },
        {
          title: "Configure Webhook Headers",
          description: "Inform Zomato to include the following headers in their webhook requests:",
          code: `x-platform: zomato\nx-api-key: [YOUR_ORDER_MANAGEMENT_API_KEY]`
        },
        {
          title: "Test the Integration",
          description: "Ask Zomato support to send a test order or place a test order yourself. It should appear in your Orders section with a Zomato badge.",
          tip: "Orders will show up in real-time once configured!"
        }
      ]
    },
    {
      id: "swiggy",
      name: "Swiggy",
      color: "bg-orange-500",
      headerKey: "swiggy",
      steps: [
        {
          title: "Register on Swiggy Partner Portal",
          description: "Register your restaurant on Swiggy's Partner Portal if you haven't already.",
          link: "https://partner.swiggy.com",
          linkText: "Visit Swiggy Partner Portal"
        },
        {
          title: "Request Order Webhook Integration",
          description: "Contact Swiggy Partner Support to request webhook/API integration for order notifications. Similar to Zomato, you need Order Management API access.",
          tip: "Swiggy may have different integration tiers based on order volume."
        },
        {
          title: "Share Your Webhook Endpoint",
          description: "Provide Swiggy with your webhook URL where they should send order notifications.",
          copyValue: webhookUrl,
          copyLabel: "Webhook URL"
        },
        {
          title: "Get Your API Key",
          description: "Once Swiggy provides your API credentials, enter the API key in the 'Platform API Keys' section above.",
        },
        {
          title: "Header Configuration",
          description: "Swiggy should include these headers when sending webhook requests:",
          code: `x-platform: swiggy\nx-api-key: [YOUR_API_KEY]`
        },
        {
          title: "Verify Integration",
          description: "Test by placing an order through Swiggy. The order should appear in your Order Management with an orange Swiggy badge.",
          tip: "Check the Orders tab after placing a test order."
        }
      ]
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Platform Integration Setup</h1>
        <p className="text-muted-foreground mt-1">
          Follow these guides to connect your Zomato and Swiggy accounts for unified order management.
        </p>
      </div>

      {/* API Types Explanation for Zomato */}
      <Card className="border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Key className="w-5 h-5 text-blue-600" />
            Understanding Zomato API Types
          </CardTitle>
          <CardDescription>
            Zomato provides 3 types of APIs. This integration uses only the Order Management API.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-lg bg-muted/50 border">
              <h4 className="font-medium text-sm">Menu Management API</h4>
              <p className="text-xs text-muted-foreground mt-1">Add/modify menu items & stock status</p>
              <Badge variant="outline" className="mt-2 text-xs">Not Required</Badge>
            </div>
            <div className="p-3 rounded-lg bg-green-100 dark:bg-green-950 border border-green-300 dark:border-green-700">
              <h4 className="font-medium text-sm text-green-800 dark:text-green-200">Order Management API</h4>
              <p className="text-xs text-green-700 dark:text-green-300 mt-1">Receive & manage orders in real-time</p>
              <Badge className="mt-2 text-xs bg-green-600">✓ Required</Badge>
            </div>
            <div className="p-3 rounded-lg bg-muted/50 border">
              <h4 className="font-medium text-sm">Outlet Management API</h4>
              <p className="text-xs text-muted-foreground mt-1">Manage hours, status & delivery charges</p>
              <Badge variant="outline" className="mt-2 text-xs">Not Required</Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Webhook URL Card */}
      <Card className="border-primary/20 bg-primary/5">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Link2 className="w-5 h-5" />
            Your Webhook URL
          </CardTitle>
          <CardDescription>
            This is the URL you'll share with Zomato/Swiggy for receiving orders
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input 
              value={webhookUrl} 
              readOnly 
              className="font-mono text-sm bg-background"
            />
            <Button 
              variant="outline" 
              size="icon"
              onClick={() => copyToClipboard(webhookUrl, "Webhook URL")}
            >
              {copiedItem === "Webhook URL" ? (
                <Check className="w-4 h-4 text-green-500" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Platform API Keys Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="w-5 h-5" />
            Platform API Keys
          </CardTitle>
          <CardDescription>Enter your Order Management API keys from each platform</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              <div className="grid gap-6 md:grid-cols-2">
                {/* Zomato */}
                <div className="p-4 border rounded-lg space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-red-500 rounded-lg flex items-center justify-center">
                      <span className="text-white font-bold text-lg">Z</span>
                    </div>
                    <div>
                      <Label className="font-medium">Zomato</Label>
                      <p className="text-xs text-muted-foreground">Order Management API Key</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="zomato_key">API Key</Label>
                    <div className="relative">
                      <Input
                        id="zomato_key"
                        type={showZomatoKey ? "text" : "password"}
                        value={settings.zomato_api_key}
                        onChange={(e) => handleChange("zomato_api_key", e.target.value)}
                        placeholder="Enter Zomato Order Management API key"
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3"
                        onClick={() => setShowZomatoKey(!showZomatoKey)}
                      >
                        {showZomatoKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </Button>
                    </div>
                  </div>
                  {settings.zomato_api_key && (
                    <div className="flex items-center gap-2 text-xs text-green-600 bg-green-50 dark:bg-green-950 p-2 rounded">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>API key configured</span>
                    </div>
                  )}
                </div>

                {/* Swiggy */}
                <div className="p-4 border rounded-lg space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center">
                      <span className="text-white font-bold text-lg">S</span>
                    </div>
                    <div>
                      <Label className="font-medium">Swiggy</Label>
                      <p className="text-xs text-muted-foreground">Order Management API Key</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="swiggy_key">API Key</Label>
                    <div className="relative">
                      <Input
                        id="swiggy_key"
                        type={showSwiggyKey ? "text" : "password"}
                        value={settings.swiggy_api_key}
                        onChange={(e) => handleChange("swiggy_api_key", e.target.value)}
                        placeholder="Enter Swiggy Order API key"
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3"
                        onClick={() => setShowSwiggyKey(!showSwiggyKey)}
                      >
                        {showSwiggyKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </Button>
                    </div>
                  </div>
                  {settings.swiggy_api_key && (
                    <div className="flex items-center gap-2 text-xs text-green-600 bg-green-50 dark:bg-green-950 p-2 rounded">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>API key configured</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Other Platform */}
              <div className="p-4 border rounded-lg space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-muted rounded-lg flex items-center justify-center">
                    <Link2 className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <div>
                    <Label className="font-medium">Other Platform</Label>
                    <p className="text-xs text-muted-foreground">Connect any other delivery platform</p>
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="other_platform_name">Platform Name</Label>
                    <Input
                      id="other_platform_name"
                      value={settings.other_platform_name}
                      onChange={(e) => handleChange("other_platform_name", e.target.value)}
                      placeholder="e.g., Uber Eats, DoorDash"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="other_platform_key">API Key</Label>
                    <div className="relative">
                      <Input
                        id="other_platform_key"
                        type={showOtherKey ? "text" : "password"}
                        value={settings.other_platform_api_key}
                        onChange={(e) => handleChange("other_platform_api_key", e.target.value)}
                        placeholder="Enter API key"
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3"
                        onClick={() => setShowOtherKey(!showOtherKey)}
                      >
                        {showOtherKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </Button>
                    </div>
                  </div>
                </div>
                {settings.other_platform_name && settings.other_platform_api_key && (
                  <div className="flex items-center gap-2 text-xs text-green-600 bg-green-50 dark:bg-green-950 p-2 rounded">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>{settings.other_platform_name} configured</span>
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <Button onClick={handleSave} disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-2" />
                      Save API Keys
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* How It Works */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">How It Works</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-4 gap-4">
            {[
              { icon: Smartphone, title: "Customer Orders", desc: "Customer places order on Zomato/Swiggy" },
              { icon: Bell, title: "Webhook Sent", desc: "Platform sends order to your webhook" },
              { icon: Settings, title: "Order Created", desc: "System creates the order automatically" },
              { icon: CheckCircle2, title: "Manage Here", desc: "Accept, prepare & complete from one place" },
            ].map((step, i) => (
              <div key={i} className="text-center p-4 rounded-lg bg-muted/50">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
                  <step.icon className="w-5 h-5 text-primary" />
                </div>
                <h4 className="font-medium text-sm">{step.title}</h4>
                <p className="text-xs text-muted-foreground mt-1">{step.desc}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Platform Guides */}
      {platforms.map((platform) => (
        <Card key={platform.id}>
          <CardHeader>
            <div className="flex items-center gap-3">
              <Badge className={`${platform.color} text-white`}>
                {platform.name}
              </Badge>
              <CardTitle className="text-lg">{platform.name} Integration Guide</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible className="w-full">
              {platform.steps.map((step, index) => (
                <AccordionItem key={index} value={`step-${index}`}>
                  <AccordionTrigger className="hover:no-underline">
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium text-primary shrink-0">
                        {index + 1}
                      </div>
                      <span className="text-left">{step.title}</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="pl-10 space-y-3">
                    <p className="text-muted-foreground">{step.description}</p>
                    
                    {step.link && (
                      <Button variant="outline" size="sm" asChild>
                        <a href={step.link} target="_blank" rel="noopener noreferrer">
                          {step.linkText}
                          <ExternalLink className="w-3 h-3 ml-2" />
                        </a>
                      </Button>
                    )}

                    {step.copyValue && (
                      <div className="flex gap-2 items-center">
                        <code className="flex-1 bg-muted px-3 py-2 rounded text-sm font-mono break-all">
                          {step.copyValue}
                        </code>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => copyToClipboard(step.copyValue!, step.copyLabel!)}
                        >
                          {copiedItem === step.copyLabel ? (
                            <Check className="w-4 h-4 text-green-500" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </Button>
                      </div>
                    )}

                    {step.code && (
                      <pre className="bg-muted px-3 py-2 rounded text-sm font-mono overflow-x-auto">
                        {step.code}
                      </pre>
                    )}

                    {step.tip && (
                      <div className="flex items-start gap-2 text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 p-2 rounded">
                        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                        <span>{step.tip}</span>
                      </div>
                    )}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>
      ))}

      {/* Important Notes */}
      <Card className="border-amber-200 dark:border-amber-800">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-amber-500" />
            Important Notes
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>• <strong>Order Management API:</strong> You specifically need the Order Management API key from Zomato/Swiggy - not Menu or Outlet APIs.</p>
          <p>• <strong>API Access:</strong> Zomato and Swiggy webhook access is typically provided to verified restaurant partners. Contact their support teams.</p>
          <p>• <strong>API Keys:</strong> Keep your API keys secure. Never share them publicly.</p>
          <p>• <strong>Testing:</strong> Both platforms usually offer sandbox/test environments before going live.</p>
          <p>• <strong>Order Format:</strong> Our system automatically converts platform order formats to a unified structure.</p>
          <p>• <strong>Real-time:</strong> Orders appear instantly in your Order Management dashboard once configured.</p>
        </CardContent>
      </Card>
    </div>
  );
};
