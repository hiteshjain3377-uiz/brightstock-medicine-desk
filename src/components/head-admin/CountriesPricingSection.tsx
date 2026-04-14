import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Globe, Plus, Pencil, Trash2, Loader2, Search } from "lucide-react";
import { CURRENCIES } from "@/lib/currencies";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";

interface SupportedCountry {
  id: string;
  country_name: string;
  country_code: string;
  currency_code: string;
  currency_symbol: string;
  currency_name: string;
  price_step_up_percentage: number;
  price_step_down_percentage: number;
  final_plan_price: number | null;
  is_active: boolean;
  created_at: string;
}

const COUNTRY_FLAGS: Record<string, string> = {
  IN: "🇮🇳", US: "🇺🇸", AE: "🇦🇪", GB: "🇬🇧", CA: "🇨🇦", AU: "🇦🇺",
  DE: "🇩🇪", FR: "🇫🇷", JP: "🇯🇵", CN: "🇨🇳", SA: "🇸🇦", QA: "🇶🇦",
  KW: "🇰🇼", BH: "🇧🇭", OM: "🇴🇲", SG: "🇸🇬", MY: "🇲🇾", TH: "🇹🇭",
  PH: "🇵🇭", ID: "🇮🇩", BD: "🇧🇩", PK: "🇵🇰", LK: "🇱🇰", NP: "🇳🇵",
  ZA: "🇿🇦", NG: "🇳🇬", KE: "🇰🇪", EG: "🇪🇬", BR: "🇧🇷", MX: "🇲🇽",
  NZ: "🇳🇿", KR: "🇰🇷", TR: "🇹🇷", RU: "🇷🇺",
};

const getFlag = (code: string) => COUNTRY_FLAGS[code] || "🏳️";

// Build unique country list from CURRENCIES
const UNIQUE_COUNTRIES = Array.from(
  new Map(CURRENCIES.map(c => [c.country, c])).values()
);

