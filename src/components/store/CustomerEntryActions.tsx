import { useRef, useState } from "react";
import { Download, Upload, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { CUSTOMER_TEMPLATE, customerEntrySchema, validateCustomerRows, type CustomerEntry } from "@/lib/customer-import";

export function CustomerEntryActions({ storeId, existingPhones, onSaved }: {
  storeId: string; existingPhones: string[]; onSaved: () => Promise<void>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<ReturnType<typeof validateCustomerRows> | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([CUSTOMER_TEMPLATE], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "SALEzy-Customer-Template.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  const saveEntries = async (entries: CustomerEntry[]) => {
    const validated = entries.map(entry => customerEntrySchema.parse(entry));
    const { data, error: readError } = await (supabase as any).from("medico_customers").select("phone").eq("store_id", storeId);
    if (readError) throw readError;
    const result = validateCustomerRows([
      ["Customer Name", "Phone Number"], ...validated.map(entry => [entry.name, entry.phone]),
    ], [...existingPhones, ...(data || []).map((entry: { phone: string }) => entry.phone || "")]);
    if (result.entries.length) {
      // Stable IDs make concurrent imports of the same new store/phone conflict,
      // without ever upserting or replacing an existing customer's financial data.
      const payload = await Promise.all(result.entries.map(async entry => {
        const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`salezy-contact:${storeId}:${entry.phone}`));
        const hex = Array.from(new Uint8Array(digest)).map(byte => byte.toString(16).padStart(2, "0")).join("");
        const id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
        return { id, store_id: storeId, name: entry.name, phone: entry.phone };
      }));
      const { error: writeError } = await (supabase as any).from("medico_customers").insert(payload);
      if (writeError) throw writeError;
    }
    await onSaved();
    return result;
  };

  const addCustomer = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = customerEntrySchema.safeParse({ name, phone });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message || "Invalid customer."); return; }
    setBusy(true); setError("");
    try {
      const result = await saveEntries([parsed.data]);
      if (!result.entries.length) { setError("A customer with this phone number already exists."); return; }
      setOpen(false); setName(""); setPhone("");
      toast({ title: "Customer added" });
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save customer. Please try again."); }
    finally { setBusy(false); }
  };

  const readTemplate = async (file: File) => {
    setUploadOpen(true); setPreview(null); setError(""); setUploading(true);
    try {
      if (!/\.(csv|xlsx)$/i.test(file.name)) throw new Error("Choose a CSV or XLSX template.");
      if (file.size > 2 * 1024 * 1024) throw new Error("Choose a file smaller than 2 MB.");
      const XLSX = await import("xlsx");
      const book = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const sheet = book.Sheets[book.SheetNames[0]];
      if (!sheet) throw new Error("The template is empty.");
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: false }) as unknown[][];
      const result = validateCustomerRows(rows, existingPhones);
      if (!result.entries.length && !result.errors.length && !result.skipped) throw new Error("The template has no customers.");
      setPreview(result);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not read template."); }
    finally { setUploading(false); if (inputRef.current) inputRef.current.value = ""; }
  };

  const importCustomers = async () => {
    if (!preview || preview.errors.length || !preview.entries.length) return;
    setBusy(true); setError("");
    try {
      const result = await saveEntries(preview.entries);
      toast({ title: `${result.entries.length} customers added`, description: `${preview.skipped + result.skipped} duplicates skipped.` });
      setUploadOpen(false); setPreview(null);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not import customers. Please try again."); }
    finally { setBusy(false); }
  };

  return <>
    <div className="flex shrink-0 items-center gap-2" aria-busy={busy || uploading}>
      <Button variant="outline" size="sm" onClick={downloadTemplate}><Download className="mr-2 h-4 w-4" />Download Template</Button>
      <Button variant="outline" size="sm" disabled={busy || uploading} onClick={() => inputRef.current?.click()}>{uploading || (busy && uploadOpen) ? <Loader size="sm" className="mr-2" /> : <Upload className="mr-2 h-4 w-4" />}Upload Template</Button>
      <Button size="sm" disabled={busy || uploading} onClick={() => { setError(""); setOpen(true); }}><UserPlus className="mr-2 h-4 w-4" />Add Customer</Button>
      <input ref={inputRef} type="file" accept=".csv,.xlsx" aria-label="Upload customer template" className="hidden" onChange={event => { const file = event.target.files?.[0]; if (file) void readTemplate(file); }} />
    </div>
    <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }}>
      <DialogContent className="max-w-md"><DialogHeader><DialogTitle>Add Customer</DialogTitle><DialogDescription>Customer details</DialogDescription></DialogHeader>
        <form onSubmit={addCustomer} className="space-y-4">
          <div className="space-y-2"><Label htmlFor="new-customer-name">Customer Name</Label><Input id="new-customer-name" required maxLength={100} value={name} disabled={busy} onChange={event => setName(event.target.value)} autoComplete="name" /></div>
          <div className="space-y-2"><Label htmlFor="new-customer-phone">Phone Number</Label><Input id="new-customer-phone" type="tel" required maxLength={30} value={phone} disabled={busy} onChange={event => setPhone(event.target.value)} autoComplete="tel" placeholder="10-digit phone number" /></div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter><Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={busy}>{busy && <Loader size="sm" className="mr-2 text-primary-foreground" />}{busy ? "Saving…" : "Add Customer"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    <Dialog open={uploadOpen} onOpenChange={value => { if (!busy && !uploading) setUploadOpen(value); }}>
      <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto" aria-busy={busy || uploading}><DialogHeader><DialogTitle>Upload Customers</DialogTitle><DialogDescription>Customer Name · Phone Number</DialogDescription></DialogHeader>
        {uploading || busy ? <div className="flex items-center justify-center gap-3 border-y border-border py-3"><Loader aria-label={uploading ? "Reading customer template" : "Uploading customers"} /><span className="text-sm text-muted-foreground">{uploading ? "Reading template…" : "Uploading customers…"}</span></div> : preview && <div className="space-y-3">
          <p className="text-sm">{preview.entries.length} new customers · {preview.skipped} duplicates skipped</p>
          {preview.errors.length > 0 ? <div role="alert" className="space-y-1 text-sm text-destructive">{preview.errors.slice(0, 20).map(message => <p key={message}>{message}</p>)}<p>Correct the template and upload again. No customers have been added.</p></div> : <div className="max-h-64 overflow-auto rounded-md border"><table className="w-full text-sm"><thead className="bg-muted"><tr><th className="p-2 text-left">Customer Name</th><th className="p-2 text-left">Phone Number</th></tr></thead><tbody>{preview.entries.slice(0, 50).map(entry => <tr key={entry.phone} className="border-t"><td className="p-2 break-words">{entry.name}</td><td className="p-2">{entry.phone}</td></tr>)}</tbody></table></div>}
        </div>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter><Button variant="outline" disabled={busy || uploading} onClick={() => setUploadOpen(false)}>Cancel</Button><Button disabled={busy || uploading || !preview?.entries.length || !!preview.errors.length} onClick={importCustomers}>{busy && <Loader size="sm" className="mr-2 text-primary-foreground" />}{busy ? "Adding…" : "Add Customers"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}