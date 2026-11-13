import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Pencil, Trash2, Globe, Loader2 } from "lucide-react";
import { COUNTRY_LIST, type CountryInfo } from "@/lib/country-data";
import { normalizeCountryStates } from "@/lib/store-registration-details";

interface Country {
  id: string;
  country_name: string;
  country_code: string;
  currency_name: string;
  currency_code: string;
  currency_symbol: string;
  price_step_up_percentage: number;
  price_step_down_percentage: number;
  is_active: boolean;
  created_at: string;
  states?: string[];
}

interface FormData {
  country_name: string;
  country_code: string;
  currency_name: string;
  currency_code: string;
  currency_symbol: string;
  adjustment_type: "none" | "step_up" | "step_down";
  adjustment_percentage: number;
  is_active: boolean;
  states: string[];
}

const emptyForm: FormData = {
  country_name: "",
  country_code: "",
  currency_name: "",
  currency_code: "",
  currency_symbol: "",
  adjustment_type: "none",
  adjustment_percentage: 0,
  is_active: true,
  states: [],
};

const CountryManagement = () => {
  const { toast } = useToast();
  const [countries, setCountries] = useState<Country[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [stateName, setStateName] = useState("");
  const [countrySuggestions, setCountrySuggestions] = useState<CountryInfo[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchCountries();
  }, []);

  const fetchCountries = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("medico_supported_countries")
      .select("*")
      .order("country_name");
    if (!error && data) setCountries(data as any);
    setLoading(false);
  };

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setStateName("");
    setDialogOpen(true);
  };

  const openEdit = (c: Country) => {
    setEditingId(c.id);
    const adjType = c.price_step_up_percentage > 0 ? "step_up" : c.price_step_down_percentage > 0 ? "step_down" : "none";
    const adjPct = c.price_step_up_percentage > 0 ? c.price_step_up_percentage : c.price_step_down_percentage > 0 ? c.price_step_down_percentage : 0;
    setForm({
      country_name: c.country_name,
      country_code: c.country_code,
      currency_name: c.currency_name,
      currency_code: c.currency_code,
      currency_symbol: c.currency_symbol,
      adjustment_type: adjType,
      adjustment_percentage: adjPct,
      is_active: c.is_active,
      states: normalizeCountryStates(c.states),
    });
    setStateName("");
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.country_name || !form.country_code || !form.currency_name || !form.currency_code || !form.currency_symbol) {
      toast({ title: "All fields are required", variant: "destructive" });
      return;
    }

    setSaving(true);
    const record = {
      country_name: form.country_name.trim(),
      country_code: form.country_code.trim().toUpperCase(),
      currency_name: form.currency_name.trim(),
      currency_code: form.currency_code.trim().toUpperCase(),
      currency_symbol: form.currency_symbol.trim(),
      price_step_up_percentage: form.adjustment_type === "step_up" ? form.adjustment_percentage : 0,
      price_step_down_percentage: form.adjustment_type === "step_down" ? form.adjustment_percentage : 0,
      is_active: form.is_active,
      states: normalizeCountryStates([...form.states, stateName]),
    };

    if (editingId) {
      const { error } = await supabase.from("medico_supported_countries").update(record).eq("id", editingId);
      if (error) {
        toast({ title: "Error updating country", description: error.message, variant: "destructive" });
        setSaving(false);
        return;
      } else {
        toast({ title: "Country updated" });
      }
    } else {
      const { error } = await supabase.from("medico_supported_countries").insert(record);
      if (error) {
        toast({ title: "Error adding country", description: error.message, variant: "destructive" });
        setSaving(false);
        return;
      } else {
        toast({ title: "Country added" });
      }
    }

    setSaving(false);
    setDialogOpen(false);
    fetchCountries();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("medico_supported_countries").delete().eq("id", id);
    if (error) {
      toast({ title: "Error deleting country", variant: "destructive" });
    } else {
      toast({ title: "Country deleted" });
      fetchCountries();
    }
  };

  const getAdjustmentLabel = (c: Country) => {
    if (c.price_step_up_percentage > 0) return `↑ ${c.price_step_up_percentage}%`;
    if (c.price_step_down_percentage > 0) return `↓ ${c.price_step_down_percentage}%`;
    return "None";
  };

  const getPreviewPrice = () => {
    const base = 999;
    if (form.adjustment_type === "step_up") return Math.round(base * (1 + form.adjustment_percentage / 100));
    if (form.adjustment_type === "step_down") return Math.round(base * (1 - form.adjustment_percentage / 100));
    return base;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Globe className="w-5 h-5" />
              Countries & Pricing
            </CardTitle>
            <CardDescription>Manage supported countries and currency pricing adjustments.</CardDescription>
          </div>
          <Button onClick={openAdd} className="gap-2">
            <Plus className="w-4 h-4" /> Add Country
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : countries.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">No countries added yet.</p>
        ) : (
          <div className="overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Country</TableHead>
                  <TableHead>States</TableHead>
                  <TableHead>Symbol</TableHead>
                  <TableHead>Currency</TableHead>
                  <TableHead>Price Adjustment</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {countries.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.country_name} ({c.country_code})</TableCell>
                    <TableCell className="max-w-56 whitespace-normal">{normalizeCountryStates(c.states).join(", ") || "—"}</TableCell>
                    <TableCell>{c.currency_symbol}</TableCell>
                    <TableCell>{c.currency_code}</TableCell>
                    <TableCell>{getAdjustmentLabel(c)}</TableCell>
                    <TableCell>
                      <Badge variant={c.is_active ? "default" : "secondary"}>
                        {c.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(c)}>
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="text-primary" onClick={() => handleDelete(c.id)}>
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

        {/* Add/Edit Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingId ? "Edit Country" : "Add Country"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2 relative">
                  <Label>Country Name *</Label>
                  <Input
                    placeholder="Start typing country name..."
                    value={form.country_name}
                    onChange={e => {
                      const val = e.target.value;
                      setForm({ ...form, country_name: val });
                      if (val.length >= 1) {
                        const filtered = COUNTRY_LIST.filter(c =>
                          c.name.toLowerCase().startsWith(val.toLowerCase())
                        );
                        setCountrySuggestions(filtered);
                        setShowSuggestions(filtered.length > 0);
                      } else {
                        setShowSuggestions(false);
                      }
                    }}
                    onFocus={() => {
                      if (form.country_name.length >= 1) {
                        const filtered = COUNTRY_LIST.filter(c =>
                          c.name.toLowerCase().startsWith(form.country_name.toLowerCase())
                        );
                        setCountrySuggestions(filtered);
                        setShowSuggestions(filtered.length > 0);
                      }
                    }}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                    autoComplete="off"
                  />
                  {showSuggestions && (
                    <div
                      ref={suggestionsRef}
                      className="absolute z-50 top-full left-0 right-0 mt-1 bg-background border rounded-md shadow-lg max-h-48 overflow-y-auto"
                    >
                      {countrySuggestions.map((c) => (
                        <button
                          key={c.code}
                          type="button"
                          className="w-full text-left px-3 py-2 hover:bg-muted text-sm transition-colors"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setForm({
                              ...form,
                              country_name: c.name,
                              country_code: c.code,
                              currency_name: c.currencyName,
                              currency_code: c.currencyCode,
                              currency_symbol: c.currencySymbol,
                            });
                            setShowSuggestions(false);
                          }}
                        >
                          {c.name} ({c.code})
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Country Code *</Label>
                  <Input placeholder="e.g. US" value={form.country_code} onChange={e => setForm({ ...form, country_code: e.target.value })} maxLength={3} readOnly={!!form.country_name && COUNTRY_LIST.some(c => c.name === form.country_name)} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="country-state">States</Label>
                <div className="flex gap-2">
                  <Input id="country-state" placeholder="e.g. West Bengal" value={stateName} onChange={(e) => setStateName(e.target.value)} onKeyDown={(e) => {
                    if (e.key === "Enter") { e.preventDefault(); setForm((current) => ({ ...current, states: normalizeCountryStates([...current.states, stateName]) })); setStateName(""); }
                  }} />
                  <Button type="button" variant="outline" size="icon" aria-label="Add state" disabled={!stateName.trim()} onClick={() => { setForm((current) => ({ ...current, states: normalizeCountryStates([...current.states, stateName]) })); setStateName(""); }}><Plus className="w-4 h-4" /></Button>
                </div>
                <div className="flex flex-wrap gap-2">{form.states.map((state) => <span key={state} className="inline-flex items-center gap-1 border rounded-md pl-2 text-sm">{state}<Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label={`Remove ${state}`} onClick={() => setForm((current) => ({ ...current, states: current.states.filter((name) => name !== state) }))}><Trash2 className="w-3 h-3" /></Button></span>)}</div>
              </div>
              <div className="space-y-2">
                <Label>Currency Name *</Label>
                <Input placeholder="e.g. US Dollar" value={form.currency_name} onChange={e => setForm({ ...form, currency_name: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Currency Code *</Label>
                  <Input placeholder="e.g. USD" value={form.currency_code} onChange={e => setForm({ ...form, currency_code: e.target.value })} maxLength={4} />
                </div>
                <div className="space-y-2">
                  <Label>Currency Symbol *</Label>
                  <Input placeholder="e.g. $" value={form.currency_symbol} onChange={e => setForm({ ...form, currency_symbol: e.target.value })} maxLength={5} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Price Adjustment Type</Label>
                <Select value={form.adjustment_type} onValueChange={(v) => setForm({ ...form, adjustment_type: v as any })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Adjustment</SelectItem>
                    <SelectItem value="step_up">Step Up (increase by %)</SelectItem>
                    <SelectItem value="step_down">Step Down (decrease by %)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {form.adjustment_type !== "none" && (
                <div className="space-y-2">
                  <Label>Adjustment Percentage (%)</Label>
                  <Input type="number" min={0} max={100} value={form.adjustment_percentage} onChange={e => setForm({ ...form, adjustment_percentage: Number(e.target.value) })} />
                </div>
              )}
              {/* Preview */}
              <div className="p-3 bg-muted rounded-lg text-sm">
                Base plan price with this adjustment: <strong>₹999 → {form.currency_symbol}{getPreviewPrice().toLocaleString()}</strong>
              </div>
              <div className="flex items-center justify-between">
                <Label>Active</Label>
                <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {editingId ? "Update" : "Save"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

export default CountryManagement;
