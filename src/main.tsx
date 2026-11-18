import "./lib/goide-scroll-top";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { setupAutoSync } from "./lib/offline-sync";
import { setupAppUpdates } from "./lib/app-update";

void setupAppUpdates().catch(() => {});

// Initialize offline sync
setupAutoSync();

const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);

