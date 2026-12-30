'use strict';
// Full candidate production package test; read-only HTTPS download, no deployment.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const manifest=require('./public-site-files.json');
const {approvedDownload,requireInstallerApproval,adsenseVerification}=require('./build-public-site.cjs');
const out='public-dist';
const keep=process.argv[2]==='--keep';
assert.ok(process.argv.length===2||(keep&&process.argv.length===3),'Unexpected package test arguments');
let verified=false;
const meta=JSON.parse(fs.readFileSync('converter/latest.json','utf8'));
const read=rel=>fs.readFileSync(path.join(out,rel),'utf8');
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name).replaceAll('\\','/')]);
try{
 requireInstallerApproval(meta);assert.ok(approvedDownload(new URL(meta.url)));
 const env={...process.env};delete env.CONVERTER_DOWNLOAD_URL;
 const result=spawnSync(process.execPath,['scripts/build-public-site.cjs','--release'],{encoding:'utf8',env,timeout:240000});
 assert.equal(result.status,0,result.error?.message||result.stderr);
 console.log(result.stdout.trim());
 const actual=walk(out).map(p=>p.slice(out.length+1)).sort();
 assert.deepEqual(actual,[...manifest].sort());
 for(const p of actual)assert.ok(fs.statSync(path.join(out,p)).size<=25*1024*1024,p);
 for(const p of ['admin','server','scripts','supabase','.git','cloudflare-worker.js','wrangler.toml','DEPLOY.md','converter/PDF_to_QBO_Converter.exe'])assert.equal(fs.existsSync(path.join(out,p)),false,p);
 assert.deepEqual(JSON.parse(read('converter/latest.json')),meta);
 const verification=adsenseVerification(require('./adsense-verification.json').publisherId,'--release');
 assert.equal(read('ads.txt'),verification.adsTxt);
 for(const file of actual.filter(p=>p.endsWith('.html')||p.endsWith('.js'))){
  const source=read(file);
  assert.doesNotMatch(source,/pagead2\.googlesyndication\.com|adsbygoogle|googleadservices\.com/i,file+' ad execution is not approved');
  if(file==='index.html'&&verification.meta)assert.ok(source.includes(verification.meta),'Missing homepage verification meta');
  else assert.doesNotMatch(source,/google-adsense-account/i,file+' unexpected verification metadata');
 }
 const redirects=read('_redirects').split(/\r?\n/).filter(l=>l.startsWith('/converter/PDF_to_QBO_Converter.exe '));
 assert.deepEqual(redirects,['/converter/PDF_to_QBO_Converter.exe '+meta.url+' 302']);
 assert.match(read('pdf-to-qbo-converter.html'),/Not digitally signed/i);
 assert.match(read('pdf-to-qbo-converter.html'),/href="https:\/\/www\.taxpreparertools\.com\/converter\/PDF_to_QBO_Converter\.exe" download/);
 assert.doesNotMatch(read('pdf-to-qbo-converter.html'),/Download unavailable in preview/);
 assert.doesNotMatch(read('robots.txt'),/^Disallow:\s*\/\s*$/m);
 assert.doesNotMatch(read('_headers'),/^\/\*\s*\n\s*X-Robots-Tag:\s*noindex/im);
 const urls=[...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 assert.ok(urls.length);assert.equal(new Set(urls).size,urls.length);
 const failures=[];
 for(const u of urls){
  const parsed=new URL(u);assert.equal(parsed.origin,'https://www.taxpreparertools.com');
  const route=parsed.pathname.slice(1);
  const rel=route===''?'index.html':route.endsWith('/')?route+'index.html':route+'.html';
  const html=read(rel);
  const canonical=html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i)?.[1];
  if(canonical!==u)failures.push(rel+': canonical '+canonical+' != '+u);
  if(/<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html))failures.push(rel+': noindex');
 }
 assert.deepEqual(failures,[],'Release sitemap metadata mismatches');
 const headers=read('_headers').split(/\r?\n/);
 for(const slug of ['login','signup','dashboard','forgot-password']){
  for(const suffix of ['', '.html']){
   const i=headers.indexOf('/'+slug+suffix);assert.ok(i>=0,slug+suffix);
   const block=headers.slice(i+1).filter((_,j)=>j<headers.slice(i+1).findIndex(l=>!l.trim()||l.startsWith('/'))||headers.slice(i+1).findIndex(l=>!l.trim()||l.startsWith('/'))===-1).join('\n');
   assert.match(block,/Cache-Control:.*no-store/i);assert.match(block,/X-Robots-Tag:.*noindex/i);assert.match(block,/frame-ancestors 'none'/i);
  }
 }
 console.log('Release package verified: '+actual.length+' allowlisted files, '+urls.length+' exact canonical sitemap URLs, 8 sensitive header paths, approved installer redirect and full external size/SHA-256 verification.');
 verified=true;
}finally{if(!keep||!verified)fs.rmSync(out,{recursive:true,force:true});}
