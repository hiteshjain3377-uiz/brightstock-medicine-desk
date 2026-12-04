import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { DEMO_STORE_ID } from "@/lib/demo-supabase";
import AdminDashboard from "./AdminDashboard";

/**
 * Demo dashboard route. Pre-seeds the localStorage keys that AdminDashboard
 * expects, then renders the real dashboard. All Supabase calls made from the
 * dashboard tree are intercepted by the demo proxy in `@/lib/supabase` because
 * the URL starts with `/demo/`. Nothing is persisted.
 */
const DemoDashboard = () => {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(
        "currentStore",
        JSON.stringify({ id: DEMO_STORE_ID, name: "MEDIco Pharmacy" }),
      );
      localStorage.setItem(`MEDIco:storage-mode:${DEMO_STORE_ID}`, "cloud");
    } catch {}
    setReady(true);
    return () => {
      try {
        localStorage.removeItem("currentStore");
        localStorage.removeItem(`MEDIco:storage-mode:${DEMO_STORE_ID}`);
      } catch {}
    };
  }, []);

  if (!ready) return null;

  return (
    <div className="relative">
      <div className="pointer-events-none fixed inset-x-0 bottom-3 z-[60] flex justify-center px-2 md:absolute md:inset-x-0 md:top-0 md:bottom-auto md:static md:px-0 md:pt-2 md:z-[60]">
        <div className="pointer-events-auto flex max-w-full items-center gap-2 sm:gap-3 rounded-full border border-black/10 dark:border-white/10 bg-white/85 dark:bg-black/85 backdrop-blur-xl px-3 py-1.5 shadow-[0_8px_30px_rgba(0,0,0,0.15)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.35)] text-[11px] sm:text-xs text-foreground">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
          </span>
          <span className="font-semibold tracking-tight">Demo Mode</span>
          <span className="hidden sm:inline text-muted-foreground -ml-1 sm:-ml-2">— not saved</span>
          <span className="mx-1 hidden sm:inline h-3 w-px bg-black/15 dark:bg-white/15" />
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1 rounded-full bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/20 transition px-2.5 sm:px-2 py-1 sm:py-0.5 font-medium"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
          <Link
            to="/"
            className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1 rounded-full bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/20 transition px-2.5 sm:px-2 py-1 sm:py-0.5 font-medium"
          >
            <ArrowLeft className="h-3 w-3" /> Exit
          </Link>
        </div>
      </div>
      <AdminDashboard />
    </div>
  );
};

export default DemoDashboard;
