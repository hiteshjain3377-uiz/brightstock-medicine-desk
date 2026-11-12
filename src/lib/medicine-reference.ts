import manifest from "@/assets/medicine-reference/manifest.json";
import nameIndex from "@/assets/medicines/index.json";

export interface MedicineReference {
  name: string;
  prescription: boolean | null;
  composition: string;
  substitutes: string[];
  sideEffects: string[];
  uses: string[];
  chemicalClass: string;
  therapeuticClass: string;
}
export const referenceSource = { source: manifest.source, version: manifest.version };
export const medicineReferenceKey = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();
export function medicineReferenceShard(name: string): number {
  const key = medicineReferenceKey(name);
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (Math.imul(hash, 31) + key.charCodeAt(i)) >>> 0;
  return hash % 64;
}

const CACHE_PREFIX = "medico-reference-";
const CACHE_NAME = `${CACHE_PREFIX}${manifest.version}`;
const memory = new Map<string, Promise<unknown>>();
let cleanup: Promise<void> | undefined;

export function validateMedicineReference(value: unknown): value is MedicineReference {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.name === "string" && record.name.trim().length > 0 &&
    (record.prescription === null || typeof record.prescription === "boolean") &&
    ["composition", "chemicalClass", "therapeuticClass"].every(key => typeof record[key] === "string") &&
    ["substitutes", "sideEffects", "uses"].every(key => Array.isArray(record[key]) && (record[key] as unknown[]).every(v => typeof v === "string"));
}

/** Cache contains only immutable shared reference facts, never store inventory or sessions. */
export async function loadReferenceJson(url: string): Promise<unknown> {
  let request = memory.get(url);
  if (!request) {
    request = (async () => {
      let cache: Cache | undefined;
      try {
        if (typeof caches !== "undefined") {
          cleanup ??= caches.keys().then(async keys => {
            await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key)));
          }).catch(() => undefined);
          await cleanup;
          cache = await caches.open(CACHE_NAME);
          const cached = await cache.match(url);
          if (cached) return await cached.json();
        }
      } catch { /* Cache unavailable: online lookup still works. */ }
      if (typeof navigator !== "undefined" && !navigator.onLine) throw new Error("Internet is needed for medicine details not yet cached.");
      const response = await fetch(url);
      if (!response.ok) throw new Error("Medicine reference unavailable. Please retry.");
      const value: unknown = await response.clone().json();
      try {
        if (cache) {
          await cache.put(url, response);
          const keys = await cache.keys();
          await Promise.all(keys.slice(0, Math.max(0, keys.length - 24)).map(key => cache?.delete(key)));
        }
      } catch { /* Quota/permission failures must not block billing. */ }
      return value;
    })().catch(error => { memory.delete(url); throw error; });
    memory.set(url, request);
    if (memory.size > 8) {
      const oldest = memory.keys().next().value;
      if (oldest) memory.delete(oldest);
    }
  }
  return request;
}

export async function loadMedicineReference(name: string): Promise<MedicineReference | null> {
  const url = (manifest.shards as Record<string, string>)[String(medicineReferenceShard(name))];
  if (!url) throw new Error("Medicine reference index unavailable.");
  const data = await loadReferenceJson(url);
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Invalid medicine reference file.");
  const records = (data as Record<string, unknown>)[medicineReferenceKey(name)];
  if (records === undefined) return null;
  if (!Array.isArray(records) || records.length !== 1 || !validateMedicineReference(records[0])) {
    throw new Error("Conflicting or incomplete medicine records require source review.");
  }
  return records[0];
}

export async function searchReferenceNames(query: string): Promise<string[]> {
  const key = medicineReferenceKey(query);
  if (key.length < 2) return [];
  const url = (nameIndex as Record<string, string>)[key[0]];
  if (!url) return [];
  const data = await loadReferenceJson(url);
  if (!Array.isArray(data) || !data.every(v => typeof v === "string")) throw new Error("Invalid medicine name index.");
  const names: string[] = [];
  for (const name of data as string[]) {
    if (medicineReferenceKey(name) === key) return [name];
    if (medicineReferenceKey(name).startsWith(key) && names.length < 20) names.push(name);
  }
  return names;
}