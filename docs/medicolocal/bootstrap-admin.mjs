/** Set credentials privately in your own environment. No defaults are shipped.
 * Uses only the new medicolocal tables; does not copy existing MEDIco accounts.
 */
const env = process.env;
for (const key of ['MEDICOLOCAL_HOST_URL','MEDICOLOCAL_HOST_SERVICE_ROLE_KEY','MEDICOLOCAL_ADMIN_ACCESS_CODE','MEDICOLOCAL_ADMIN_PASSWORD','MEDICOLOCAL_SIGNUP_PASSWORD']) {
  if (!env[key]) throw new Error(`Missing ${key}`);
}
if (env.MEDICOLOCAL_ADMIN_PASSWORD.length < 12 || env.MEDICOLOCAL_SIGNUP_PASSWORD.length < 12) throw new Error('Use passwords of at least 12 characters.');
const headers = {Authorization:`Bearer ${env.MEDICOLOCAL_HOST_SERVICE_ROLE_KEY}`,apikey:env.MEDICOLOCAL_HOST_SERVICE_ROLE_KEY,'Content-Type':'application/json'};
for (const [table,payload] of [
  ['medicolocal_head_admin_settings',{access_code:env.MEDICOLOCAL_ADMIN_ACCESS_CODE,password:env.MEDICOLOCAL_ADMIN_PASSWORD,registration_fee:Number(env.MEDICOLOCAL_REGISTRATION_FEE || 0)}],
  ['medicolocal_store_signup_gate_settings',{password:env.MEDICOLOCAL_SIGNUP_PASSWORD}],
]) {
  const endpoint = new URL(`/rest/v1/${table}`,env.MEDICOLOCAL_HOST_URL);
  const existing = await fetch(`${endpoint}?select=id&limit=1`,{headers});
  if (!existing.ok) throw new Error(`Could not check ${table}.`);
  if ((await existing.json()).length) throw new Error(`${table} already has a row; no credentials overwritten.`);
  const saved=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify(payload)});
  if(!saved.ok)throw new Error(`Could not initialise ${table}.`);
  console.log(`Initialised ${table}; no credentials printed.`);
}
