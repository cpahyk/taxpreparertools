#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const output=path.join(root,'public-dist');
const manifest=require('./public-site-files.json');
const MAX_ASSET=25*1024*1024;
const legacy='/converter/PDF_to_QBO_Converter.exe';
const metadataPath='converter/latest.json';
const publisherPolicy=require('./installer-release-policy.json');
const adsenseConfig=require('./adsense-verification.json');
// Verification metadata only. No advertising scripts, pixels, or consent code.
function adsenseVerification(publisherId,mode){
 if(!['--preview','--release'].includes(mode))throw Error('Invalid verification build mode');
 if(publisherId!==null&&(typeof publisherId!=='string'||!/^pub-[0-9]{16}$/.test(publisherId)||publisherId==='pub-0000000000000000'))throw Error('AdSense publisher ID must be an owner-confirmed pub- ID');
 if(publisherId===null||mode==='--preview')return {meta:null,adsTxt:'# No third-party ad sellers.\n'};
 return {meta:'<meta name="google-adsense-account" content="ca-'+publisherId+'">',adsTxt:'google.com, '+publisherId+', DIRECT, f08c47fec0942fa0\n'};
}
const approvedDownload=u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&(
 (u.hostname==='github.com'&&/^\/cpahyk\/taxpreparertools\/releases\/download\/[A-Za-z0-9._-]+\/PDF_to_QBO_Converter\.exe$/.test(u.pathname))||
 (u.hostname==='downloads.taxpreparertools.com'&&/^\/converter\/[A-Za-z0-9._-]+\/PDF_to_QBO_Converter\.exe$/.test(u.pathname)));
