import { useState, useRef, useCallback, useEffect } from "react";
import { Camera, CheckCircle, Loader2, Lock, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { supabase } from "@/lib/supabase";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { supabase as edgeClient } from "@/integrations/supabase/client";

interface ForgotPasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Step = "store_code" | "face_scan" | "password_form";

export const ForgotPasswordDialog = ({ open, onOpenChange }: ForgotPasswordDialogProps) => {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [step, setStep] = useState<Step>("store_code");
  const [storeCode, setStoreCode] = useState("");
  const [storeId, setStoreId] = useState("");
  const [storeName, setStoreName] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [faceVerified, setFaceVerified] = useState(false);
  const [hasStoredFace, setHasStoredFace] = useState(false);
  
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Start camera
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

  // Stop camera
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  }, []);

  // Start camera when moving to face scan step
  useEffect(() => {
    if (open && step === "face_scan") {
      startCamera();
    }
    return () => stopCamera();
  }, [open, step, startCamera, stopCamera]);

  // Verify store code and check if face is registered
  const handleVerifyStore = async () => {
    if (!storeCode.trim()) {
      toast({
        title: "Enter store code",
        description: "Please enter your store access code.",
        variant: "destructive",
      });
      return;
    }

    setIsVerifying(true);

    try {
      const { data: store, error } = await supabase
        .from("menufy_stores")
        .select("id, name, admin_face_data")
        .eq("access_code", storeCode.toUpperCase())
        .maybeSingle();

      if (error || !store) {
        toast({
          title: "Invalid store code",
          description: "Please check your access code and try again.",
          variant: "destructive",
        });
        return;
      }

      if (!store.admin_face_data) {
        toast({
          title: "Face not registered",
          description: "No face is registered for this store. Please contact Super Admin to reset your password.",
          variant: "destructive",
        });
        return;
      }

      setStoreId(store.id);
      setStoreName(store.name);
      setHasStoredFace(true);
      setStep("face_scan");
    } catch (error) {
      console.error("Store verification error:", error);
      toast({
        title: "Error",
        description: "Failed to verify store. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsVerifying(false);
    }
  };

  // Capture and verify face
  const captureAndVerifyFace = async () => {
    if (!videoRef.current || !canvasRef.current) return;

    setIsVerifying(true);

    const canvas = canvasRef.current;
    const video = videoRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    
    ctx.drawImage(video, 0, 0);
    const capturedImage = canvas.toDataURL("image/jpeg", 0.8);

    try {
      // Get stored face data
      const { data: storeData } = await supabase
        .from("menufy_stores")
        .select("admin_face_data")
        .eq("id", storeId)
        .maybeSingle();

      if (!storeData?.admin_face_data) {
        toast({
          title: "No face registered",
          description: "Please contact Super Admin to reset your password.",
          variant: "destructive",
        });
        return;
      }

      // Verify face using AI
      const { data, error } = await edgeClient.functions.invoke("verify-face", {
        body: {
          capturedImage,
          storedFaceData: storeData.admin_face_data,
          employeeName: storeName + " Admin",
        },
      });

      if (error) throw error;

      if (data.verified) {
        setFaceVerified(true);
        setStep("password_form");
        stopCamera();
        toast({
          title: "Face Verified",
          description: "You can now reset your password.",
        });
      } else {
        toast({
          title: "Verification Failed",
          description: data.message || "Face not recognized. Please try again.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Face verification error:", error);
      toast({
        title: "Error",
        description: "Face verification failed. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsVerifying(false);
    }
  };

  // Reset password
  const handleResetPassword = async () => {
    if (!newPassword || !confirmPassword) {
      toast({
        title: "Required Fields",
        description: "Please enter both password fields.",
        variant: "destructive",
      });
      return;
    }

    if (newPassword.length < 6) {
      toast({
        title: "Password Too Short",
        description: "Password must be at least 6 characters.",
        variant: "destructive",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      toast({
        title: "Passwords Don't Match",
        description: "New password and confirm password must match.",
        variant: "destructive",
      });
      return;
    }

    setIsChangingPassword(true);

    try {
      const { error } = await supabase
        .from("menufy_stores")
        .update({ admin_password: newPassword })
        .eq("id", storeId);

      if (error) throw error;

      toast({
        title: "Password Reset",
        description: "Your password has been reset successfully. Please login with your new password.",
      });

      handleClose();
    } catch (error) {
      console.error("Password reset error:", error);
      toast({
        title: "Error",
        description: "Failed to reset password. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleClose = () => {
    stopCamera();
    setStep("store_code");
    setStoreCode("");
    setStoreId("");
    setStoreName("");
    setFaceVerified(false);
    setHasStoredFace(false);
    setNewPassword("");
    setConfirmPassword("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="w-5 h-5" />
            Forgot Password
          </DialogTitle>
        </DialogHeader>

        {step === "store_code" && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Enter your store access code to verify your identity.
            </p>
            
            <div className="space-y-2">
              <Label htmlFor="forgot-store-code">Store Access Code</Label>
              <Input
                id="forgot-store-code"
                type="text"
                placeholder="Enter your store code"
                value={storeCode}
                onChange={(e) => setStoreCode(e.target.value.toUpperCase())}
                className="font-mono tracking-wider"
              />
            </div>

            <Button
              onClick={handleVerifyStore}
              disabled={isVerifying}
              className="w-full"
            >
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
        )}

        {step === "face_scan" && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Verify your identity with face scan to reset password for <span className="font-medium text-foreground">{storeName}</span>.
            </p>
            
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
                <div className="w-48 h-56 border-2 border-dashed border-primary/50 rounded-full" />
              </div>
            </div>

            <Button
              onClick={captureAndVerifyFace}
              disabled={isVerifying}
              className="w-full"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4 mr-2" />
                  Verify Face
                </>
              )}
            </Button>
          </div>
        )}

        {step === "password_form" && faceVerified && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-primary bg-primary/10 p-3 rounded-lg">
              <CheckCircle className="w-5 h-5" />
              <span className="text-sm font-medium">Face verified for {storeName}</span>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-password">New Password</Label>
                <div className="relative">
                  <Input
                    id="new-password"
                    type={showNewPassword ? "text" : "password"}
                    placeholder="Enter new password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirm Password</Label>
                <div className="relative">
                  <Input
                    id="confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Confirm new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={handleClose} className="flex-1">
                Cancel
              </Button>
              <Button 
                onClick={handleResetPassword} 
                disabled={isChangingPassword}
                className="flex-1"
              >
                {isChangingPassword ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Resetting...
                  </>
                ) : (
                  "Reset Password"
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
