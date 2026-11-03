export const isAddonStoreId = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

export function validateAddonPushInput(value: unknown): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "Request body must be an object";
  const body = value as Record<string, unknown>;
  if (!isAddonStoreId(body.store_id)) return "store_id must be a valid UUID";
  if (typeof body.event !== "string" || !body.event.trim()) return "event is required";
  if (body.addon_slug != null && (typeof body.addon_slug !== "string" || !body.addon_slug.trim())) return "addon_slug must be a non-empty string";
  if (body.data != null && (typeof body.data !== "object" || Array.isArray(body.data))) return "data must be an object";
  return null;
}