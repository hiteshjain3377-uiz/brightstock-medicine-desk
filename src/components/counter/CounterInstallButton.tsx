import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Download, Share, PlusSquare, MoreVertical } from "lucide-react";
import { counterIosInstallUrl, isIosDevice, isStandaloneApp } from "@/lib/counter-pwa";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * "Download Counter App" — installs the cash-counter shared link as its own
 * standalone app (separate from the MEDIco admin app). Uses the native install
 * prompt on Chrome/Edge/Android and shows manual steps on Safari/iOS and any
 * browser that doesn't fire `beforeinstallprompt`.
 */
export const CounterInstallButton = ({ compact = false }: { compact?: boolean }) => {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isStandaloneApp());
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) return null;

  const handleClick = async () => {
    if (isIosDevice()) {
      const installUrl = counterIosInstallUrl(window.location.pathname);
      if (installUrl) {
        window.location.assign(installUrl);
        return;
      }
    }
    if (deferred) {
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      setDeferred(null);
      if (outcome === "accepted") setInstalled(true);
      return;
    }
    setShowHelp(true);
  };

  return (
    <>
      <Button
        variant="outline"
        size={compact ? "sm" : "default"}
        className="w-full gap-2"
        onClick={handleClick}
      >
        <Download className="w-4 h-4" />
        {compact ? "Get Counter App" : "Download Counter App"}
      </Button>

      <Dialog open={showHelp} onOpenChange={setShowHelp}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Install the Counter app</DialogTitle>
            <DialogDescription>
              This installs only this store's cash counter — the admin app stays separate.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            <div className="space-y-1.5">
              <p className="font-semibold">iPhone / iPad (Safari)</p>
              <p className="flex items-center gap-2 text-muted-foreground">
                <Share className="w-4 h-4 shrink-0" /> Tap Share
                <PlusSquare className="w-4 h-4 shrink-0" /> then "Add to Home Screen"
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold">Android / Chrome / Edge</p>
              <p className="flex items-center gap-2 text-muted-foreground">
                <MoreVertical className="w-4 h-4 shrink-0" /> Menu → "Install app" / "Add to Home screen"
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold">Desktop</p>
              <p className="text-muted-foreground">
                Click the install icon in the address bar, or browser menu → Install.
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default CounterInstallButton;
