/** Conservative duplicate candidates: names alone never authorize merging. */
export function medicineIdentityKey(row: Record<string, any>) {
  const p = row.packaging ?? row;
  const text = (v: unknown) => String(v ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  return [text(row.name), text(row.manufacturer), text(row.category_name ?? row.category_id), text(p.base_unit), text(p.pack_unit), Number(p.units_per_pack ?? 1), text(p.content_size_value), text(p.content_size_unit), text(row.barcode), text(row.sku), text(row.gst_rate)].join("|");
}
export function duplicateMedicineGroups<T extends Record<string, any>>(rows: T[]): T[][] {
  const groups = new Map<string, T[]>();
  for (const row of rows) { const key = medicineIdentityKey(row); groups.set(key, [...(groups.get(key) ?? []), row]); }
  return [...groups.values()].filter(rows => rows.length > 1);
}