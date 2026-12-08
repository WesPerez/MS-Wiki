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
  assert.ok(sorted.findIndex(x=>x.boss==='史乌'&&x.difficulty==='终极')>sorted.findIndex(x=>x.boss==='残暴炎魔'&&x.difficulty==='混沌'));
});
test('money bag probability and amount are separate dimensions',()=>{
  const p={kills:10000,hours:1,baseExp:1,expMultiplier:1,baseMeso:1950,bagRate:60,pickup:100,mesoMultiplier:1};
  close(C.farm(p).meso,11700000);close(C.farm({...p,bagRate:100}).meso,19500000);
});
test('versioned reference snapshots have complete, renderable records',()=>{
  const levels=require('../docs/assets/data/levels.json'),bosses=require('../docs/assets/data/bosses.json');
  assert.deepEqual(levels.experience.map(x=>x.level),Array.from({length:40},(_,i)=>260+i));
  assert.ok(levels.experience.every(x=>BigInt(x.next)>0n));
  assert.equal(levels.monsters.length,71);
  assert.equal(new Set(levels.monsters.map(m=>m.id)).size,71);
  assert.equal(new Set(levels.monsters.flatMap(m=>m.maps)).size,187);
  assert.equal(levels.monsters.length+levels.excluded.length,277);
  assert.ok(levels.monsters.every(m=>m.level>=260&&m.exp>0&&m.hp>0&&/[\u3400-\u9fff]/.test(m.name)&&m.maps.length&&m.nameStatus));
  for(const m of levels.monsters){close(m.baseMesoMin,m.level*6);close(m.baseMesoMax,m.level*9);close(m.baseMesoAverage,m.level*7.5);close(m.baseMesoExpectedAt60Percent,m.level*4.5);}
  assert.ok(bosses.rows.every(r=>r.boss&&r.difficulty&&Array.isArray(r.sources)&&r.sources.length&&Array.isArray(r.representativeDrops)));
  assert.equal(new Set(bosses.rows.map(r=>r.boss+'|'+r.difficulty)).size,bosses.rows.length);
});

test('TMS name evidence keeps unresolved IDs and historical bosses out of current claims',()=>{
  const levels=require('../docs/assets/data/levels.json'),bosses=require('../docs/assets/data/bosses.json');
  assert.deepEqual(levels.monsters.filter(m=>m.nameStatus==='provisional-zh').map(m=>m.id).sort(),[8645485,8645486]);
  const community=levels.monsters.filter(m=>m.nameStatus==='TMS-community-correlated');
  assert.equal(community.length,36);
  assert.ok(community.every(m=>m.traditionalName&&m.nameSource&&m.nameSourceCell&&m.nameEvidence?.checkedAt));
  assert.equal(levels.monsters.find(m=>m.id===8645365).traditionalName,'墨影蝶');
  assert.equal(levels.monsters.find(m=>m.id===8645294).traditionalName,'安格洛近距型試驗機');
  const historical=bosses.rows.filter(b=>b.boss==='培罗德');
  assert.equal(historical.length,4);
  assert.ok(historical.every(b=>b.availability==='removed'&&b.removedAt==='2026-04-08'&&b.aliases.includes('培洛德')&&C.bossGroup(b)===4));
  assert.ok(historical.every(b=>!b.sources.some(url=>url.includes('eventadid=20389'))));
  assert.ok(bosses.rows.filter(b=>b.boss==='贝萝娜').every(b=>b.availability==='announced'));
  assert.deepEqual(levels.mesosReference.byLevel.map(r=>r.level),Array.from({length:40},(_,i)=>260+i));
  assert.deepEqual({...levels.mesosReference.byLevel[0]}, {level:260,minPerBag:1560,maxPerBag:2340,averagePerBag:1950,expectedPerKillAt60Percent:1170,status:'overseas-formula-estimate'});
});

