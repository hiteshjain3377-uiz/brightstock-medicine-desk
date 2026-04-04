import { useState, useRef, useCallback, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Camera, Loader2, Shield, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { verifyFaceMatch } from "@/lib/face-verification";

interface StoreSwitchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentStoreId: string;
  currentStoreName: string;
  targetStore: { id: string; name: string };
}

type VerificationStep = "idle" | "checking" | "ready" | "verifying" | "switching";

export const StoreSwitchDialog = ({
  open,
  onOpenChange,
  currentStoreId,
  currentStoreName,
  targetStore,
}: StoreSwitchDialogProps) => {
  const { toast } = useToast();
  const [step, setStep] = useState<VerificationStep>("idle");
  const [targetStoreVerified, setTargetStoreVerified] = useState(false);
  const [targetStoreFaceData, setTargetStoreFaceData] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [prerequisiteMessage, setPrerequisiteMessage] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const resetState = useCallback(() => {
    setStep("idle");
    setTargetStoreVerified(false);
    setTargetStoreFaceData(null);
    setIsCapturing(false);
    setPrerequisiteMessage(null);
  }, []);

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 480 },
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
    } catch {
      toast({
        title: "Camera Error",
        description: "Could not access camera. Please allow camera permissions.",
        variant: "destructive",
      });
    }
  }, [toast]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }

    let cancelled = false;

    const fetchTargetFaceData = async () => {
      resetState();
      setStep("checking");

      try {
        const { data: targetStoreData, error: targetError } = await supabase
          .from("stores")
          .select("admin_face_data")
          .eq("id", targetStore.id)
          .single();

        if (cancelled) return;
        if (targetError) throw targetError;

        const targetFace = (targetStoreData as { admin_face_data?: string | null } | null)?.admin_face_data ?? null;

        setTargetStoreFaceData(targetFace);

        if (!targetFace) {
          setPrerequisiteMessage("The target store does not have an admin face registered. Please register a face for that store first.");
          setStep("idle");
          return;
        }

        setStep("ready");
      } catch (error) {
        console.error("Error fetching store face data:", error);
        setPrerequisiteMessage("Failed to load the store face registration. Please try again.");
        setStep("idle");
      }
    };

    void fetchTargetFaceData();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, targetStore.id, resetState, stopCamera]);

  useEffect(() => {
    if (!open || step !== "ready") return;

    let cancelled = false;

    const initializeCamera = async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      if (!cancelled) {
        await startCamera();
      }
    };

    void initializeCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, step, startCamera, stopCamera]);

  const performSwitch = () => {
    setStep("switching");

    localStorage.setItem(
      "currentStore",
      JSON.stringify({
        id: targetStore.id,
        name: targetStore.name,
      })
    );

    toast({
      title: "Switching Store",
      description: `Switching to ${targetStore.name}...`,
    });

    setTimeout(() => {
      window.location.reload();
    }, 500);
  };

  const captureAndVerify = async () => {
    if (!videoRef.current || !canvasRef.current || !targetStoreFaceData) return;

    setIsCapturing(true);
    setStep("verifying");
    setTargetStoreVerified(false);

    const canvas = canvasRef.current;
    const video = videoRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");

    if (!ctx) {
      setIsCapturing(false);
      setStep("ready");
      return;
    }

    ctx.drawImage(video, 0, 0);
    const capturedImage = canvas.toDataURL("image/jpeg", 0.8);

    try {
      const targetResult = await verifyFaceMatch({
        capturedImage,
        storedFaceData: targetStoreFaceData,
      });

      if (!targetResult.verified) {
        toast({
          title: "Verification Failed",
          description: `Your face does not match the admin face registered for ${targetStore.name}. Only the face registered to that store can access it.`,
          variant: "destructive",
        });
        setStep("ready");
        return;
      }

      setTargetStoreVerified(true);
      stopCamera();
      performSwitch();
    } catch (error) {
      console.error("Face verification error:", error);
      toast({
        title: "Error",
        description: "Face verification failed. Please try again.",
        variant: "destructive",
      });
      setStep("ready");
    } finally {
      setIsCapturing(false);
    }
  };

  const handleClose = () => {
    stopCamera();
    resetState();
    onOpenChange(false);
  };

  const description =
    step === "checking"
      ? "Checking the target store's face registration..."
      : step === "switching"
      ? `Switching to ${targetStore.name}...`
      : "Your live face must match the target store's registered admin face to switch.";

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => (!nextOpen ? handleClose() : onOpenChange(true))}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Switch Store Verification
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-center gap-4 py-2">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full text-sm bg-muted text-muted-foreground">
            <div className="w-4 h-4 rounded-full border-2 border-current" />
            <span className="truncate max-w-[80px]">{currentStoreName}</span>
          </div>

          <div className="w-8 h-0.5 bg-border" />

          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm ${
              targetStoreVerified ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
            }`}
          >
            {targetStoreVerified ? <CheckCircle2 className="w-4 h-4" /> : <div className="w-4 h-4 rounded-full border-2 border-current" />}
            <span className="truncate max-w-[80px]">{targetStore.name}</span>
          </div>
        </div>

        {step === "checking" && (
          <div className="flex flex-col items-center py-8">
            <Loader2 className="w-12 h-12 animate-spin text-primary mb-4" />
            <p className="text-muted-foreground text-center">Checking target store face registration...</p>
          </div>
        )}

        {prerequisiteMessage && (
          <div className="space-y-4">
            <div className="flex items-start gap-2 bg-muted text-foreground p-3 rounded-lg">
              <Shield className="w-5 h-5 shrink-0 mt-0.5 text-primary" />
              <div>
                <span className="text-sm font-medium">Switch blocked</span>
                <p className="text-xs text-muted-foreground">{prerequisiteMessage}</p>
              </div>
            </div>
            <div className="flex justify-end">
              <Button variant="outline" onClick={handleClose}>
                Close
              </Button>
            </div>
          </div>
        )}

        {!prerequisiteMessage && (step === "ready" || step === "verifying") && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 bg-muted text-foreground p-3 rounded-lg">
              <Shield className="w-5 h-5 shrink-0 text-primary" />
              <div>
                <span className="text-sm font-medium">Face Verification Required</span>
                <p className="text-xs text-muted-foreground">
                  Your face will be matched against {targetStore.name}'s registered admin face.
                </p>
              </div>
            </div>

            <div className="relative aspect-video bg-muted rounded-lg overflow-hidden">
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
              <canvas ref={canvasRef} className="hidden" />
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-32 h-40 border-2 border-dashed border-primary/50 rounded-full" />
              </div>
            </div>

            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button onClick={captureAndVerify} disabled={isCapturing || step === "verifying"}>
                {isCapturing ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  <>
                    <Camera className="w-4 h-4 mr-2" />
                    Verify & Switch
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {step === "switching" && (
          <div className="flex flex-col items-center py-8">
            <Loader2 className="w-12 h-12 animate-spin text-primary mb-4" />
            <p className="text-muted-foreground">Switching to {targetStore.name}...</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
