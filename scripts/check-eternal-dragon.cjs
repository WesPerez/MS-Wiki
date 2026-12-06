// Reproduce an external workbook, then cross-check the existing replacement engine.
const assert=require('node:assert/strict');
const d=require('../docs/assets/data/eternal-dragon-cases.json');
const calc=require('../docs/assets/calculator-core.js');
let maxDifference=0;
for(const s of d.stars){
  const a=d.assumptions,b=d.base;
  const e={main:100+2*s.eternalStat+2*a.eternalFlameMainPerItem+a.setAll,sub:100+2*s.eternalStat+a.setAll,mainPct:2*(a.mainPotentialPerItem+a.additionalMainPerItem+a.flameAllPctPerItem),subPct:2*a.flameAllPctPerItem,attack:2*(6+s.eternalAttack+a.eternalSlotsPerItem*a.scrollAttack)+a.setAttack,boss:a.setBoss,ied:'5,5'};
  const g={main:100+s.dragonStat+a.dragonFlameMain,sub:100+s.dragonStat,mainPct:a.mainPotentialPerItem+a.additionalMainPerItem+a.flameAllPctPerItem,subPct:a.flameAllPctPerItem,attack:200+s.dragonAttack+a.dragonSlots*a.scrollAttack,boss:30,ied:'30'};
  for(const [i,ied] of d.baselineIed.entries()){
    const manual=(eq,remaining,round)=>{
      const m=round((b.mainBase+eq.main)*(1+(b.mainPct+eq.mainPct)/100)+b.fixedMain);
      const sub=round((b.subBase+eq.sub)*(1+(b.subPct+eq.subPct)/100)+b.fixedSub);
      const attack=round((b.attackBase+eq.attack)*(1+b.attackPct/100));
      return (4*m+sub)*attack*(1-a.defense/100*(1-ied/100)*remaining);
    };
    const workbook=(manual(e,.95*.95,Math.floor)/manual(g,.7,Math.floor)-1)*100;
    assert.ok(Math.abs(workbook-s.expected[i])<1e-7,`Workbook ${s.stars}/${ied}: ${workbook}`);
    const profile={...b,main:b.mainBase*(1+b.mainPct/100)+b.fixedMain,sub:b.subBase*(1+b.subPct/100)+b.fixedSub,attack:b.attackBase*(1+b.attackPct/100),ied,critRate:100,critDamage:80,final:0};
    const before=calc.replace(profile,{},g),after=calc.replace(profile,{},e);
    const core=calc.compare(before,after,{boss:true,defense:a.defense}).gain;
    const direct=(manual(e,.95*.95,n=>n)/manual(g,.7,n=>n)-1)*100;
    assert.ok(Math.abs(core-direct)<1e-10,`Core mismatch ${s.stars}/${ied}`);
    const replaced=calc.replace(before,g,e);
    assert.ok(Math.abs(calc.compare(before,replaced,{boss:true,defense:a.defense}).gain-core)<1e-10);
    maxDifference=Math.max(maxDifference,Math.abs(core-workbook));
    console.log(`${s.stars} stars / baseline IED ${ied}: rounded ${workbook.toFixed(5)}%, core ${core.toFixed(5)}%`);
  }
}
assert.ok(maxDifference<.009);
console.log(`12 workbook cases verified; max rounding difference ${maxDifference.toFixed(6)} percentage points`);
