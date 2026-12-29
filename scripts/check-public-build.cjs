'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const manifest=require('./public-site-files.json');
const {requirePublisherApproval,approvedDownload}=require('./build-public-site.cjs');
const out='public-dist';
const run=(mode,env=process.env)=>spawnSync(process.execPath,['scripts/build-public-site.cjs',mode],{encoding:'utf8',env});
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name).replaceAll('\\','/')]);}
try{
 const build=run('--preview');assert.equal(build.status,0,build.stderr);
 const actual=walk(out).map(p=>p.slice(out.length+1)).sort();
 assert.deepEqual(actual,manifest.filter(p=>p!=='converter/latest.json').sort());
 for(const p of actual)assert.ok(fs.statSync(path.join(out,p)).size<=25*1024*1024);
 for(const p of ['admin','server','scripts','supabase','.git','cloudflare-worker.js','wrangler.toml','deploy.sh','converter/PDF_to_QBO_Converter.exe','converter/latest.json'])assert.equal(fs.existsSync(path.join(out,p)),false,p);
 assert.match(fs.readFileSync(path.join(out,'pdf-to-qbo-converter.html'),'utf8'),/Download unavailable in preview/);
 assert.match(fs.readFileSync(path.join(out,'robots.txt'),'utf8'),/Disallow: \//);
 for(const m of fs.readFileSync('sitemap.xml','utf8').matchAll(/<loc>(https:\/\/www\.taxpreparertools\.com\/[^<]*)<\/loc>/g)){
  const rel=new URL(m[1]).pathname.replace(/^\/|\/$/g,'');
  assert.ok([rel||'index.html',rel+'.html',rel+'/index.html'].some(p=>actual.includes(p)),'Missing public sitemap route: '+rel);
 }
 // Synthetic policy checks; never approve the current real installer here.
 const fixture={version:'fixture',sha256:'a'.repeat(64)};
 const sample={expectedSignerSubject:'CN=Test fixture only',expectedSignerThumbprint:'A'.repeat(40),approvedVersion:fixture.version,approvedSha256:fixture.sha256};
 assert.throws(()=>requirePublisherApproval(fixture,{}),/publisher approval is missing/);
 assert.throws(()=>requirePublisherApproval(fixture,{...sample,expectedSignerThumbprint:'invalid'}),/publisher approval is missing/);
 assert.throws(()=>requirePublisherApproval(fixture,{...sample,approvedVersion:'other'}),/does not match/);
 assert.throws(()=>requirePublisherApproval(fixture,{...sample,approvedSha256:'b'.repeat(64)}),/does not match/);
 assert.equal(requirePublisherApproval(fixture,sample),true);
 assert.equal(approvedDownload(new URL('https://example.invalid/not-approved.exe')),false);
 assert.equal(approvedDownload(new URL('https://github.com/cpahyk/taxpreparertools/releases/download/v4.0.0/PDF_to_QBO_Converter.exe')),true);
 const actualPolicy=require('./installer-release-policy.json');
 if(!actualPolicy.expectedSignerThumbprint){
  const blocked=run('--release',{...process.env,CONVERTER_DOWNLOAD_URL:'https://github.com/cpahyk/taxpreparertools/releases/download/v4.0.0/PDF_to_QBO_Converter.exe'});
  assert.notEqual(blocked.status,0);assert.match(blocked.stderr,/publisher approval is missing/);assert.equal(fs.existsSync(out),false);
 }
 const failed=run('--release',{...process.env,CONVERTER_DOWNLOAD_URL:'https://example.invalid/not-approved.exe'});
 assert.notEqual(failed.status,0);assert.equal(fs.existsSync(out),false);
 console.log('Public build isolation, sitemap routes, size limits and release gate passed.');
}finally{fs.rmSync(out,{recursive:true,force:true});}
