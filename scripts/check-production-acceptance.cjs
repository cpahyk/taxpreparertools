'use strict';
// Read-only HTTPS audit. Never submits forms, authenticates or uploads records.
// Baseline mode records failures without treating the old production site as a PR gate.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {approvedDownload,verifyInstaller,requireInstallerApproval,adsenseVerification}=require('./build-public-site.cjs');
const origin='https://www.taxpreparertools.com';
const excluded=['/admin/','/server/','/scripts/build-public-site.cjs','/supabase/','/.git/config','/cloudflare-worker.js','/wrangler.toml','/deploy.sh','/DEPLOY.md','/scripts/installer-release-policy.json','/scripts/adsense-verification.json'];
const baseline=process.argv[2]==='--baseline';
const localPages=process.argv[2]==='--local-pages';
assert.ok(process.argv.length===2||((baseline||localPages)&&process.argv.length===3),'Unexpected audit arguments');
const endpoint=localPages?'http://127.0.0.1:8788':origin;
const report={origin,endpoint,mode:baseline?'baseline':localPages?'local-pages':'acceptance',startedAt:new Date().toISOString(),checks:[]};
const local=JSON.parse(fs.readFileSync('converter/latest.json','utf8'));
const verification=adsenseVerification(require('./adsense-verification.json').publisherId,'--release');
const expected=[...fs.readFileSync('sitemap.xml','utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
async function request(route,{follow=true}={}){
 const requested=new URL(route,origin);
 assert.equal(requested.origin,origin,'Unexpected requested origin');
 let u=new URL(requested.pathname+requested.search,endpoint);
 for(let i=0;i<5;i++){
  assert.equal(u.origin,endpoint,'Unexpected redirect origin');
  const res=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(20000),headers:{'Cache-Control':'no-cache'}});
  if(!follow||![301,302,303,307,308].includes(res.status))return res;
  const next=res.headers.get('location');await res.body?.cancel();assert.ok(next,'Missing redirect location');u=new URL(next,u);
 }
 throw Error('Too many redirects');
}
const noindex=r=>/noindex/i.test(r.headers.get('x-robots-tag')||'');
function assertPrivateCache(r){
 const cache=(r.headers.get('cache-control')||'').toLowerCase().split(',').map(s=>s.trim());
 assert.ok(cache.includes('no-store')&&cache.includes('private'),'Missing private/no-store cache policy');
 assert.ok(!cache.includes('public')&&cache.filter(s=>s.startsWith('max-age=')).join('')==='max-age=0','Conflicting or duplicate cache directives');
}
async function check(group,name,fn){
 const item={group,name,status:'passed'};
 try{await fn(item);}catch(e){item.status='failed';item.error=String(e.message).slice(0,300);}
 report.checks.push(item);console.log((item.status==='passed'?'PASS ':'FAIL ')+group+' '+name+(item.error?': '+item.error:''));
}
async function each(items,fn){
 for(let i=0;i<items.length;i+=4)await Promise.all(items.slice(i,i+4).map(fn));
}
async function main(){
 requireInstallerApproval(local);
 assert.ok(expected.length>0);
 await check('sitemap','live URL set',async item=>{
  const res=await request('/sitemap.xml');item.httpStatus=res.status;assert.equal(res.status,200);
  const urls=[...(await res.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);item.liveCount=urls.length;item.expectedCount=expected.length;
  item.missingCount=expected.filter(u=>!urls.includes(u)).length;item.extraCount=urls.filter(u=>!expected.includes(u)).length;
  assert.ok(item.missingCount===0&&item.extraCount===0&&new Set(urls).size===urls.length,'Live sitemap differs from candidate or contains duplicates');
 });
 await check('advertising','authorized seller file',async item=>{
  const res=await request('/ads.txt');item.httpStatus=res.status;assert.equal(res.status,200);
  assert.equal(await res.text(),verification.adsTxt,'Unexpected authorized ad seller');
 });
 await each(expected,url=>check('public-page',new URL(url).pathname,async item=>{
  assert.equal(new URL(url).origin,origin);const res=await request(url);item.httpStatus=res.status;
  assert.equal(res.status,200);assert.match(res.headers.get('content-type')||'',/text\/html/i);assert.ok(!noindex(res),'Unexpected noindex header');
  const html=await res.text();
  assert.doesNotMatch(html,/pagead2\.googlesyndication\.com|adsbygoogle|googleadservices\.com/i,'Unapproved advertising code');
  if(url===origin+'/'&&verification.meta)assert.ok(html.includes(verification.meta),'Missing homepage verification meta');
  else assert.doesNotMatch(html,/google-adsense-account/i,'Unexpected verification meta');
  assert.ok(!/<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html),'Unexpected noindex meta');
  const canonical=html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i)?.[1];assert.ok(canonical===url,'Canonical mismatch');
  const contentMarkers={'/tax-services':'id="filing-season-2027"','/bookkeeping':'id="tax-season-capacity"','/contact':'id="contactGuidance"','/cpa-outsourcing':'id="data-handling"','/pdf-to-qbo-converter':'id="quickbooks-import-guide"','/taxdome-alternative':'id="migration-readiness"','/deadlines':'id="filing-season-summary"','/federal-tax-estimator':'id="federal-tax-calculation-guide"','/blog/2025-bonus-depreciation':'id="bonus-law-correction"','/blog/is-social-security-taxable-2026':'id="senior-deduction-clarification"','/blog/child-tax-credit-2026':'id="actc-alternative-clarification"','/blog/obbba-section-199a-qbi-2026':'id="qbi-2026-verified-thresholds"','/blog/qbi-sstb-phase-out-2025':'id="sstb-two-stage-example"','/blog/earned-income-tax-credit-2026':'id="eitc-2026-verified-rules"','/blog/obbba-tax-changes-2025':'id="schedule-1a-taxable-income-clarification"','/blog/obbba-senior-deduction-2025':'id="senior-joint-filing-clarification"','/blog/':'id="editorial-update-note"','/privacy':'Last updated: December 30, 2026'};
  const expectedTitle={"/":"US Tax Services, CPA Tools &amp; Software | TaxPreparerTools","/irs-transcript-decoder":"IRS Transcript Codes: TC 150, 570, 846 &amp; More","/blog/irs-efile-reject-codes":"IRS E-File Reject Codes &amp; Common Fixes (2026)","/qbi-deduction-calculator":"QBI Deduction Calculator 2025–2026 | Section 199A","/amt-calculator":"2025–2026 AMT Calculator | Form 6251"}[new URL(url).pathname];
  if(expectedTitle)assert.ok(html.includes('<title>'+expectedTitle+'</title>'),'Approved search title missing');
  // Verify discovery links in the served HTML, not just canonical metadata.
  // A correct canonical on the destination cannot compensate for an old homepage.
  const discoveryLinks={
   '/':['depreciation','state-tax-rates','blog/2025-bonus-depreciation','blog/obbba-section-199a-qbi-2026','privacy'],
   '/tools':['depreciation','state-tax-rates','privacy'],
   '/sitemap':['depreciation','state-tax-rates','blog/2025-bonus-depreciation','blog/obbba-section-199a-qbi-2026','privacy']
  }[new URL(url).pathname];
  if(discoveryLinks){
   const links=[...html.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["']/gi)].map(m=>new URL(m[1],url));
   for(const slug of discoveryLinks){
    assert.ok(links.some(link=>link.origin===origin&&link.pathname==='/'+slug),'Missing clean discovery link: /'+slug);
    assert.ok(!links.some(link=>link.origin===origin&&link.pathname==='/'+slug+'.html'),'Legacy discovery link still served: /'+slug+'.html');
   }
  }
  const marker=contentMarkers[new URL(url).pathname];
  if(marker)assert.ok(html.includes(marker),'Reviewed service content is missing');
  if(url===origin+'/'){
   item.candidateHomepage=html.includes('id="home-title"')&&html.includes('30 Available Tax Tools');
   assert.ok(item.candidateHomepage,'Live homepage is not the reviewed redesign');
  }
 }));
 // Historical indexed aliases must remain reachable and converge on their intended canonical.
 await each(['state-tax-rates','depreciation','blog/2025-bonus-depreciation','blog/obbba-section-199a-qbi-2026','privacy'],slug=>check('canonical-alias','/'+slug+'.html',async item=>{
  const res=await request('/'+slug+'.html');item.httpStatus=res.status;
  assert.equal(res.status,200);
  const html=await res.text();
  const canonical=html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i)?.[1];
  assert.equal(canonical,origin+'/'+slug,'Canonical target missing or incorrect');
  assert.equal(new URL(res.url).pathname,'/'+slug,'Legacy route does not converge to the clean URL');
 }));
 await each(['login','signup','forgot-password','dashboard'].flatMap(s=>['/'+s,'/'+s+'.html']),route=>check('sensitive-header',route,async item=>{
  const res=await request(route);item.httpStatus=res.status;
  try{assert.equal(res.status,200);assert.ok(noindex(res),'Missing noindex');assertPrivateCache(res);assert.match(res.headers.get('content-security-policy')||'',/frame-ancestors\s+'none'/i,'Missing frame restriction');}
  finally{await res.body?.cancel();}
 }));
 await each(['ai-assistant','pdf-insight'].flatMap(s=>['/'+s,'/'+s+'.html']),route=>check('document-header',route,async item=>{
  const res=await request(route);item.httpStatus=res.status;
  try{assert.equal(res.status,200);assertPrivateCache(res);assert.equal(res.headers.get('referrer-policy'),'no-referrer');assert.match(res.headers.get('content-security-policy')||'',/frame-ancestors\s+'none'/i);}
  finally{await res.body?.cancel();}
 }));
 await each(['/embed/eitc','/embed/mileage'],route=>check('embeds',route,async item=>{
  const res=await request(route);item.httpStatus=res.status;
  try{assert.equal(res.status,200);assert.ok(!res.headers.get('x-frame-options'),'Embed unexpectedly blocked');assert.doesNotMatch(res.headers.get('content-security-policy')||'',/frame-ancestors\s+'none'/i);}
  finally{await res.body?.cancel();}
 }));
 await each([['/professional-light.css','300'],['/assets/js/tax-planning-math.js','86400']],([route,age])=>check('asset-cache',route,async item=>{
  const res=await request(route);item.httpStatus=res.status;
  try{assert.equal(res.status,200);const cache=(res.headers.get('cache-control')||'').split(',').map(s=>s.trim());assert.equal(cache.filter(s=>s.startsWith('max-age=')).join(''),'max-age='+age,'Conflicting asset cache directives');}
  finally{await res.body?.cancel();}
 }));
 await each(excluded,route=>check('excluded-path',route,async item=>{
  const res=await request(route);item.httpStatus=res.status;await res.body?.cancel();
  assert.ok([403,404,410].includes(res.status),'Unexpected HTTP status '+res.status);
 }));
 let live;
 await check('installer','updater metadata',async item=>{
  const res=await request('/converter/latest.json');item.httpStatus=res.status;assert.equal(res.status,200);
  live=await res.json();for(const k of ['version','size','sha256'])assert.ok(live[k]===local[k],'Updater mismatch: '+k);
  assert.ok(approvedDownload(new URL(live.url)),'Updater download URL is not approved');
 });
 await check('installer','legacy redirect',async item=>{
  const res=await request('/converter/PDF_to_QBO_Converter.exe',{follow:false});item.httpStatus=res.status;const location=res.headers.get('location');await res.body?.cancel();
  assert.ok([301,302,303,307,308].includes(res.status),'Stable route is not a redirect');
  assert.ok(location&&live?.url&&new URL(location,origin).href===live.url,'Redirect does not match live updater');
 });
 let candidateVerified=false;
 await check('installer','candidate external mirror bytes',async()=>{await verifyInstaller(local.url,local);candidateVerified=true;});
 await check('installer','live external mirror bytes',async()=>{assert.ok(live?.url&&approvedDownload(new URL(live.url)),'No approved live mirror');if(live.url===local.url)assert.ok(candidateVerified,'Candidate mirror verification failed');else await verifyInstaller(live.url,local);});
 report.completedAt=new Date().toISOString();
 const counts={};
 for(const c of report.checks){counts[c.group]??={passed:0,failed:0};counts[c.group][c.status]++;}
 report.summary=counts;report.passed=report.checks.every(c=>c.status==='passed');
 if(process.env.PRODUCTION_AUDIT_OUTPUT)fs.writeFileSync(process.env.PRODUCTION_AUDIT_OUTPUT,JSON.stringify(report,null,2)+'\n');
 console.log('Production audit summary '+JSON.stringify(counts));
 if(!report.passed&&!baseline)process.exitCode=1;
 if(!report.passed&&baseline)console.log('Baseline contains failures; this is not production approval.');
}
main().catch(e=>{console.error('Production audit could not complete: '+e.message);process.exitCode=1;});
