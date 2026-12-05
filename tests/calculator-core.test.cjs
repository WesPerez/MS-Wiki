const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../docs/assets/calculator-core.js');
const profile={main:50000,sub:5000,mainPct:300,subPct:100,fixedMain:20000,fixedSub:0,attack:4000,attackPct:100,fixedAttack:0,damage:100,boss:300,normal:50,critRate:100,critDamage:80,ied:95,final:80};
const target={boss:true,defense:300};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
test('independently derived marginal gains for a fixed template',()=>{
  for(const [change,expected]of[[{main:100},.780487804878],[{mainPct:1},.146341463415],[{attack:10},.5],[{attackPct:1},.5],[{boss:10},2],[{critDamage:1},.46511627907],[{ied:'30'},5.29411764706],[{final:'10'},10]]){
    close(C.compare(profile,C.replace(profile,{},change),target).gain,expected);
  }
});
test('no change, old/new reversal, fixed attack and independent sources',()=>{
  const old={main:100,mainPct:9,attack:20,ied:'20,30',final:'10'},next={main:170,mainPct:12,attack:35,ied:'40',final:'15'};
  const after=C.replace(profile,old,next),back=C.replace(after,next,old);
  for(const key of Object.keys(profile))close(back[key],profile[key]);
  close(C.compare(profile,C.replace(profile,old,old),target).gain,0);
  close(C.replace({...profile,attack:4100,fixedAttack:100},{},{attackPct:1}).attack,4120);
  close(C.replaceIed(95,[],[30]),96.5);
  close(C.replaceFinal(80,[],[10]),98);
});
test('boss and normal damage are distinct; crit rate caps at 100',()=>{
  const p=C.replace(profile,{}, {boss:10});close(C.compare(profile,p,{boss:false,defense:10}).gain,0);
  close(C.compare(profile,C.replace(profile,{}, {critRate:5}),target).gain,0);
  assert.equal(C.compare({...profile,ied:0},{...profile,ied:30},target).gain,null);
});
test('rejects invalid source lists, impossible removals and invalid farming input',()=>{
  assert.throws(()=>C.replaceIed(95,[100],[]));assert.throws(()=>C.replaceIed(10,[50],[]));
  assert.throws(()=>C.replaceFinal(10,[],[NaN]));
  assert.throws(()=>C.farm({kills:100,hours:0,baseExp:1,baseMeso:1,bagRate:100,pickup:100,expMultiplier:1,mesoMultiplier:1}));
});
test('OCR text extraction handles traditional Chinese, full-width text, totals and separate source lines',()=>{
  const r=C.parseText('DEX : +100\n全屬性 : +6%\n攻擊力 : +12\nBOSS怪物攻擊時傷害 : +30%\n無視怪物防禦率 : +30%\n無視怪物防禦率 : +20%\n爆擊傷害 : +8%');
  assert.deepEqual(r.values,{main:100,allPct:6,attack:12,boss:30,critDamage:8,ied:'30,20'});
  assert.equal(C.parseText('全屬性 : +20').values.allPct,undefined);
  assert.equal(C.parseText('ＤＥＸ : ５０,０００','profile').values.main,50000);
  assert.deepEqual(C.parseText('爆擊率 100%     BOSS怪物攻擊時傷害 300%','profile').values,{critRate:100,boss:300});
  assert.equal(C.parseText('魔法攻擊力 : 300','profile').values.attack,undefined);
  assert.deepEqual(C.parseText('最終傷害 80%    傷害 100%','profile').values,{final:80,damage:100});
  assert.equal(C.parseText('攻擊力:100\n攻擊力增加量:+123456','equipment').values.attack,100);
});
test('boss sorting separates daily, scored, unscored high-tier and announced entries',()=>{
  const d=require('../docs/assets/data/bosses.json');const sorted=d.rows.slice().sort(C.bossOrder);
  const groups=sorted.map(C.bossGroup);assert.deepEqual(groups,groups.slice().sort());
  const scored=sorted.filter(x=>x.s4);assert.equal(scored[0].s4.points,100);
  assert.ok(sorted.findIndex(x=>x.boss==='史乌'&&x.difficulty==='极限')>sorted.findIndex(x=>x.boss==='残暴炎魔'&&x.difficulty==='混沌'));
});
test('money bag probability and amount are separate dimensions',()=>{
  const p={kills:10000,hours:1,baseExp:1,expMultiplier:1,baseMeso:1950,bagRate:60,pickup:100,mesoMultiplier:1};
  close(C.farm(p).meso,11700000);close(C.farm({...p,bagRate:100}).meso,19500000);
});
test('versioned reference snapshots have complete, renderable records',()=>{
  const levels=require('../docs/assets/data/levels.json'),bosses=require('../docs/assets/data/bosses.json');
  assert.deepEqual(levels.experience.map(x=>x.level),Array.from({length:40},(_,i)=>260+i));
  assert.ok(levels.experience.every(x=>BigInt(x.next)>0n));
  assert.equal(levels.monsters.length,34);
  assert.ok(bosses.rows.every(r=>r.boss&&r.difficulty&&Array.isArray(r.sources)&&r.sources.length&&Array.isArray(r.representativeDrops)));
  assert.equal(new Set(bosses.rows.map(r=>r.boss+'|'+r.difficulty)).size,bosses.rows.length);
});
