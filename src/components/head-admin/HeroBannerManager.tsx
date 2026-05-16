import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Plus, Trash2, Image, Loader2, GripVertical } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface HeroBanner {
  id: string;
  image_url: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
}

const HeroBannerManager = () => {
  const { toast } = useToast();
  const [banners, setBanners] = useState<HeroBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<HeroBanner | null>(null);

  useEffect(() => {
    fetchBanners();
  }, []);

  const fetchBanners = async () => {
    const { data, error } = await supabase
      .from("menufy_hero_banners")
      .select("*")
      .order("display_order", { ascending: true });
    if (!error) setBanners((data as any[]) || []);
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
    const fileName = `hero-banner-${Date.now()}.${file.name.split('.').pop()}`;
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from("store-logos")
      .upload(fileName, file, { upsert: true });

    if (uploadError) {
      toast({ title: "Upload failed", description: uploadError.message, variant: "destructive" });
      setUploading(false);
      return;
    }

    const { data: urlData } = supabase.storage.from("menufy-store-logos").getPublicUrl(fileName);

    const nextOrder = banners.length > 0 ? Math.max(...banners.map(b => b.display_order)) + 1 : 0;

    const { error: insertError } = await supabase
      .from("menufy_hero_banners")
      .insert({ image_url: urlData.publicUrl, display_order: nextOrder } as any);

    if (insertError) {
      toast({ title: "Error", description: "Could not save banner.", variant: "destructive" });
    } else {
      toast({ title: "Banner added", description: "Hero banner has been uploaded." });
      fetchBanners();
    }
    setUploading(false);
    e.target.value = "";
  };

  const toggleBanner = async (banner: HeroBanner) => {
    const { error } = await supabase
      .from("menufy_hero_banners")
      .update({ is_active: !banner.is_active } as any)
      .eq("id", banner.id);
    if (!error) {
      toast({ title: banner.is_active ? "Banner disabled" : "Banner enabled" });
      fetchBanners();
    }
  };

  const deleteBanner = async () => {
    if (!deleteTarget) return;
    const { error } = await supabase.from("menufy_hero_banners").delete().eq("id", deleteTarget.id);
    if (!error) {
      toast({ title: "Banner deleted" });
      fetchBanners();
    }
    setDeleteTarget(null);
  };

  const updateImage = async (banner: HeroBanner, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileName = `hero-banner-${Date.now()}.${file.name.split('.').pop()}`;
    const { error: uploadError } = await supabase.storage
      .from("store-logos")
      .upload(fileName, file, { upsert: true });

    if (uploadError) {
      toast({ title: "Upload failed", variant: "destructive" });
      return;
    }

    const { data: urlData } = supabase.storage.from("menufy-store-logos").getPublicUrl(fileName);
    const { error } = await supabase
      .from("menufy_hero_banners")
      .update({ image_url: urlData.publicUrl } as any)
      .eq("id", banner.id);

    if (!error) {
      toast({ title: "Banner updated" });
      fetchBanners();
    }
    e.target.value = "";
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Image className="w-5 h-5" />
                Hero Banners
              </CardTitle>
              <CardDescription>
                Manage hero banner images displayed on all store admin software tabs. Recommended ratio: 16:6.
              </CardDescription>
            </div>
            <div>
              <Label htmlFor="banner-upload" className="cursor-pointer">
                <Button asChild disabled={uploading}>
                  <span>
                    {uploading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
                    Add Banner
                  </span>
                </Button>
              </Label>
              <input
                id="banner-upload"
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
          {banners.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Image className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p className="text-sm">No banners added yet. Upload your first hero banner.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {banners.map((banner, index) => (
                <div key={banner.id} className="flex items-center gap-4 p-3 rounded-xl border bg-background">
                  <div className="flex-shrink-0 w-48 aspect-[16/6] rounded-lg overflow-hidden bg-muted">
                    <img src={banner.image_url} alt={`Banner ${index + 1}`} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">Banner {index + 1}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Order: {banner.display_order} · {banner.is_active ? "Active" : "Disabled"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Label htmlFor={`update-${banner.id}`} className="cursor-pointer">
                      <Button variant="outline" size="sm" asChild>
                        <span>Replace</span>
                      </Button>
                    </Label>
                    <input
                      id={`update-${banner.id}`}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => updateImage(banner, e)}
                    />
                    <Switch checked={banner.is_active} onCheckedChange={() => toggleBanner(banner)} />
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => setDeleteTarget(banner)}>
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
            <AlertDialogAction onClick={deleteBanner} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default HeroBannerManager;
