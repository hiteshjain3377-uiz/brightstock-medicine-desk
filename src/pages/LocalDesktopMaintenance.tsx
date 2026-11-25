import { useState } from "react";
import { Database, FolderOpen, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LocalDataBackupCard } from "@/components/store/LocalDataBackupCard";
import { chooseLocalDirectory, localDesktopCommand, type LocalDesktopStatus } from "@/lib/local-desktop";

/** Isolated native entry. Never mounts cloud login, PWA queues or pharmacy screens
 * until the complete Local cutover is accepted. */
export default function LocalDesktopMaintenance() {
  const [storeId, setStoreId] = useState("");
  const [password, setPassword] = useState("");
  const [opened, setOpened] = useState<LocalDesktopStatus | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const open = async () => {
    setBusy(true); setError("");
    try {
      const folder = await chooseLocalDirectory();
      if (!folder) return;
      setOpened(await localDesktopCommand<LocalDesktopStatus>("local_open", { folder, storeId, password }));
      setPassword("");
    } catch (failure) { setError(failure instanceof Error ? failure.message : String(failure)); }
    finally { setBusy(false); }
  };
  return <main className="min-h-screen bg-background text-foreground">
    <header className="border-b bg-card"><div className="mx-auto flex max-w-4xl items-center gap-3 px-6 py-5"><Database className="h-7 w-7 text-primary" /><h1 className="text-2xl font-bold">MEDIco Local</h1><span className="ml-auto text-sm text-muted-foreground">Data maintenance</span></div></header>
    <div className="mx-auto max-w-4xl space-y-6 px-6 py-8">
      <p className="border-l-4 border-primary bg-muted p-4 text-sm">New desktop activation is not available yet. Existing browser data remains unchanged.</p>
      {!opened && <section className="space-y-4">
        <h2 className="text-xl font-semibold">Open an existing pharmacy database</h2>
        <div className="grid gap-4 sm:grid-cols-2"><div><Label htmlFor="local-pharmacy-id">Pharmacy ID</Label><Input id="local-pharmacy-id" value={storeId} onChange={event => setStoreId(event.target.value)} /></div><div><Label htmlFor="desktop-local-password">Local password</Label><Input id="desktop-local-password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} /></div></div>
        <Button disabled={busy || !storeId || !password} onClick={() => void open()}><FolderOpen className="mr-2 h-4 w-4" />{busy ? "Opening…" : "Choose Data Folder"}</Button>
      </section>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {opened && <><LocalDataBackupCard storeId={opened.store_id} initialStatus={opened} /><Button variant="outline" onClick={async () => { try { await localDesktopCommand("local_lock"); setOpened(null); } catch (failure) { setError(failure instanceof Error ? failure.message : String(failure)); } }}><LockKeyhole className="mr-2 h-4 w-4" />Lock</Button></>}
    </div>
  </main>;
}