test('reviewed game images match manifest hashes and current labels',()=>{
  const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
  const assets=path.resolve(__dirname,'../docs/assets'),visuals=require('../docs/assets/data/visuals.json');
  const levels=require('../docs/assets/data/levels.json'),bosses=require('../docs/assets/data/bosses.json');
  for(const m of levels.monsters)assert.ok(visuals.monsters[m.id]?.image,`Missing monster ${m.id}`);
  for(const b of bosses.rows){assert.ok(visuals.bosses[b.boss]||Object.values(visuals.bosses).some(x=>x.aliases?.includes(b.boss)),`Missing boss mapping ${b.boss}`);for(const name of [...(b.representativeDrops||[]),...(b.additionalDrops||[]),...(b.publishedRewards||[]),...(b.currentCommunityRewards||[]).map(r=>r.name),...(b.officialCurrentRewards||[]).map(r=>r.name)]){assert.ok(visuals.items[name]?.image,`Missing item image ${name}`);assert.ok(visuals.items[name]?.description,`Missing item description ${name}`);}}
  for(const [name,r] of Object.entries(visuals.items)){for(const member of r.members||[]){assert.ok(visuals.items[member]?.image,`Missing ${name} member ${member}`);assert.ok(visuals.items[member]?.description,`Missing member description ${member}`);}}
  const seen=new Set();
  for(const record of ["monsters","bosses","items","skills","npcs","jobs","systems"].flatMap(group=>Object.values(visuals[group]||{}))){
    if(!record.image||seen.has(record.image))continue;seen.add(record.image);
    assert.match(record.image,/^(?:game\/[\w-]+|professions\/[\w-]+|entities\/[\w/-]+)\.png$/);
    const bytes=fs.readFileSync(path.join(assets,record.image));
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),record.sha256,record.image);
  }
  assert.ok(seen.size>=236,'Existing image coverage must not regress');
});

