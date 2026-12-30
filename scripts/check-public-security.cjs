'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const ai=read('ai-assistant.html'),pdf=read('pdf-insight.html'),home=read('index.html'),privacy=read('privacy.html');
assert.doesNotMatch(pdf,/pdf\.js\/3\.11\.174/);
assert.match(pdf,/pdfjs-dist@6\.5\.438\/legacy\/build\/pdf\.min\.mjs/);
assert.match(pdf,/pdfjs-dist@6\.5\.438\/legacy\/build\/pdf\.worker\.min\.mjs/);
assert.match(pdf,/isEvalSupported:false/);
assert.match(pdf,/if\(pdf\.numPages!==1\)throw/);
assert.match(pdf,/await task\.destroy\(\)/);
assert.doesNotMatch(home,/googletagmanager|clarity\.ms|gtag\('config'/);
assert.doesNotMatch(privacy,/we do not use Google Analytics|processed securely by Stripe/);
assert.match(privacy,/Anthropic/);
assert.match(privacy,/Formspree/);
assert.match(privacy,/id="advertising-disclosure"/);
assert.equal(read('ads.txt'),'# No third-party ad sellers.\n');
for(const file of require('./public-site-files.json').filter(p=>p.endsWith('.html')||p.endsWith('.js'))){
 const source=read(file);
 assert.doesNotMatch(source,/pagead2\.googlesyndication\.com|adsbygoogle|googleadservices\.com|google-adsense-account/i,file+' unapproved source advertising code');
}
assert.match(ai,/conversationHistory\.length=0/);
assert.match(ai,/activeRequest\?\.abort\(\)/);
assert.doesNotMatch(ai,/setTimeout\(\(\) => sendMessage/);
assert.doesNotMatch(ai,/decodeURIComponent\(q\)/);
const fn=ai.slice(ai.indexOf('function addMessage('),ai.indexOf('function addTyping('));
assert.doesNotMatch(fn,/innerHTML|insertAdjacentHTML/);
class Node {
 constructor(){this.children=[];this.textContent='';}
 appendChild(node){this.children.push(node);return node;}
 set innerHTML(_){throw Error('Untrusted HTML insertion');}
}
const messages=new Node();
const ctx={document:{getElementById:()=>messages,createElement:()=>new Node()},Date,String,Array};
vm.runInNewContext(fn,ctx);
const input='<img src=x onerror=throwError()>',reply='<script>untrusted()</script>';
for(const [role,text] of [['user',input],['ai',reply]]){
 const node=ctx.addMessage(role,text,[input]);
 assert.equal(node.children[1].children[0].textContent,text);
}
assert.equal(messages.children.length,2);
console.log('Public security regression checks passed (source and synthetic DOM).');

assert.match(pdf,/td\.textContent=String\(value\)/);
assert.doesNotMatch(pdf,/tr\.innerHTML\s*=/);
assert.match(pdf,/function clearDocumentResults\(/);
assert.match(ai,/document\.getElementById\('inputContext'\)\.replaceChildren\(\)/);
