import { createClient } from "@supabase/supabase-js";
import { isMedicolocalPlatformTable, medicolocalNamespaceEnabled, medicolocalTable } from "./medicolocal-namespace";
import { medicolocalPlatformFrom } from "./medicolocal-platform-data";
import { supabase as serviceClient } from './medicolocal-service-client';
import { getHeadAdminCreds } from './head-admin-session';
const uploadedPublicUrls = new Map<string,string>();

// SharedBackend (new host) — holds SALEzy_* tables and SALEzy-* buckets.
// Publishable (anon) keys are safe in client code.
export const SHARED_BACKEND_URL_EXPORT = "https://tgvnfnsrmbupoginoyqm.supabase.co";
const SHARED_BACKEND_PUBLISHABLE_KEY =
  "sb_publishable_eQpdslLjaHc59tsFEUThmA_8hTZtYeF";

const originalSharedBackendClient = createClient(
  SHARED_BACKEND_URL_EXPORT,
  SHARED_BACKEND_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storage: typeof window !== "undefined" ? window.localStorage : undefined,
      // New storageKey to invalidate any stale session from the previous host.
      storageKey: "SALEzy-newhost-auth-v1",
    },
  }
);

// Do not activate before the new host schema and prefixed functions are validated.
// Existing sessions keep their storage key; namespace selection is not authentication.
export const sharedBackendClient: typeof originalSharedBackendClient = new Proxy(originalSharedBackendClient, {
  get(target, prop) {
    if (prop === 'auth') return serviceClient.auth;
    if (prop === 'functions') return serviceClient.functions;
    // Private subscriptions cannot reuse another product's host or session.
    // The dashboard refreshes through the password-verified platform bridge.
    if (prop === 'channel') return () => {
      const channel = { on: () => channel, subscribe: () => channel, unsubscribe: async () => 'ok' };
      return channel;
    };
    if (prop === 'removeChannel') return async () => 'ok';
    if (prop === 'storage') return new Proxy(target.storage, {
      get(storage, key) {
        if (key === 'from') return (bucket: string) => {
          const denied = async () => ({ data: null, error: new Error('Use the verified MEDIco Local asset service. Legacy storage is not available.') });
          return { upload: async (fileName:string,file:Blob) => {
            const credentials=getHeadAdminCreds();
            if(!credentials||!['medico-store-logos','medicolocal-website-assets','medicolocal-store-logos'].includes(bucket)||!(file instanceof Blob))return denied();
            const bytes=new Uint8Array(await file.arrayBuffer());
            let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);
            const {data,error}=await serviceClient.functions.invoke('upload-public-asset',{body:{bucket:'software-logos',fileName,contentType:file.type,dataBase64:btoa(binary),headAdminAccessCode:credentials.accessCode,headAdminPassword:credentials.password}});
            if(error||!data?.success)return {data:null,error:error??new Error('Could not save the MEDIco Local image.')};
            uploadedPublicUrls.set(`${bucket}/${fileName}`,data.publicUrl);
            return {data:{path:data.path},error:null};
          }, update: denied, remove: denied, download: denied, list: denied,
            createSignedUrl: denied, createSignedUrls: denied,
            getPublicUrl: (fileName:string) => ({data:{publicUrl:uploadedPublicUrls.get(`${bucket}/${fileName}`)??''}}) };
        };
        return Reflect.get(storage,key);
      },
    });
    if (prop === "from") return (name: string) => {
      if (!medicolocalNamespaceEnabled()) return target.from(name);
      const table = medicolocalTable(name);
      if (isMedicolocalPlatformTable(table)) return medicolocalPlatformFrom(table);
      // A Local business query must be handled by the Local adapter, never online.
      return medicolocalPlatformFrom("medicolocal_blocked_device_data");
    };
    if (prop === "rpc") return (name: string, args?: Record<string, unknown>) => {
      if (!medicolocalNamespaceEnabled()) return target.rpc(name,args);
      return Promise.resolve({data:null,error:{message:"This action must use the verified Local service or the pharmacy computer."}});
    };
    const value = Reflect.get(target, prop);
    return typeof value === "function" ? value.bind(target) : value;
  },
});
