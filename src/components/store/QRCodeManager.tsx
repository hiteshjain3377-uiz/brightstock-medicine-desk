import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { QrCode, Download, Printer, ExternalLink, Copy, Check, Grid3X3 } from "lucide-react";
import { toast } from "sonner";

interface Store {
  id: string;
  name: string;
  slug: string | null;
}

interface StoreTable {
  id: string;
  table_number: string;
  capacity: number | null;
  section: string | null;
  status: string | null;
}

interface QRCodeManagerProps {
  storeId: string;
}

const QRCodeManager = ({ storeId }: QRCodeManagerProps) => {
  const [store, setStore] = useState<Store | null>(null);
  const [tables, setTables] = useState<StoreTable[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [tab, setTab] = useState("tables");

  useEffect(() => {
    fetchStore();
  }, [storeId]);

  const fetchStore = async () => {
    const { data } = await supabase
      .from("salezy_stores")
      .select("id, name, slug")
      .eq("id", storeId)
      .single();
    if (data) setStore(data);
  };

  const fetchTables = async () => {
    const { data } = await supabase
      .from("salezy_store_tables")
      .select("id, table_number, capacity, section, status")
      .eq("store_id", storeId)
      .order("table_number");
    if (data) setTables(data);
  };

  const getBaseUrl = () => {
    const host = window.location.host;
    if (host.startsWith("id-preview--") && host.endsWith(".lovable.app")) {
      return `https://${host.replace("id-preview--", "")}`;
    }
    if (host.endsWith(".lovableproject.com")) {
      return `https://${host.replace(".lovableproject.com", ".lovable.app")}`;
    }
    return window.location.origin;
  };

  const getCatalogUrl = (tableNumber?: string) => {
    if (!store?.slug) return "";
    const baseUrl = getBaseUrl();
    const base = `${baseUrl}/catalog/${store.slug}`;
    return tableNumber ? `${base}?table=${tableNumber}` : base;
  };

  const getQRCodeUrl = (tableNumber?: string) => {
    const catalogUrl = encodeURIComponent(getCatalogUrl(tableNumber));
    return `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${catalogUrl}`;
  };

  const downloadQR = async (tableNumber?: string) => {
    try {
      const response = await fetch(getQRCodeUrl(tableNumber));
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = tableNumber
        ? `${store?.slug || "catalog"}-table-${tableNumber}-qr.png`
        : `${store?.slug || "catalog"}-qr-code.png`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success("QR code downloaded!");
    } catch {
      toast.error("Failed to download QR code");
    }
  };

  const copyLink = async (tableNumber?: string) => {
    const key = tableNumber || "general";
    await navigator.clipboard.writeText(getCatalogUrl(tableNumber));
    setCopied(key);
    toast.success("Link copied!");
    setTimeout(() => setCopied(null), 2000);
  };

  const printSingleQR = (tableNumber?: string, label?: string) => {
    const printWindow = window.open("", "_blank");
    if (printWindow && store) {
      const title = tableNumber ? `Table ${tableNumber}` : "Digital Catalog";
      const subtitle = label || "Scan to order";
      printWindow.document.write(`
        <html>
          <head>
            <title>${store.name} - ${title} QR</title>
            <style>
              body { display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:100vh; margin:0; font-family:'Arial',sans-serif; background:white; }
              .container { text-align:center; padding:40px; border:3px solid #1a1a1a; border-radius:20px; max-width:350px; }
              h1 { margin:0 0 4px; font-size:24px; font-weight:900; text-transform:uppercase; letter-spacing:2px; }
              .table-label { margin:0 0 4px; font-size:20px; color:#d97706; font-weight:700; }
              .tagline { margin:0 0 20px; font-size:11px; color:#666; text-transform:uppercase; letter-spacing:3px; }
              img { width:250px; height:250px; border-radius:16px; }
              .scan-text { margin-top:16px; font-size:13px; color:#1a1a1a; font-weight:600; }
              .url { margin-top:6px; font-size:10px; color:#999; word-break:break-all; }
            </style>
          </head>
          <body>
            <div class="container">
              <h1>${store.name}</h1>
              <p class="table-label">${title}</p>
              <p class="tagline">${subtitle}</p>
              <img src="${getQRCodeUrl(tableNumber)}" alt="QR Code" />
              <p class="scan-text">Scan to view catalog & order</p>
              <p class="url">${getCatalogUrl(tableNumber)}</p>
            </div>
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.onload = () => printWindow.print();
    }
  };

  const printAllTableQRs = () => {
    const printWindow = window.open("", "_blank");
    if (printWindow && store && tables.length > 0) {
      const qrCards = tables.map(t => `
        <div class="card">
          <h2>${store.name}</h2>
          <p class="table-label">Table ${t.table_number}</p>
          <p class="section">${t.section || ""} • ${t.capacity || 0} seats</p>
          <img src="${getQRCodeUrl(t.table_number)}" alt="Table ${t.table_number} QR" />
          <p class="scan">Scan to order</p>
        </div>
      `).join("");

      printWindow.document.write(`
        <html>
          <head>
            <title>${store.name} - All Table QR Codes</title>
            <style>
              body { margin:0; padding:20px; font-family:'Arial',sans-serif; }
              .grid { display:grid; grid-template-columns:repeat(2, 1fr); gap:20px; }
              .card { text-align:center; padding:24px; border:2px solid #1a1a1a; border-radius:16px; page-break-inside:avoid; }
              h2 { margin:0 0 2px; font-size:16px; font-weight:800; text-transform:uppercase; letter-spacing:1px; }
              .table-label { margin:0; font-size:18px; color:#d97706; font-weight:700; }
              .section { margin:2px 0 12px; font-size:10px; color:#888; text-transform:uppercase; letter-spacing:2px; }
              img { width:180px; height:180px; border-radius:12px; }
              .scan { margin-top:10px; font-size:11px; font-weight:600; }
              @media print { .grid { grid-template-columns:repeat(2, 1fr); } }
            </style>
          </head>
          <body>
            <div class="grid">${qrCards}</div>
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.onload = () => printWindow.print();
    }
  };

  if (!store) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold">QR Code Manager</h2>
        <p className="text-muted-foreground mt-1">
          Share this QR code so customers can open your digital catalog
        </p>
      </div>

        {/* Store QR */}
        <div className="mt-6">
          <Card className="max-w-md mx-auto overflow-hidden">
            <CardContent className="p-8 text-center space-y-6">
              <div>
                <h3 className="text-xl font-bold uppercase tracking-wide">{store.name}</h3>
                <p className="text-xs text-amber-600 font-semibold tracking-[0.2em] uppercase mt-1">
                  Digital Catalog
                </p>
              </div>

              <div className="bg-white p-4 rounded-xl inline-block shadow-sm border">
                <img
                  src={getQRCodeUrl()}
                  alt="Catalog QR Code"
                  className="w-64 h-64 rounded-lg"
                />
              </div>

              <div className="bg-muted/50 rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-1">Catalog URL</p>
                <p className="text-sm font-mono break-all">{getCatalogUrl()}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Button variant="outline" onClick={() => copyLink()} className="w-full">
                  {copied === "general" ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}
                  {copied === "general" ? "Copied!" : "Copy Link"}
                </Button>
                <Button variant="outline" onClick={() => window.open(getCatalogUrl(), "_blank")} className="w-full">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Preview
                </Button>
                <Button variant="outline" onClick={() => downloadQR()} className="w-full">
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </Button>
                <Button onClick={() => printSingleQR()} className="w-full">
                  <Printer className="h-4 w-4 mr-2" />
                  Print
                </Button>
              </div>

              <p className="text-xs text-muted-foreground">
                ⚠️ Store Manager QR requires staff to manually select the table. Use table-specific QR codes for automatic detection.
              </p>
            </CardContent>
          </Card>
        </div>

      <Card className="max-w-md mx-auto">
        <CardContent className="p-6">
          <h4 className="font-semibold mb-3 flex items-center gap-2">
            <QrCode className="h-4 w-4" />
            How it works
          </h4>
          <ol className="text-sm text-muted-foreground space-y-2 list-decimal list-inside">
            <li>Print each table's QR code and place it on that table</li>
            <li>Customer scans the QR with their phone camera</li>
            <li>The table is <strong>automatically detected</strong> — no manual selection needed</li>
            <li>Customer browses catalog, adds items, and places the order</li>
            <li>Order appears in your Orders tab with the correct table number</li>
          </ol>
        </CardContent>
      </Card>
    </div>
  );
};

export default QRCodeManager;
