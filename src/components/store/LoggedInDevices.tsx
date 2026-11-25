import { useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Laptop, Smartphone, Loader2, LogOut, Eye, EyeOff } from "lucide-react";
import { callSessions } from "@/lib/admin-session";
import { isDemoMode } from "@/lib/demo-supabase";

interface Session {
  id: string; device_name: string; created_at: string; last_seen_at: string; current: boolean;
}

export function LoggedInDevices({ storeId }: { storeId: string }) {
  const { toast } = useToast();
  const demo = isDemoMode();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState<Session | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  const load = async () => {
    if (demo) {
      setSessions([
        { id: "d1", device_name: "Chrome on Windows (Computer)", created_at: new Date().toISOString(), last_seen_at: new Date().toISOString(), current: true },
        { id: "d2", device_name: "Safari on iOS (Mobile)", created_at: new Date(Date.now() - 864e5).toISOString(), last_seen_at: new Date(Date.now() - 36e5).toISOString(), current: false },
      ]);
      setLoading(false);
      return;
    }
    try {
      const data = await callSessions("list", storeId);
      setSessions(data?.sessions ?? []);
    } catch (e: any) {
      toast({ title: "Could not load devices", description: e.message, variant: "destructive" });
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [storeId]);

  const revoke = async () => {
    if (!target || !password) return;
    setBusy(true);
    try {
      if (demo) {
        setSessions((s) => s.filter((x) => x.id !== target.id));
      } else {
        await callSessions("revoke", storeId, { target_id: target.id, password });
        await load();
      }
      toast({ title: "Device removed", description: `${target.device_name} has been signed out.` });
      if (target.current && !demo) {
        localStorage.removeItem("currentStore");
        window.location.href = (typeof __APP_TARGET__ !== "undefined" && __APP_TARGET__ === "desktop") ? "#/admin/login" : "/admin/login";
      }
      setTarget(null); setPassword("");
    } catch (e: any) {
      toast({ title: "Could not remove device", description: e.message, variant: "destructive" });
    } finally { setBusy(false); }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Laptop className="w-5 h-5" />Logged-in Devices</CardTitle>
        <CardDescription>Devices currently signed in to this store dashboard</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        ) : sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No active devices.</p>
        ) : sessions.map((s) => {
          const Icon = /Mobile|Tablet/.test(s.device_name) ? Smartphone : Laptop;
          return (
            <div key={s.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
              <div className="flex items-center gap-3 min-w-0">
                <Icon className="w-5 h-5 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate flex items-center gap-2">
                    {s.device_name}
                    {s.current && <Badge variant="secondary">This device</Badge>}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Signed in {formatDistanceToNow(new Date(s.created_at), { addSuffix: true })} · Active {formatDistanceToNow(new Date(s.last_seen_at), { addSuffix: true })}
                  </p>
                </div>
              </div>
              <Button size="sm" className="bg-[#D31212] hover:bg-[#b80f0f] text-white shadow-none" onClick={() => setTarget(s)}>
                <LogOut className="w-4 h-4 mr-1" />Remove
              </Button>
            </div>
          );
        })}
      </CardContent>

      <Dialog open={!!target} onOpenChange={(o) => { if (!o) { setTarget(null); setPassword(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove device access</DialogTitle>
            <DialogDescription>
              Enter your store admin password to sign out <strong>{target?.device_name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="revoke-pass">Store admin password</Label>
            <div className="relative">
              <Input id="revoke-pass" type={show ? "text" : "password"} value={password} autoFocus className="pr-10"
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && revoke()} />
              <button type="button" onClick={() => setShow((v) => !v)}
                aria-label={show ? "Hide password" : "Show password"}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)}>Cancel</Button>
            <Button className="bg-[#D31212] hover:bg-[#b80f0f] text-white shadow-none" disabled={!password || busy} onClick={revoke}>
              {busy && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}Confirm & remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
