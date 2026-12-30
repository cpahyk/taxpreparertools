'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const home=fs.readFileSync('index.html','utf8'),dir=fs.readFileSync('tools.html','utf8');
const data=dir.match(/const ALL_TOOLS = \[([\s\S]*?)\];\s*let currentCat/);
assert.ok(data);
const tools=vm.runInNewContext('['+data[1]+']',Object.create(null),{timeout:1000});
const live=tools.filter(t=>!t.comingSoon);
assert.equal(new Set(tools.map(t=>t.id)).size,tools.length);
assert.equal(new Set(live.map(t=>t.url)).size,live.length);
assert.equal(new Set(live.map(t=>t.publicUrl??t.url)).size,live.length);
const cards=[...home.matchAll(/<a href="([^"]+)" class="tool-card" data-tool-id="(\d+)" data-tool-category="([^"]+)"/g)];
assert.equal(cards.length,live.length);
const publicFiles=new Set(require('./public-site-files.json'));
for(const [,url,id] of cards){
 const tool=live.find(t=>t.id===Number(id));
 assert.ok(tool&&(tool.publicUrl??tool.url)===url,'Registry mismatch: '+url);
 assert.match(tool.url,/^[a-z0-9-]+\.html$/,'Expected physical tool source: '+tool.url);
 assert.ok(publicFiles.has(tool.url)&&fs.existsSync(tool.url),'Missing deployable tool source: '+tool.url);
 assert.match(url,/^\/?[a-z0-9-]+(?:\.html)?$/,'Expected public tool route: '+url);
 const relative=url.startsWith('/')?url.slice(1):url;
 const file=relative.endsWith('.html')?relative:relative+'.html';
 assert.equal(file,tool.url,'Public route must match registry source: '+url);
 if(tool.publicUrl)assert.ok(fs.readFileSync(file,'utf8').includes('href="https://www.taxpreparertools.com'+tool.publicUrl+'"'),'Canonical mismatch: '+url);
}
assert.ok(home.includes(live.length+' Available Tax Tools'));
assert.equal((home.match(/<\/html>/gi)||[]).length,1);
assert.match(dir,/get\('search'\) \?\? searchParams\.get\('q'\)/);
assert.doesNotMatch(home,/Self-employment tax included/);
const elements={grossIncome:{value:'85000'},extraDeductions:{value:'0'},filingStatus:{value:'single'},quickTaxYear:{value:'2026'},calcError:{},calcResult:{classList:{add(){},remove(){}}},stdDed:{},taxableInc:{},margRate:{},effRate:{},totalTax:{}};
const ctx={document:{getElementById:id=>elements[id]},Intl,Date,Number,Object,Math};
vm.runInNewContext(home.slice(home.indexOf('function calculateTax()'),home.indexOf('</script>',home.indexOf('function calculateTax()'))),ctx);
ctx.calculateTax();assert.equal(elements.totalTax.textContent,'$9,870');
for(const value of ['-1','Infinity','NaN','']){elements.grossIncome.value=value;ctx.calculateTax();assert.ok(elements.calcError.textContent);}
elements.grossIncome.value='0';ctx.calculateTax();assert.equal(elements.totalTax.textContent,'$0');assert.equal(elements.margRate.textContent,'0%');
vm.runInNewContext(home.slice(home.indexOf('function deadlineDayDifference'),home.indexOf('function refreshDeadlineBadges')),ctx);
assert.equal(ctx.deadlineDayDifference('2027-01-15',new Date('2027-01-15T05:00:00Z')),0);
assert.equal(ctx.deadlineDayDifference('2027-01-15',new Date('2027-01-16T05:00:00Z')),-1);
assert.equal(ctx.deadlineDayDifference('2027-01-15',new Date('2027-01-15T04:59:00Z')),1);
const contact=fs.readFileSync('contact.html','utf8');
assert.match(contact,/<form class="form-card" id="contactForm"/);
assert.match(contact,/getElementById\('contactForm'\)\.addEventListener\('submit'/);
console.log('Homepage registry, quick estimate, calendar-day and enquiry form checks passed.');

elements.grossIncome.value='85000';elements.quickTaxYear.value='2027';ctx.calculateTax();assert.equal(elements.stdDed.textContent,'$16,600');assert.equal(elements.totalTax.textContent,'$9,590');
const calendar=fs.readFileSync('deadlines.html','utf8');
assert.match(calendar,/data-year="2027"/);
const eventBlock=calendar.match(/const DEADLINES = (\[[\s\S]*?\]);/);
const deadlines=vm.runInNewContext(eventBlock[1]);
assert.ok(deadlines.filter(d=>d.year===2027).length>=30);
assert.ok(deadlines.some(d=>d.date==='2027-03-15'&&d.name.includes('1065')));
assert.ok(deadlines.some(d=>d.date==='2027-08-02'&&d.name.includes('941')));
assert.ok(deadlines.some(d=>d.date==='2028-01-18'));
vm.runInNewContext(calendar.slice(calendar.indexOf('function nextDate('),calendar.indexOf('function downloadICS(')),ctx);
assert.equal(ctx.nextDate('2027-12-31'),'20280101');

assert.match(home,/class="home-skip" href="#main-content"/);
assert.match(home,/<main id="main-content" tabindex="-1">/);
assert.ok(home.indexOf('class="home-hero"')<home.indexOf('id="toolsGrid"'));
assert.ok(home.indexOf('id="toolsGrid"')<home.indexOf('Tax reference spotlight'));
assert.match(home,/href="login.html">Tools sign in/);
assert.match(home,/href="https:\/\/portal\.taxpreparertools\.com\/" class="home-portal-login">Portal sign in/);
for(const m of home.matchAll(/href="contact\.html\?topic=([^"]+)"/g)){
 const topic=decodeURIComponent(m[1]);assert.ok(contact.includes('<option>'+topic+'</option>'),'Unknown enquiry topic: '+topic);
}
assert.match(home,/e\.key==='Escape'/);
assert.match(home,/setMenu\(false,true\)/);
assert.match(home,/min-width:1351px/);
console.log('Homepage positioning, sign-in separation, enquiry topics and keyboard navigation source checks passed.');
