import { useEffect, useState } from "react";
import { CheckCircle2, Download, Loader2, RefreshCw, RotateCw, WifiOff } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { isLocalDesktopRuntime, isLocalPhoneRuntime } from "@/lib/local-desktop";
import { isOnlineNow } from "@/lib/offline/connectivity";
import {
  checkForUpdate,
  consumeAutoCheck,
  downloadUpdate,
  getCurrentVersion,
  installUpdate,
  type AppUpdateInfo,
  type DownloadProgress,
} from "@/lib/app-updater";

type Phase = "idle" | "checking" | "uptodate" | "available" | "downloading" | "ready" | "installing";

const messageOf = (failure: unknown) => (failure instanceof Error ? failure.message : String(failure));

/** Settings card for updating the desktop app from inside the app. Renders nothing outside the desktop app. */
export function AppUpdateCard() {
  // Phones update by installing a newer APK; the in-app updater exists only on the computer.
  const native = isLocalDesktopRuntime() && !isLocalPhoneRuntime();
  const [currentVersion, setCurrentVersion] = useState<string | null>(null);
  const [info, setInfo] = useState<AppUpdateInfo | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState<DownloadProgress>({ downloaded: 0, total: null });
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const runCheck = async (silent: boolean) => {
    if (!silent) setError("");
    setPhase("checking");
    try {
      const next = await checkForUpdate();
      setInfo(next);
      setPhase(next ? "available" : "uptodate");
    } catch (failure) {
      if (!silent) setError(messageOf(failure));
      setPhase("idle");
    }
  };

  useEffect(() => {
    if (!native) return;
    void getCurrentVersion().then(setCurrentVersion).catch(() => setCurrentVersion(null));
    if (consumeAutoCheck() && isOnlineNow()) void runCheck(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [native]);

  const runDownload = async () => {
    setError("");
    setPhase("downloading");
    setProgress({ downloaded: 0, total: null });
    try {
      await downloadUpdate(setProgress);
      setPhase("ready");
    } catch (failure) {
      setError(messageOf(failure));
      setPhase("available");
    }
  };

  const runInstall = async () => {
    setConfirmOpen(false);
    setError("");
    setPhase("installing");
    try {
      await installUpdate();
    } catch (failure) {
      setError(messageOf(failure));
      setPhase("ready");
    }
  };

  if (!native) return null;

  const percent = progress.total ? Math.min(100, Math.round((progress.downloaded / progress.total) * 100)) : null;
  const busy = phase === "checking" || phase === "downloading" || phase === "installing";
  const showUpdateInfo = info && (phase === "available" || phase === "downloading" || phase === "ready" || phase === "installing");

  return (
    <Card className="rounded-xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <RefreshCw className="h-5 w-5 text-primary" /> App updates
        </CardTitle>
        <CardDescription>
          Update MEDIco Local from inside the app. Your pharmacy data folder is not changed by an update.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <div>
            <span className="text-muted-foreground">Current version: </span>
            <span className="font-medium">{currentVersion ?? "—"}</span>
          </div>
          {info && (
            <div>
              <span className="text-muted-foreground">Latest version: </span>
              <span className="font-medium">{info.version}</span>
            </div>
          )}
        </div>

        {!isOnlineNow() && (
          <p className="flex items-start gap-2 break-words text-sm text-muted-foreground">
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0" /> You are offline. Connect to the internet to check for updates.
          </p>
        )}

        {phase === "uptodate" && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 text-primary" /> You have the latest version.
          </p>
        )}

        {showUpdateInfo && (
          <div className="space-y-2 rounded-lg border p-3">
            <p className="text-sm font-medium">Version {info.version} is available</p>
            {info.notes && (
              <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{info.notes}</p>
            )}
          </div>
        )}

        {phase === "downloading" && (
          <div className="space-y-1">
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary transition-[width]" style={{ width: `${percent ?? 15}%` }} />
            </div>
            <p className="text-xs text-muted-foreground">
              {percent !== null ? `Downloading… ${percent}%` : "Downloading…"}
            </p>
          </div>
        )}

        {error && <p role="alert" className="break-words text-sm text-destructive">{error}</p>}

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void runCheck(false)} disabled={busy}>
            {phase === "checking" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            Check for updates
          </Button>
          {phase === "available" && (
            <Button onClick={() => void runDownload()}>
              <Download className="mr-2 h-4 w-4" /> Download update
            </Button>
          )}
          {phase === "ready" && (
            <Button onClick={() => setConfirmOpen(true)}>
              <RotateCw className="mr-2 h-4 w-4" /> Restart and install
            </Button>
          )}
          {phase === "installing" && (
            <Button disabled>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Installing…
            </Button>
          )}
        </div>
      </CardContent>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Restart and install the update?</AlertDialogTitle>
            <AlertDialogDescription>
              Before you continue, export a backup from the Local data backup section. The app will restart when the update is installed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Not now</AlertDialogCancel>
            <AlertDialogAction onClick={() => void runInstall()}>Install and restart</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
