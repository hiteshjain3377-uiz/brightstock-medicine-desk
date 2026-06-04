import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { Loader2, KeyRound, Mail, CheckCircle2, Store, User } from "lucide-react";

interface ForgotAccessCodeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ForgotAccessCodeDialog = ({ open, onOpenChange }: ForgotAccessCodeDialogProps) => {
  const { toast } = useToast();
  const [storeName, setStoreName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<{
    emailed: number;
    recipients: string[];
    matched: number;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeName.trim() || !ownerName.trim()) {
      toast({
        title: "Missing information",
        description: "Please enter both store name and owner name.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await edgeClient.functions.invoke("recover-access-codes", {
        body: { storeName: storeName.trim(), ownerName: ownerName.trim() },
      });

      if (error) {
        toast({
          title: "Recovery failed",
          description: error.message || "Could not process your request.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      if (!data?.success) {
        toast({
          title: "No match found",
          description: data?.message || "No stores match the details provided.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      setResult({
        emailed: data.emailed,
        recipients: data.recipients || [],
        matched: data.matched,
      });
    } catch (err) {
      toast({
        title: "Error",
        description: (err as Error).message || "Something went wrong.",
        variant: "destructive",
      });
    }
    setIsLoading(false);
  };

  const handleClose = () => {
    setStoreName("");
    setOwnerName("");
    setResult(null);
    setIsLoading(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (!o ? handleClose() : onOpenChange(o))}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-primary" />
            {result ? "Check Your Email" : "Recover Access Code"}
          </DialogTitle>
          <DialogDescription>
            {result
              ? "We've sent your store access details to your registered email."
              : "Enter your store name and owner name. We'll email all matching access codes to your registered email."}
          </DialogDescription>
        </DialogHeader>

        {!result ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="storeName">Store Name</Label>
              <div className="relative">
                <Store className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="storeName"
                  placeholder="e.g. Café Aurora"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="pl-9"
                  disabled={isLoading}
                  autoFocus
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="ownerName">Owner Name (as registered)</Label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="ownerName"
                  placeholder="Your full name"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="pl-9"
                  disabled={isLoading}
                />
              </div>
            </div>

            <Button type="submit" className="w-full gap-2" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Searching...
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4" />
                  Email me my access codes
                </>
              )}
            </Button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col items-center text-center py-4 space-y-3">
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8 text-primary" />
              </div>
              <div>
                <p className="font-semibold">
                  {result.matched === 1
                    ? "1 store matched"
                    : `${result.matched} stores matched`}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  Access details sent to:
                </p>
                {result.recipients.map((email) => (
                  <p key={email} className="text-sm font-mono mt-1">
                    {email}
                  </p>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Check your inbox (and spam folder). Delivery usually takes under a minute.
              </p>
            </div>
            <Button className="w-full" onClick={handleClose}>
              Done
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ForgotAccessCodeDialog;