function requireInstallerApproval(meta,policy=publisherPolicy){
 if(!policy||!['unsigned','signed'].includes(policy.mode)||
    typeof policy.approvedVersion!=='string'||!policy.approvedVersion||
    !Number.isSafeInteger(policy.approvedSize)||policy.approvedSize<=0||
    typeof policy.approvedSha256!=='string'||!/^[a-f0-9]{64}$/.test(policy.approvedSha256)){
  throw Error('Exact installer release approval is missing.');
 }
 if(policy.approvedVersion!==meta.version||policy.approvedSize!==meta.size||policy.approvedSha256!==meta.sha256)throw Error('Installer approval does not match release metadata.');
 if(policy.mode==='signed'){
  if(typeof policy.expectedSignerSubject!=='string'||!policy.expectedSignerSubject.trim()||
     typeof policy.expectedSignerThumbprint!=='string'||!/^[a-fA-F0-9]{40}$/.test(policy.expectedSignerThumbprint))throw Error('Signed installer publisher approval is missing.');
 }else if(policy.expectedSignerSubject!==null||policy.expectedSignerThumbprint!==null){
  throw Error('Unsigned policy must not claim a signer.');
 }
 return true;
}
function safeSource(rel){
 if(typeof rel!=='string'||rel.includes('\\')||rel.split('/').some(p=>!p||p==='.'||p==='..')||path.isAbsolute(rel))throw Error('Invalid public manifest path');
 if(!/^(?:[a-z0-9-]+\.html|(?:blog|tools|embed)\/[a-z0-9-]+\.html|assets\/(?:js\/)?[a-z0-9-]+\.(?:js|png|svg)|\.nojekyll|\.well-known\/microsoft-identity-association\.json|218cc93d80664dadab37fb57bed01ef0\.txt|CNAME|_headers|_redirects|acronyms\.json|ads\.txt|browserconfig\.xml|favicon\.ico|llms\.txt|professional-light\.css|robots\.txt|site\.webmanifest|sitemap\.xml|converter\/latest\.json)$/.test(rel))throw Error('Disallowed public manifest path: '+rel);
 let current=root;
 for(const part of rel.split('/')){
  current=path.join(current,part);
  if(fs.lstatSync(current).isSymbolicLink())throw Error('Symlink in public asset path: '+rel);
 }
 const stat=fs.statSync(current);
 if(!stat.isFile()||stat.size>MAX_ASSET)throw Error('Invalid or oversized public asset: '+rel);
 return current;
}
async function verifyInstaller(raw,meta){
 const url=new URL(raw);
 if(!approvedDownload(url))throw Error('Installer URL must be an approved HTTPS release or downloads host.');
 if(!Number.isSafeInteger(meta.size)||meta.size<=0||meta.size>200*1024*1024||!/^[a-f0-9]{64}$/.test(meta.sha256))throw Error('Invalid installer metadata.');
 const signal=AbortSignal.timeout(180000);
 let response;
 // Retry only transient transport/HTTP failures, restarting from the approved
 // stable URL so a fresh release redirect is obtained. Never retry integrity
 // or redirect-policy violations. All attempts share the original time budget.
 const transient=new Set([408,429,500,502,503,504]);
 for(let attempt=1;attempt<=3;attempt++){
  let current=url;
  let retry=false;
  for(let hop=0;hop<5;hop++){
   try{
    response=await fetch(current,{redirect:'manual',signal,headers:{Accept:'application/octet-stream'}});
   }catch(err){
    if(signal.aborted||!(err instanceof TypeError)||attempt===3)throw Error('Installer mirror network request failed');
    retry=true;break;
   }
   if(![301,302,303,307,308].includes(response.status)){
    if(response.ok&&response.body)break;
    const status=response.status;
    await response.body?.cancel();
    if(transient.has(status)&&attempt<3){retry=true;break;}
    throw Error('Installer mirror not downloadable (HTTP '+status+')');
   }
   const location=response.headers.get('location');
   await response.body?.cancel();
   if(!location)throw Error('Missing installer redirect');
   current=new URL(location,current);
   if(current.protocol!=='https:'||current.username||current.password||current.port||current.hash||
      !['release-assets.githubusercontent.com','objects.githubusercontent.com','github.com','downloads.taxpreparertools.com'].includes(current.hostname))throw Error('Unapproved installer redirect');
   if(hop===4)throw Error('Too many installer redirects');
  }
  if(!retry)break;
  console.warn('Temporary installer download failure; retry '+(attempt+1)+' of 3.');
  await new Promise(resolve=>setTimeout(resolve,1000*attempt));
  if(signal.aborted)throw Error('Installer mirror download timed out');
 }
 if(!response?.ok||!response.body)throw Error('Installer mirror not downloadable');
 let bytes=0;
 const digest=crypto.createHash('sha256');
 for await(const chunk of response.body){
  bytes+=chunk.length;
  if(bytes>meta.size)throw Error('Installer size mismatch');
  digest.update(chunk);
 }
 if(bytes!==meta.size||digest.digest('hex')!==meta.sha256)throw Error('Installer integrity mismatch');
 return url.href;
}
async function main(){
 const mode=process.argv[2];
 if(!['--preview','--release'].includes(mode)||process.argv.length!==3)throw Error('Choose --preview or --release.');
 if(fs.existsSync(output)){
  if(fs.lstatSync(output).isSymbolicLink()||!fs.statSync(output).isDirectory())throw Error('Unsafe output path');
  fs.rmSync(output,{recursive:true});
 }
 const verification=adsenseVerification(adsenseConfig.publisherId,mode);
 const unique=new Set(manifest);
 if(unique.size!==manifest.length)throw Error('Duplicate manifest path');
 for(const p of ['index.html','_headers','_redirects','sitemap.xml',metadataPath,'pdf-to-qbo-converter.html'])if(!unique.has(p))throw Error('Missing required asset: '+p);
 const sources=manifest.map(rel=>[rel,safeSource(rel)]);
 // Read-only, no download hosting or billing changes. Failed verification leaves no build.
 const meta=JSON.parse(fs.readFileSync(path.join(root,metadataPath),'utf8'));
 if(mode==='--release')requireInstallerApproval(meta);
 const external=mode==='--release'?await verifyInstaller(process.env.CONVERTER_DOWNLOAD_URL??meta.url,meta):null;
 fs.mkdirSync(output);
 try{
  for(const [rel,src] of sources){
   const dest=path.join(output,rel);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(src,dest);
  }
  const home=path.join(output,'index.html');
  const homeHtml=fs.readFileSync(home,'utf8');
  if(homeHtml.includes('google-adsense-account'))throw Error('AdSense verification must be generated only by the public build');
  if(verification.meta){
   if(!homeHtml.includes('</head>'))throw Error('Missing homepage head');
   fs.writeFileSync(home,homeHtml.replace('</head>',()=>verification.meta+'\n</head>'));
  }
  fs.writeFileSync(path.join(output,'ads.txt'),verification.adsTxt);
  const page=path.join(output,'pdf-to-qbo-converter.html');
  const html=fs.readFileSync(page,'utf8');
  const link=/<a class="btn btn-ghost" href="https:\/\/www\.taxpreparertools\.com\/converter\/PDF_to_QBO_Converter\.exe" download>Download →<\/a>/;
  if(!link.test(html))throw Error('Converter download anchor missing');
  if(external){
   // Preserve the original stable download route for existing links and updater clients.
   fs.appendFileSync(path.join(output,'_redirects'),'\n'+legacy+' '+external+' 302\n');
   fs.writeFileSync(path.join(output,metadataPath),JSON.stringify({...meta,url:external},null,2)+'\n');
  }else{
   fs.writeFileSync(page,html.replace(link,'<span class="btn btn-ghost" aria-disabled="true">Download unavailable in preview</span>').replace('<a href="/converter/latest.json">Release metadata and SHA-256 checksum</a>','Release metadata available in verified production builds'));
   fs.rmSync(path.join(output,metadataPath));
   fs.writeFileSync(path.join(output,'_headers'),fs.readFileSync(path.join(output,'_headers'),'utf8')+'\n/*\n  X-Robots-Tag: noindex, nofollow\n');
   fs.writeFileSync(path.join(output,'robots.txt'),'User-agent: *\nDisallow: /\n');
  }
  console.log('Public '+mode.slice(2)+' package: '+(manifest.length-(external?0:1))+' allowlisted files; no installer binary or backend source.');
 }catch(err){fs.rmSync(output,{recursive:true,force:true});throw err;}
}
module.exports={verifyInstaller,approvedDownload,requireInstallerApproval,adsenseVerification};
if(require.main===module)main().catch(err=>{console.error('Public build failed: '+(err instanceof TypeError?'invalid configuration or network failure':err.message));process.exitCode=1;});
