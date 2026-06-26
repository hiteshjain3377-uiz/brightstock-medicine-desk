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
        JSON.stringify({ id: DEMO_STORE_ID, name: "Demo Café" }),
      );
      localStorage.setItem(`menufy:storage-mode:${DEMO_STORE_ID}`, "cloud");
    } catch {}
    setReady(true);
    return () => {
      try {
        localStorage.removeItem("currentStore");
        localStorage.removeItem(`menufy:storage-mode:${DEMO_STORE_ID}`);
      } catch {}
    };
  }, []);

  if (!ready) return null;

  return (
    <div className="relative">
      <div className="sticky top-0 z-50 flex items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-900 sm:text-xs">
        <div className="flex items-center gap-2 truncate">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-500" />
          <span className="font-semibold">Demo Mode</span>
          <span className="hidden sm:inline opacity-80">
            — changes are not saved. Refresh to reset.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-white/60 px-2 py-0.5 font-medium hover:bg-white"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
          <Link
            to="/"
            className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-white/60 px-2 py-0.5 font-medium hover:bg-white"
          >
            <ArrowLeft className="h-3 w-3" /> Exit demo
          </Link>
        </div>
      </div>
      <AdminDashboard />
    </div>
  );
};

export default DemoDashboard;