test('current boss HP and rewards retain evidence and never revive historical estimates',()=>{
  const {rows}=require('../docs/assets/data/bosses.json');
  for(const b of rows){
    const label=b.boss+' '+b.difficulty;
    assert.ok(!b.currentHpEstimate,`Historical approximation remains current: ${label}`);
    if(b.currentCommunityHp){
      assert.ok(C.bossGroup(b)<3,label);
      assert.equal(b.hpEvidence.status,'current-community-reference',label);
      assert.ok(b.currentCommunitySource?.url,label);
      assert.equal(b.currentCommunityHp,b.currentCommunityPhases.reduce((sum,p)=>sum+p.hp,0),label);
      assert.deepEqual(b.hpEvidence.cells,b.currentCommunityPhases.map(p=>p.cell),label);
    }
    const rewards=b.currentCommunityRewards||[];
    assert.equal(new Set(rewards.map(r=>r.name+'|'+r.cell)).size,rewards.length,label);
    for(const r of rewards){
      assert.ok(b.currentCommunitySource?.sheet,label);
      assert.match(r.cell,/^[A-Z]+\d+$/,label);
      assert.ok(r.quantity==null||Number.isFinite(r.quantity)&&r.quantity>0,label);
    }
    for(const r of b.officialCurrentRewards||[])assert.match(r.source,/^https:\/\/maplestory-event\.beanfun\.com\//);
  }
  for(const [boss,difficulty] of [['受选的赛莲','终极'],['黑魔法师','终极'],['浓姬','普通'],['灿烂的凶星','普通'],['梅琳','普通'],['梅琳','困难']]){
    const b=rows.find(b=>b.boss===boss&&b.difficulty===difficulty);assert.ok(b, boss);assert.ok(!b.currentCommunityHp,boss);assert.ok(b.currentCommunityCaveats?.length,boss);
  }
  for(const [difficulty,cell]of[['普通','D57'],['困难','D109']]){
    const b=rows.find(b=>b.boss==='林波'&&b.difficulty===difficulty);assert.ok(!b.currentCommunityHp);assert.ok(b.currentCommunityPhases.some(p=>p.cell===cell&&p.name==='幽灵D'));
  }
  assert.equal(C.bossGroup(rows.find(b=>b.boss==='凯伊')),4);
  const moon=rows.filter(b=>b.officialCurrentRewards?.some(r=>r.name==='玲珑月光药水'));
  assert.deepEqual(moon.map(b=>b.boss).sort(),['受选的赛莲','监视者卡洛斯','咖凌','最初的敌对者'].sort());assert.ok(moon.every(b=>b.difficulty==='终极'));
});

test('real TMS applied blocks stop before breakdown sources and preserve unknowns',()=>{
  const r=C.parseBreakdown('[套用中的數值]\n基本數值 : 4731\n% 數值 : 185%\n% 未套用數值 : 27940\n[基本數值]\n基本 : 1463\n技能 : 477\n[% 數值]\n技能 : 10%\n裝備道具 : 175%\n[% 未套用數值]\nHEXA能力值 : 1600');
  assert.deepEqual(r.values,{base:4731,pct:185,fixed:27940});assert.ok(r.missing.includes('total'));
  const a=C.parseBreakdown('[套用中的數值]\n基本數值 : 2060\n% 數值 : 99%\n[基本數值]\n技能 : 353\n[% 數值]\n技能 : 26%','attack');
  assert.deepEqual(a.values,{base:2060,pct:99});assert.ok(a.missing.includes('fixed'));
  assert.equal(C.parseBreakdown('合计4357\n基础值2594\n百分比68%','attack').values.fixed,undefined);
  close(C.validateBreakdown({total:41423,base:4731,pct:185,fixed:27940}).residual,-.35);
  assert.doesNotThrow(()=>C.validateBreakdown({total:40090,base:10000,pct:300,fixed:0}));
  assert.throws(()=>C.validateBreakdown({total:40090,base:1000,pct:300,fixed:0}));
});
test('independent bases keep rounded totals and fixed stat changes independent',()=>{
  const p={...profile,main:41423,mainBase:4731,mainPct:185,fixedMain:27940};
  close(C.replace(p,{},{}).main,p.main);close(C.replace(p,{},{main:100}).main-p.main,285);
  close(C.replace(p,{},{mainPct:1}).main-p.main,47.31);close(C.replace(p,{},{fixedMain:100}).main-p.main,100);
  const q=C.replace(p,{},{all:10});close(q.main-p.main,28.5);close(q.sub-p.sub,20);
  close(C.replace(profile,{},{fixedAttack:10}).attack,4010);
  close(C.factors(profile,{...target,skillIed:'30'}).defense,.895);
  close(C.compare({...profile,critRate:50},profile,{...target,guaranteedCrit:true}).gain,0);
});
test('TMS gear totals, potentials, attack type and unsafe OCR records',()=>{
  const eye1=C.parseText('STR +85 (15 +66 +4)\nDEX +113 (15 +66 +5 +27)\n全屬性 +2% (0% +2%)\n攻擊力 +33 (3 +21 +9)\n魔法攻擊力 +37 (3 +21 +13)\nLUK +13%\n物理攻擊力 +11');
  assert.deepEqual(eye1.values,{sub:85,main:113,allPct:2,attack:44});
  const eye2=C.parseText('STR +96 (15 +66 +15)\nDEX +114 (15 +66 +33)\n攻擊力 +41 (3 +21 +17)\n魔法攻擊力 +24 (3 +21)\nDEX +13%\nINT +10%\nDEX +10%\nINT +15\nDEX +3%\n物理攻擊力 +11');
  assert.deepEqual(eye2.values,{sub:96,main:114,attack:52,mainPct:26});
  const bow=C.parseText('STR +295 (150 +145)\nDEX +360 (150 +145 +32 +33)\n攻擊力 +694 (318 +246 +72 +58)\n傷害 +1%\nBOSS怪物傷害 +32%\n無視怪物防禦率 +20%\n物理攻擊力 +13%\n傷害 +10%\n攻擊Boss怪物時傷害 +40%\n魔法攻擊力 +10%\nDEX +7%\n靈魂武器\nLv.58 (攻擊力/魔力: +78)\n爆擊機率 +3%');
  assert.deepEqual(bow.values,{sub:295,main:360,attack:694,damage:11,boss:72,attackPct:13,mainPct:7,ied:'20'});assert.ok(bow.warnings.length);
  assert.equal(C.parseText('攻擊力 +41\nSET\n2套裝效果\n攻擊力 +20').blocked,true);
  const bad=C.parseText('DEX 4113 (15 +66 +5 +27)\nBOSS傷害 +368\n全屬性 +18 (0% +1%)');
  assert.deepEqual(bad.values,{});assert.equal(bad.warnings.length,3);
  assert.deepEqual(C.parseText('NORMAL MONSTER DAMAGE : 50%\nIGNORE ENEMY DEFENSE : 95%','profile').values,{normal:50,ied:95});
  assert.deepEqual(C.parseText('屬性攻擊力 39122246 傷害 115.25%\n最終傷害 100.70% Boss怪物傷害 267.50%','profile').values,{damage:115.25,final:100.7,boss:267.5});
});

test('short OCR labels preserve applied totals without inventing missing fields',()=>{
 assert.deepEqual(C.parseBreakdown('[套用中的數值]\n基本值:2060\n%值:99%','attack').values,{base:2060,pct:99});
 assert.deepEqual(C.parseBreakdown('[套用中的數值]\n基本值:2060 ABILITY\n%值:99%','attack').values,{pct:99});
 assert.deepEqual(C.parseBreakdown('[套用中的数值]\n基本数值:4731\n%值:185%\n%未套用值:27940\n[基本值]\n基本:1463').values,{base:4731,pct:185,fixed:27940});
 for(const total of [41203,44090])assert.throws(()=>C.validateBreakdown({total,base:4731,pct:185,fixed:27940}),/无法还原/);
});

test('applied labels recover missing OCR punctuation without merging background digits',()=>{
 const block=rows=>'[套用中的數值]\n'+rows+'\n[基本數值]\n技能:999\n[%數值]\n裝備:175%';
 for(const row of ['值:185%','數值:185%','%值185%','%數值:185','% 數值 : 185%']){
  assert.deepEqual(C.parseBreakdown(block('基本值:5687\n'+row+'\n%未套用值:27940')).values,{base:5687,pct:185,fixed:27940},row);
 }
 for(const row of ['基本數值:21040秒5%Bu','%未套用數值:240 109','值:185','基本值:2104%','%未套用值:240%']){
  assert.deepEqual(C.parseBreakdown(block(row)).values,{},row);
 }
 assert.deepEqual(C.parseBreakdown(block('基本值:2104\n%數值:113%')).values,{base:2104,pct:113});
 assert.deepEqual(C.parseBreakdown(block('基本值:2104\n基本值:21040\n基本值:2104\n%值:113%')).values,{pct:113});
 assert.deepEqual(C.parseBreakdown(block('基本值:2104\n基本值:2104')).values,{base:2104});
 assert.deepEqual(C.parseBreakdown('TOTAL:44148\nBASE VALUE:5687\nPERCENTAGE:185%\nFLAT INCREASE:27940').values,{total:44148,base:5687,pct:185,fixed:27940});
 for(const header of ['[APPLIED VALUE]','[套用中的數值]']){
  assert.deepEqual(C.parseBreakdown(header+'\nBASE VALUE:5687\n% VALUE:185%\nFLAT INCREASE:27940\n[BASE VALUE]\n技能:1').values,{base:5687,pct:185,fixed:27940});
  assert.deepEqual(C.parseBreakdown(header+'\n基本能力值:5687\nPERCENTAGE:185%\n固定值:27940').values,{base:5687,pct:185,fixed:27940});
 }
 for(const prefix of ['', '[套用中的數值]\n'])for(const row of ['基礎值:21040秒5%Bu','BASE VALUE:21040秒5%Bu','固定值:240%'])assert.deepEqual(C.parseBreakdown(prefix+row).values,{},prefix+row);
});
