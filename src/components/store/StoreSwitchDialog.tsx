import { useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ArrowRightLeft } from "lucide-react";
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

interface StoreSwitchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentStoreId: string;
  currentStoreName: string;
  targetStore: { id: string; name: string };
}

export const StoreSwitchDialog = ({
  open,
  onOpenChange,
  currentStoreName,
  targetStore,
}: StoreSwitchDialogProps) => {
  const { toast } = useToast();
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    if (!open) setSwitching(false);
  }, [open]);

  const performSwitch = () => {
    setSwitching(true);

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
    }, 400);
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <ArrowRightLeft className="w-5 h-5" />
            Switch Store
          </AlertDialogTitle>
          <AlertDialogDescription>
            Switch from <span className="font-medium text-foreground">{currentStoreName}</span> to{" "}
            <span className="font-medium text-foreground">{targetStore.name}</span>? Your dashboard will reload with the new store.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={switching}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={performSwitch} disabled={switching}>
            {switching ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Switching...
              </>
            ) : (
              <>
                <ArrowRightLeft className="w-4 h-4 mr-2" />
                Switch Now
              </>
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
