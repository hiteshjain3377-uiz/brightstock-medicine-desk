import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { generateBisionnAccessCode } from "@/lib/access-codes";
import { Camera, Loader2, UserCheck, RefreshCw, Key, Shield, User, Globe, Copy, ExternalLink, Check, Eye, EyeOff } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";

type SettingsAction = "change-password" | "register-admin1" | "register-admin2";

const SuperAdminSettings = () => {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [showVerificationDialog, setShowVerificationDialog] = useState(false);
  const [currentAction, setCurrentAction] = useState<SettingsAction | null>(null);
  const [verificationStep, setVerificationStep] = useState<"verify" | "action">("verify");
  const [isLoading, setIsLoading] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [verifiedAdminName, setVerifiedAdminName] = useState("");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [newFaceImage, setNewFaceImage] = useState<string | null>(null);
  const [adminName, setAdminName] = useState("");
  const [directorShareEnabled, setDirectorShareEnabled] = useState(false);
  const [directorShareAccessCode, setDirectorShareAccessCode] = useState("");
  const [directorSharePassword, setDirectorSharePassword] = useState("");
  const [showDirectorPassword, setShowDirectorPassword] = useState(false);
  const [isDirectorLoading, setIsDirectorLoading] = useState(true);
  const [isDirectorSaving, setIsDirectorSaving] = useState(false);
  const [copiedDirectorLink, setCopiedDirectorLink] = useState(false);

  const directorShareUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/director`;
  }, []);

  useEffect(() => {
    const fetchDirectorShareSettings = async () => {
      setIsDirectorLoading(true);
      const { data, error } = await supabase
        .from("super_admin_settings")
        .select("ticket_link_enabled, access_code, ticket_link_password")
        .single();

      if (error) {
        toast({
          title: "Failed to load director share settings",
          description: "Please refresh and try again.",
          variant: "destructive",
        });
      } else if (data) {
        const normalizedAccessCode = (data.access_code ?? "").trim().toUpperCase();
        setDirectorShareEnabled(Boolean(data.ticket_link_enabled));
        setDirectorShareAccessCode(normalizedAccessCode);
        setDirectorSharePassword(data.ticket_link_password ?? normalizedAccessCode);
      }

      setIsDirectorLoading(false);
    };

    void fetchDirectorShareSettings();
  }, [toast]);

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
        if (verificationStep === "verify") {
          setCapturedImage(imageData);
        } else {
          setNewFaceImage(imageData);
        }
        stopCamera();
      }
    }
  };

  const verifyFace = async () => {
    if (!capturedImage) return;

    setIsLoading(true);
    try {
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
          description: "No admin face is registered. Please register a face first.",
          variant: "destructive"
        });
        setIsLoading(false);
        return;
      }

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
          setVerificationStep("action");
          setCapturedImage(null);
          toast({
            title: "Face Verified",
            description: `Welcome ${settings.admin1_name || "Admin 1"}! You can now proceed.`
          });
          setIsLoading(false);
          return;
        }
      }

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
          setVerificationStep("action");
          setCapturedImage(null);
          toast({
            title: "Face Verified",
            description: `Welcome ${settings.admin2_name || "Admin 2"}! You can now proceed.`
          });
          setIsLoading(false);
          return;
        }
      }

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
      handleCloseDialog();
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

  const handleFaceRegistration = async () => {
    if (!newFaceImage || !adminName.trim()) {
      toast({
        title: "Missing Information",
        description: "Please capture a face and enter a name.",
        variant: "destructive"
      });
      return;
    }

    setIsLoading(true);
    try {
      const updateField = currentAction === "register-admin1"
        ? { admin1_face_data: newFaceImage, admin1_name: adminName }
        : { admin2_face_data: newFaceImage, admin2_name: adminName };

      const { error } = await supabase
        .from("super_admin_settings")
        .update(updateField)
        .not("id", "is", null);

      if (error) throw error;

      toast({
        title: "Face Registered",
        description: `${adminName}'s face has been registered successfully.`
      });
      handleCloseDialog();
    } catch (error) {
      console.error("Face registration error:", error);
      toast({
        title: "Registration Failed",
        description: "Failed to register face. Please try again.",
        variant: "destructive"
      });
    }
    setIsLoading(false);
  };

  const handleDirectorShareSave = async () => {
    const trimmedAccessCode = directorShareAccessCode.trim().toUpperCase();

    setIsDirectorSaving(true);

    try {
      const finalAccessCode = trimmedAccessCode || (await generateBisionnAccessCode("DR", "HQ"));
      const { error } = await supabase
        .from("super_admin_settings")
        .update({
          access_code: finalAccessCode,
          ticket_link_enabled: directorShareEnabled,
          ticket_link_password: finalAccessCode,
        })
        .not("id", "is", null);

      if (error) {
        toast({
          title: "Failed to save director share",
          description: "Please try again.",
          variant: "destructive",
        });
      } else {
        setDirectorShareAccessCode(finalAccessCode);
        setDirectorSharePassword(finalAccessCode);
        toast({
          title: "Director share updated",
          description: directorShareEnabled ? "Director dashboard access code is ready to share." : "Director dashboard has been disabled.",
        });
      }
    } catch (error) {
      toast({
        title: "Failed to save director share",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
    }
    setIsDirectorSaving(false);
  };

  const handleCopyDirectorLink = async () => {
    if (!directorShareAccessCode) return;
    await navigator.clipboard.writeText(directorShareAccessCode);
    setCopiedDirectorLink(true);
    toast({ title: "Access code copied" });
    window.setTimeout(() => setCopiedDirectorLink(false), 2000);
  };

  const handleCloseDialog = () => {
    stopCamera();
    setCapturedImage(null);
    setNewFaceImage(null);
    setVerificationStep("verify");
    setCurrentAction(null);
    setShowVerificationDialog(false);
    setNewPassword("");
    setConfirmPassword("");
    setAdminName("");
    setVerifiedAdminName("");
  };

  const initiateAction = (action: SettingsAction) => {
    setCurrentAction(action);
    setVerificationStep("verify");
    setShowVerificationDialog(true);
  };

  const retryCapture = () => {
    setCapturedImage(null);
    setNewFaceImage(null);
    void startCamera();
  };

  const getDialogTitle = () => {
    if (verificationStep === "verify") {
      return "Face Verification Required";
    }
    switch (currentAction) {
      case "change-password":
        return "Change Password";
      case "register-admin1":
        return "Register Admin 1 Face";
      case "register-admin2":
        return "Register Admin 2 Face";
      default:
        return "";
    }
  };

  const getDialogDescription = () => {
    if (verificationStep === "verify") {
      return "Please verify your identity using face recognition to proceed.";
    }
    switch (currentAction) {
      case "change-password":
        return `Verified as ${verifiedAdminName}. Enter your new password.`;
      case "register-admin1":
      case "register-admin2":
        return `Verified as ${verifiedAdminName}. Capture a new face to register.`;
      default:
        return "";
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground">Manage your super admin account settings</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Key className="w-5 h-5" />
              Change Password
            </CardTitle>
            <CardDescription>
              Update your super admin password. Requires face verification.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => initiateAction("change-password")} className="w-full">
              Change Password
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="w-5 h-5" />
              Admin 1 Face
            </CardTitle>
            <CardDescription>
              Register or update Admin 1's face for verification.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => initiateAction("register-admin1")} variant="outline" className="w-full">
              Register/Update Admin 1
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5" />
              Admin 2 Face
            </CardTitle>
            <CardDescription>
              Register or update Admin 2's face for verification.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => initiateAction("register-admin2")} variant="outline" className="w-full">
              Register/Update Admin 2
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5" />
            Director External Share Dashboard
          </CardTitle>
          <CardDescription>
            Show and share the Director access code here; the initial password stays the same as this code unless changed later.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
            <div className="space-y-2">
              <Label htmlFor="director-access-code">Director dashboard access code</Label>
              <Input
                id="director-access-code"
                type="text"
                value={directorShareAccessCode}
                readOnly
                disabled={isDirectorLoading}
                className="font-bold text-lg tracking-[0.16em]"
              />
              <p className="text-sm text-muted-foreground">
                This field shows the Director access code only, not the password.
              </p>
            </div>
            <div className="flex flex-col gap-3 md:w-44">
              <div className="flex items-center justify-between rounded-md border border-border bg-background px-3 py-2">
                <Label htmlFor="director-access-toggle" className="text-sm font-medium">
                  Access
                </Label>
                <Switch
                  id="director-access-toggle"
                  checked={directorShareEnabled}
                  onCheckedChange={setDirectorShareEnabled}
                  disabled={isDirectorLoading || isDirectorSaving}
                />
              </div>
              <Button
                onClick={handleDirectorShareSave}
                disabled={isDirectorLoading || isDirectorSaving}
              >
                {isDirectorSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Save Settings
              </Button>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">Director dashboard link</p>
                <p className="break-all text-sm text-muted-foreground">{directorShareUrl}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={handleCopyDirectorLink} disabled={!directorShareUrl}>
                  {copiedDirectorLink ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
                  Copy Link
                </Button>
                <Button variant="outline" asChild>
                  <a href={directorShareUrl} target="_blank" rel="noreferrer">
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Open Dashboard
                  </a>
                </Button>
              </div>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              Status: {isDirectorLoading ? "Loading..." : directorShareEnabled ? "Enabled" : "Disabled"}
            </p>
          </div>
        </CardContent>
      </Card>

      <Dialog open={showVerificationDialog} onOpenChange={handleCloseDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{getDialogTitle()}</DialogTitle>
            <DialogDescription>{getDialogDescription()}</DialogDescription>
          </DialogHeader>

          <canvas ref={canvasRef} className="hidden" />

          {verificationStep === "verify" && (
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
                        <Button onClick={() => void startCamera()} variant="outline" className="gap-2">
                          <Camera className="w-4 h-4" />
                          Start Camera
                        </Button>
                      </div>
                    )}
                  </>
                ) : (
                  <img src={capturedImage} alt="Captured face" className="w-full h-full object-cover" />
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
                      {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
                      Verify
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}

          {verificationStep === "action" && currentAction === "change-password" && (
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
              <Button onClick={handlePasswordChange} className="w-full" disabled={isLoading || !newPassword || !confirmPassword}>
                {isLoading && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                Change Password
              </Button>
            </div>
          )}

          {verificationStep === "action" && (currentAction === "register-admin1" || currentAction === "register-admin2") && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="admin-name">Admin Name</Label>
                <Input
                  id="admin-name"
                  placeholder={`Enter ${currentAction === "register-admin1" ? "Admin 1" : "Admin 2"} name`}
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                />
              </div>

              <div className="relative aspect-video bg-muted rounded-lg overflow-hidden">
                {!newFaceImage ? (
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
                        <Button onClick={() => void startCamera()} variant="outline" className="gap-2">
                          <Camera className="w-4 h-4" />
                          Start Camera
                        </Button>
                      </div>
                    )}
                  </>
                ) : (
                  <img src={newFaceImage} alt="New face" className="w-full h-full object-cover" />
                )}
              </div>

              <div className="flex gap-2">
                {isCameraActive && !newFaceImage && (
                  <Button onClick={captureImage} className="flex-1 gap-2">
                    <Camera className="w-4 h-4" />
                    Capture Face
                  </Button>
                )}
                {newFaceImage && (
                  <>
                    <Button onClick={retryCapture} variant="outline" className="flex-1 gap-2">
                      <RefreshCw className="w-4 h-4" />
                      Retry
                    </Button>
                    <Button onClick={handleFaceRegistration} className="flex-1 gap-2" disabled={isLoading || !adminName.trim()}>
                      {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
                      Register
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SuperAdminSettings;
