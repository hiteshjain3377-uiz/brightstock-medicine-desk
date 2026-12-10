import { useEffect, useState, type ReactNode } from "react";
import { Database, FolderOpen, FolderPlus, HardDrive, LockKeyhole, LogIn, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { chooseLocalDirectory, detectLocalPhone, isLocalDesktopRuntime, localDesktopCommand, phoneDataFolder, type LocalDesktopStatus, type PhoneDataPlace } from "@/lib/local-desktop";
import { currentDesktopStatus, hydrateFromDesktopFile } from "@/lib/local-desktop-session";
import { getDesktopUnlock, rememberDataPassword, type DesktopUnlock } from "@/lib/desktop-unlock-cache";
import { onDesktopMirrorFailure, setDesktopMirrorActive } from "@/data/indexeddb/desktop-mirror";

type Phase = "checking" | "setup" | "phone-setup" | "unlock" | "relogin" | "ready";

/** Passwords to try, most specific first: a data password remembered from an older data file, then the store password. */
const secretsFor = (entry: DesktopUnlock | null): string[] =>
  [entry?.dataPassword, entry?.loginPassword].filter((p): p is string => !!p);

/** Desktop-only: the pharmacy data file opens with the store password verified at sign-in. No separate data password. */
export function LocalDesktopGate({ storeId, isLocal, children }: { storeId: string; isLocal: boolean; children: ReactNode }) {
  const desktop = isLocalDesktopRuntime();
  const [phase, setPhase] = useState<Phase>("checking");
  const [status, setStatus] = useState<LocalDesktopStatus | null>(null);
  const [saved, setSaved] = useState<DesktopUnlock | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [phone, setPhone] = useState(false);

  const finish = async (s: LocalDesktopStatus) => {
    setStatus(s);
    const r = await hydrateFromDesktopFile(storeId);
    setNotice(r.imported ? `${r.imported} existing records from this device were copied into your data file.` : "");
    setPassword("");
    setPhase("ready");
  };

  useEffect(() => {
    if (!desktop || !isLocal) return;
    onDesktopMirrorFailure(setSaveError);
    let cancelled = false;
    void (async () => {
      const entry = (await getDesktopUnlock(storeId)) ?? null;
      const s = await currentDesktopStatus();
      const onPhone = await detectLocalPhone();
      if (cancelled) return;
      setPhone(onPhone);
      setSaved(entry);
      setStatus(s);
      if (!entry) { setPhase("relogin"); return; }
      if (!s || s.store_id !== storeId) {
        // First run on a phone: ask once where to keep the data. The choice is remembered by the app.
        setPhase(onPhone ? "phone-setup" : "setup"); return;
      }
      if (s.unlocked) {
        try { await finish(s); } catch (e) { setError(e instanceof Error ? e.message : String(e)); setPhase("unlock"); }
        return;
      }
      let unlocked = false;
      for (const secret of secretsFor(entry)) {
        try { await localDesktopCommand("local_unlock", { password: secret }); unlocked = true; break; } catch { /* try the next saved password */ }
      }
      if (cancelled) return;
      if (unlocked) {
        try { await finish(await localDesktopCommand<LocalDesktopStatus>("local_status")); }
        catch (e) { setError(e instanceof Error ? e.message : String(e)); setPhase("unlock"); }
      } else setPhase("unlock");
    })();
    return () => { cancelled = true; onDesktopMirrorFailure(null); setDesktopMirrorActive(false); };
  }, [desktop, isLocal, storeId]);

  if (!desktop) return <>{children}</>;
  if (!isLocal) return <Shell><p className="text-sm">An active Local subscription is required. Ask your Head Admin to assign a 3-, 6-, or 12-month Local plan, then sign in again.</p></Shell>;

  const run = async (job: () => Promise<void>) => {
    setBusy(true); setError("");
    try { await job(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  const createData = () => run(async () => {
    if (!saved) throw new Error("Sign in again to set up your pharmacy data.");
    const folder = await chooseLocalDirectory();
    if (!folder) return;
    await finish(await localDesktopCommand<LocalDesktopStatus>("local_create", { folder, storeId, password: saved.loginPassword }));
  });
  const openExisting = () => run(async () => {
    const folder = await chooseLocalDirectory();
    if (!folder) return;
    let opened: LocalDesktopStatus | null = null;
    for (const secret of secretsFor(saved)) {
      try { opened = await localDesktopCommand<LocalDesktopStatus>("local_open", { folder, storeId, password: secret }); break; } catch { /* try the next saved password */ }
    }
    if (!opened) throw new Error("This data folder does not match this store's password. Choose the folder used for this pharmacy, or create new data.");
    await finish(opened);
  });
  /** Phone: opens this store's data in the chosen place, or creates it there the first time. */
  const usePhonePlace = (place: PhoneDataPlace) => run(async () => {
    if (!saved?.loginPassword) throw new Error("Sign in again to set up your pharmacy data.");
    const folder = await phoneDataFolder(place, storeId);
    if (!folder) throw new Error(place === "storage" ? "Phone storage is not available. Choose \"Inside the MEDIco Local app\" instead." : "Could not open the pharmacy data on this phone.");
    let opened: LocalDesktopStatus | null = null;
    for (const secret of secretsFor(saved)) {
      try { opened = await localDesktopCommand<LocalDesktopStatus>("local_open", { folder, storeId, password: secret }); break; } catch { /* try the next saved password, then create */ }
    }
    if (!opened) opened = await localDesktopCommand<LocalDesktopStatus>("local_create", { folder, storeId, password: saved.loginPassword });
    await finish(opened);
  });
  const unlock = () => run(async () => {
    await localDesktopCommand("local_unlock", { password });
    await rememberDataPassword(storeId, password);
    await finish(await localDesktopCommand<LocalDesktopStatus>("local_status"));
  });
  const signInAgain = () => {
    localStorage.removeItem("currentStore");
    window.location.assign("/admin/login");
  };

  if (phase === "ready") return <>
    {saveError && <div role="alert" className="sticky top-0 z-50 bg-destructive px-4 py-2 text-sm text-destructive-foreground">Your last change could not be saved to the pharmacy data file: {saveError}. Do not close MEDIco Local; make a backup and contact support.</div>}
    {notice && <div className="bg-accent px-4 py-2 text-sm text-accent-foreground">{notice} <button className="underline" onClick={() => setNotice("")}>Dismiss</button></div>}
    {children}
  </>;

  // While the pharmacy data opens, show only a plain spinner so the admin dashboard appears straight away.
  if (phase === "checking") return <div className="flex min-h-screen items-center justify-center bg-background"><div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" /></div>;

  return <Shell>
    {phase === "relogin" && <section className="space-y-4">
      <h2 className="text-xl font-semibold">Sign in again</h2>
      <p className="text-sm text-muted-foreground">Sign in with your store access code and password once, so MEDIco Local can open your pharmacy data on this {phone ? "phone" : "computer"}.</p>
      <Button onClick={signInAgain}><LogIn className="mr-2 h-4 w-4" />Go to sign in</Button>
    </section>}
    {phase === "unlock" && <section className="space-y-4">
      <h2 className="text-xl font-semibold">Confirm your pharmacy data password</h2>
      <p className="text-sm text-muted-foreground">Your data folder was created with an older data password. Enter it once; after that you will not be asked again.</p>
      <p className="text-sm text-muted-foreground">Data folder: {status?.folder}</p>
      <div className="max-w-sm"><Label htmlFor="local-unlock-password">Data password</Label><Input id="local-unlock-password" type="password" className="text-base" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && password && void unlock()} /></div>
      <div className="flex flex-wrap gap-2"><Button disabled={busy || !password} onClick={() => void unlock()}><LockKeyhole className="mr-2 h-4 w-4" />{busy ? "Opening…" : "Continue"}</Button><Button variant="outline" disabled={busy} onClick={() => setPhase(phone ? "phone-setup" : "setup")}>{phone ? "Choose another place" : "Use another folder"}</Button></div>
    </section>}
    {phase === "phone-setup" && <section className="space-y-6">
      <div className="space-y-2"><h2 className="text-xl font-semibold">Where should MEDIco Local save pharmacy data on this phone?</h2><p className="text-sm text-muted-foreground">You choose only once. After that, MEDIco Local opens your bills, medicines and stock straight away every time, using your store password. No extra permission is needed.</p></div>
      <div className="grid gap-3">
        <Button className="h-auto justify-start whitespace-normal py-4 text-left" disabled={busy} onClick={() => void usePhonePlace("app")}><Smartphone className="mr-3 h-5 w-5 shrink-0" /><span><span className="block font-semibold">Inside the MEDIco Local app (recommended)</span><span className="block text-xs font-normal opacity-90">Private to MEDIco Local. Other apps cannot see or change it.</span></span></Button>
        <Button variant="outline" className="h-auto justify-start whitespace-normal py-4 text-left" disabled={busy} onClick={() => void usePhonePlace("storage")}><HardDrive className="mr-3 h-5 w-5 shrink-0" /><span><span className="block font-semibold">In phone storage</span><span className="block text-xs font-normal text-muted-foreground">Saved in MEDIco Local's own folder in phone storage (Android › data), so it can be copied to a computer with a cable.</span></span></Button>
      </div>
      {busy && <p className="text-sm text-muted-foreground">Setting up your pharmacy data…</p>}
      <p className="text-sm text-muted-foreground">Uninstalling MEDIco Local deletes this data in both places. Make a backup from Settings before you uninstall.</p>
    </section>}
    {phase === "setup" && <section className="space-y-6">
      <div className="space-y-2"><h2 className="text-xl font-semibold">Set up pharmacy data on this computer</h2><p className="text-sm text-muted-foreground">Bills, medicines and stock are saved only in the folder you choose, for example D:\MEDIco Local Data. The folder opens with your store password, so you are not asked for a separate data password.</p></div>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void createData()}><FolderPlus className="mr-2 h-4 w-4" />Create new data in a folder</Button>
        <Button variant="outline" disabled={busy} onClick={() => void openExisting()}><FolderOpen className="mr-2 h-4 w-4" />Open existing data folder</Button>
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
