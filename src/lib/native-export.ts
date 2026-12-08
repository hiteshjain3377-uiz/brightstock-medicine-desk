import { isLocalDesktopRuntime, localDesktopCommand } from "@/lib/local-desktop";

export type NativeExportResult =
  | { handled: true; savedPath: string | null }
  | { handled: false };

/**
 * Saves an Excel, CSV, or PDF export natively when running inside the installed
 * MEDIco Local app (Windows or Android). Returns `{ handled: false }` in a
 * normal web browser so the caller can fall back to standard browser downloads.
 */
export async function saveNativeExport(
  fileName: string,
  bytes: Uint8Array,
): Promise<NativeExportResult> {
  if (!isLocalDesktopRuntime()) {
    return { handled: false };
  }
  const savedPath = await localDesktopCommand<string | null>("local_save_export", {
    filename: fileName,
    bytes: Array.from(bytes),
  });
  return { handled: true, savedPath };
}
