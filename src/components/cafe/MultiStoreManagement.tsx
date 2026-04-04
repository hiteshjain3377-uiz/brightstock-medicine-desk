import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Loader2, Store, Plus, Trash2, Camera, Shield, ArrowRightLeft } from "lucide-react";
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
import { REQUIRED_FACE_SAMPLES, getFaceSamplePrompt, serializeFaceRegistration, verifyFaceMatch, checkFaceUniqueness } from "@/lib/face-verification";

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
  const { toast } = useToast();
  const [linkedStores, setLinkedStores] = useState<LinkedStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  
  // Current store face data check
  const [currentStoreHasFace, setCurrentStoreHasFace] = useState<boolean | null>(null);
  const [isFaceRegOpen, setIsFaceRegOpen] = useState(false);
  const [isRegisteringFace, setIsRegisteringFace] = useState(false);
  const [faceRegSamples, setFaceRegSamples] = useState<string[]>([]);
  const faceRegVideoRef = useRef<HTMLVideoElement>(null);
  const faceRegCanvasRef = useRef<HTMLCanvasElement>(null);
  const faceRegStreamRef = useRef<MediaStream | null>(null);
  
  // Add store flow
  const [addStep, setAddStep] = useState<"form" | "face_scan" | "verifying">("form");
  const [newStoreCode, setNewStoreCode] = useState("");
  const [newStorePassword, setNewStorePassword] = useState("");
  const [storeToLink, setStoreToLink] = useState<{ id: string; name: string; admin_face_data: string | null } | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Check if current store admin has registered face
  useEffect(() => {
    const checkCurrentStoreFace = async () => {
      const { data } = await supabase
        .from("stores")
        .select("admin_face_data")
        .eq("id", storeId)
        .single();
      
      setCurrentStoreHasFace(!!data?.admin_face_data);
    };
    checkCurrentStoreFace();
  }, [storeId]);

  // Fetch linked stores
  useEffect(() => {
    fetchLinkedStores();
  }, [storeId]);

  const fetchLinkedStores = async () => {
    try {
      const { data, error } = await supabase
        .from("linked_stores")
        .select(`
          id,
          linked_store_id,
          linked_at,
          store:linked_store_id (id, name, access_code)
        `)
        .eq("primary_store_id", storeId);

      if (error) throw error;

      // Type assertion for the joined data
      const formattedData = (data || []).map((item: any) => ({
        id: item.id,
        linked_store_id: item.linked_store_id,
        linked_at: item.linked_at,
        store: item.store
      })) as LinkedStore[];

      setLinkedStores(formattedData);
    } catch (error) {
      console.error("Error fetching linked stores:", error);
    } finally {
      setLoading(false);
    }
  };

  // Camera functions
  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 480 }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (error) {
      toast({
        title: "Camera Error",
        description: "Could not access camera. Please allow camera permissions.",
        variant: "destructive",
      });
    }
  }, [toast]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  }, []);

  // Face registration functions
  const startFaceRegCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 480 }
      });
      faceRegStreamRef.current = stream;
      if (faceRegVideoRef.current) {
        faceRegVideoRef.current.srcObject = stream;
      }
    } catch (error) {
      toast({
        title: "Camera Error",
        description: "Could not access camera. Please allow camera permissions.",
        variant: "destructive",
      });
    }
  }, [toast]);

  const stopFaceRegCamera = useCallback(() => {
    if (faceRegStreamRef.current) {
      faceRegStreamRef.current.getTracks().forEach(track => track.stop());
      faceRegStreamRef.current = null;
    }
  }, []);

  const handleOpenFaceReg = () => {
    setFaceRegSamples([]);
    setIsFaceRegOpen(true);
    setTimeout(() => startFaceRegCamera(), 300);
  };

  const handleCloseFaceReg = () => {
    stopFaceRegCamera();
    setFaceRegSamples([]);
    setIsFaceRegOpen(false);
  };

  const handleCaptureFaceReg = async () => {
    if (!faceRegVideoRef.current || !faceRegCanvasRef.current) return;

    setIsRegisteringFace(true);
    const canvas = faceRegCanvasRef.current;
    const video = faceRegVideoRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0);
    const capturedImage = canvas.toDataURL("image/jpeg", 0.8);
    const nextSamples = [...faceRegSamples, capturedImage];

    try {
      if (nextSamples.length < REQUIRED_FACE_SAMPLES) {
        setFaceRegSamples(nextSamples);
        toast({
          title: `Sample ${nextSamples.length} saved`,
          description: `${getFaceSamplePrompt(nextSamples.length)} Capture the next angle.`,
        });
        return;
      }

      // Check face uniqueness before saving
      const uniquenessResult = await checkFaceUniqueness({
        newFaceImages: nextSamples,
        excludeStoreId: storeId,
      });

      if (!uniquenessResult.unique) {
        toast({
          title: "Face Already Registered",
          description: `This face is already registered to "${uniquenessResult.conflictStoreName}". Each store must have a unique admin face.`,
          variant: "destructive",
        });
        setFaceRegSamples([]);
        setIsRegisteringFace(false);
        return;
      }

      const { error } = await supabase
        .from("stores")
        .update({ admin_face_data: serializeFaceRegistration(nextSamples) })
        .eq("id", storeId);

      if (error) throw error;

      setCurrentStoreHasFace(true);
      handleCloseFaceReg();
      toast({
        title: "Face Registered",
        description: "Your admin face samples have been registered successfully.",
      });
    } catch (error) {
      console.error("Face registration error:", error);
      toast({
        title: "Error",
        description: "Failed to register face. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsRegisteringFace(false);
    }
  };

  // Verify store and proceed to face scan
  const handleVerifyStore = async () => {
    if (!newStoreCode.trim() || !newStorePassword.trim()) {
      toast({
        title: "Required Fields",
        description: "Please enter both access code and password.",
        variant: "destructive",
      });
      return;
    }

    setIsVerifying(true);

    try {
      // Check if store exists
      const { data: store, error } = await supabase
        .from("stores")
        .select("id, name, access_code, admin_password, admin_face_data")
        .eq("access_code", newStoreCode.trim())
        .maybeSingle();

      if (error || !store) {
        toast({
          title: "Store Not Found",
          description: "No store found with this access code.",
          variant: "destructive",
        });
        setIsVerifying(false);
        return;
      }

      // Check password
      const expectedPassword = (store as any).admin_password || store.access_code;
      if (newStorePassword !== expectedPassword) {
        toast({
          title: "Invalid Password",
          description: "The password is incorrect.",
          variant: "destructive",
        });
        setIsVerifying(false);
        return;
      }

      // Check if already linked
      if (store.id === storeId) {
        toast({
          title: "Same Store",
          description: "You can't link the current store to itself.",
          variant: "destructive",
        });
        setIsVerifying(false);
        return;
      }

      const alreadyLinked = linkedStores.some(ls => ls.linked_store_id === store.id);
      if (alreadyLinked) {
        toast({
          title: "Already Linked",
          description: "This store is already linked to your account.",
          variant: "destructive",
        });
        setIsVerifying(false);
        return;
      }

      // Store verified, proceed to face scan
      setStoreToLink({
        id: store.id,
        name: store.name,
        admin_face_data: (store as any).admin_face_data
      });

      // Check if the target store has face data registered
      if (!(store as any).admin_face_data) {
        toast({
          title: "Face Not Registered",
          description: `The target store "${store.name}" does not have admin face registered. Please register face data on that store first.`,
          variant: "destructive",
        });
        setIsVerifying(false);
        return;
      }
      
      // Target store has face data, need verification
      setAddStep("face_scan");
      startCamera();
    } catch (error) {
      console.error("Error verifying store:", error);
      toast({
        title: "Error",
        description: "Failed to verify store. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsVerifying(false);
    }
  };

  // Link the store
  const linkStore = async (linkedStoreId: string) => {
    try {
      const { error } = await supabase
        .from("linked_stores")
        .insert({
          primary_store_id: storeId,
          linked_store_id: linkedStoreId
        });

      if (error) throw error;

      toast({
        title: "Store Linked",
        description: "You can now switch to this store from the store switcher.",
      });

      // Refresh list
      fetchLinkedStores();
      handleCloseDialog();
    } catch (error) {
      console.error("Error linking store:", error);
      toast({
        title: "Error",
        description: "Failed to link store. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Face verification
  const captureAndVerifyFace = async () => {
    if (!videoRef.current || !canvasRef.current || !storeToLink) return;

    setAddStep("verifying");

    const canvas = canvasRef.current;
    const video = videoRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    
    ctx.drawImage(video, 0, 0);
    const capturedImage = canvas.toDataURL("image/jpeg", 0.8);

    try {
      const data = await verifyFaceMatch({
        capturedImage,
        storedFaceData: storeToLink.admin_face_data,
      });

      if (data.verified) {
        stopCamera();
        await linkStore(storeToLink.id);
      } else {
        setAddStep("face_scan");
        toast({
          title: "Verification Failed",
          description: data.message || "Face not recognized. Please try again.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Face verification error:", error);
      setAddStep("face_scan");
      toast({
        title: "Error",
        description: "Face verification failed. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Unlink store
  const handleUnlinkStore = async (linkId: string) => {
    try {
      const { error } = await supabase
        .from("linked_stores")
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

  // Switch to store - now opens face verification dialog
  const [switchDialogOpen, setSwitchDialogOpen] = useState(false);
  const [targetStore, setTargetStore] = useState<{ id: string; name: string } | null>(null);
  
  const handleSwitchStore = (store: { id: string; name: string }) => {
    setTargetStore(store);
    setSwitchDialogOpen(true);
  };

  // Delete confirmation state
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [storeToDelete, setStoreToDelete] = useState<{ id: string; name: string } | null>(null);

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

  // Get current store name for the switch dialog
  const [currentStoreName, setCurrentStoreName] = useState("");
  
  useEffect(() => {
    const fetchCurrentStoreName = async () => {
      const { data } = await supabase
        .from("stores")
        .select("name")
        .eq("id", storeId)
        .single();
      if (data) setCurrentStoreName(data.name);
    };
    fetchCurrentStoreName();
  }, [storeId]);

  const handleCloseDialog = () => {
    stopCamera();
    setIsAddDialogOpen(false);
    setAddStep("form");
    setNewStoreCode("");
    setNewStorePassword("");
    setStoreToLink(null);
  };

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
          Link multiple stores to switch between them without logging in/out repeatedly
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
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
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

        {/* Face Registration Required Warning */}
        {currentStoreHasFace === false && (
          <div className="flex items-center gap-3 p-4 border border-amber-200 bg-amber-50 dark:bg-amber-950 dark:border-amber-800 rounded-lg">
            <Shield className="w-6 h-6 text-amber-600 flex-shrink-0" />
            <div className="flex-1">
              <p className="font-medium text-amber-800 dark:text-amber-200">Face Registration Required</p>
              <p className="text-sm text-amber-600 dark:text-amber-400">
                You must register your admin face in Settings before linking other stores. This ensures secure multi-store management.
              </p>
            </div>
            <Button 
              variant="outline" 
              size="sm"
              className="border-amber-300 text-amber-700 hover:bg-amber-100 dark:border-amber-700 dark:text-amber-300 dark:hover:bg-amber-900"
              onClick={handleOpenFaceReg}
            >
              <Camera className="w-4 h-4 mr-1" />
              Register Face
            </Button>
          </div>
        )}

        {/* Face Registration Dialog */}
        <Dialog open={isFaceRegOpen} onOpenChange={(open) => { if (!open) handleCloseFaceReg(); }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Camera className="w-5 h-5" />
                Register Admin Face
              </DialogTitle>
              <DialogDescription>
                Capture {REQUIRED_FACE_SAMPLES} angles for stronger verification. {getFaceSamplePrompt(faceRegSamples.length)}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="rounded-lg border p-3 text-sm text-muted-foreground">
                Sample {Math.min(faceRegSamples.length + 1, REQUIRED_FACE_SAMPLES)} of {REQUIRED_FACE_SAMPLES}
              </div>
              <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
                <video
                  ref={faceRegVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <canvas ref={faceRegCanvasRef} className="hidden" />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-32 h-40 border-2 border-dashed border-primary/50 rounded-full" />
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                {faceRegSamples.length > 0 && (
                  <Button variant="outline" onClick={() => setFaceRegSamples([])}>
                    Reset Samples
                  </Button>
                )}
                <Button variant="outline" onClick={handleCloseFaceReg}>Cancel</Button>
                <Button onClick={handleCaptureFaceReg} disabled={isRegisteringFace}>
                  {isRegisteringFace ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</>
                  ) : (
                    <><Camera className="w-4 h-4 mr-2" />{faceRegSamples.length + 1 === REQUIRED_FACE_SAMPLES ? "Capture & Register" : "Capture Angle"}</>
                  )}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Add Store Button */}
        <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
          if (!open) handleCloseDialog();
          else {
            if (currentStoreHasFace === false) {
              toast({
                title: "Face Registration Required",
                description: "Please register your admin face in Settings first before linking stores.",
                variant: "destructive",
              });
              return;
            }
            setIsAddDialogOpen(true);
          }
        }}>
          <DialogTrigger asChild>
            <Button 
              variant="outline" 
              className="w-full"
              disabled={currentStoreHasFace === false}
            >
              <Plus className="w-4 h-4 mr-2" />
              Link Another Store
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Store className="w-5 h-5" />
                Link Store
              </DialogTitle>
              <DialogDescription>
                {addStep === "form" && "Enter the store access code and password to link it"}
                {addStep === "face_scan" && "Verify your identity with face scan"}
                {addStep === "verifying" && "Verifying your face..."}
              </DialogDescription>
            </DialogHeader>

            {addStep === "form" && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="store-code">Store Access Code</Label>
                  <Input
                    id="store-code"
                    type="text"
                    placeholder="Enter store access code"
                    value={newStoreCode}
                    onChange={(e) => setNewStoreCode(e.target.value)}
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
                  />
                </div>
                <div className="flex gap-2 justify-end">
                  <Button variant="outline" onClick={handleCloseDialog}>
                    Cancel
                  </Button>
                  <Button onClick={handleVerifyStore} disabled={isVerifying}>
                    {isVerifying ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Verifying...
                      </>
                    ) : (
                      "Continue"
                    )}
                  </Button>
                </div>
              </div>
            )}

            {addStep === "face_scan" && storeToLink && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-amber-600 bg-amber-50 dark:bg-amber-950 p-3 rounded-lg">
                  <Shield className="w-5 h-5" />
                  <div>
                    <span className="text-sm font-medium">Face Verification Required</span>
                    <p className="text-xs text-amber-600/80">Verify as admin of "{storeToLink.name}"</p>
                  </div>
                </div>
                
                <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  <canvas ref={canvasRef} className="hidden" />
                  
                  {/* Face guide overlay */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-32 h-40 border-2 border-dashed border-primary/50 rounded-full" />
                  </div>
                </div>

                <div className="flex gap-2 justify-end">
                  <Button variant="outline" onClick={handleCloseDialog}>
                    Cancel
                  </Button>
                  <Button onClick={captureAndVerifyFace}>
                    <Camera className="w-4 h-4 mr-2" />
                    Verify Face
                  </Button>
                </div>
              </div>
            )}

            {addStep === "verifying" && (
              <div className="flex flex-col items-center py-8">
                <Loader2 className="w-12 h-12 animate-spin text-primary mb-4" />
                <p className="text-muted-foreground">Verifying your face...</p>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Switch Store Face Verification Dialog */}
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
                Are you sure you want to unlink "{storeToDelete?.name}"? You will need to re-verify with face scan to link it again.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleConfirmUnlink}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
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
