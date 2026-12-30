'use strict';
// No network or real installer execution: exercise the exact release verifier
// with synthetic response bodies and an approved-format test URL.
const test=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {verifyInstaller}=require('./build-public-site.cjs');
const raw='https://github.com/cpahyk/taxpreparertools/releases/download/fixture/PDF_to_QBO_Converter.exe';
const payload=Buffer.from('synthetic installer fixture');
const meta={size:payload.length,sha256:crypto.createHash('sha256').update(payload).digest('hex')};
async function mocked(t,responses,check){
 const original=global.fetch;
 let calls=0;
 global.fetch=async()=>{assert.ok(calls<responses.length,'Unexpected additional fetch');const result=responses[calls++];if(result instanceof Error)throw result;return result;};
 try{await check(()=>calls);}finally{global.fetch=original;}
}
test('temporary HTTP response is retried and exact bytes are verified',async t=>{
 await mocked(t,[new Response(null,{status:503}),new Response(payload)],async count=>{
  assert.equal(await verifyInstaller(raw,meta),raw);assert.equal(count(),2);
 });
});
test('temporary network failure is retried',async t=>{
 await mocked(t,[new TypeError('synthetic network error'),new Response(payload)],async count=>{
  assert.equal(await verifyInstaller(raw,meta),raw);assert.equal(count(),2);
 });
});
test('permanent HTTP failure is not retried',async t=>{
 await mocked(t,[new Response(null,{status:404})],async count=>{
  await assert.rejects(verifyInstaller(raw,meta),/HTTP 404/);assert.equal(count(),1);
 });
});
test('unauthorized redirects are rejected without retry',async t=>{
 await mocked(t,[new Response(null,{status:302,headers:{location:'https://example.invalid/payload'}})],async count=>{
  await assert.rejects(verifyInstaller(raw,meta),/Unapproved installer redirect/);assert.equal(count(),1);
 });
});
test('same-size corrupt payload is rejected without retry',async t=>{
 await mocked(t,[new Response(Buffer.alloc(payload.length,0))],async count=>{
  await assert.rejects(verifyInstaller(raw,meta),/integrity mismatch/);assert.equal(count(),1);
 });
});
test('persistent temporary failure stops after three attempts',async t=>{
 await mocked(t,Array.from({length:3},()=>new Response(null,{status:503})),async count=>{
  await assert.rejects(verifyInstaller(raw,meta),/HTTP 503/);assert.equal(count(),3);
 });
});
