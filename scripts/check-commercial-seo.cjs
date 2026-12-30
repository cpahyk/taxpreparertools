#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const origin = 'https://www.taxpreparertools.com';
const slugs = ['tax-services','bookkeeping','cpa-outsourcing','cpa-portal','white-label','taxdome-alternative','cpa-portal-pricing'];
const pages = ['index.html','about.html','contact.html','sitemap.html',...slugs.map(s=>s+'.html')];
const urls = [...fs.readFileSync('sitemap.xml','utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
assert.ok(urls.length > 0);
assert.equal(new Set(urls).size,urls.length,'Duplicate sitemap URL');
const robots = fs.readFileSync('robots.txt','utf8');
assert.ok(robots.includes('Sitemap: '+origin+'/sitemap.xml'));
assert.deepEqual([...robots.matchAll(/^User-agent:\s*(.+)$/gmi)].map(m=>m[1].trim()),['*'],'Named crawler groups must not override shared restrictions');
const privateRoutes = ['login','signup','dashboard','forgot-password'];
for (const s of privateRoutes) {
  assert.match(robots,new RegExp('^Disallow: /'+s+'$','m'));
  for (const route of ['/'+s,'/'+s+'.html']) {
    const block=fs.readFileSync('_headers','utf8').split(/\n\s*\n/).find(b=>b.trim().startsWith(route+'\n'));
    assert.ok(block?.includes('X-Robots-Tag: noindex, nofollow'),route+' missing noindex header');
    assert.ok(block?.includes('Cache-Control: private, no-store'),route+' missing private cache header');
  }
}
for (const raw of urls) {
  const u=new URL(raw);
  assert.equal(u.origin,origin,'Unexpected sitemap origin '+raw);
  assert.equal(u.search+u.hash,'','Sitemap URL must not include query or fragment');
  assert.ok(!privateRoutes.some(s=>u.pathname==='/'+s||u.pathname==='/'+s+'.html')&&!u.pathname.startsWith('/admin/'),'Private route listed in sitemap');
  const file=u.pathname==='/'?'index.html':u.pathname.endsWith('/')?u.pathname.slice(1)+'index.html':u.pathname.slice(1)+'.html';
  assert.ok(fs.existsSync(file),'Sitemap file missing: '+file);
}
for(const file of pages){
  const html=fs.readFileSync(file,'utf8');
  const expected=origin+(file==='index.html'?'/':'/'+file.replace(/\.html$/,''));
  assert.equal(html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i)?.[1],expected,file+' canonical mismatch');
  assert.ok(urls.includes(expected),file+' missing in sitemap');
  assert.ok(!/<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html),file+' unexpectedly noindex');
  const markup=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
  assert.equal((markup.match(/<h1\b/gi)||[]).length,1,file+' expected one H1');
  assert.ok(!new RegExp('href="(?:'+slugs.join('|')+')\\.html(?=[?#"])').test(markup),file+' noncanonical commercial link');
  for(const m of markup.matchAll(/href="\/(tax-services|bookkeeping|cpa-outsourcing|cpa-portal|white-label|taxdome-alternative|cpa-portal-pricing)(?=[?#"])/g))
    assert.ok(fs.existsSync(m[1]+'.html'),file+' unresolved commercial link');
}
for (const file of ['index.html','sitemap.html']) {
  const html=fs.readFileSync(file,'utf8');
  for(const slug of slugs) assert.ok(html.includes('href="/'+slug+'"'),file+' missing link to '+slug);
}
const contact=fs.readFileSync('contact.html','utf8');
for(const file of ['index.html',...slugs.map(s=>s+'.html')]){
 const html=fs.readFileSync(file,'utf8');
 for(const m of html.matchAll(/href="contact\.html\?topic=([^"]+)"/g)){
  assert.ok(contact.includes('<option>'+decodeURIComponent(m[1])+'</option>'),file+' unknown enquiry topic');
 }
}
assert.match(fs.readFileSync('tax-services.html','utf8'),/id="filing-season-2027"/);
assert.match(fs.readFileSync('bookkeeping.html','utf8'),/id="tax-season-capacity"/);
assert.match(contact,/id="contactGuidance"/);
assert.match(fs.readFileSync('cpa-outsourcing.html','utf8'),/id="data-handling"/);
assert.match(contact,/<option>CPA tax preparation and review outsourcing<\/option>/);
const converter=fs.readFileSync('pdf-to-qbo-converter.html','utf8');
assert.match(converter,/<h1>PDF to QBO Converter/);
assert.match(converter,/id="quickbooks-import-guide"/);
assert.match(converter,/id="checkout-availability"/);
assert.doesNotMatch(converter,/#STRIPE_/);
assert.equal((converter.match(/href="https:\/\/checkout\.dodopayments\.com\/[^"]+"/g)||[]).length,1);
assert.match(converter,/data-when="annual" href="https:\/\/checkout\.dodopayments\.com\/buy\/pdt_0NnCoI0xvHnpbtDdxYxvE\?quantity=1"/);
assert.match(fs.readFileSync('taxdome-alternative.html','utf8'),/id="migration-readiness"/);
for(const [file,marker] of [['deadlines.html','filing-season-summary'],['federal-tax-estimator.html','federal-tax-calculation-guide']]){
 const html=fs.readFileSync(file,'utf8');
 assert.ok(html.includes('id="'+marker+'"'));
 assert.ok(!/"@type"\s*:\s*"FAQPage"/.test(html),'Stale FAQ schema on '+file);
 const title=html.match(/<title>([^<]+)<\/title>/)?.[1].replace(/&amp;/g,'&');
 assert.ok(title&&title.length<=60,'Title too long on '+file);
}
const bonusArticle=fs.readFileSync('blog/2025-bonus-depreciation.html','utf8');
assert.match(bonusArticle,/id="bonus-law-correction"/);
assert.match(bonusArticle,/\$2,500,000/);
assert.match(bonusArticle,/\$4,000,000/);
for(const file of ['blog/2025-bonus-depreciation.html','blog/index.html']){
 const html=fs.readFileSync(file,'utf8');
 assert.doesNotMatch(html,/Bonus depreciation dropped to 40% in 2025|The 100% bonus depreciation era is definitively over|2025 Bonus Depreciation Phase-Down: What CPAs Need to Know/);
}
const ssArticle=fs.readFileSync('blog/is-social-security-taxable-2026.html','utf8');
const ctcArticle=fs.readFileSync('blog/child-tax-credit-2026.html','utf8');
assert.match(ssArticle,/id="senior-deduction-clarification"/);
assert.doesNotMatch(ssArticle,/push a retiree below the point where benefits would be taxed/);
assert.match(ctcArticle,/id="actc-alternative-clarification"/);
assert.doesNotMatch(ctcArticle,/regardless of how many children qualify/);
const qbi2026Article=fs.readFileSync('blog/obbba-section-199a-qbi-2026.html','utf8');
const qbi2025Article=fs.readFileSync('blog/qbi-sstb-phase-out-2025.html','utf8');
assert.match(qbi2026Article,/id="qbi-2026-verified-thresholds"/);
assert.match(qbi2025Article,/id="sstb-two-stage-example"/);
assert.match(qbi2025Article,/10,732/);
for(const file of ['blog/earned-income-tax-credit-2026.html','eitc-calculator.html']){
 const html=fs.readFileSync(file,'utf8');
 assert.doesNotMatch(html,/70,224/);
 assert.match(html,/70,244/);
}
const obbbaGuide=fs.readFileSync('blog/obbba-tax-changes-2025.html','utf8');
const seniorGuide=fs.readFileSync('blog/obbba-senior-deduction-2025.html','utf8');
assert.match(obbbaGuide,/id="schedule-1a-taxable-income-clarification"/);
assert.doesNotMatch(obbbaGuide,/above-the-line/);
assert.match(seniorGuide,/id="senior-joint-filing-clarification"/);
assert.doesNotMatch(seniorGuide,/married filing separately is generally not eligible/i);
// Search metadata targets for pages prioritized by Search Console and the technical crawl.
const prioritySearchPages=["index.html","about.html","property-tax-search.html","irs-transcript-decoder.html","se-tax-calculator.html","mileage.html","quarterly-payments.html","itemized-vs-standard.html","blog/irs-efile-reject-codes.html","blog/irs-notices-decoded-cp14-cp2000-2026.html","qbi-deduction-calculator.html","reasonable-compensation-calculator.html","self-employed-retirement-calculator.html","irs-efile-reject-decoder.html","irs-notice-decoder.html","s-corp-audit-exposure-calculator.html","acronyms.html","amended-return-checklist.html","blog/first-time-penalty-abatement.html","blog/s-corp-reasonable-compensation.html","ctc-estimator.html","decoders.html","education-credits.html","sitemap.html","blog/1099-k-threshold-2026.html","amt-calculator.html"];
const priorityTitles=new Set();
for(const file of prioritySearchPages){
 const html=fs.readFileSync(file,'utf8');
 const decode=s=>s.replace(/&amp;|&quot;|&#\d+;/g,'X');
 const title=decode(html.match(/<title>([^<]+)<\/title>/)?.[1]||'');
 const desc=decode(html.match(/<meta name="description" content="([^"]+)"/)?.[1]||'');
 assert.ok(title.length>=30&&title.length<=60,file+' priority title length');
 assert.ok(desc.length>=70&&desc.length<=160,file+' priority description length');
 assert.ok(!priorityTitles.has(title),file+' duplicate priority title');
 priorityTitles.add(title);
}
assert.match(fs.readFileSync('irs-transcript-decoder.html','utf8'),/<h2>Pick a transaction code on the left<\/h2>/);
// Check the exact corrected headings in trusted static source; this is not HTML sanitization.
for(const [file,heading] of [
 ['irs-efile-reject-decoder.html','<h2>Pick a reject code on the left</h2>'],
 ['irs-notice-decoder.html','<h2>Pick a notice on the left</h2>'],
 ['s-corp-audit-exposure-calculator.html','<h2>Reclassification Scenario</h2>'],
 ['qbi-deduction-calculator.html','<h2>Inputs</h2>'],
 ['reasonable-compensation-calculator.html','<h2>Your Information</h2>'],
 ['self-employed-retirement-calculator.html','<h2>Your Situation</h2>'],
 ['blog/irs-notices-decoded-cp14-cp2000-2026.html','<h3>CP14 — Critical Details</h3>'],
 ['blog/irs-notices-decoded-cp14-cp2000-2026.html','<h3>CP3219A — Critical Details</h3>']
])assert.ok(fs.readFileSync(file,'utf8').includes(heading),file+' expected corrected heading '+heading);
const blogDirectory=fs.readFileSync('blog/index.html','utf8');
assert.match(blogDirectory,/id="editorial-update-note"/);
const articleUrls=urls.filter(u=>u.startsWith(origin+'/blog/')&&u!==origin+'/blog/');
assert.equal(articleUrls.length,15);
for(const url of articleUrls)assert.ok(blogDirectory.includes('href="'+url.slice(origin.length)+'" class="post-card"'),'Missing canonical blog card '+url);
assert.doesNotMatch(blogDirectory,/<a href="[a-z0-9-]+\.html" class="post-card">/);
for(const slug of ['2025-bonus-depreciation','obbba-section-199a-qbi-2026','obbba-tax-changes-2025'])
 assert.ok(fs.readFileSync('index.html','utf8').includes('href="/blog/'+slug+'"'),'Homepage discovery link missing '+slug);
assert.match(fs.readFileSync('privacy.html','utf8'),/Last updated: December 30, 2026/);
// Direct canonical links for priority pages whose older .html URLs remain indexed.
for(const file of ['index.html','tools.html','sitemap.html']){
 const html=fs.readFileSync(file,'utf8');
 for(const slug of ['depreciation','state-tax-rates']){
  assert.ok(html.includes('href="/'+slug+'"'),file+' missing canonical '+slug);
  assert.ok(!html.includes('href="'+slug+'.html"'),file+' legacy link '+slug);
 }
}
const toolDirectory=fs.readFileSync('tools.html','utf8');
for(const slug of ['depreciation','state-tax-rates'])assert.ok(toolDirectory.includes('url:"'+slug+'.html", publicUrl:"/'+slug+'"'),'Dynamic tool card canonical '+slug);
assert.equal(toolDirectory.split('t.publicUrl ?? t.url').length-1,2,'Both grid and list renderers must honor canonical links');
for(const [file,slug] of [['blog/first-time-penalty-abatement.html','2025-bonus-depreciation'],['blog/obbba-senior-deduction-2025.html','obbba-section-199a-qbi-2026'],['blog/s-corp-reasonable-compensation.html','obbba-section-199a-qbi-2026']]){
 assert.ok(fs.readFileSync(file,'utf8').includes('href="/blog/'+slug+'"'),file+' missing canonical article link');
}
console.log('SEO checks passed for '+urls.length+' sitemap URLs and '+pages.length+' commercial/discovery pages.');
