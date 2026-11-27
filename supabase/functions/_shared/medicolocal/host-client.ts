import { createClient } from 'npm:@supabase/supabase-js@2';
// Shared host is required. Never fall back to unrelated Cloud database tables.
export function getHostUrl(): string {
  const value = Deno.env.get('MEDICOLOCAL_HOST_URL') || Deno.env.get('NEW_HOST_SUPABASE_URL') || Deno.env.get('HOST_SUPABASE_URL');
  if (!value) throw new Error('MEDIco Local platform host is not configured');
  return value;
}
export function getHostServiceRoleKey(): string {
  const value = Deno.env.get('MEDICOLOCAL_HOST_SERVICE_ROLE_KEY') || Deno.env.get('NEW_HOST_SERVICE_ROLE_KEY') || Deno.env.get('HOST_SERVICE_ROLE_KEY');
  if (!value) throw new Error('MEDIco Local platform authorization is not configured');
  return value;
}
export function createHostClient() {
  return createClient(getHostUrl(),getHostServiceRoleKey(),{auth:{persistSession:false}});
}
