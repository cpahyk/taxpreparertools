'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const manifest=require('./public-site-files.json');
const {requireInstallerApproval,approvedDownload,adsenseVerification}=require('./build-public-site.cjs');
const out='public-dist';
const run=(mode,env=process.env)=>spawnSync(process.execPath,['scripts/build-public-site.cjs',mode],{encoding:'utf8',env});
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name).replaceAll('\\','/')]);}
try{
 const downloadTests=spawnSync(process.execPath,['--test','scripts/check-installer-download.cjs','scripts/check-compensation-calculator.cjs'],{encoding:'utf8',timeout:30000});
 assert.equal(downloadTests.status,0,downloadTests.error?.message||downloadTests.stdout+'\n'+downloadTests.stderr);
 console.log(downloadTests.stdout.trim());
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
 // Synthetic verification fixture is never written into a release or deployed.
 const fixturePub='pub-1234567890123456';
 assert.equal(adsenseVerification(null,'--release').meta,null);
 assert.equal(adsenseVerification(fixturePub,'--preview').meta,null);
 assert.equal(adsenseVerification(fixturePub,'--release').meta,'<meta name="google-adsense-account" content="ca-'+fixturePub+'">');
 assert.equal(adsenseVerification(fixturePub,'--release').adsTxt,'google.com, '+fixturePub+', DIRECT, f08c47fec0942fa0\n');
 for(const invalid of ['pub-0000000000000000','pub-123','ca-pub-1234567890123456','pub-1234567890123456\nextra',42])assert.throws(()=>adsenseVerification(invalid,'--release'),/publisher ID/);
 assert.equal(fs.readFileSync(path.join(out,'ads.txt'),'utf8'),adsenseVerification(null,'--preview').adsTxt);
 assert.doesNotMatch(fs.readFileSync(path.join(out,'index.html'),'utf8'),/google-adsense-account/);
 // Synthetic fixtures exercise exact, explicit approval without authorizing other binaries.
 const fixture={version:'fixture',size:12345,sha256:'a'.repeat(64)};
 const sample={mode:'unsigned',expectedSignerSubject:null,expectedSignerThumbprint:null,approvedVersion:fixture.version,approvedSize:fixture.size,approvedSha256:fixture.sha256};
 assert.throws(()=>requireInstallerApproval(fixture,{}),/approval is missing/);
 assert.throws(()=>requireInstallerApproval(fixture,{...sample,mode:'invalid'}),/approval is missing/);
 assert.throws(()=>requireInstallerApproval(fixture,{...sample,expectedSignerThumbprint:'A'.repeat(40)}),/must not claim a signer/);
 assert.throws(()=>requireInstallerApproval(fixture,{...sample,approvedVersion:'other'}),/does not match/);
 assert.throws(()=>requireInstallerApproval(fixture,{...sample,approvedSize:12346}),/does not match/);
 assert.throws(()=>requireInstallerApproval(fixture,{...sample,approvedSha256:'b'.repeat(64)}),/does not match/);
 assert.throws(()=>requireInstallerApproval(fixture,{...sample,mode:'signed'}),/publisher approval is missing/);
 assert.equal(requireInstallerApproval(fixture,{...sample,mode:'signed',expectedSignerSubject:'CN=Test fixture only',expectedSignerThumbprint:'A'.repeat(40)}),true);
 assert.equal(requireInstallerApproval(fixture,sample),true);
 assert.equal(approvedDownload(new URL('https://example.invalid/not-approved.exe')),false);
 assert.equal(approvedDownload(new URL('https://github.com/cpahyk/taxpreparertools/releases/download/v4.0.0/PDF_to_QBO_Converter.exe')),true);
 const actualMeta=JSON.parse(fs.readFileSync('converter/latest.json','utf8'));
 assert.equal(requireInstallerApproval(actualMeta),true);
 assert.match(fs.readFileSync(path.join(out,'pdf-to-qbo-converter.html'),'utf8'),/not digitally signed/i);
 const failed=run('--release',{...process.env,CONVERTER_DOWNLOAD_URL:'https://example.invalid/not-approved.exe'});
 assert.notEqual(failed.status,0);assert.equal(fs.existsSync(out),false);
 console.log('Public build isolation, sitemap routes, size limits and release gate passed.');
}finally{fs.rmSync(out,{recursive:true,force:true});}
