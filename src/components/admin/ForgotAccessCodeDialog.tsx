import { useState, useRef, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { supabase } from "@/lib/supabase";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { Camera, Loader2, UserCheck, RefreshCw, Store, Copy, Eye, EyeOff, KeyRound } from "lucide-react";

interface ForgotAccessCodeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface StoreCredential {
  id: string;
  name: string;
  access_code: string;
  admin_password: string | null;
}

const ForgotAccessCodeDialog = ({ open, onOpenChange }: ForgotAccessCodeDialogProps) => {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  
  const [step, setStep] = useState<"input" | "face-capture" | "results">("input");
  const [isLoading, setIsLoading] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [ownerName, setOwnerName] = useState("");
  const [matchedStores, setMatchedStores] = useState<StoreCredential[]>([]);
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});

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

  const handleProceedToFaceCapture = () => {
    if (!ownerName.trim()) {
      toast({
        title: "Owner Name Required",
        description: "Please enter the owner name as registered.",
        variant: "destructive"
      });
      return;
    }
    setStep("face-capture");
  };

  const verifyAndRetrieveStores = async () => {
    if (!capturedImage || !ownerName.trim()) return;
    
    setIsLoading(true);

    try {
      // Find stores where owner name matches (case-insensitive)
      const { data: stores, error: fetchError } = await supabase
        .from("menufy_stores")
        .select("id, name, access_code, admin_password, admin_face_data, owner_name")
        .or(`owner_name.ilike.%${ownerName.trim()}%,second_owner_name.ilike.%${ownerName.trim()}%`);

      if (fetchError || !stores || stores.length === 0) {
        toast({
          title: "No Stores Found",
          description: "No stores found with this owner name.",
          variant: "destructive"
        });
        setIsLoading(false);
        return;
      }

      // Verify face against each store's registered face
      const verifiedStores: StoreCredential[] = [];

      for (const store of stores) {
        if (!store.admin_face_data) continue;

        try {
          const { data: result, error: verifyError } = await edgeClient.functions.invoke("verify-face", {
            body: {
              capturedImage,
              storedFaceData: store.admin_face_data,
              employeeName: store.owner_name
            }
          });

          if (!verifyError && result?.verified) {
            verifiedStores.push({
              id: store.id,
              name: store.name,
              access_code: store.access_code,
              admin_password: store.admin_password
            });
          }
        } catch (err) {
          console.error("Face verification error for store:", store.id, err);
        }
      }

      if (verifiedStores.length === 0) {
        toast({
          title: "Verification Failed",
          description: "Face verification failed. Please ensure you're the registered owner.",
          variant: "destructive"
        });
        setCapturedImage(null);
        setIsLoading(false);
        return;
      }

      setMatchedStores(verifiedStores);
      setStep("results");
      toast({
        title: "Verification Successful",
        description: `Found ${verifiedStores.length} store(s) matching your credentials.`
      });

    } catch (error) {
      console.error("Verification error:", error);
      toast({
        title: "Verification Failed",
        description: "Something went wrong. Please try again.",
        variant: "destructive"
      });
    }

    setIsLoading(false);
  };

  const handleClose = () => {
    stopCamera();
    setCapturedImage(null);
    setStep("input");
    setOwnerName("");
    setMatchedStores([]);
    setShowPasswords({});
    onOpenChange(false);
  };

  const retryCapture = () => {
    setCapturedImage(null);
    startCamera();
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: `${label} copied to clipboard!` });
  };

  const togglePasswordVisibility = (storeId: string) => {
    setShowPasswords(prev => ({
      ...prev,
      [storeId]: !prev[storeId]
    }));
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-primary" />
            {step === "input" && "Recover Access Code"}
            {step === "face-capture" && "Face Verification"}
            {step === "results" && "Your Stores"}
          </DialogTitle>
          <DialogDescription>
            {step === "input" && "Enter your owner name and verify your identity to retrieve your store access codes."}
            {step === "face-capture" && "Verify your identity by scanning your face."}
            {step === "results" && "Here are the stores registered to your account."}
          </DialogDescription>
        </DialogHeader>

        <canvas ref={canvasRef} className="hidden" />

        {step === "input" && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="ownerName">Owner Name (as registered)</Label>
              <Input
                id="ownerName"
                placeholder="Enter your name"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
              />
            </div>
            <Button onClick={handleProceedToFaceCapture} className="w-full gap-2">
              <Camera className="w-4 h-4" />
              Proceed to Face Verification
            </Button>
          </div>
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
                  <Button onClick={verifyAndRetrieveStores} className="flex-1 gap-2" disabled={isLoading}>
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <UserCheck className="w-4 h-4" />
                    )}
                    Verify
                  </Button>
                </>
              )}
            </div>
          </div>
        )}

        {step === "results" && (
          <div className="space-y-4">
            {matchedStores.map((store) => (
              <div key={store.id} className="p-4 bg-muted rounded-lg space-y-3">
                <div className="flex items-center gap-2">
                  <Store className="w-4 h-4 text-primary" />
                  <span className="font-semibold">{store.name}</span>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Access Code</Label>
                  <div className="flex items-center gap-2 mt-1">
                    <code className="flex-1 text-sm font-mono font-bold tracking-widest">
                      {store.access_code}
                    </code>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => copyToClipboard(store.access_code, "Access Code")}
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Password</Label>
                  <div className="flex items-center gap-2 mt-1">
                    <code className="flex-1 text-sm font-mono">
                      {showPasswords[store.id] 
                        ? (store.admin_password || store.access_code)
                        : "••••••••"}
                    </code>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => togglePasswordVisibility(store.id)}
                    >
                      {showPasswords[store.id] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => copyToClipboard(store.admin_password || store.access_code, "Password")}
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
            <Button className="w-full" onClick={handleClose}>
              Close
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ForgotAccessCodeDialog;
