import { useEffect, useState, type ReactNode } from "react";
import { Database, FolderOpen, FolderPlus, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { chooseLocalDirectory, isLocalDesktopRuntime, localDesktopCommand, type LocalDesktopStatus } from "@/lib/local-desktop";
import { currentDesktopStatus, hydrateFromDesktopFile } from "@/lib/local-desktop-session";
import { onDesktopMirrorFailure, setDesktopMirrorActive } from "@/data/indexeddb/desktop-mirror";

type Phase = "checking" | "setup" | "unlock" | "ready";

/** Desktop-only: the pharmacy's data file must be chosen and unlocked before Local screens open. */
export function LocalDesktopGate({ storeId, isLocal, children }: { storeId: string; isLocal: boolean; children: ReactNode }) {
  const desktop = isLocalDesktopRuntime();
  const [phase, setPhase] = useState<Phase>("checking");
  const [status, setStatus] = useState<LocalDesktopStatus | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!desktop || !isLocal) return;
    onDesktopMirrorFailure(setSaveError);
    void currentDesktopStatus().then((s) => {
      if (s && s.store_id === storeId) { setStatus(s); setPhase("unlock"); } else setPhase("setup");
    });
    return () => { onDesktopMirrorFailure(null); setDesktopMirrorActive(false); };
  }, [desktop, isLocal, storeId]);

  if (!desktop) return <>{children}</>;
  if (!isLocal) return <Shell><p className="text-sm">MEDIco Local on this computer is only for Local-plan pharmacies. Starter and Pro stores use the MEDIco website or installed web app.</p></Shell>;

  const run = async (job: () => Promise<void>) => {
    setBusy(true); setError("");
    try { await job(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  const finish = async (s: LocalDesktopStatus) => {
    setStatus(s);
    const r = await hydrateFromDesktopFile(storeId);
    setNotice(r.imported ? `${r.imported} existing records from this computer were copied into your data file.` : "");
    setPassword(""); setConfirm(""); setPhase("ready");
  };
  const create = () => run(async () => {
    if (password.length < 10) throw new Error("Use a password of at least 10 characters.");
    if (password !== confirm) throw new Error("The passwords do not match.");
    const folder = await chooseLocalDirectory();
    if (!folder) return;
    await finish(await localDesktopCommand<LocalDesktopStatus>("local_create", { folder, storeId, password }));
  });
  const openExisting = () => run(async () => {
    const folder = await chooseLocalDirectory();
    if (!folder) return;
    await finish(await localDesktopCommand<LocalDesktopStatus>("local_open", { folder, storeId, password }));
  });
  const unlock = () => run(async () => {
    await localDesktopCommand("local_unlock", { password });
    await finish(await localDesktopCommand<LocalDesktopStatus>("local_status"));
  });

  if (phase === "ready") return <>
    {saveError && <div role="alert" className="sticky top-0 z-50 bg-destructive px-4 py-2 text-sm text-destructive-foreground">Your last change could not be saved to the pharmacy data file: {saveError}. Do not close MEDIco; make a backup and contact support.</div>}
    {notice && <div className="bg-accent px-4 py-2 text-sm text-accent-foreground">{notice} <button className="underline" onClick={() => setNotice("")}>Dismiss</button></div>}
    {children}
  </>;

  return <Shell>
    {phase === "checking" && <p className="text-sm text-muted-foreground">Checking this computer…</p>}
    {phase === "unlock" && <section className="space-y-4">
      <h2 className="text-xl font-semibold">Unlock your pharmacy data</h2>
      <p className="text-sm text-muted-foreground">Data folder: {status?.folder}</p>
      <div className="max-w-sm"><Label htmlFor="local-unlock-password">Data password</Label><Input id="local-unlock-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && password && void unlock()} /></div>
      <div className="flex flex-wrap gap-2"><Button disabled={busy || !password} onClick={() => void unlock()}><LockKeyhole className="mr-2 h-4 w-4" />{busy ? "Unlocking…" : "Unlock"}</Button><Button variant="outline" disabled={busy} onClick={() => setPhase("setup")}>Use another folder</Button></div>
    </section>}
    {phase === "setup" && <section className="space-y-6">
      <div className="space-y-2"><h2 className="text-xl font-semibold">Set up pharmacy data on this computer</h2><p className="text-sm text-muted-foreground">Bills, medicines and stock are saved only in the folder you choose, for example D:\MEDIco Data. Keep this password safe — it cannot be recovered online.</p></div>
      <div className="grid max-w-xl gap-4 sm:grid-cols-2">
        <div><Label htmlFor="local-new-password">Data password</Label><Input id="local-new-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        <div><Label htmlFor="local-confirm-password">Confirm password (new data only)</Label><Input id="local-confirm-password" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy || !password} onClick={() => void create()}><FolderPlus className="mr-2 h-4 w-4" />Create new data in a folder</Button>
        <Button variant="outline" disabled={busy || !password} onClick={() => void openExisting()}><FolderOpen className="mr-2 h-4 w-4" />Open existing data folder</Button>
      </div>
    </section>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </Shell>;
}

function Shell({ children }: { children: ReactNode }) {
  return <main className="min-h-screen bg-background text-foreground">
    <header className="border-b bg-card"><div className="mx-auto flex max-w-3xl items-center gap-3 px-6 py-5"><Database className="h-7 w-7 text-primary" /><h1 className="text-2xl font-bold">MEDIco Local</h1></div></header>
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-8">{children}</div>
  </main>;
}

