import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Plus, Trash2, Image, Loader2 } from "lucide-react";
import { getHeadAdminCreds } from "@/lib/head-admin-session";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Banner {
  id: string;
  image_url: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
}

interface BannerSectionProps {
  title: string;
  description: string;
  tableName: string;
  filePrefix: string;
  aspectClass: string; // tailwind aspect class for preview thumb
  previewWidthClass: string;
  displayOrderMin?: number;
  displayOrderMax?: number;
  displayOrderOffset?: number;
}

async function callManage(action: string, table: string, extras: Record<string, unknown> = {}) {
  const creds = getHeadAdminCreds();
  if (!creds) return { data: null, error: { message: "Session expired. Please log in again." } };
  const { data, error } = await edgeClient.functions.invoke("manage-banners", {
    body: { action, table, ...creds, ...extras },
  });
  if (error) return { data: null, error: { message: error.message } };
  if ((data as any)?.error) return { data: null, error: { message: (data as any).error } };
  return { data, error: null };
}

const BannerSection = ({
  title, description, tableName, filePrefix, aspectClass, previewWidthClass,
  displayOrderMin, displayOrderMax, displayOrderOffset = 0,
}: BannerSectionProps) => {
  const { toast } = useToast();
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Banner | null>(null);

  useEffect(() => {
    fetchBanners();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchBanners = async () => {
    setLoading(true);
    const { data, error } = await callManage("list", tableName);
    if (!error) {
      const allBanners = (((data as any)?.data as Banner[]) || []).filter((banner) => {
        if (displayOrderMin !== undefined && banner.display_order < displayOrderMin) return false;
        if (displayOrderMax !== undefined && banner.display_order > displayOrderMax) return false;
        return true;
      });
      setBanners(allBanners);
    }
    setLoading(false);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file", description: "Please upload an image file.", variant: "destructive" });
      return;
    }

    setUploading(true);
    const fileName = `${filePrefix}-${Date.now()}.${file.name.split('.').pop()}`;
    const { error: uploadError } = await supabase.storage
      .from("salezy-store-logos")
      .upload(fileName, file, { upsert: true });

    if (uploadError) {
      toast({ title: "Upload failed", description: uploadError.message, variant: "destructive" });
      setUploading(false);
      return;
    }

    const { data: urlData } = supabase.storage.from("salezy-store-logos").getPublicUrl(fileName);
    const nextOrder = banners.length > 0 ? Math.max(...banners.map(b => b.display_order)) + 1 : displayOrderOffset;

    const { error: insertError } = await callManage("insert", tableName, {
      payload: { image_url: urlData.publicUrl, display_order: nextOrder },
    });

    if (insertError) {
      toast({ title: "Error", description: insertError.message || "Could not save banner.", variant: "destructive" });
    } else {
      toast({ title: "Banner added" });
      fetchBanners();
    }
    setUploading(false);
    e.target.value = "";
  };

  const toggleBanner = async (banner: Banner) => {
    const { error } = await callManage("update", tableName, {
      id: banner.id,
      payload: { is_active: !banner.is_active },
    });
    if (!error) {
      toast({ title: banner.is_active ? "Banner disabled" : "Banner enabled" });
      fetchBanners();
    }
  };

  const deleteBanner = async () => {
    if (!deleteTarget) return;
    const { error } = await callManage("delete", tableName, { id: deleteTarget.id });
    if (!error) {
      toast({ title: "Banner deleted" });
      fetchBanners();
    }
    setDeleteTarget(null);
  };

  const updateImage = async (banner: Banner, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileName = `${filePrefix}-${Date.now()}.${file.name.split('.').pop()}`;
    const { error: uploadError } = await supabase.storage
      .from("salezy-store-logos")
      .upload(fileName, file, { upsert: true });

    if (uploadError) {
      toast({ title: "Upload failed", variant: "destructive" });
      return;
    }

    const { data: urlData } = supabase.storage.from("salezy-store-logos").getPublicUrl(fileName);
    const { error } = await callManage("update", tableName, {
      id: banner.id,
      payload: { image_url: urlData.publicUrl },
    });

    if (!error) {
      toast({ title: "Banner updated" });
      fetchBanners();
    }
    e.target.value = "";
  };

  const inputId = `upload-${filePrefix}-${tableName}`;

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Image className="w-5 h-5" />
                {title}
              </CardTitle>
              <CardDescription>{description}</CardDescription>
            </div>
            <div>
              <Label htmlFor={inputId} className="cursor-pointer">
                <Button asChild disabled={uploading}>
                  <span>
                    {uploading ? <Loader size="sm" className="mr-2 text-primary-foreground" /> : <Plus className="w-4 h-4 mr-2" />}
                    Add Banner
                  </span>
                </Button>
              </Label>
              <input
                id={inputId}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleUpload}
                disabled={uploading}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : banners.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Image className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p className="text-sm">No banners added yet. Upload your first banner.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {banners.map((banner, index) => (
                <div key={banner.id} className="flex items-center gap-4 p-3 rounded-xl border bg-background">
                  <div className={`flex-shrink-0 ${previewWidthClass} ${aspectClass} rounded-lg overflow-hidden bg-muted`}>
                    <img src={banner.image_url} alt={`Banner ${index + 1}`} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">Banner {index + 1}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Order: {banner.display_order - displayOrderOffset} · {banner.is_active ? "Active" : "Disabled"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Label htmlFor={`update-${filePrefix}-${tableName}-${banner.id}`} className="cursor-pointer">
                      <Button variant="outline" size="sm" asChild>
                        <span>Replace</span>
                      </Button>
                    </Label>
                    <input
                      id={`update-${filePrefix}-${tableName}-${banner.id}`}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => updateImage(banner, e)}
                    />
                    <Switch checked={banner.is_active} onCheckedChange={() => toggleBanner(banner)} />
                    <Button variant="ghost" size="icon" className="text-primary" onClick={() => setDeleteTarget(banner)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this banner?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={deleteBanner} className="bg-primary text-primary-foreground">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const HeroBannerManager = () => {
  return (
    <div className="space-y-6">
      <BannerSection
        title="Hero Banners (16:6)"
        description="Hero banner images shown on the My Softwares tab. Recommended ratio: 16:6."
        tableName="salezy_hero_banners"
        filePrefix="hero-banner"
        aspectClass="aspect-[16/6]"
        previewWidthClass="w-48"
        displayOrderMax={999}
      />
      <BannerSection
        title="Dashboard Slider (3:4)"
        description="Portrait images shown in the admin dashboard side slider. Recommended ratio: 3:4."
        tableName="salezy_hero_banners"
        filePrefix="dashboard-banner"
        aspectClass="aspect-[3/4]"
        previewWidthClass="w-24"
        displayOrderMin={1000}
        displayOrderOffset={1000}
      />
    </div>
  );
};

export default HeroBannerManager;
