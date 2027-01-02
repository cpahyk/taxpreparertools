'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('reasonable-compensation-calculator.html','utf8');
const start=html.indexOf('const $ = (id) => document.getElementById(id);');
const end=html.indexOf('// Wire up inputs',start);
assert.ok(start>=0 && end>start);
function fixture(profit='',wages=''){
  const elements={
    industry:{value:'fixture',selectedIndex:0,options:[{dataset:{base:'100000'},textContent:'Synthetic occupation'}]},
    state:{selectedIndex:0,options:[{dataset:{mult:'1'},textContent:'Fixture'}]},
    experience:{value:'10'},hours:{value:'40'},
    seniority:{querySelectorAll:()=>[{classList:{contains:()=>true},dataset:{mult:'1',label:'Senior'}}]},
    profit:{value:profit},currentComp:{value:wages},output:{innerHTML:''},
  };
  const context=vm.createContext({document:{getElementById:id=>elements[id]}});
  vm.runInContext(html.slice(start,end),context);
  return {compute:()=>vm.runInContext('compute()',context),render:()=>{vm.runInContext('render()',context);return elements.output.innerHTML;}};
}
test('market estimate is independent of profit and existing wages',()=>{
  for(const [profit,wages] of [['',''],['50000','20000'],['0','0'],['-10000','70000'],['1000000','300000']]){
    const r=fixture(profit,wages).compute();
    assert.equal(r.lo,80000);assert.equal(r.mid,100000);assert.equal(r.hi,130000);
  }
});
test('blank and invalid wages are distinct from explicit zero',()=>{
  for(const wages of ['', '-1','Infinity','invalid']){
    const r=fixture('50000',wages).compute();
    assert.equal(r.currentComp,null);assert.equal(r.riskLevel,'neutral');
    assert.equal(r.riskTitle,'Comparison unavailable');
  }
  const zero=fixture('','0');
  assert.equal(zero.compute().currentComp,0);
  assert.match(zero.render(),/Comparison to your current W-2/);
  assert.equal(fixture('','50000').compute().riskTitle,'Below estimated midpoint');
  assert.equal(fixture('','100000').compute().riskTitle,'At or above estimated midpoint');
});
test('profit comparison subtracts midpoint once, including losses and zero',()=>{
  const positive=fixture('50000','20000').render();
  assert.match(positive,/Illustrative remaining profit: <strong>-\$50,000<\/strong>/);
  assert.match(fixture('0','').render(),/Illustrative remaining profit: <strong>-\$100,000<\/strong>/);
  assert.match(fixture('-10000','').render(),/Illustrative remaining profit: <strong>-\$110,000<\/strong>/);
  assert.doesNotMatch(fixture('','0').render(),/Separate profit planning illustration/);
});
