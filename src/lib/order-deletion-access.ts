export type DeletionMode = "admin" | "counter";

export function canPerformDeletionAction(mode: DeletionMode, action: string): boolean {
  return mode === "admin"
    ? ["list", "delete", "approve", "reject"].includes(action)
    : ["list", "request", "seen"].includes(action);
}