/* Planning estimates, not tax return preparation. IRS Rev. Proc. 2024-40,
2025-32, Schedule SE, Form 8959 and Pub. 505. Nonfarm regular method only. */
(function(root){
'use strict';
const base={2025:176100,2026:184500,2027:192300};
const thresholds={single:200000,mfj:250000,mfs:125000,hoh:200000};
const gains={2025:{single:[48350,533400],mfj:[96700,600050],mfs:[48350,300000],hoh:[64750,566700]},2026:{single:[49450,545500],mfj:[98900,613700],mfs:[49450,306850],hoh:[66200,579600]},2027:{single:[51050,563200],mfj:[102100,633600],mfs:[51050,316800],hoh:[68350,598400]}};
const money=n=>Number.isFinite(n)&&n>=0&&n<=1e9;
function payroll({year,status,profit,ssWages,medicareWages}){
 if(!base[year]||!Object.hasOwn(thresholds,status)||![profit,ssWages,medicareWages].every(money))throw Error('Invalid payroll inputs');
 const net=profit*.9235;
 // Ordinary nonfarm method: no Schedule SE liability below $400 net earnings.
 const earnings=net>=400?net:0;
 const ss=Math.min(earnings,Math.max(0,base[year]-ssWages))*.124;
 const medicare=earnings*.029;
 const threshold=thresholds[status];
 const additionalWages=Math.max(0,medicareWages-threshold)*.009;
 const additionalSE=Math.max(0,earnings-Math.max(0,threshold-medicareWages))*.009;
 return {net,earnings,ss,medicare,regular:ss+medicare,deduction:(ss+medicare)/2,additionalWages,additionalSE};
}
function priorTarget(tax,agi,status){
 if(!money(tax)||!money(agi)||!Object.hasOwn(thresholds,status))throw Error('Invalid prior-year inputs');
 return tax*(agi>(status==='mfs'?75000:150000)?1.1:1);
}
function currentTarget(tax,withheld){
 if(!money(tax)||!money(withheld))throw Error('Invalid current-year inputs');
 return tax-withheld<1000?0:tax*.9;
}
function preferential({year,status,taxable,qualified}){
 if(!gains[year]||!Object.hasOwn(gains[year],status)||![taxable,qualified].every(money))throw Error('Invalid capital gain inputs');
 const amount=Math.min(taxable,qualified),ordinary=taxable-amount;
 const [zero,mid]=gains[year][status];
 const zeroPart=Math.min(amount,Math.max(0,zero-ordinary));
 const midPart=Math.min(amount-zeroPart,Math.max(0,mid-Math.max(zero,ordinary)));
 return {ordinary,amount,tax:midPart*.15+(amount-zeroPart-midPart)*.20};
}
root.TaxPlanningMath=Object.freeze({payroll,priorTarget,currentTarget,preferential,money});
})(typeof window==='undefined'?globalThis:window);
