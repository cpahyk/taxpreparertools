'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
async function main(){
 const meta=JSON.parse(fs.readFileSync('converter/latest.json','utf8'));
 const file='converter/PDF_to_QBO_Converter.exe';
 assert.ok(Number.isSafeInteger(meta.size)&&meta.size>0);
 assert.match(meta.sha256,/^[a-f0-9]{64}$/);
 assert.equal(fs.statSync(file).size,meta.size,'Tracked installer size differs from metadata');
 const digest=crypto.createHash('sha256');
 for await(const chunk of fs.createReadStream(file))digest.update(chunk);
 assert.equal(digest.digest('hex'),meta.sha256,'Tracked installer digest differs from metadata');
 console.log('Tracked installer '+meta.version+': '+meta.size+' bytes; SHA-256 matches metadata. Publisher authenticity not established.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
