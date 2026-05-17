/**
 * Thin bridge over Tauri `invoke()` for raw SQLite access.
 * Only loaded in the desktop build (__APP_TARGET__ === "desktop").
 */
import { invoke } from "@tauri-apps/api/core";

export async function dbQuery<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  return invoke<T[]>("db_query", { args: { sql, params } });
}

export async function dbExecute(sql: string, params: unknown[] = []): Promise<number> {
  return invoke<number>("db_execute", { args: { sql, params } });
}

export async function getInstallId(): Promise<string> {
  return invoke<string>("install_id");
}

export async function dbBackupTo(destPath: string): Promise<string> {
  return invoke<string>("db_backup_to", { destPath });
}

export async function dbRestoreFrom(srcPath: string): Promise<void> {
  return invoke<void>("db_restore_from", { srcPath });
}
