// Only mounted, authorized staff screens may drain a store's device queue.
let activeStore: string | null = null;
export const getOfflineStore = () => activeStore;
export function setOfflineStore(storeId: string | null) { activeStore = storeId; }