const CountriesPricingSection = () => {
  const { toast } = useToast();
  const [countries, setCountries] = useState<SupportedCountry[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SupportedCountry | null>(null);
  const [saving, setSaving] = useState(false);
  const [countrySearchOpen, setCountrySearchOpen] = useState(false);

  // Form state
  const [countryName, setCountryName] = useState("");
  const [countryCode, setCountryCode] = useState("");
  const [currencyCode, setCurrencyCode] = useState("");
  const [currencySymbol, setCurrencySymbol] = useState("");
  const [currencyName, setCurrencyName] = useState("");
  const [stepUp, setStepUp] = useState("");
  const [stepDown, setStepDown] = useState("");
  const [isActive, setIsActive] = useState(true);

  const fetchCountries = async () => {
    const { data } = await supabase
      .from("supported_countries")
      .select("*")
      .order("country_name");
    if (data) setCountries(data as any);
    setLoading(false);
  };

  useEffect(() => { fetchCountries(); }, []);

  const resetForm = () => {
    setCountryName(""); setCountryCode(""); setCurrencyCode("");
    setCurrencySymbol(""); setCurrencyName("");
    setStepUp(""); setStepDown(""); setIsActive(true);
    setEditing(null);
  };

  const openAddDialog = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openEditDialog = (c: SupportedCountry) => {
    setEditing(c);
    setCountryName(c.country_name);
    setCountryCode(c.country_code);
    setCurrencyCode(c.currency_code);
    setCurrencySymbol(c.currency_symbol);
    setCurrencyName(c.currency_name);
    setStepUp(c.price_step_up_percentage ? String(c.price_step_up_percentage) : "");
    setStepDown(c.price_step_down_percentage ? String(c.price_step_down_percentage) : "");
    setIsActive(c.is_active);
    setDialogOpen(true);
  };

  const selectCountry = (currency: typeof CURRENCIES[0]) => {
    setCountryName(currency.country);
    setCurrencyCode(currency.code);
    setCurrencySymbol(currency.symbol);
    setCurrencyName(currency.name);
    // Derive country code from country name (first 2 letters uppercase as fallback)
    const codeMap: Record<string, string> = {
      "India": "IN", "United States": "US", "United Arab Emirates": "AE",
      "United Kingdom": "GB", "Canada": "CA", "Australia": "AU",
      "Saudi Arabia": "SA", "Qatar": "QA", "Kuwait": "KW", "Bahrain": "BH",
      "Oman": "OM", "Singapore": "SG", "Malaysia": "MY", "Thailand": "TH",
      "Japan": "JP", "China": "CN", "South Korea": "KR", "Germany": "DE",
      "France": "FR", "Brazil": "BR", "Mexico": "MX", "South Africa": "ZA",
      "Nigeria": "NG", "Kenya": "KE", "Egypt": "EG", "Turkey": "TR",
      "Russia": "RU", "New Zealand": "NZ", "Pakistan": "PK",
      "Bangladesh": "BD", "Sri Lanka": "LK", "Nepal": "NP",
      "Philippines": "PH", "Indonesia": "ID", "European Union": "EU",
      "Switzerland": "CH", "Sweden": "SE", "Norway": "NO", "Denmark": "DK",
      "Poland": "PL", "Czech Republic": "CZ", "Hungary": "HU",
      "Romania": "RO", "Israel": "IL", "Jordan": "JO", "Iraq": "IQ",
      "Iran": "IR", "Colombia": "CO", "Argentina": "AR", "Chile": "CL",
      "Peru": "PE", "Vietnam": "VN", "Cambodia": "KH", "Myanmar": "MM",
      "Hong Kong": "HK", "Taiwan": "TW", "Mongolia": "MN",
    };
    setCountryCode(codeMap[currency.country] || currency.country.substring(0, 2).toUpperCase());
    setCountrySearchOpen(false);
  };

  const handleSave = async () => {
    if (!countryName || !countryCode || !currencyCode || !currencySymbol || !currencyName) {
      toast({ title: "Missing fields", description: "Please fill all required fields.", variant: "destructive" });
      return;
    }
    const su = parseFloat(stepUp) || 0;
    const sd = parseFloat(stepDown) || 0;
    if (su > 0 && sd > 0) {
      toast({ title: "Invalid pricing", description: "Only one of Step Up or Step Down can be set, not both.", variant: "destructive" });
      return;
    }

    setSaving(true);
    const payload = {
      country_name: countryName,
      country_code: countryCode.toUpperCase(),
      currency_code: currencyCode.toUpperCase(),
      currency_symbol: currencySymbol,
      currency_name: currencyName,
      price_step_up_percentage: su,
      price_step_down_percentage: sd,
      is_active: isActive,
      updated_at: new Date().toISOString(),
    };

    let error;
    if (editing) {
      ({ error } = await supabase.from("supported_countries").update(payload as any).eq("id", editing.id));
    } else {
      ({ error } = await supabase.from("supported_countries").insert(payload as any));
    }

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: editing ? "Country updated" : "Country added" });
      setDialogOpen(false);
      resetForm();
      fetchCountries();
    }
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("supported_countries").delete().eq("id", id);
    if (!error) {
      toast({ title: "Country deleted" });
      fetchCountries();
    }
  };

  const toggleActive = async (id: string, active: boolean) => {
    await supabase.from("supported_countries").update({ is_active: active } as any).eq("id", id);
    fetchCountries();
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Globe className="w-5 h-5" />
                Countries & Pricing
              </CardTitle>
              <CardDescription>Manage supported countries and their subscription pricing</CardDescription>
            </div>
            <Button size="sm" onClick={openAddDialog} className="gap-1.5">
              <Plus className="w-4 h-4" /> Add Country
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
          ) : countries.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No countries added yet. Click "Add Country" to get started.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Country</TableHead>
                    <TableHead>Currency</TableHead>
                    <TableHead>Symbol</TableHead>
                    <TableHead>Step Up %</TableHead>
                    <TableHead>Step Down %</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {countries.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{getFlag(c.country_code)} {c.country_name}</TableCell>
                      <TableCell>{c.currency_code}</TableCell>
                      <TableCell>{c.currency_symbol}</TableCell>
                      <TableCell>{c.price_step_up_percentage || "—"}</TableCell>
                      <TableCell>{c.price_step_down_percentage || "—"}</TableCell>
                      <TableCell>
                        <Switch
                          checked={c.is_active}
                          onCheckedChange={(v) => toggleActive(c.id, v)}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex gap-1 justify-end">
                          <Button variant="ghost" size="icon" onClick={() => openEditDialog(c)}>
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleDelete(c.id)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Country" : "Add Country"}</DialogTitle>
            <DialogDescription>
              {editing ? "Update country and pricing settings." : "Add a new supported country with currency details."}
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[65vh] pr-2">
            <div className="space-y-4">
              {/* Country selector */}
              <div className="space-y-2">
                <Label>Country *</Label>
                <Popover open={countrySearchOpen} onOpenChange={setCountrySearchOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-full justify-start font-normal">
                      {countryName ? `${getFlag(countryCode)} ${countryName}` : "Select a country..."}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[340px] p-0" align="start">
                    <Command>
                      <CommandInput placeholder="Search country..." />
                      <CommandList>
                        <CommandEmpty>No country found.</CommandEmpty>
                        <CommandGroup>
                          {UNIQUE_COUNTRIES.map((c) => (
                            <CommandItem key={c.code + c.country} onSelect={() => selectCountry(c)}>
                              {c.country} ({c.symbol} {c.code})
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Country Code *</Label>
                  <Input value={countryCode} onChange={(e) => setCountryCode(e.target.value)} placeholder="e.g. IN" />
                </div>
                <div className="space-y-2">
                  <Label>Currency Code *</Label>
                  <Input value={currencyCode} onChange={(e) => setCurrencyCode(e.target.value)} placeholder="e.g. INR" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Currency Name *</Label>
                  <Input value={currencyName} onChange={(e) => setCurrencyName(e.target.value)} placeholder="e.g. Indian Rupee" />
                </div>
                <div className="space-y-2">
                  <Label>Currency Symbol *</Label>
                  <Input value={currencySymbol} onChange={(e) => setCurrencySymbol(e.target.value)} placeholder="e.g. ₹" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Price Step Up %</Label>
                  <Input
                    type="number"
                    min="0"
                    value={stepUp}
                    onChange={(e) => { setStepUp(e.target.value); if (parseFloat(e.target.value) > 0) setStepDown(""); }}
                    placeholder="e.g. 20"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Price Step Down %</Label>
                  <Input
                    type="number"
                    min="0"
                    value={stepDown}
                    onChange={(e) => { setStepDown(e.target.value); if (parseFloat(e.target.value) > 0) setStepUp(""); }}
                    placeholder="e.g. 10"
                  />
                </div>
              </div>

              {(parseFloat(stepUp) > 0 || parseFloat(stepDown) > 0) && (
                <div className="p-3 bg-muted rounded-lg text-sm">
                  <p className="font-medium">Pricing adjustment for {countryName || "this country"}:</p>
                  {parseFloat(stepUp) > 0 && (
                    <p className="text-muted-foreground">Base price will be increased by {stepUp}%</p>
                  )}
                  {parseFloat(stepDown) > 0 && (
                    <p className="text-muted-foreground">Base price will be decreased by {stepDown}%</p>
                  )}
                </div>
              )}

              <div className="flex items-center gap-3">
                <Label>Status</Label>
                <Switch checked={isActive} onCheckedChange={setIsActive} />
                <span className="text-sm text-muted-foreground">{isActive ? "Active" : "Inactive"}</span>
              </div>

              <Button className="w-full" onClick={handleSave} disabled={saving}>
                {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {editing ? "Update Country" : "Add Country"}
              </Button>
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default CountriesPricingSection;
