import { useState } from "react";
import { Database, Download, FolderOpen, LockKeyhole, RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Loader } from "@/components/ui/loader";
import { useToast } from "@/hooks/use-toast";
import { dumpLocalDb } from "@/data/indexeddb/db";
import { hydrateFromDesktopFile } from "@/lib/local-desktop-session";
import { isLocalDesktopRuntime, isLocalPhoneRuntime, localDesktopCommand, chooseLocalDirectory, type LocalDesktopStatus } from "@/lib/local-desktop";

export function LocalDataBackupCard({ storeId, initialStatus }: { storeId: string; initialStatus?: LocalDesktopStatus }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<LocalDesktopStatus | null>(initialStatus ?? null);
  const [password, setPassword] = useState("");
  const [restoreFolder, setRestoreFolder] = useState<string | null>(null);
  const native = isLocalDesktopRuntime();
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try { await action(); }
    catch (error) { toast({ title: "Local data", description: error instanceof Error ? error.message : String(error), variant: "destructive" }); }
    finally { setBusy(false); }
  };
  const refresh = async () => setStatus(await localDesktopCommand<LocalDesktopStatus>("local_status"));
  const exportBrowser = async () => {
    const data = await dumpLocalDb(storeId);
    const payload = { format: "medico-browser-local-v1", store_id: storeId, exported_at: new Date().toISOString(), collections: data };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `MEDIco-Local-${storeId}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor); anchor.click(); anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <Card className="md:col-span-2">
    <CardHeader><CardTitle className="flex items-center gap-2"><Database className="h-5 w-5 text-primary" />Local Data & Backup</CardTitle></CardHeader>
    <CardContent className="space-y-4">
      {busy && <div role="status" aria-label="Processing local data"><Loader /></div>}
      {!native ? <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="font-medium">Current data location: this browser</p><p className="text-sm text-muted-foreground">Desktop migration: not activated</p></div>
        <Button variant="outline" disabled={busy} onClick={() => void run(exportBrowser)}><Download className="mr-2 h-4 w-4" />Export local data</Button>
      </div> : <>
        {status ? <dl className="grid gap-3 sm:grid-cols-2">
          <div><dt className="text-sm text-muted-foreground">Data folder</dt><dd className="break-all font-medium">{status.folder}</dd></div>
          <div><dt className="text-sm text-muted-foreground">Database version</dt><dd>{status.schema_version}</dd></div>
          <div><dt className="text-sm text-muted-foreground">Last backup</dt><dd className="break-all">{status.last_backup || "No backup yet"}</dd></div>
          <div><dt className="text-sm text-muted-foreground">Database size</dt><dd>{(status.file_bytes / 1024 / 1024).toFixed(2)} MB</dd></div>
        </dl> : <p className="text-muted-foreground">No pharmacy database opened</p>}
        {!status?.unlocked && <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1"><Label htmlFor="local-unlock-password">Local password</Label><Input id="local-unlock-password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} /></div>
          <Button disabled={busy || !password} onClick={() => void run(async () => { await localDesktopCommand("local_unlock", { password }); setPassword(""); await refresh(); })}><LockKeyhole className="mr-2 h-4 w-4" />Unlock</Button>
        </div>}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={() => void run(refresh)}><RefreshCw className="mr-2 h-4 w-4" />Refresh</Button>
          <Button disabled={busy || !status?.unlocked} onClick={() => void run(async () => { await localDesktopCommand("local_backup"); await refresh(); toast({ title: "Backup saved" }); })}><ShieldCheck className="mr-2 h-4 w-4" />Back Up Now</Button>
          {isLocalPhoneRuntime()
            /* Phones have no folder picker: restore the newest backup kept beside this phone's data. */
            ? <Button variant="outline" disabled={busy || !status?.unlocked || !status?.last_backup} onClick={() => { if (status?.last_backup) setRestoreFolder(`${status.folder}/backups/${status.last_backup}`); }}>Restore Latest Backup</Button>
            : <Button variant="outline" disabled={busy || !status?.unlocked} onClick={() => void run(async () => { const folder = await chooseLocalDirectory(); if (folder) setRestoreFolder(folder); })}>Restore Backup</Button>}
          {/* Phones keep data in the place chosen at first setup; there is no folder picker to move it. */}
          {!isLocalPhoneRuntime() && <Button variant="outline" disabled={busy || !status?.unlocked} onClick={() => void run(async () => { const folder = await chooseLocalDirectory(); if (folder) { await localDesktopCommand("local_move", { destination: folder }); await refresh(); } })}><FolderOpen className="mr-2 h-4 w-4" />Change Data Location</Button>}
        </div>
      </>}
    </CardContent>
    <AlertDialog open={Boolean(restoreFolder)} onOpenChange={open => { if (!open) setRestoreFolder(null); }}>
      <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Restore this pharmacy backup?</AlertDialogTitle><AlertDialogDescription>Records changed after this backup will be replaced. A backup of the current data will be saved first.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => { const folder = restoreFolder; setRestoreFolder(null); if (folder) void run(async () => { await localDesktopCommand("local_restore", { source: folder }); await hydrateFromDesktopFile(storeId); await refresh(); toast({ title: "Backup restored" }); window.location.reload(); }); }}>Restore Backup</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
    </AlertDialog>
  </Card>;
}