import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Loader2, Store, Plus, Trash2, ArrowRightLeft, KeyRound } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { StoreSwitchDialog } from "./StoreSwitchDialog";
import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";
import { resolveSubscriptionTier, hasPlanFeature } from "@/lib/plan-entitlements";

interface MultiStoreManagementProps {
  storeId: string;
}

interface LinkedStore {
  id: string;
  linked_store_id: string;
  linked_at: string;
  store: {
    id: string;
    name: string;
    access_code: string;
  };
}

export const MultiStoreManagement = ({ storeId }: MultiStoreManagementProps) => {
  const { hasFeature, tier } = useSubscriptionTier(storeId);
  const { toast } = useToast();
  const [linkedStores, setLinkedStores] = useState<LinkedStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  // Add store form state
  const [newStoreCode, setNewStoreCode] = useState("");
  const [newStorePassword, setNewStorePassword] = useState("");
  const [isLinking, setIsLinking] = useState(false);

  // Switch dialog state
  const [switchDialogOpen, setSwitchDialogOpen] = useState(false);
  const [targetStore, setTargetStore] = useState<{ id: string; name: string } | null>(null);

  // Delete confirmation state
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [storeToDelete, setStoreToDelete] = useState<{ id: string; name: string } | null>(null);

  // Current store name for switch dialog
  const [currentStoreName, setCurrentStoreName] = useState("");

  useEffect(() => {
    if (!hasFeature("Multi-Store Management")) { setLinkedStores([]); return; }
    fetchLinkedStores();
  }, [storeId, tier]);

  useEffect(() => {
    const fetchCurrentStoreName = async () => {
      const { data } = await supabase
        .from("medico_stores")
        .select("name")
        .eq("id", storeId)
        .single();
      if (data) setCurrentStoreName(data.name);
    };
    fetchCurrentStoreName();
  }, [storeId]);

  const fetchLinkedStores = async () => {
    try {
      const { data: links, error } = await supabase
        .from("medico_linked_stores")
        .select("id, linked_store_id, linked_at")
        .eq("primary_store_id", storeId);

      if (error) throw error;

      const ids = (links || []).map((l: any) => l.linked_store_id);
      let storesById: Record<string, { id: string; name: string; access_code: string }> = {};
      if (ids.length > 0) {
        const { data: stores, error: sErr } = await supabase
          .from("medico_stores")
          .select("id, name, access_code")
          .in("id", ids);
        if (sErr) throw sErr;
        storesById = Object.fromEntries(
          (stores || []).map((s: any) => [s.id, s as { id: string; name: string; access_code: string }])
        );
      }

      const formattedData: LinkedStore[] = (links || [])
        .filter((l: any) => storesById[l.linked_store_id])
        .map((l: any) => ({
          id: l.id,
          linked_store_id: l.linked_store_id,
          linked_at: l.linked_at,
          store: storesById[l.linked_store_id],
        }));

      setLinkedStores(formattedData);
    } catch (error) {
      console.error("Error fetching linked stores:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleLinkStore = async () => {
    if (!hasFeature("Multi-Store Management")) return;
    const code = newStoreCode.trim();
    const password = newStorePassword.trim();

    if (!code || !password) {
      toast({
        title: "Required Fields",
        description: "Please enter both access code and password.",
        variant: "destructive",
      });
      return;
    }

    setIsLinking(true);

    try {
      const { data: store, error } = await supabase
        .from("medico_stores")
        .select("id, name, access_code, admin_password")
        .eq("access_code", code)
        .maybeSingle();

      if (error || !store) {
        toast({
          title: "Store Not Found",
          description: "No store found with this access code.",
          variant: "destructive",
        });
        return;
      }

      const expectedPassword = (store as any).admin_password || store.access_code;
      if (password !== expectedPassword) {
        toast({
          title: "Invalid Password",
          description: "The store password is incorrect.",
          variant: "destructive",
        });
        return;
      }

      if (store.id === storeId) {
        toast({
          title: "Same Store",
          description: "You can't link the current store to itself.",
          variant: "destructive",
        });
        return;
      }

      const alreadyLinked = linkedStores.some((ls) => ls.linked_store_id === store.id);
      if (alreadyLinked) {
        toast({
          title: "Already Linked",
          description: "This store is already linked to your account.",
          variant: "destructive",
        });
        return;
      }

      const { data: subscriptions, error: subscriptionError } = await supabase.from("medico_store_subscriptions")
        .select("plan_type, upi_transaction_id, start_date, end_date, payment_status")
        .eq("store_id", store.id).order("created_at", { ascending: false });
      if (subscriptionError || !hasPlanFeature(resolveSubscriptionTier(subscriptions || []), "Multi-Store Management")) {
        toast({ title: "Cannot link this store", description: "Both stores require an active Starter or Pro plan.", variant: "destructive" });
        return;
      }
      const { error: insertError } = await supabase
        .from("medico_linked_stores")
        .insert({
          primary_store_id: storeId,
          linked_store_id: store.id,
        });

      if (insertError) throw insertError;

      toast({
        title: "Store Linked",
        description: `"${store.name}" is now linked. You can switch to it anytime.`,
      });

      handleCloseDialog();
      fetchLinkedStores();
    } catch (error: any) {
      console.error("Error linking store:", error);
      toast({
        title: "Error",
        description: error?.message || "Failed to link store. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLinking(false);
    }
  };

  const handleUnlinkStore = async (linkId: string) => {
    try {
      const { error } = await supabase
        .from("medico_linked_stores")
        .delete()
        .eq("id", linkId);

      if (error) throw error;

      toast({
        title: "Store Unlinked",
        description: "The store has been removed from your linked stores.",
      });

      fetchLinkedStores();
    } catch (error) {
      console.error("Error unlinking store:", error);
      toast({
        title: "Error",
        description: "Failed to unlink store. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleSwitchStore = (store: { id: string; name: string }) => {
    setTargetStore(store);
    setSwitchDialogOpen(true);
  };

  const confirmUnlink = (linkId: string, storeName: string) => {
    setStoreToDelete({ id: linkId, name: storeName });
    setDeleteDialogOpen(true);
  };

  const handleConfirmUnlink = async () => {
    if (!storeToDelete) return;
    await handleUnlinkStore(storeToDelete.id);
    setDeleteDialogOpen(false);
    setStoreToDelete(null);
  };

  const handleCloseDialog = () => {
    setIsAddDialogOpen(false);
    setNewStoreCode("");
    setNewStorePassword("");
  };

  if (!hasFeature("Multi-Store Management")) return null;

  if (loading) {
    return (
      <Card className="md:col-span-2">
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="md:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Store className="w-5 h-5" />
          Multi-Store Management
        </CardTitle>
        <CardDescription>
          Link multiple stores using their access code & password to switch between them with one click
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Linked Stores List */}
        {linkedStores.length > 0 ? (
          <ScrollArea className="max-h-64">
            <div className="space-y-2">
              {linkedStores.map((linked) => (
                <div
                  key={linked.id}
                  className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                      <Store className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{linked.store.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Linked {new Date(linked.linked_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleSwitchStore(linked.store)}
                    >
                      <ArrowRightLeft className="w-4 h-4 mr-1" />
                      Switch
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-primary hover:text-primary hover:bg-primary/10"
                      onClick={() => confirmUnlink(linked.id, linked.store.name)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        ) : (
          <div className="text-center py-8 border rounded-lg border-dashed">
            <Store className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground mb-2">No linked stores yet</p>
            <p className="text-sm text-muted-foreground">
              Link other stores to switch between them easily
            </p>
          </div>
        )}

        {/* Add Store Button */}
        <Dialog
          open={isAddDialogOpen}
          onOpenChange={(open) => {
            if (!open) handleCloseDialog();
            else setIsAddDialogOpen(true);
          }}
        >
          <DialogTrigger asChild>
            <Button variant="outline" className="w-full">
              <Plus className="w-4 h-4 mr-2" />
              Link Another Store
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <KeyRound className="w-5 h-5" />
                Link Store
              </DialogTitle>
              <DialogDescription>
                Enter the access code and password of the store you want to link.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="store-code">Store Access Code</Label>
                <Input
                  id="store-code"
                  type="text"
                  placeholder="Enter store access code"
                  value={newStoreCode}
                  onChange={(e) => setNewStoreCode(e.target.value)}
                  autoComplete="off"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="store-password">Store Password</Label>
                <Input
                  id="store-password"
                  type="password"
                  placeholder="Enter store password"
                  value={newStorePassword}
                  onChange={(e) => setNewStorePassword(e.target.value)}
                  autoComplete="off"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !isLinking) handleLinkStore();
                  }}
                />
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={handleCloseDialog} disabled={isLinking}>
                  Cancel
                </Button>
                <Button onClick={handleLinkStore} disabled={isLinking}>
                  {isLinking ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Linking...
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4 mr-2" />
                      Link Store
                    </>
                  )}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Switch Store Confirmation Dialog */}
        {targetStore && (
          <StoreSwitchDialog
            open={switchDialogOpen}
            onOpenChange={setSwitchDialogOpen}
            currentStoreId={storeId}
            currentStoreName={currentStoreName}
            targetStore={targetStore}
          />
        )}

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Unlink Store?</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to unlink "{storeToDelete?.name}"? You will need to re-enter its access code and password to link it again.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleConfirmUnlink}
                className="bg-primary text-primary-foreground hover:bg-primary/90"
              >
                Unlink Store
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
};
