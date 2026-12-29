'use strict';
// Read-only production acceptance. Never sends data or credentials.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {approvedDownload,verifyInstaller,requirePublisherApproval}=require('./build-public-site.cjs');
const origin='https://www.taxpreparertools.com';
const paths=['/admin/','/server/','/scripts/build-public-site.cjs','/supabase/','/.git/config','/cloudflare-worker.js','/wrangler.toml','/deploy.sh','/DEPLOY.md'];
async function request(route,{follow=true}={}){
 let u=new URL(route,origin);
 for(let i=0;i<5;i++){
  assert.equal(u.origin,origin,'Unexpected public-site redirect origin');
  const res=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(25000),headers:{'Cache-Control':'no-cache'}});
  if(!follow||![301,302,303,307,308].includes(res.status))return res;
  const next=res.headers.get('location');await res.body?.cancel();assert.ok(next,'Missing redirect location');
  u=new URL(next,u);
 }
 throw Error('Too many redirects: '+route);
}
const isNoindex=res=>/noindex/i.test(res.headers.get('x-robots-tag')||'');
async function main(){
 const local=JSON.parse(fs.readFileSync('converter/latest.json','utf8'));
 requirePublisherApproval(local);
 const sitemap=await request('/sitemap.xml');assert.equal(sitemap.status,200);
 const urls=[...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 const expected=[...fs.readFileSync('sitemap.xml','utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 assert.ok(expected.length>0);assert.deepEqual([...new Set(urls)].sort(),[...new Set(expected)].sort(),'Live sitemap differs from checked-out candidate');
 assert.equal(new Set(urls).size,urls.length,'Duplicate live sitemap URL');
 for(const url of urls){
  assert.equal(new URL(url).origin,origin);
  const res=await request(url);assert.equal(res.status,200,url);
  assert.match(res.headers.get('content-type')||'',/text\/html/i,url);
  assert.ok(!isNoindex(res),url+' unexpectedly noindex');
  const body=await res.text();
  assert.ok(!/<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(body),url+' noindex meta');
  const canonical=body.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i)?.[1];
  assert.equal(canonical,url,url+' canonical mismatch');
 }
 for(const slug of ['login','signup','forgot-password','dashboard']){
  for(const suffix of ['', '.html']){
   const route='/'+slug+suffix,res=await request(route);
   assert.equal(res.status,200,route);assert.ok(isNoindex(res),route+' missing noindex');
   assert.match(res.headers.get('cache-control')||'',/no-store/i,route);
   assert.match(res.headers.get('content-security-policy')||'',/frame-ancestors\s+'none'/i,route);
   await res.body?.cancel();
  }
 }
 for(const route of paths){
  const res=await request(route);
  assert.ok([403,404,410].includes(res.status),route+' unexpectedly accessible: '+res.status);
  await res.body?.cancel();
 }
 const res=await request('/converter/latest.json');assert.equal(res.status,200);
 const live=await res.json();
 for(const k of ['version','size','sha256'])assert.equal(live[k],local[k],'Updater metadata mismatch: '+k);
 assert.ok(approvedDownload(new URL(live.url)),'Updater URL not approved');
 const legacy=await request('/converter/PDF_to_QBO_Converter.exe',{follow:false});
 assert.ok([301,302,303,307,308].includes(legacy.status),'Stable installer route must redirect');
 const target=legacy.headers.get('location');await legacy.body?.cancel();assert.ok(target);
 assert.equal(new URL(target,origin).href,live.url,'Stable installer route and updater differ');
 await verifyInstaller(live.url,local);
 console.log('Production acceptance: '+urls.length+' sitemap URLs, 8 sensitive routes, '+paths.length+' excluded routes; installer mirror size and SHA-256 verified.');
}
main().catch(e=>{console.error('Production acceptance failed: '+e.message);process.exitCode=1;});
