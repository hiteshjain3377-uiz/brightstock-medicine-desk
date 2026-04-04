import { useState, useRef, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Camera, Loader2, UserCheck, RefreshCw } from "lucide-react";

interface SuperAdminForgotPasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Step = "face-capture" | "change-password";

const SuperAdminForgotPasswordDialog = ({ open, onOpenChange }: SuperAdminForgotPasswordDialogProps) => {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  
  const [step, setStep] = useState<Step>("face-capture");
  const [isLoading, setIsLoading] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [verifiedAdminName, setVerifiedAdminName] = useState("");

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

  const verifyFace = async () => {
    if (!capturedImage) return;
    
    setIsLoading(true);
    try {
      // Fetch super admin settings
      const { data: settings, error: fetchError } = await supabase
        .from("super_admin_settings")
        .select("*")
        .single();

      if (fetchError || !settings) {
        throw new Error("Could not fetch admin settings");
      }

      const admin1FaceData = settings.admin1_face_data;
      const admin2FaceData = settings.admin2_face_data;

      if (!admin1FaceData && !admin2FaceData) {
        toast({
          title: "No Face Registered",
          description: "No admin face is registered. Please contact system administrator.",
          variant: "destructive"
        });
        setIsLoading(false);
        return;
      }

      // Try to verify against admin 1
      if (admin1FaceData) {
        const { data: result1, error: error1 } = await supabase.functions.invoke("verify-face", {
          body: {
            capturedImage,
            storedFaceData: admin1FaceData,
            employeeName: settings.admin1_name || "Admin 1"
          }
        });

        if (!error1 && result1?.verified) {
          setVerifiedAdminName(settings.admin1_name || "Admin 1");
          setStep("change-password");
          toast({
            title: "Face Verified",
            description: `Welcome ${settings.admin1_name || "Admin 1"}! You can now change your password.`
          });
          setIsLoading(false);
          return;
        }
      }

      // Try to verify against admin 2
      if (admin2FaceData) {
        const { data: result2, error: error2 } = await supabase.functions.invoke("verify-face", {
          body: {
            capturedImage,
            storedFaceData: admin2FaceData,
            employeeName: settings.admin2_name || "Admin 2"
          }
        });

        if (!error2 && result2?.verified) {
          setVerifiedAdminName(settings.admin2_name || "Admin 2");
          setStep("change-password");
          toast({
            title: "Face Verified",
            description: `Welcome ${settings.admin2_name || "Admin 2"}! You can now change your password.`
          });
          setIsLoading(false);
          return;
        }
      }

      // No match found
      toast({
        title: "Face Not Recognized",
        description: "Your face was not recognized. Please try again.",
        variant: "destructive"
      });
      setCapturedImage(null);
    } catch (error) {
      console.error("Face verification error:", error);
      toast({
        title: "Verification Failed",
        description: "Face verification failed. Please try again.",
        variant: "destructive"
      });
    }
    setIsLoading(false);
  };

  const handlePasswordChange = async () => {
    if (newPassword !== confirmPassword) {
      toast({
        title: "Password Mismatch",
        description: "Passwords do not match.",
        variant: "destructive"
      });
      return;
    }

    if (newPassword.length < 6) {
      toast({
        title: "Password Too Short",
        description: "Password must be at least 6 characters.",
        variant: "destructive"
      });
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase
        .from("super_admin_settings")
        .update({ password: newPassword })
        .not("id", "is", null);

      if (error) throw error;

      toast({
        title: "Password Changed",
        description: "Your password has been updated successfully."
      });
      handleClose();
    } catch (error) {
      console.error("Password change error:", error);
      toast({
        title: "Update Failed",
        description: "Failed to update password. Please try again.",
        variant: "destructive"
      });
    }
    setIsLoading(false);
  };

  const handleClose = () => {
    stopCamera();
    setCapturedImage(null);
    setStep("face-capture");
    setNewPassword("");
    setConfirmPassword("");
    setVerifiedAdminName("");
    onOpenChange(false);
  };

  const retryCapture = () => {
    setCapturedImage(null);
    startCamera();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {step === "face-capture" ? "Face Verification" : "Change Password"}
          </DialogTitle>
          <DialogDescription>
            {step === "face-capture" 
              ? "Verify your identity using face recognition to reset your password."
              : `Verified as ${verifiedAdminName}. Enter your new password.`
            }
          </DialogDescription>
        </DialogHeader>

        <canvas ref={canvasRef} className="hidden" />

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
                  <Button onClick={verifyFace} className="flex-1 gap-2" disabled={isLoading}>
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

        {step === "change-password" && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-password">New Password</Label>
              <Input
                id="new-password"
                type="password"
                placeholder="Enter new password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm Password</Label>
              <Input
                id="confirm-password"
                type="password"
                placeholder="Confirm new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
            <Button 
              onClick={handlePasswordChange} 
              className="w-full" 
              disabled={isLoading || !newPassword || !confirmPassword}
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : null}
              Change Password
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default SuperAdminForgotPasswordDialog;
