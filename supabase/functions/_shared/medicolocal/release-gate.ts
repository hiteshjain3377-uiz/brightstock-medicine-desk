import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
/** Prevent accidental activation of staged services before destination and flow acceptance.
 * Set only after all release gates in docs/medicolocal/README.md pass.
 */
export function stagedReleaseResponse(req: Request): Response | null {
  if (req.method === 'OPTIONS') return new Response('ok',{headers:corsHeaders});
  if (Deno.env.get('MEDICOLOCAL_RELEASE_VALIDATED') !== 'true') {
    return new Response(JSON.stringify({error:'MEDIco Local migration services are staged and not yet activated.'}),
      {status:503,headers:{...corsHeaders,'Content-Type':'application/json'}});
  }
  return null;
}
