'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const manifest=require('./public-site-files.json');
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
 const failed=run('--release',{...process.env,CONVERTER_DOWNLOAD_URL:'https://example.invalid/not-approved.exe'});
 assert.notEqual(failed.status,0);assert.equal(fs.existsSync(out),false);
 console.log('Public build isolation, sitemap routes, size limits and release gate passed.');
}finally{fs.rmSync(out,{recursive:true,force:true});}
