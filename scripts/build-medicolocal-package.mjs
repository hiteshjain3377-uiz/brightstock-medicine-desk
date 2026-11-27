/** Deterministic prefixed service source generation; does not deploy services or touch the database. */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
const active=['verify-head-admin-login','head-admin-password-reset','update-head-admin-password','get-head-admin-access-code',
  'create-head-admin-store','send-store-otp','verify-store-otp','request-store-password-reset','confirm-store-password-reset',
  'recover-access-codes','manage-store-signup-gate','send-notification-email','medico-store-emails','razorpay-create-order',
  'razorpay-verify-payment','pending-store-checkout','finalize-store-payment','create-store-payment-link',
  'manage-banners','verify-local-license','upload-public-asset','manage-store-sessions'];
const prefix=name=>'medicolocal-'+name.replace(/^medico-/,'');
const report=[];
for(const original of active) {
  const dest=path.join('supabase/functions',prefix(original));fs.mkdirSync(dest,{recursive:true});
  const source=path.join('supabase/functions',original,'index.ts');
  let code=fs.readFileSync(source,'utf8').replace(/\bmedico_/g,'medicolocal_').replace(/medico-store-logos/g,'medicolocal-store-logos').replace(/medico-software-logos/g,'medicolocal-website-assets');
  code=code.replace(/\.\.\/_shared\/host-client\.ts/g,'../_shared/medicolocal/host-client.ts');
  for(const name of active)code=code.replaceAll(`functions/v1/${name}`,`functions/v1/${prefix(name)}`);
  // TypeScript transpilation removes legacy non-null assertions without altering runtime logic.
  code=ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,removeComments:false}}).outputText;
  fs.writeFileSync(path.join(dest,'index.ts'),'// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.\n'+code);
  const config=path.join('supabase/functions',original,'deno.json');
  if(fs.existsSync(config))fs.copyFileSync(config,path.join(dest,'deno.json'));
  else fs.writeFileSync(path.join(dest,'deno.json'),JSON.stringify({compilerOptions:{jsx:'react-jsx',jsxImportSource:'npm:react@18.3.1'}},null,2)+'\n');
  report.push({original,prefixed:prefix(original),source});
}
fs.writeFileSync('docs/medicolocal/service-map.json',JSON.stringify(report,null,2)+'\n');
console.log(`Prepared ${report.length} prefixed service sources (not deployed).`);
