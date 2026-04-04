import { useState, useRef, useCallback, useEffect } from "react";
import { Loader2, Store, Check, Sparkles, Camera, RefreshCw, AlertTriangle, Copy, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { generateStoreAccessCode, getBranchCodeFromName } from "@/lib/access-codes";
import { syncStoreById } from "@/lib/superadmin-sync";
import { checkFaceUniqueness } from "@/lib/face-verification";
import { hierarchySyncStore } from "@/lib/hierarchy-sync";
import { formatSoftwareLabel } from "@/lib/software-label";

interface CreateStoreDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branchId?: string | null;
  managerAccessId?: string | null;
  title?: string;
  description?: string;
  successDescription?: string;
  onStoreCreated?: () => void;
  /** When true, shows a required "Select Software" dropdown as the first field */
  showSoftwareDropdown?: boolean;
  /** Pre-selected software slug (skips dropdown) */
  fixedProductSlug?: string | null;
  /** Level that creates the store (for hierarchy tracking) */
  createdByLevel?: string | null;
  /** ID of the person creating the store */
  createdById?: string | null;
}

const generatePassword = (): string => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$";
  let password = "";
  for (let i = 0; i < 10; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
};

export const CreateStoreDialog = ({
  open,
  onOpenChange,
  branchId,
  managerAccessId,
  title = "Create Your Store",
  description = "Register your business on MENUfy. Fill in the details below and enjoy 3 months free trial.",
  successDescription = "Save your credentials below. You'll need them to access your store dashboard.",
  onStoreCreated,
  showSoftwareDropdown = false,
  fixedProductSlug = null,
  createdByLevel = null,
  createdById = null,
}: CreateStoreDialogProps) => {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [step, setStep] = useState<"form" | "face-capture" | "success">("form");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isRegisteringFace, setIsRegisteringFace] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  
  // Software selection
  const [selectedProductSlug, setSelectedProductSlug] = useState(fixedProductSlug ?? "");
  const [softwareOptions, setSoftwareOptions] = useState<{ slug: string; name: string }[]>([]);

  useEffect(() => {
    if (!showSoftwareDropdown) return;
    const fetchSoftwares = async () => {
      const { data } = await supabase
        .from("connected_products" as any)
        .select("product_slug, product_name, is_active")
        .eq("is_active", true)
        .order("product_name");
      if (data) {
        setSoftwareOptions((data as any[]).map((p) => ({ slug: p.product_slug, name: p.product_name })));
      }
    };
    fetchSoftwares();
  }, [showSoftwareDropdown]);
  
  // Created store credentials
  const [createdAccessCode, setCreatedAccessCode] = useState("");
  const [createdPassword, setCreatedPassword] = useState("");
  const [createdStoreId, setCreatedStoreId] = useState("");
  
  // Store Information
  const [storeName, setStoreName] = useState("");
  const [storeEmail, setStoreEmail] = useState("");
  const [storeContactNumber, setStoreContactNumber] = useState("");
  const [storeWhatsappNumber, setStoreWhatsappNumber] = useState("");
  
  // Owner Information
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerContactNumber, setOwnerContactNumber] = useState("");
  const [ownerWhatsappNumber, setOwnerWhatsappNumber] = useState("");
  
  // Second Owner Information (Optional)
  const [secondOwnerName, setSecondOwnerName] = useState("");
  const [secondOwnerEmail, setSecondOwnerEmail] = useState("");
  const [secondOwnerContactNumber, setSecondOwnerContactNumber] = useState("");
  const [secondOwnerWhatsappNumber, setSecondOwnerWhatsappNumber] = useState("");

  const resetForm = () => {
    setStep("form");
    setSelectedProductSlug(fixedProductSlug ?? "");
    setStoreName("");
    setStoreEmail("");
    setStoreContactNumber("");
    setStoreWhatsappNumber("");
    setOwnerName("");
    setOwnerEmail("");
    setOwnerContactNumber("");
    setOwnerWhatsappNumber("");
    setSecondOwnerName("");
    setSecondOwnerEmail("");
    setSecondOwnerContactNumber("");
    setSecondOwnerWhatsappNumber("");
    setIsSubmitting(false);
    setCapturedImage(null);
    setCreatedAccessCode("");
    setCreatedPassword("");
    setCreatedStoreId("");
    stopCamera();
  };

  const handleClose = () => {
    resetForm();
    onOpenChange(false);
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 480 }
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setIsCameraActive(true);
      }
    } catch (error) {
      toast({
        title: "Camera Error",
        description: "Could not access camera. Please allow camera permissions.",
        variant: "destructive"
      });
    }
  };

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      setIsCameraActive(false);
    }
  }, []);

  const captureImage = () => {
    if (videoRef.current && canvasRef.current) {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(video, 0, 0);
        const imageData = canvas.toDataURL("image/jpeg", 0.8);
        setCapturedImage(imageData);
        stopCamera();
      }
    }
  };

  const retryCapture = () => {
    setCapturedImage(null);
    startCamera();
  };

  const validateForm = () => {
    if (showSoftwareDropdown && !selectedProductSlug) {
      toast({ title: "Please select a software", variant: "destructive" });
      return false;
    }
    if (!storeName.trim()) {
      toast({ title: "Store name is required", variant: "destructive" });
      return false;
    }
    if (!storeEmail.trim()) {
      toast({ title: "Store email is required", variant: "destructive" });
      return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(storeEmail.trim())) {
      toast({ title: "Please enter a valid store email address", variant: "destructive" });
      return false;
    }
    if (!ownerName.trim()) {
      toast({ title: "Owner name is required", variant: "destructive" });
      return false;
    }
    return true;
  };

  const handleSubmitRegistration = async () => {
    if (!validateForm()) return;

    setIsSubmitting(true);

    try {
      const ownershipFields = {
        created_by_manager_access_id:
          createdByLevel === "manager" ? (createdById ?? managerAccessId ?? null) : null,
        created_by_executive_id:
          createdByLevel === "executive" ? (createdById ?? null) : null,
      };

      const branchCode = branchId
        ? await (async () => {
            const { data } = await supabase.from("branches" as any).select("name").eq("id", branchId).maybeSingle();
            return getBranchCodeFromName((data as { name?: string } | null)?.name, "HQ");
          })()
        : "HQ";

      const accessCode = await generateStoreAccessCode(storeName);
      const password = accessCode;

      const { data: newStore, error } = await supabase
      .from("stores")
      .insert({
        name: storeName.trim(),
        email: storeEmail.trim().toLowerCase(),
        access_code: accessCode,
        admin_password: password,
        owner_name: ownerName.trim(),
        owner_email: ownerEmail.trim().toLowerCase() || null,
        owner_contact_number: ownerContactNumber.trim() || null,
        owner_whatsapp_number: ownerWhatsappNumber.trim() || null,
        contact_number: storeContactNumber.trim() || null,
        business_whatsapp_number: storeWhatsappNumber.trim() || null,
        second_owner_name: secondOwnerName.trim() || null,
        second_owner_email: secondOwnerEmail.trim().toLowerCase() || null,
        second_owner_contact_number: secondOwnerContactNumber.trim() || null,
        second_owner_whatsapp_number: secondOwnerWhatsappNumber.trim() || null,
        branch_id: branchId ?? null,
        ...ownershipFields,
        status: "active",
      } as any)
      .select()
      .single();

      if (error) {
        console.error("Store creation error:", error);
        toast({
          title: "Store creation failed",
          description: "Unable to create your store. Please try again.",
          variant: "destructive",
        });
        setIsSubmitting(false);
        return;
      }

      // If created from hierarchy with software dropdown, sync to SuperAdmin + HeadAdmin
      if (showSoftwareDropdown && selectedProductSlug) {
        void hierarchySyncStore(
          {
            productSlug: selectedProductSlug,
            createdByLevel: createdByLevel || "unknown",
            createdById: createdById || "unknown",
            branchId: branchId,
          },
          {
            id: newStore.id,
            name: newStore.name,
            owner_name: newStore.owner_name,
            email: newStore.email,
            contact_number: newStore.contact_number,
            access_code: newStore.access_code,
            status: newStore.status,
            branch_id: newStore.branch_id,
          }
        );
      } else {
        void syncStoreById("head-admin", newStore.id);
      }

      setCreatedAccessCode(accessCode);
      setCreatedPassword(password);
      setCreatedStoreId(newStore.id);
      setStep("face-capture");
      setIsSubmitting(false);
    
      onStoreCreated?.();

      toast({
        title: "Store Created!",
        description: branchId ? "The store was added to this branch. Now please register a face for recovery." : "Now please register your face for account recovery.",
      });
    } catch (error) {
      console.error("Store creation error:", error);
      toast({
        title: "Store creation failed",
        description: error instanceof Error ? error.message : "Unable to create your store. Please try again.",
        variant: "destructive",
      });
      setIsSubmitting(false);
    }
  };

  const handleRegisterFace = async () => {
    if (!capturedImage || !createdStoreId) return;

    setIsRegisteringFace(true);

    try {
      // Check face uniqueness before saving
      const uniquenessResult = await checkFaceUniqueness({
        newFaceImages: [capturedImage],
        excludeStoreId: createdStoreId,
      });

      if (!uniquenessResult.unique) {
        toast({
          title: "Face Already Registered",
          description: `This face is already registered to "${uniquenessResult.conflictStoreName}". Each store must have a unique admin face.`,
          variant: "destructive",
        });
        setIsRegisteringFace(false);
        return;
      }

      // Store face data in the store record
      const { error } = await supabase
        .from("stores")
        .update({ admin_face_data: capturedImage })
        .eq("id", createdStoreId);

      if (error) throw error;

      void syncStoreById("head-admin", createdStoreId);

      toast({
        title: "Face Registered!",
        description: "Your face has been registered for account recovery.",
      });

      setStep("success");
    } catch (error) {
      console.error("Face registration error:", error);
      toast({
        title: "Registration Failed",
        description: "Failed to register face. You can do this later in settings.",
        variant: "destructive",
      });
      // Still proceed to success
      setStep("success");
    }

    setIsRegisteringFace(false);
    stopCamera();
  };

  const skipFaceRegistration = () => {
    toast({
      title: "Face Registration Skipped",
      description: "You can register your face later in settings.",
    });
    setStep("success");
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: `${label} copied to clipboard!` });
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Store className="w-5 h-5 text-primary" />
            {step === "form" && title}
            {step === "face-capture" && "Register Your Face"}
            {step === "success" && "Congratulations!"}
          </DialogTitle>
          {step === "form" && <DialogDescription>{description}</DialogDescription>}
          {step === "face-capture" && (
            <DialogDescription>
              Register your face for account recovery. This helps you retrieve your access code if you forget it.
            </DialogDescription>
          )}
        </DialogHeader>

        <canvas ref={canvasRef} className="hidden" />

        {step === "form" && (
          <ScrollArea className="max-h-[60vh] pr-4">
            <div className="space-y-6">
              <div className="p-3 bg-green-500/10 border border-green-500/30 rounded-lg">
                <div className="flex items-center gap-2 text-green-600 dark:text-green-400">
                  <Sparkles className="w-4 h-4" />
                  <span className="text-sm font-medium">3 Months Free Trial!</span>
                </div>
              </div>

              {/* Software Selection - shown for hierarchy levels */}
              {showSoftwareDropdown && (
                <div className="space-y-4">
                  <h3 className="font-semibold text-base border-b pb-2">Software Selection</h3>
                  <div className="space-y-2">
                    <Label>Select Software *</Label>
                    <Select value={selectedProductSlug} onValueChange={setSelectedProductSlug}>
                      <SelectTrigger className="bg-background">
                        <SelectValue placeholder="Choose which software this store belongs to" />
                      </SelectTrigger>
                      <SelectContent>
                        {softwareOptions.map((opt) => (
                          <SelectItem key={opt.slug} value={opt.slug}>
                            {formatSoftwareLabel(opt.slug)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">This store will be synced to the selected software's HeadAdmin dashboard.</p>
                  </div>
                </div>
              )}

              {/* Store Information */}
              <div className="space-y-4">
                <h3 className="font-semibold text-base border-b pb-2">Store Information</h3>
                
                <div className="space-y-2">
                  <Label htmlFor="storeName">Store Name *</Label>
                  <Input
                    id="storeName"
                    placeholder="e.g., Morning Brew Cafe"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="storeEmail">Store Email ID *</Label>
                  <Input
                    id="storeEmail"
                    type="email"
                    placeholder="e.g., store@example.com"
                    value={storeEmail}
                    onChange={(e) => setStoreEmail(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="storeContactNumber">Store Contact Number</Label>
                  <Input
                    id="storeContactNumber"
                    type="tel"
                    placeholder="e.g., +91 9876543210"
                    value={storeContactNumber}
                    onChange={(e) => setStoreContactNumber(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="storeWhatsappNumber">Store WhatsApp Number</Label>
                  <Input
                    id="storeWhatsappNumber"
                    type="tel"
                    placeholder="e.g., +91 9876543210"
                    value={storeWhatsappNumber}
                    onChange={(e) => setStoreWhatsappNumber(e.target.value)}
                  />
                </div>
              </div>

              {/* Owner Information */}
              <div className="space-y-4">
                <h3 className="font-semibold text-base border-b pb-2">Owner Information</h3>
                
                <div className="space-y-2">
                  <Label htmlFor="ownerName">Owner Name *</Label>
                  <Input
                    id="ownerName"
                    placeholder="e.g., John Doe"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="ownerEmail">Owner Email ID</Label>
                  <Input
                    id="ownerEmail"
                    type="email"
                    placeholder="e.g., owner@example.com"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="ownerContactNumber">Owner Contact Number</Label>
                  <Input
                    id="ownerContactNumber"
                    type="tel"
                    placeholder="e.g., +91 9876543210"
                    value={ownerContactNumber}
                    onChange={(e) => setOwnerContactNumber(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="ownerWhatsappNumber">Owner WhatsApp Number</Label>
                  <Input
                    id="ownerWhatsappNumber"
                    type="tel"
                    placeholder="e.g., +91 9876543210"
                    value={ownerWhatsappNumber}
                    onChange={(e) => setOwnerWhatsappNumber(e.target.value)}
                  />
                </div>
              </div>

              {/* Second Owner Information (Optional) */}
              <div className="space-y-4">
                <h3 className="font-semibold text-base border-b pb-2">Second Owner Information (Optional)</h3>
                
                <div className="space-y-2">
                  <Label htmlFor="secondOwnerName">Second Owner Name</Label>
                  <Input
                    id="secondOwnerName"
                    placeholder="e.g., Jane Doe"
                    value={secondOwnerName}
                    onChange={(e) => setSecondOwnerName(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="secondOwnerEmail">Second Owner Email ID</Label>
                  <Input
                    id="secondOwnerEmail"
                    type="email"
                    placeholder="e.g., second@example.com"
                    value={secondOwnerEmail}
                    onChange={(e) => setSecondOwnerEmail(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="secondOwnerContactNumber">Second Owner Contact Number</Label>
                  <Input
                    id="secondOwnerContactNumber"
                    type="tel"
                    placeholder="e.g., +91 9876543210"
                    value={secondOwnerContactNumber}
                    onChange={(e) => setSecondOwnerContactNumber(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="secondOwnerWhatsappNumber">Second Owner WhatsApp Number</Label>
                  <Input
                    id="secondOwnerWhatsappNumber"
                    type="tel"
                    placeholder="e.g., +91 9876543210"
                    value={secondOwnerWhatsappNumber}
                    onChange={(e) => setSecondOwnerWhatsappNumber(e.target.value)}
                  />
                </div>
              </div>

              <div className="pt-2">
                <Button className="w-full" onClick={handleSubmitRegistration} disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Creating Store...
                    </>
                  ) : (
                    <>
                      <Store className="w-4 h-4 mr-2" />
                      Create Store
                    </>
                  )}
                </Button>
              </div>
            </div>
          </ScrollArea>
        )}

        {step === "face-capture" && (
          <div className="space-y-4">
            <div className="relative aspect-video bg-muted rounded-lg overflow-hidden">
              {!capturedImage ? (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${isCameraActive ? "" : "hidden"}`}
                  />
                  {!isCameraActive && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Button onClick={startCamera} variant="outline" className="gap-2">
                        <Camera className="w-4 h-4" />
                        Start Camera
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <img
                  src={capturedImage}
                  alt="Captured face"
                  className="w-full h-full object-cover"
                />
              )}
            </div>

            <div className="flex gap-2">
              {isCameraActive && !capturedImage && (
                <Button onClick={captureImage} className="flex-1 gap-2">
                  <Camera className="w-4 h-4" />
                  Capture
                </Button>
              )}
              {capturedImage && (
                <>
                  <Button onClick={retryCapture} variant="outline" className="flex-1 gap-2">
                    <RefreshCw className="w-4 h-4" />
                    Retry
                  </Button>
                  <Button onClick={handleRegisterFace} className="flex-1 gap-2" disabled={isRegisteringFace}>
                    {isRegisteringFace ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    Register Face
                  </Button>
                </>
              )}
            </div>

            <Button variant="ghost" onClick={skipFaceRegistration} className="w-full text-muted-foreground">
              Skip for now
            </Button>
          </div>
        )}

        {step === "success" && (
          <div className="space-y-6">
            <div className="text-center">
              <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center mx-auto ring-2 ring-green-500/30 mb-4">
                <Check className="w-8 h-8 text-green-500" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Your Store is Ready!</h3>
              <p className="text-muted-foreground text-sm">{successDescription}</p>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-muted rounded-lg space-y-3">
                <div>
                  <Label className="text-xs text-muted-foreground">Access Code</Label>
                  <div className="flex items-center gap-2 mt-1">
                    <code className="flex-1 text-lg font-mono font-bold tracking-widest">
                      {createdAccessCode}
                    </code>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => copyToClipboard(createdAccessCode, "Access Code")}
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Password</Label>
                  <div className="flex items-center gap-2 mt-1">
                    <code className="flex-1 text-lg font-mono font-bold">
                      {showPassword ? createdPassword : "••••••••••"}
                    </code>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => copyToClipboard(createdPassword, "Password")}
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                <div className="flex gap-2 text-yellow-600 dark:text-yellow-400">
                  <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-medium">Important Notice</p>
                    <p className="text-yellow-600/80 dark:text-yellow-400/80 mt-1">
                      Please save these credentials securely. If lost, we cannot be held responsible. 
                      You can use face verification to recover your access code if you registered your face.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <Button className="w-full" onClick={handleClose}>
              Close & Login
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
