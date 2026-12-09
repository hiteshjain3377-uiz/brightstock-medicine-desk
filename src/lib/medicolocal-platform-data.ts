import { supabase as managedClient } from '../integrations/supabase/client';
import { getHeadAdminCreds } from './head-admin-session';
import { getStoreSessionToken } from './medicolocal-store-session';
import { isMedicolocalPlatformTable, medicolocalSelection } from './medicolocal-namespace';

type Result = { data: unknown; error: unknown; count?: number | null };
type Filter = { column: string; op: string; value: unknown };
/** PostgREST-shaped administration bridge. Credentials are rechecked server-side;
 * browser role flags are never sent or accepted as authorization.
 */
export function medicolocalPlatformFrom(table: string) {
  if (!table.startsWith('medicolocal_') || !isMedicolocalPlatformTable(table)) {
    // Reject before transport: even a rejected online request must not carry stock/bills.
    const result={data:null,error:{message:'This record is not available online in MEDIco Local. Use the pharmacy computer.'},count:null};
    const denied: unknown = new Proxy({}, {get:(_target,key)=>key==='then'
      ? (resolve:(value:Result)=>unknown,reject?:(reason:unknown)=>unknown)=>Promise.resolve(result).then(resolve,reject)
      : ()=>denied});
    return denied as ReturnType<typeof buildPlatformQuery>;
  }
  return buildPlatformQuery(table);
}
function buildPlatformQuery(table:string) {
  const state = { table, operation: 'select', selection: '*', payload: undefined as unknown,
    onConflict: undefined as string | undefined,
    filters: [] as Filter[], sort: undefined as { column: string; ascending: boolean } | undefined,
    limit: 5000, single: false, maybeSingle: false, returning: false,
    range: undefined as [number, number] | undefined };
  const builder = {
    select(selection = '*') { state.selection = medicolocalSelection(selection); state.returning = true; return builder; },
    insert(payload: unknown) { state.operation = 'insert'; state.payload = payload; return builder; },
    update(payload: unknown) { state.operation = 'update'; state.payload = payload; return builder; },
    upsert(payload: unknown,options?:{onConflict?:string}) { state.operation = 'upsert'; state.payload = payload; state.onConflict=options?.onConflict; return builder; },
    delete() { state.operation = 'delete'; return builder; },
    eq(column: string, value: unknown) { return filter(column, 'eq', value); },
    neq(column: string, value: unknown) { return filter(column, 'neq', value); },
    gt(column: string, value: unknown) { return filter(column, 'gt', value); },
    gte(column: string, value: unknown) { return filter(column, 'gte', value); },
    lt(column: string, value: unknown) { return filter(column, 'lt', value); },
    lte(column: string, value: unknown) { return filter(column, 'lte', value); },
    in(column: string, value: unknown[]) { return filter(column, 'in', value); },
    is(column: string, value: unknown) { return filter(column, 'is', value); },
    ilike(column: string, value: unknown) { return filter(column, 'ilike', value); },
    like(column: string, value: unknown) { return filter(column, 'like', value); },
    match(values: Record<string, unknown>) { for (const [c, v] of Object.entries(values)) filter(c,'eq',v); return builder; },
    order(column: string, options?: { ascending?: boolean }) { state.sort = {column,ascending:options?.ascending !== false}; return builder; },
    limit(limit: number) { state.limit = limit; return builder; },
    range(start: number, end: number) { state.range = [start,end]; return builder; },
    single() { state.single = true; return builder; },
    maybeSingle() { state.maybeSingle = true; return builder; },
    then(resolve: (result: Result) => unknown, reject?: (error: unknown) => unknown) {
      // A signed-in store admin saves its own details through the verified account action.
      const session = getStoreSessionToken();
      if (state.table === 'medicolocal_stores' && state.operation === 'update' && session && !getHeadAdminCreds()) {
        const idFilter = state.filters.find((f) => f.column === 'id' && f.op === 'eq');
        return managedClient.functions.invoke('medicolocal-update-store-details', {
          body: { payload: state.payload, store_id: idFilter?.value, storeSession: session },
        }).then(async ({ data, error }) => {
          if (!error) return data as Result;
          let message = (error as { message?: string }).message || 'Could not save store details.';
          try { const b = await (error as { context?: Response }).context?.json(); if (b?.error?.message) message = b.error.message; } catch { /* keep message */ }
          return { data: null, error: { message } };
        }).then(resolve, reject);
      }
      return managedClient.functions.invoke('medicolocal-platform-data', {
        body: {...state, credentials: getHeadAdminCreds(), storeSession: getStoreSessionToken()},
      }).then(({data,error}) => error ? {data:null,error} : data as Result).then(resolve, reject);
    },
  };
  function filter(column: string, op: string, value: unknown) { state.filters.push({column,op,value}); return builder; }
  return builder;
}
