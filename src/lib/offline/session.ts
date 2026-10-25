// Only mounted, authorized staff screens may drain a store's device queue.
let activeStore: string | null = null;
const listeners = new Set<() => void>();
export const getOfflineStore = () => activeStore;
export function subscribeOfflineStore(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function setOfflineStore(storeId: string | null) {
  if (activeStore === storeId) return;
  activeStore = storeId;
  listeners.forEach(listener => listener());
}