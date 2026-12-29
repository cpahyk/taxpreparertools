'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync('assets/js/tax-planning-math.js','utf8'),ctx);
const m=ctx.TaxPlanningMath,close=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' != '+b);
const p=(profit,ssWages=0,medicareWages=ssWages,status='single')=>m.payroll({year:2026,status,profit,ssWages,medicareWages});
close(p(400).regular,0);close(p(500).regular,500*.9235*.153);
close(p(100000,184500).ss,0);close(p(100000,184500).medicare,2678.15);
close(p(0,250000).additionalWages,450);close(p(0,250000).additionalSE,0);
close(p(100000,250000).additionalSE,831.15);
close(p(100000,250000).deduction,1339.075);
close(m.priorTarget(10000,100000,'mfs'),11000);close(m.priorTarget(10000,75000,'mfs'),10000);
close(m.priorTarget(10000,150000,'single'),10000);
close(m.currentTarget(10000,1000),9000);close(m.currentTarget(1000,1),0);
close(m.preferential({year:2026,status:'single',taxable:60000,qualified:20000}).tax,1582.5);
close(m.preferential({year:2025,status:'single',taxable:48000,qualified:10000}).tax,0);
const q=fs.readFileSync('quarterly-payments.html','utf8'),s=fs.readFileSync('se-tax-calculator.html','utf8'),f=fs.readFileSync('federal-tax-estimator.html','utf8');
assert.doesNotMatch(q,/Jun(?:e)? 16/);assert.doesNotMatch(s,/aria-label="Filing Status">\$1/);
assert.match(f,/Math.max\(0,incomeTax-credits\)\+seTax\+additionalMedicare/);
assert.match(f,/Preferential-rate tax/);
for(const html of [q,s,f])assert.match(html,/assets\/js\/tax-planning-math\.js/);
console.log('Tax planning formula and source regressions passed.');

close(m.payroll({year:2027,status:'single',profit:100000,ssWages:192300,medicareWages:192300}).ss,0);
close(m.preferential({year:2027,status:'single',taxable:60000,qualified:20000}).tax,1342.5);

vm.runInNewContext(f.slice(f.indexOf('function illustrativePaymentDates('),f.indexOf('function handleTaxYearChange(')),ctx);
assert.equal(ctx.illustrativePaymentDates(2025)[1],'Jun 16, 2025');
assert.equal(ctx.illustrativePaymentDates(2027)[3],'Jan 18, 2028 (projected)');
