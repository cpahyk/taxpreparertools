'use strict';
// Real Chromium against an isolated local preview; no production traffic.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const modules=process.env.BROWSER_TEST_NODE_MODULES;
if(!modules||!process.env.BROWSER_TEST_OUTPUT)throw Error('Configure isolated browser test dependencies and output.');
const {chromium}=require(path.join(modules,'playwright'));
const axe=path.join(modules,'axe-core','axe.min.js');
const pdfAssets=process.env.BROWSER_PDF_ASSETS;
if(!pdfAssets)throw Error('Configure real PDF.js test assets.');
const ocrAssets=process.env.BROWSER_OCR_ASSETS;
if(!ocrAssets)throw Error('Configure real OCR test assets.');
const root=path.resolve('public-dist'),out=path.resolve(process.env.BROWSER_TEST_OUTPUT);
assert.match(fs.readFileSync(path.join(root,'robots.txt'),'utf8'),/Disallow: \//);
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.xml':'application/xml','.txt':'text/plain'};
const server=http.createServer((req,res)=>{
 try{
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  // Dedicated test-only library route, excluded from the deployable package.
  if(['/__test_pdf/pdf.min.mjs','/__test_pdf/pdf.worker.min.mjs'].includes(pathname)){
   const file=path.join(pdfAssets,path.basename(pathname));
   res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store'});
   if(req.method==='HEAD')res.end();else fs.createReadStream(file).pipe(res);
   return;
  }
  // Test-only assets; never copied to public-dist.
  const ocrNames=['tesseract.min.js','worker.min.js','tesseract-core.wasm.js','tesseract-core-simd.wasm.js','tesseract-core.wasm','tesseract-core-simd.wasm','eng.traineddata.gz'];
  if(pathname.startsWith('/__test_ocr/')&&ocrNames.includes(pathname.slice('/__test_ocr/'.length))){
   const file=path.join(ocrAssets,path.basename(pathname));
   if(!fs.existsSync(file)){res.writeHead(404).end();return;}
   const type=pathname.endsWith('.js')?'application/javascript; charset=utf-8':pathname.endsWith('.wasm')?'application/wasm':'application/octet-stream';
   res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});
   if(req.method==='HEAD')res.end();else fs.createReadStream(file).pipe(res);
   return;
  }
  const candidate=path.resolve(root,'.'+pathname);
  if(candidate!==root&&!candidate.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  const file=[candidate,path.join(candidate,'index.html'),candidate+'.html'].find(p=>fs.existsSync(p)&&fs.statSync(p).isFile());
  if(!file){res.writeHead(404).end('Not found');return;}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store'});
  if(req.method==='HEAD')res.end();else fs.createReadStream(file).pipe(res);
 }catch{res.writeHead(400).end();}
});
async function main(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true});
 const errors=[],reports=[],checks=[],performance=[];
 let context,page;
 async function start(width,height){
  if(context)await context.close();
  context=await browser.newContext({viewport:{width,height},locale:'en-US',timezoneId:'America/New_York',reducedMotion:'reduce',serviceWorkers:'block'});
  // Block every external network request, including analytics, auth, AI, fonts,
  // payments, real contact delivery and third-party document processing.
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort('blockedbyclient'));
  page=await context.newPage();
  page.on('pageerror',err=>errors.push(new URL(page.url()).pathname+': '+err.message));
 }
 async function go(route){
  const response=await page.goto(origin+route,{waitUntil:'load'});
  assert.equal(response.status(),200,route);
 }
 async function text(selector,expected){
  await page.waitForFunction(({selector,expected})=>document.querySelector(selector)?.textContent.trim()===expected,{selector,expected},{timeout:5000});
 }
 async function fill(selector,value){await page.locator(selector).fill(String(value));}
 async function select(selector,value){await page.locator(selector).selectOption(String(value));}
 async function click(selector){await page.locator(selector).click();}
 // Wait for the intended navigation and contact-page initialization, not an arbitrary delay.
 async function followEnquiry(link,topic){
  await Promise.all([
   page.waitForURL(u=>u.origin===origin&&['/contact','/contact.html'].includes(u.pathname)&&u.searchParams.get('topic')===topic,{waitUntil:'load',timeout:10000}),
   link.click()
  ]);
  await page.waitForFunction(expected=>document.querySelector('#topic')?.value===expected,topic,{timeout:5000});
  assert.equal(await page.locator('#topic').inputValue(),topic);
 }
 async function audit(name){
  await page.addScriptTag({path:axe});
  const result=await page.evaluate(async()=>await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}}));
  const findings=result.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}));
  reports.push({name,findings});
  fs.writeFileSync(path.join(out,'accessibility.json'),JSON.stringify(reports,null,2));
  console.log(name+' accessibility violations: '+findings.length+' (reported for remediation; not WCAG certification)');
 }
 async function check(name,fn){
  const before=errors.length;
  try{await fn();assert.deepEqual(errors.slice(before),[],name+' page errors');checks.push({name,status:'passed'});console.log('PASS '+name);}
  catch(err){checks.push({name,status:'failed',error:String(err.message)});console.error('FAIL '+name+': '+err.message);if(page)await page.screenshot({path:path.join(out,'failure-'+name.replace(/[^a-z0-9-]/gi,'-')+'.png'),fullPage:true}).catch(()=>{});}
 }
 try{
 for(const [w,h] of [[1440,900],[820,1180],[390,844],[320,740]]){
  await check('homepage-'+w,async()=>{
   await start(w,h);await go('/');
   assert.equal(await page.locator('h1').count(),1);
   assert.equal(await page.locator('#toolsGrid .tool-card').count(),30);
   const dims=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,view:innerWidth}));
   assert.ok(dims.scroll<=dims.view+1,'Homepage horizontal overflow');
   if(w<=1350){
    await click('#navHamburger');assert.equal(await page.locator('#navHamburger').getAttribute('aria-expanded'),'true');
    assert.ok(await page.locator('#primaryNav a').first().isVisible());
    await page.keyboard.press('Escape');assert.equal(await page.locator('#navHamburger').getAttribute('aria-expanded'),'false');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'navHamburger');
   }else assert.ok(await page.locator('#primaryNav a').first().isVisible());
   await page.screenshot({path:path.join(out,'homepage-'+w+'.png'),fullPage:true});
   await audit('homepage-'+w);
   const audience=await page.locator('.who-grid').evaluate(el=>({scroll:el.scrollWidth,view:el.clientWidth}));
   assert.ok(audience.scroll<=audience.view+1,'Audience cards must reflow without horizontal scrolling');
   await click('.filter-btn[onclick*="filterTools(\'calc\'"]');
   const visible=await page.locator('#toolsGrid .tool-card:visible').count();
   assert.ok(visible>0&&visible<30);
   await click('.filter-btn[onclick*="filterTools(\'all\'"]');
   assert.equal(await page.locator('#toolsGrid .tool-card:visible').count(),30);
   await fill('#grossIncome',85000);await fill('#extraDeductions',0);
   await click('button[onclick="calculateTax()"]');await text('#totalTax','$9,870');
   await select('#quickTaxYear',2027);await click('button[onclick="calculateTax()"]');await text('#totalTax','$9,590');
   await fill('#grossIncome',-1);await click('button[onclick="calculateTax()"]');assert.ok((await page.locator('#calcError').textContent()).length>0);
  });
 }
 await check('preview-route-isolation',async()=>{
  await start(390,844);
  const urls=[...fs.readFileSync(path.join(root,'sitemap.xml'),'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]));
  assert.ok(urls.length>0);
  for(const u of urls){
   assert.equal(u.origin,'https://www.taxpreparertools.com');
   const res=await context.request.get(origin+u.pathname);
   assert.equal(res.status(),200,u.pathname);
   assert.match(res.headers()['content-type'],/text\/html/);
   assert.match(res.headers()['x-robots-tag'],/noindex/);
  }
  for(const route of ['/admin/','/server/','/scripts/build-public-site.cjs','/supabase/','/.git/config','/cloudflare-worker.js','/wrangler.toml','/deploy.sh','/converter/PDF_to_QBO_Converter.exe','/converter/latest.json']){
   const res=await context.request.get(origin+route);
   assert.equal(res.status(),404,route);
  }
  await go('/pdf-to-qbo-converter');
  assert.ok(await page.getByText('Download unavailable in preview',{exact:true}).isVisible());
  console.log('Verified '+urls.length+' sitemap HTTP routes and 10 excluded paths.');
 });
 await check('homepage-mobile-lab-performance',async()=>{
  await start(390,844);
  const cdp=await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750});
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  await page.addInitScript(()=>{
   window.__lab={lcp:null,cls:0};
   try{new PerformanceObserver(list=>{for(const e of list.getEntries())window.__lab.lcp=e.startTime;}).observe({type:'largest-contentful-paint',buffered:true});}catch{}
   try{new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__lab.cls+=e.value;}).observe({type:'layout-shift',buffered:true});}catch{}
  });
  await go('/');
  await page.waitForFunction(()=>window.__lab?.lcp!==null);
  await page.waitForTimeout(1000);
  const sample=await page.evaluate(()=>{
   const nav=performance.getEntriesByType('navigation')[0];
   return {lcpMs:Math.round(window.__lab.lcp),observedLayoutShift:Number(window.__lab.cls.toFixed(4)),fcpMs:Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime||0),domContentLoadedMs:Math.round(nav.domContentLoadedEventEnd),loadMs:Math.round(nav.loadEventEnd),localResourceCount:performance.getEntriesByType('resource').filter(e=>new URL(e.name).origin===location.origin).length};
  });
  performance.push({name:'homepage-mobile',profile:'local preview; Chromium; 4x CPU; 150 ms latency; 1.6 Mbps downstream; external requests blocked',...sample});
  console.log('LAB '+JSON.stringify(performance[0]));
  assert.ok(Number.isFinite(sample.lcpMs)&&sample.lcpMs>0,'Missing LCP measurement');
  assert.ok(sample.observedLayoutShift<=0.1,'Homepage layout instability');
  // Local lab samples are not field Core Web Vitals or INP certification.
 });
 await check('directory-search',async()=>{
  await start(1440,900);await go('/tools?q=depreciation');
  assert.equal(await page.locator('#searchInput').inputValue(),'depreciation');
  assert.ok(await page.locator('a.tool-card[href="/depreciation"]').count()>0);
  await fill('#searchInput','zzzzno-match-123');await text('#resultCount','0');
  await go('/tools?search=depreciation');assert.equal(await page.locator('#searchInput').inputValue(),'depreciation');
  await Promise.all([page.waitForURL(origin+'/depreciation',{waitUntil:'load'}),page.locator('a.tool-card[href="/depreciation"]').first().click()]);
  assert.equal(await page.locator('h1').count(),1);
  await go('/tools?q=state%20tax');
  assert.ok(await page.locator('a.tool-card[href="/state-tax-rates"]').count()>0);
  await Promise.all([page.waitForURL(origin+'/state-tax-rates',{waitUntil:'load'}),page.locator('a.tool-card[href="/state-tax-rates"]').first().click()]);
  assert.equal(await page.locator('h1').count(),1);
 });
 await check('contact-mocked',async()=>{
  await start(390,844);
  let sent=0,body;
  await page.route('https://formspree.io/f/mpqblboe',async route=>{
    sent++;body=route.request().postDataJSON();
    await route.fulfill({status:200,contentType:'application/json',body:'{"ok":true}',headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await go('/contact.html?topic=CPA%20portal%20demo');
  assert.equal(await page.locator('#topic').inputValue(),'CPA portal demo');
  await audit('contact-mobile');
  await fill('#name','Synthetic Test');await fill('#email','fixture@example.invalid');await fill('#message','Synthetic browser test; do not send externally.');
  await click('#contactSubmit');await page.waitForFunction(()=>document.getElementById('formStatus').textContent.includes('Message sent'));
  assert.equal(sent,1);assert.equal(body.topic,'CPA portal demo');
  assert.equal(await page.locator('#email').inputValue(),'');
 });
 await check('tax-season-enquiry-routing',async()=>{
  await start(390,844);
  await go('/tax-services');
  assert.ok(await page.locator('#filing-season-2027').isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await audit('tax-services-mobile');
  await followEnquiry(page.getByRole('link',{name:'Business tax enquiry',exact:true}).first(),'Business tax preparation and filing');
  assert.match(await page.locator('#contactGuidance').textContent(),/entity type/);
  await select('#topic','Individual tax preparation and filing');
  assert.match(await page.locator('#contactGuidance').textContent(),/general income types/);
  await go('/bookkeeping');
  assert.ok(await page.locator('#tax-season-capacity').isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await audit('bookkeeping-mobile');
  await followEnquiry(page.getByRole('link',{name:'Discuss seasonal workload',exact:true}),'Bookkeeping and CPA outsourcing');
  assert.match(await page.locator('#contactGuidance').textContent(),/approximate workload/);
  await go('/contact.html?topic='+encodeURIComponent('<img src=x onerror=alert(1)>'));
  assert.equal(await page.locator('#topic').inputValue(),'');
  assert.match(await page.locator('#contactGuidance').textContent(),/brief description/);
  let attempts=0;
  await page.route('https://formspree.io/f/mpqblboe',async route=>{
   attempts++;
   await route.fulfill({status:503,contentType:'application/json',body:'{"ok":false}',headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await fill('#name','Synthetic Test');await fill('#email','fixture@example.invalid');
  await select('#topic','Business tax preparation and filing');await fill('#message','Synthetic failed request; never sent externally.');
  await click('#contactSubmit');
  await page.waitForFunction(()=>document.getElementById('formStatus').textContent.includes('problem sending'));
  assert.equal(attempts,1);assert.equal(await page.locator('#email').inputValue(),'fixture@example.invalid');
  assert.equal(await page.locator('#message').inputValue(),'Synthetic failed request; never sent externally.');
  assert.ok(await page.locator('#contactSubmit').isEnabled());
 });
 await check('editorial-discovery',async()=>{
  for(const [w,h] of [[320,740],[390,844],[820,1180],[1440,900]]){
   await start(w,h);await go('/blog/');
   assert.ok(await page.locator('#editorial-update-note').isVisible());
   assert.equal(await page.locator('a.post-card').count(),15);
   const dims=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,view:innerWidth}));
   assert.ok(dims.scroll<=dims.view+1,'Blog horizontal overflow at '+w+': '+JSON.stringify(dims));
   await page.screenshot({path:path.join(out,'blog-directory-'+w+'.png'),fullPage:true});
  }
  await start(390,844);await go('/blog/');
  for(const slug of ['2025-bonus-depreciation','obbba-section-199a-qbi-2026','obbba-tax-changes-2025']){
   const link=page.locator('a.post-card[href="/blog/'+slug+'"]');
   assert.equal(await link.count(),1);
   await Promise.all([page.waitForURL(origin+'/blog/'+slug,{waitUntil:'load'}),link.click()]);
   assert.equal(await page.locator('h1').count(),1);
   await go('/blog/');
  }
  await go('/privacy');assert.ok(await page.locator('#advertising-disclosure').isVisible());
 });
 await check('cpa-outsourcing-enquiry',async()=>{
  for(const [w,h] of [[320,740],[820,1180],[1440,900]]){
   await start(w,h);await go('/cpa-outsourcing');
   assert.equal(await page.locator('h1').count(),1);
   assert.ok(await page.locator('#data-handling').isVisible());
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Outsourcing page horizontal overflow');
   await audit('cpa-outsourcing-'+w);
   await page.screenshot({path:path.join(out,'cpa-outsourcing-'+w+'.png'),fullPage:true});
  }
  await followEnquiry(page.getByRole('link',{name:'Discuss tax-season capacity',exact:true}),'CPA tax preparation and review outsourcing');
  assert.match(await page.locator('#contactGuidance').textContent(),/return mix/);
 });
 await check('software-commercial-enquiry-paths',async()=>{
  await start(390,844);await go('/pdf-to-qbo-converter');
  assert.ok(await page.locator('#quickbooks-import-guide').isVisible());
  assert.equal(await page.locator('[data-when="monthly"]:visible').count(),0);
  assert.equal(await page.locator('.pricing-card a[href*="checkout.dodopayments.com"]:visible').count(),1);
  await page.getByRole('button',{name:'Monthly',exact:true}).click();
  assert.equal(await page.locator('[data-when="annual"]:visible').count(),0);
  assert.equal(await page.locator('.pricing-card a:visible').count(),2);
  await followEnquiry(page.getByRole('link',{name:'Ask about Pro monthly',exact:true}),'PDF to QBO and software licensing');
  await go('/taxdome-alternative');
  assert.ok(await page.locator('#migration-readiness').isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'TaxDome alternative overflow');
  const pricingRegion=page.getByRole('region',{name:'TaxDome pricing: current US reference figures',exact:true});
  const capabilityRegion=page.getByRole('region',{name:'Compare capabilities before switching',exact:true});
  for(const region of [pricingRegion,capabilityRegion]){
   assert.equal(await region.getAttribute('tabindex'),'0');
   await region.focus();
   assert.ok(await region.evaluate(el=>document.activeElement===el),'Scrollable comparison must accept keyboard focus');
   const dims=await region.evaluate(el=>({scroll:el.scrollWidth,view:el.clientWidth}));
   if(dims.scroll>dims.view+1){
    await region.press('ArrowRight');
    await page.waitForFunction(el=>el.scrollLeft>0,await region.elementHandle());
   }
  }
  await audit('taxdome-alternative-mobile');
  await followEnquiry(page.getByRole('link',{name:'Discuss a migration pilot',exact:true}),'TaxDome migration assistance');
 });
 // All provider calls below are synthetic. Network routing still denies every unmocked external URL.
 const sdkUrl='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/dist/umd/supabase.js';
 async function mockSdk(session=false){
  await page.route(sdkUrl,r=>r.fulfill({contentType:'application/javascript',body:
    'window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:'+ (session?'({access_token:"fixture-token"})':'null') +'}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signInWithPassword:async()=>({error:{message:"Invalid credentials"}}),resetPasswordForEmail:async()=>({error:null}),signUp:async()=>({data:{user:{id:"fixture"},session:null},error:null})}})};'}));
  await page.route('**/auth/v1/settings',r=>r.fulfill({contentType:'application/json',body:'{"external":{"google":false,"azure":false}}',headers:{'Access-Control-Allow-Origin':'*'}}));
 }
 await check('auth-unavailable',async()=>{
  await start(390,844);
  await go('/login.html');assert.ok(await page.locator('#loginGeneralErr').isVisible());assert.ok(!await page.locator('#recoveryForm').isVisible());
  await fill('#loginEmail','fixture@example.invalid');await fill('#loginPassword','fixture-only-password');
  await click('#loginForm button[type=submit]');await text('#loginGeneralErr','Sign-in service is unavailable. Refresh the page and try again.');
  await go('/forgot-password.html');await fill('#emailInput','fixture@example.invalid');await click('#formSection button[type=submit]');await text('#resetError','Password reset service is unavailable. Refresh the page and try again.');
  await go('/signup.html');await text('#signupGeneralErr','Sign-up service is unavailable. Refresh the page and try again.');
 });
 await check('auth-mocked',async()=>{
  await start(390,844);await mockSdk(false);
  await go('/login.html');assert.ok(!await page.locator('#recoveryForm').isVisible());
  await fill('#loginEmail','fixture@example.invalid');await fill('#loginPassword','fixture-only-password');
  await click('#loginForm button[type=submit]');await text('#pwErr','Incorrect email or password.');
  await go('/forgot-password.html');await fill('#emailInput','fixture@example.invalid');await click('#formSection button[type=submit]');
  await page.locator('#successMsg').waitFor({state:'visible'});
  await go('/signup.html');await fill('#firstName','Synthetic');await fill('#lastName','Fixture');await fill('#signupEmail','fixture@example.invalid');await fill('#signupPassword','fixture-only-password');await select('#userRole','Individual / Self-Filer');await page.locator('#termsCheck').check();await click('#signupForm button[type=submit]');await page.locator('#signupSuccess').waitFor({state:'visible'});
 });
 await check('ai-chat-synthetic',async()=>{
  await start(1440,900);await mockSdk(true);
  const sent=[];
  const markup='<img src=x onerror="window.__fixtureExecuted=true">';
  await page.route('https://taxprep-ai.s-suthar4233.workers.dev/',async r=>{
   if(r.request().method()==='OPTIONS'){await r.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, content-type'}});return;}
   sent.push(r.request().postDataJSON());
   await r.fulfill({contentType:'application/json',body:JSON.stringify({content:[{text:markup}]}),headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await go('/ai-assistant.html?q='+encodeURIComponent(markup));
  assert.equal(await page.locator('#chatInput').inputValue(),markup);assert.equal(sent.length,0);assert.ok(!new URL(page.url()).searchParams.has('q'));
  await click('#sendBtn');await page.locator('.msg.ai .msg-bubble').filter({hasText:markup}).waitFor();
  assert.equal(sent.length,1);assert.equal(await page.locator('.msg-bubble img').count(),0);
  await select('.ctx-select[aria-label="Filing Status"]','Single');assert.ok(await page.locator('.ctx-tag').count()>0);
  await click('.new-chat-btn');assert.equal(await page.locator('#inputContext .ctx-tag').count(),0);assert.equal(await page.locator('.ctx-select[aria-label="Filing Status"]').inputValue(),'Not set');assert.equal(await page.locator('.msg').count(),0);
  await fill('#chatInput','Second synthetic question');await click('#sendBtn');await page.locator('.msg.ai .msg-bubble').filter({hasText:markup}).waitFor();
  assert.equal(sent.length,2);assert.equal(sent[1].messages.length,1);assert.equal(await page.evaluate(()=>window.__fixtureExecuted),undefined);
 });
 await check('pdf-synthetic-document',async()=>{
  await start(390,844);
  const malicious='<img/src=x/onerror=window.__fixtureExecuted=true>';
  const fixtureLines=['01/01 '+malicious+' 100.00 1000.00','01/02 TEST 50.00 1050.00','01/03 TEST 20.00 1070.00'];
  const moduleSource='export const GlobalWorkerOptions={};export function getDocument(){return {promise:Promise.resolve({numPages:1,getPage:async()=>({getTextContent:async()=>({items:'+JSON.stringify(fixtureLines.map((str,i)=>({str,transform:[1,0,0,1,0,700-i*20]})))+'})})}),destroy:async()=>{}}}';
  await page.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/pdf.min.mjs',r=>r.fulfill({contentType:'application/javascript',body:moduleSource,headers:{'Access-Control-Allow-Origin':'*'}}));
  await go('/pdf-insight.html');await click('[data-view=demo]');
  await page.locator('#fileInput').setInputFiles({name:'empty.pdf',mimeType:'application/pdf',buffer:Buffer.alloc(0)});await text('#errorBox','Choose a non-empty file of 20 MB or less.');
  await page.locator('#fileInput').setInputFiles({name:'fixture.pdf',mimeType:'application/pdf',buffer:Buffer.from('synthetic fixture; mocked reader')});
  await text('#txnCount','3');assert.ok((await page.locator('#txnBody').textContent()).includes(malicious.replace(/[^a-zA-Z0-9 .,#&'-]/g,'')));assert.equal(await page.locator('#txnBody img').count(),0);
  // Exercise the renderer directly as well, independently of parser normalization.
  await page.evaluate(value=>{const rows=[{date:'01/01',desc:value,amount:100,balance:1000}];renderResults(rows,analyze(rows));},malicious);
  await text('#txnCount','1');assert.equal(await page.locator('#txnBody .desc').textContent(),malicious);assert.equal(await page.locator('#txnBody img').count(),0);
  await click('#resetBtn');await text('#txnCount','0');assert.equal(await page.locator('#txnBody tr').count(),0);assert.equal(await page.locator('#metrics').textContent(),'');assert.equal(await page.locator('#flagsContainer').textContent(),'');assert.equal(await page.evaluate(()=>window.__fixtureExecuted),undefined);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'dropzone');
 });
 // Generate a real, minimal PDF with accurate byte offsets and a standard font.
 function makePdf(pages){
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  const kids=[];
  for(const lines of pages){
   const pageId=objects.length+1,streamId=pageId+1;kids.push(pageId+' 0 R');
   const stream='BT /F1 12 Tf 50 740 Td '+lines.map((s,i)=>(i?'0 -20 Td ':'')+'('+s.replace(/([\\()])/g,'\\\\$1')+') Tj').join('\n')+' ET';
   objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents '+streamId+' 0 R >>');
   objects.push('<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'\nendstream');
  }
  objects[1]='<< /Type /Pages /Count '+kids.length+' /Kids ['+kids.join(' ')+'] >>';
  let doc='%PDF-1.4\n',offsets=[0];
  for(let i=0;i<objects.length;i++){offsets.push(Buffer.byteLength(doc));doc+=(i+1)+' 0 obj\n'+objects[i]+'\nendobj\n';}
  const xref=Buffer.byteLength(doc);
  doc+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
  return Buffer.from(doc);
 }
 await check('pdf-real-library',async()=>{
  await start(390,844);
  // Use byte-for-byte downloaded CDN assets over local origin. Only the two
  // library URLs are rewritten in the test HTML, not the parser or the worker.
  await page.route(origin+'/pdf-insight.html',r=>{
   const source=fs.readFileSync(path.join(root,'pdf-insight.html'),'utf8').replaceAll('https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/','/__test_pdf/');
   return r.fulfill({contentType:'text/html',body:source});
  });
  await go('/pdf-insight.html');await click('[data-view=demo]');
  const lines=['01/01 SALES 100.00 1000.00','01/02 DEPOSIT 50.00 1050.00','01/03 PAYMENT -20.00 1030.00'];
  const input=page.locator('#fileInput');
  await input.setInputFiles({name:'generated.pdf',mimeType:'application/pdf',buffer:makePdf([lines])});
  await text('#txnCount','3');assert.match(await page.locator('#metrics').textContent(),/Balances tie out/);
  assert.deepEqual(await page.locator('#txnBody .desc').allTextContents(),['SALES','DEPOSIT','PAYMENT']);
  await page.screenshot({path:path.join(out,'pdf-real-mobile.png'),fullPage:true});
  await audit('pdf-results-mobile');
  await click('#resetBtn');
  await input.setInputFiles({name:'generated-multi.pdf',mimeType:'application/pdf',buffer:makePdf([lines,['01/04 SALES 10.00 1040.00','01/05 SALES 20.00 1060.00']])});
  await text('#txnCount','5');assert.match(await page.locator('#metrics').textContent(),/Balances tie out/);
  await click('#resetBtn');
  await input.setInputFiles({name:'blank-page.pdf',mimeType:'application/pdf',buffer:makePdf([lines,[]])});
  await text('#errorBox','Unable to read this document completely. Use a supported text-based PDF or a clear single-page scan (max 50 pages / 20 MB).');
  assert.equal(await page.locator('#txnBody tr').count(),0);
  await input.setInputFiles({name:'too-many-pages.pdf',mimeType:'application/pdf',buffer:makePdf(Array.from({length:51},()=>lines))});
  await text('#errorBox','Unable to read this document completely. Use a supported text-based PDF or a clear single-page scan (max 50 pages / 20 MB).');
  assert.equal(await page.locator('#txnBody tr').count(),0);
  console.log('Real PDF.js: single/multiple page extraction, missing text layer and 50-page limit verified.');
 });
 // Image-only PDF containing a compressed grayscale raster (no text layer).
 function makeScannedPdf(width,height,gray){
  const zlib=require('node:zlib'), compressed=zlib.deflateSync(gray);
  const draw='q 600 0 0 '+(600*height/width)+' 6 550 cm /Im0 Do Q';
  const parts=[
   Buffer.from('<< /Type /Catalog /Pages 2 0 R >>'),
   Buffer.from('<< /Type /Pages /Count 1 /Kids [3 0 R] >>'),
   Buffer.from('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>'),
   Buffer.concat([Buffer.from('<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length '+compressed.length+' >>\nstream\n'),compressed,Buffer.from('\nendstream')]),
   Buffer.from('<< /Length '+Buffer.byteLength(draw)+' >>\nstream\n'+draw+'\nendstream')
  ];
  const chunks=[Buffer.from('%PDF-1.4\n')], offsets=[0];let length=chunks[0].length;
  for(let i=0;i<parts.length;i++){
   offsets.push(length);
   const obj=Buffer.concat([Buffer.from((i+1)+' 0 obj\n'),parts[i],Buffer.from('\nendobj\n')]);chunks.push(obj);length+=obj.length;
  }
  chunks.push(Buffer.from('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+length+'\n%%EOF\n'));
  return Buffer.concat(chunks);
 }
 await check('ocr-real-library',async()=>{
  await start(390,844);
  await page.route(origin+'/pdf-insight.html',r=>{
   const source=fs.readFileSync(path.join(root,'pdf-insight.html'),'utf8')
    .replaceAll('https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/','/__test_pdf/')
    .replace('https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/4.1.1/tesseract.min.js','/__test_ocr/tesseract.min.js')
    .replace('https://cdn.jsdelivr.net/npm/tesseract.js@v4.1.1/dist/worker.min.js','/__test_ocr/worker.min.js')
    .replace('https://cdn.jsdelivr.net/npm/tesseract.js-core@v4.0.4','/__test_ocr')
    .replace('https://tessdata.projectnaptha.com/4.0.0','/__test_ocr');
   return r.fulfill({contentType:'text/html',body:source});
  });
  // Capture sanitized diagnostics only for these generated fixtures. Do not log
  // document content or error details in the production page.
  const diagnostics=[];
  function record(kind,message){const item={kind,message:String(message).slice(0,1000)};diagnostics.push(item);console.log('OCR '+kind+' '+item.message);}
  page.on('console',m=>{if(['error','warning','warn'].includes(m.type())||m.text().startsWith('OCR_FIXTURE'))record('console',m.text());});
  page.on('requestfailed',req=>{if(req.url().includes('/__test_ocr/')||req.url().includes('/__test_pdf/'))record('requestfailed',req.url()+' '+req.failure()?.errorText);});
  page.on('response',res=>{if(res.url().includes('/__test_ocr/')||res.url().includes('/__test_pdf/'))record('response',res.status()+' '+res.url());});
  await go('/pdf-insight.html');await click('[data-view=demo]');
  console.log('OCR fixture browser '+browser.version()+'; native collection upsert: '+await page.evaluate(()=>typeof Map.prototype.getOrInsertComputed));
  await page.evaluate(()=>{
   if(typeof Tesseract==='undefined')throw Error('OCR script did not load');
   const recognize=Tesseract.recognize.bind(Tesseract);
   const rasterize=renderFirstPdfPageToImage;
   renderFirstPdfPageToImage=async file=>{
    try{return await rasterize(file);}
    catch(e){console.error('OCR_FIXTURE PDF raster exception '+String(e?.stack||e));throw e;}
   };
   const extract=extractLinesFromPDF;
   extractLinesFromPDF=async file=>{
    try{return await extract(file);}
    catch(e){console.error('OCR_FIXTURE PDF extraction exception '+String(e?.stack||e));throw e;}
   };
   Tesseract.recognize=async(image,langs,options)=>{
    try{
     // Test the actual worker, using same-origin assets and avoiding blob
     // importScripts routing ambiguity in the isolated test server.
     return await recognize(image,langs,{...options,workerBlobURL:false,logger:m=>console.log('OCR_FIXTURE progress '+m.status),errorHandler:e=>console.error('OCR_FIXTURE worker '+String(e))});
    }catch(e){console.error('OCR_FIXTURE exception '+String(e?.stack||e));throw e;}
   };
  });
  const raster=await page.evaluate(()=>{
   const c=document.createElement('canvas');c.width=1320;c.height=320;const g=c.getContext('2d');
   g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
   g.fillStyle='#000';g.font='40px monospace';g.textBaseline='top';
   ['01/01 SALES 100.00 1000.00','01/02 DEPOSIT 50.00 1050.00','01/03 SALES 20.00 1070.00'].forEach((s,i)=>g.fillText(s,40,40+i*72));
   const rgba=g.getImageData(0,0,c.width,c.height).data,gray=new Uint8Array(c.width*c.height);
   for(let i=0;i<gray.length;i++)gray[i]=rgba[i*4];
   // Encode grayscale in chunks to avoid large spread calls.
   let binary='';for(let i=0;i<gray.length;i+=8192)binary+=String.fromCharCode(...gray.subarray(i,i+8192));
   return {png:c.toDataURL('image/png').split(',')[1],gray:btoa(binary),width:c.width,height:c.height};
  });
  async function verifyOCR(name,buffer,mimeType){
   await page.locator('#fileInput').setInputFiles({name,buffer,mimeType});
   await page.waitForFunction(()=>document.querySelector('#txnCount').textContent==='3'||getComputedStyle(document.querySelector('#errorBox')).display!=='none',null,{timeout:90000});
   assert.equal(await page.locator('#txnCount').textContent(),'3',await page.locator('#errorBox').textContent());
   assert.match(await page.locator('#metrics').textContent(),/Balances tie out/);
   assert.deepEqual(await page.locator('#txnBody .desc').allTextContents(),['SALES','DEPOSIT','SALES']);
   await click('#resetBtn');
  }
  try{
   await verifyOCR('generated-scan.png',Buffer.from(raster.png,'base64'),'image/png');
   console.log('Real Tesseract.js: generated PNG passed.');
   await verifyOCR('generated-scan.pdf',makeScannedPdf(raster.width,raster.height,Buffer.from(raster.gray,'base64')),'application/pdf');
   console.log('Real Tesseract.js: generated image-only PDF passed.');
  }finally{fs.writeFileSync(path.join(out,'ocr-diagnostics.json'),JSON.stringify(diagnostics,null,2));}
 });
 await check('ai-mobile-reset',async()=>{
  await start(390,844);await mockSdk(false);
  await go('/ai-assistant.html');assert.ok(await page.locator('.mobile-new-chat').isVisible());
  assert.equal(await page.locator('.starter-card').first().evaluate(e=>e.tagName),'BUTTON');
  await fill('#chatInput','Draft only');await click('.mobile-new-chat');assert.equal(await page.locator('#chatInput').inputValue(),'');
  await page.screenshot({path:path.join(out,'ai-mobile.png'),fullPage:true});
  await audit('ai-mobile');
 });
 await check('public-mobile-accessibility-baseline',async()=>{
  for(const slug of ['tools','tax-services','pdf-to-qbo-converter','login','signup','forgot-password']){
   await start(390,844);
   if(['login','signup','forgot-password'].includes(slug))await mockSdk(false);
   await go('/'+slug+'.html');
   const dims=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
   assert.ok(dims.scroll<=dims.width+1,slug+' has mobile page overflow: '+JSON.stringify(dims));
   await page.screenshot({path:path.join(out,slug+'-mobile.png'),fullPage:true});
   await audit(slug+'-mobile');
  }
 });
 await check('depreciation',async()=>{
  await start(1440,900);await go('/depreciation.html');
  await fill('#costBasis',10000);await text('#r_yr1','$2,000');
  await select('#convention','mid-quarter');await select('#serviceMonth',12);await text('#r_yr1','$500');
  await select('#convention','half');await select('#acquisition','new');await page.locator('#useBonus').check();await text('#r_yr1','$10,000');
  await page.locator('#useBonus').uncheck();await page.locator('#useSection179').check();await fill('#sec179Amt',2000);await text('#r_yr1','$3,600');
  await select('#assetClass','39');assert.ok((await page.locator('#depError').textContent()).length>0);
 });
 await check('federal-tax',async()=>{
  await start(1440,900);await go('/federal-tax-estimator.html');
  await text('#estimatorHeadingYear','2026');assert.ok(await page.locator('#federal-tax-calculation-guide').isVisible());
  await fill('#wages',85000);await click('#calcButton');await text('#r_totalTax','$9,870');
  await select('#taxYear',2027);await text('#estimatorHeadingYear','2027');await click('#calcButton');await text('#r_totalTax','$9,590');await text('#q1label','Q1 2027');
  await select('#taxYear',2025);await text('#estimatorHeadingYear','2025');
 });
 await check('schedule-se',async()=>{
  await start(1440,900);await go('/se-tax-calculator.html');
  await select('#taxYear',2026);await select('#filingStatus','single');await fill('#revenue',400);await text('#r_seTax','$0');
  await fill('#revenue',100000);await fill('#w2wages',184500);await text('#bt_ssTax','$0');await text('#bt_mcTax','$2,678');
 });
 await check('estimated-payment',async()=>{
  await start(1440,900);await go('/quarterly-payments.html');
  await fill('#priorYearTax',10000);await fill('#priorYearAGI',100000);await select('#sh_status','mfs');await click('button[onclick="calculate()"]');await text('#q1amt','$2,750');
 });
 await check('child-credit',async()=>{
  await start(1440,900);await go('/ctc-estimator.html');
  await fill('#children',1);await fill('#odc',1);await fill('#magi',200001);await fill('#earned',20000);await fill('#taxLiab',1000);await text('#rTotal','$2,650');
  await page.locator('#foreignExclusion').check();await text('#rRef','$0');
 });
 await check('eitc',async()=>{
  await start(1440,900);await go('/eitc-calculator.html');
  await select('#kids',1);await fill('#earned',5000);await fill('#agi',25000);await text('#amt','$1,700');
  await fill('#invest',12201);await text('#amt','$0');
 });
 await check('qbi',async()=>{
  await start(1440,900);await go('/qbi-deduction-calculator.html');
  await select('#filingStatus','single');await fill('#taxableIncome',239250);await fill('#qbi',100000);await fill('#w2Wages',0);await click('#sstbToggle');await text('#output .result-amount','$5,000');
  await fill('#taxableIncome',276750);await text('#output .result-amount','$0');
 });
 await check('amt',async()=>{
  await start(1440,900);await go('/amt-calculator.html');
  await select('#amtYear',2025);await select('#filing','mfj');await fill('#taxableIncome',700000);await fill('#regularTax',140000);await text('#rAMT','$12,858');
 });
 await check('schedule-1a',async()=>{
  await start(1440,900);await go('/no-tax-on-tips-calculator.html');
  await fill('#tips',10000);await fill('#magi',150999);await page.locator('#confirmEligible').check();await text('#amt','$10,000');await fill('#magi',151000);await text('#amt','$9,900');await click('#segStatus [data-v="mfs"]');await text('#amt','$0');
  await go('/no-tax-on-overtime-calculator.html');await fill('#ot',15000);await click('#segMode [data-v="total"]');await page.locator('#confirmEligible').check();await text('#amt','$5,000');
  await go('/car-loan-interest-calculator.html');await fill('#interest',10000);await fill('#magi',100001);for(let i=1;i<=5;i++)await page.locator('#e'+i).check();await text('#amt','$9,800');
 });
 await check('calendar',async()=>{
  await start(390,844);await go('/deadlines.html');assert.ok(await page.locator('#filing-season-summary').isVisible());assert.ok(await page.locator('#tax-deadline-reference-2026').isVisible());await click('button[data-year="2027"]');assert.ok(await page.locator('button[data-year="2027"].on').count());await click('#calVBtn');await click('#listVBtn');
 });
 }finally{
  fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({checks,pageErrors:errors},null,2));
  fs.writeFileSync(path.join(out,'performance.json'),JSON.stringify(performance,null,2));
  await browser.close();
 }
 assert.ok(checks.every(c=>c.status==='passed')&&errors.length===0,'Browser acceptance failed; inspect checks.json.');
 assert.ok(reports.every(r=>r.findings.every(f=>!['serious','critical'].includes(f.impact))),'Serious accessibility findings; inspect accessibility.json.');
}
main().catch(err=>{console.error(err.message);process.exitCode=1;}).finally(()=>server.close());
