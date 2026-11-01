import { supabase as edgeClient } from "@/integrations/supabase/client";
import { supabase } from "@/lib/supabase";
import { isDemoMode } from "@/lib/demo-supabase";

export function uploadStoreLogo(body: Record<string, unknown>) {
  const client = isDemoMode() ? supabase : edgeClient;
  return client.functions.invoke("upload-public-asset", { body });
}