(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.MSCalc = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const finite = (value, name) => {
    const n = Number(value);
    if (!Number.isFinite(n)) throw new Error(`${name}须为有限数字`);
    return n;
  };
  const fields = ["main", "sub", "all", "attack", "fixedMain", "fixedSub", "fixedAttack", "mainPct", "subPct", "allPct", "attackPct", "damage", "boss", "normal", "critRate", "critDamage"];
  function lines(value) {
    if (Array.isArray(value)) {
      const parsed = value.map(Number);
      if (parsed.some(n => !Number.isFinite(n))) throw new Error("独立来源须为有限数字");
      return parsed;
    }
    if (!String(value || "").trim()) return [];
    const parsed = String(value).split(/[,，;；\s]+/).filter(Boolean).map(Number);
    if (parsed.some(n => !Number.isFinite(n))) throw new Error("独立来源请用逗号分隔数字，例如 30,20");
    return parsed;
  }
  function sourceProduct(value, type) {
    return lines(value).reduce((p, n) => {
      if (n < 0 || (type === "ied" && n >= 100)) throw new Error("无视来源须为 0～小于 100，最终伤害来源须非负");
      return p * (type === "ied" ? 1 - n / 100 : 1 + n / 100);
    }, 1);
  }
  function replaceIed(current, oldLines, newLines) {
    const oldRemaining = sourceProduct(oldLines, "ied");
    const rest = (1 - current / 100) / oldRemaining;
    if (rest > 1 + 1e-8 || rest < -1e-8) throw new Error("旧装备无视与当前总无视不相容，请检查来源");
    return 100 * (1 - rest * sourceProduct(newLines, "ied"));
  }
  function replaceFinal(current, oldLines, newLines) {
    const result = (1 + current / 100) / sourceProduct(oldLines, "final") * sourceProduct(newLines, "final");
    if (result < 1 - 1e-8) throw new Error("旧装备最终伤害大于当前总最终伤害");
    return (result - 1) * 100;
  }
  function emptyEquipment() {
    return Object.fromEntries([...fields.map(k => [k, 0]), ["ied", ""], ["final", ""]]);
  }
  function replace(profile, oldEquipment = {}, newEquipment = {}) {
    const old = {...emptyEquipment(), ...oldEquipment};
    const next = {...emptyEquipment(), ...newEquipment};
    const p = {...profile};
    const delta = k => finite(next[k], k) - finite(old[k], k);
    for (const [stat, pct, fixed] of [["main", "mainPct", "fixedMain"], ["sub", "subPct", "fixedSub"]]) {
      const excluded = finite(profile[fixed] || 0, fixed);
      const base = profile[stat+"Base"] !== undefined ? finite(profile[stat+"Base"], stat+"基础") : (finite(profile[stat], stat) - excluded) / (1 + finite(profile[pct] || 0, pct) / 100);
      const newPercent = finite(profile[pct] || 0, pct) + delta(pct) + delta("allPct");
      if (excluded < 0 || base < 0 || newPercent <= -100 || base + delta(stat) + delta("all") < 0 || excluded + delta(fixed) < 0) throw new Error("属性拆分或旧装备数值不合理，请检查百分比、固定属性及装备平值");
      p[pct] = newPercent;
      p[fixed] = excluded + delta(fixed);
      p[stat+"Base"] = base + delta(stat) + delta("all");
      p[stat] = profile[stat] + p[stat+"Base"] * (1 + newPercent / 100) - base * (1 + finite(profile[pct] || 0, pct)/100) + delta(fixed);
    }
    const fixedAttack = finite(profile.fixedAttack || 0, "固定攻击");
    const attackPercent = finite(profile.attackPct || 0, "攻击百分比");
    if (attackPercent <= -100 || fixedAttack < 0 || fixedAttack > profile.attack) throw new Error("攻击拆分不合理");
    const baseAttack = profile.attackBase !== undefined ? finite(profile.attackBase,"基础攻击") : (profile.attack - fixedAttack) / (1 + attackPercent / 100);
    p.attackPct = (profile.attackPct || 0) + delta("attackPct");
    p.fixedAttack = fixedAttack + delta("fixedAttack");
    if (p.attackPct <= -100 || baseAttack + delta("attack") <= 0 || p.fixedAttack < 0) throw new Error("替换后的攻击拆分不合理");
    p.attackBase = baseAttack + delta("attack");
    p.attack = profile.attack + p.attackBase * (1 + p.attackPct / 100) - baseAttack * (1 + attackPercent / 100) + delta("fixedAttack");
    for (const k of ["damage", "boss", "normal", "critRate", "critDamage"]) p[k] = (profile[k] || 0) + delta(k);
    p.ied = replaceIed(profile.ied, old.ied, next.ied);
    p.final = replaceFinal(profile.final || 0, old.final, next.final);
    return p;
  }
  function factors(p, target) {
    const main = finite(p.main, "主属性"), sub = finite(p.sub, "副属性");
    const attack = finite(p.attack, "攻击力");
    const defense = finite(target.defense, "怪物防御率");
    const panelIed = finite(p.ied, "总无视");
    if(panelIed<0||panelIed>100)throw new Error("总无视须在 0～100");
    const ied = replaceIed(panelIed, [], target.skillIed || []);
    if (main < 0 || sub < 0 || attack <= 0 || defense < 0 || ied < 0 || ied > 100) throw new Error("属性须非负、攻击力须大于 0、总无视须在 0～100");
    const critRate = target.guaranteedCrit ? 1 : Math.min(100, Math.max(0, finite(p.critRate, "爆击率"))) / 100;
    const additive = 1 + (finite(p.damage || 0, "伤害") + finite(p[target.boss ? "boss" : "normal"] || 0, "目标伤害")) / 100;
    const critical = 1 + critRate * (.35 + finite(p.critDamage || 0, "爆击伤害") / 100);
    const final = 1 + finite(p.final || 0, "最终伤害") / 100;
    if (additive <= 0 || critical <= 0 || final <= 0) throw new Error("伤害倍率须大于 0");
    return {stat: 4 * main + sub, attack, additive, critical, final,
      defense: Math.max(0, 1 - defense / 100 * (1 - ied / 100))};
  }
  function index(p, target) { return Object.values(factors(p, target)).reduce((a, b) => a * b, 1); }
  function compare(before, after, target) {
    const a = index(before, target), b = index(after, target);
    return {before: a, after: b, gain: a > 0 ? (b / a - 1) * 100 : null, factorsBefore: factors(before, target), factorsAfter: factors(after, target)};
  }
  // Conservative line parser: never guesses a missing field or imports a total combat score.
  function parseText(text, mode = "equipment", mainStat = "DEX", subStat = "STR", attackType = "物攻") {
    const result = {}, warnings = [];
    let normalized = String(text).normalize("NFKC").replace(/[,，](?=\d{3}(?:\D|$))/g, "").replace(/(?<=[\u3400-\u9fff])[^\S\r\n]+(?=[\u3400-\u9fff])/g, "").replace(/(\d)\.[ \t]+(?=\d)/g,"$1.").replace(/(\d)[,，][ \t]*(?=\d{3})/g,"$1");
    normalized=normalized.replace(/B0SS/gi,"BOSS");
    if(mode==="equipment"){
      if(/\bSET\b|[2-9２-９]\s*(?:套[装裝]效果|SET EFFECT)/i.test(normalized))return {values:{},warnings:["检测到套装面板，请框选左侧单件装备后重新识别；套装变化另填"],blocked:true};
      const soul=normalized.search(/靈.{0,2}武器|灵.{0,2}武器|SOUL WEAPON|Lv\.?\s*\d+\s*[（(]\s*攻[擊击]力\s*\//i);
      if(soul>=0){normalized=normalized.slice(0,soul);warnings.push("灵魂成长／词条未自动合并；请在额外变化中核对生效状态及是否已包含在面板，避免重复计入");}
    }
    const labels = [
      ["ignore", /屬性攻擊力|属性攻击力|狀態異常追加傷害|状态异常追加伤害|戰鬥力|战斗力|COMBAT POWER/i],
      ["final", /最[终終]傷害|最[终終]伤害|FINAL DAMAGE/i],
      ["ied", /無視.*?防[禦御](?:率)?|無視防[禦御]率|无视.*?防[御禦](?:率)?|IGNORE.*?DEF(?:ENSE|ENCE)?/i],
      ["boss", /BOSS.*?(?:傷害|伤害|DAMAGE)|頭目.*?傷害|首[领領].*?伤害/i],
      ["normal", /(?:一般|普通)怪物.*?(?:傷害|伤害)|NORMAL (?:MONSTER|ENEMY) DAMAGE/i],
      ["critDamage", /(?:爆|暴)[擊击]傷害|(?:爆|暴)[擊击]伤害|CRITICAL DAMAGE/i],
      ["critRate", /(?:爆|暴)[擊击](?:率|機率|机率)|CRITICAL RATE/i],
      ["allPct", /全[屬属]性|ALL STAT/i],
      ["attack", attackType === "魔攻" ? /魔法攻[擊击]力|魔攻|MAGIC (?:ATTACK|ATT)(?: POWER)?/i : /(?<!魔法)(?:物理)?攻[擊击]力|物攻|(?<!MAGIC )(?:ATTACK POWER|ATTACK|ATT)/i],
      ["main", new RegExp(`${mainStat}|${{STR:"力量",DEX:"敏捷",INT:"智力",LUK:"幸[運运]"}[mainStat]}`, "i")],
      ["sub", new RegExp(`${subStat}|${{STR:"力量",DEX:"敏捷",INT:"智力",LUK:"幸[運运]"}[subStat]}`, "i")],
      ["damage", /(?:傷害|伤害|DAMAGE)(?:\s|[:：+\d])/i]
    ];
    const independent = {ied: [], final: []};
    const segments=normalized.split(/\r?\n/).flatMap(line=>{

      const matches=labels.flatMap(([,regex])=>[...line.matchAll(new RegExp(regex.source,regex.flags+"g"))]).map(m=>({start:m.index,end:m.index+m[0].length}));
      const starts=[...new Set(matches.filter(m=>!matches.some(other=>other.start<m.start&&other.end>m.start)).map(m=>m.start))].sort((a,b)=>a-b);
      return starts.map((start,i)=>line.slice(start,starts[i+1]??line.length));
    });
    for (const line of segments) {
      if (/增加[量額额]|戰鬥力|战斗力|COMBAT POWER|ATTACK (?:INCREASE|INCREMENT)/i.test(line)) {
        warnings.push("跳过比较增加量／战斗力，请使用装备原始属性");
        continue;
      }
      const entry = labels.find(([, regex]) => regex.test(line));
      if (!entry) continue;
      let [key, regex] = entry;
      if(key==="ignore")continue;
      const tail = line.slice(line.search(regex) + line.match(regex)[0].length);
      const valueMatch = tail.match(/^[:：\s+▲△▴]*(?:[率力]\s*)?(-?\d+(?:\.\d+)?)\s*(%?)/);
      if (!valueMatch) continue;
      const value = Number(valueMatch[1]), percent = valueMatch[2] === "%";
      if(["damage","boss","normal","critRate","critDamage","ied","final"].includes(key)&&!percent){warnings.push(`跳过缺少%符号的${key}：${line.trim()}，请核对原图`);continue;}
      if(mode==="equipment"){
        const parts=tail.match(/[（(]([^）)]+)[）)]/);
        if(parts&&/^(?:main|sub|attack|allPct)$/.test(key)){
          const detail=parts[1].match(/[+-]?\s*\d+(?:\.\d+)?/g)||[];
          const sum=detail.reduce((n,x)=>n+Number(x.replace(/\s/g,"")),0);
          if((parts[1].includes('%')&&!percent)||(detail.length>1&&Math.abs(sum-value)>.01)){warnings.push(`跳过总值与括号分项不一致的${key}：${line.trim()}，请核对原图`);continue;}
        }
      }
      if (key === "allPct" && !percent) { if(mode === "equipment") key="all"; else {warnings.push("全属性平值请在拆分提示中核对");continue;} }
      if (["attack", "main", "sub"].includes(key) && percent) key += "Pct";
      if (mode === "equipment" && key in independent) independent[key].push(value);
      else if (mode === "equipment") result[key] = (result[key] || 0) + value;
      else if (!(key in result)) result[key] = value;
      else warnings.push(`重复字段 ${key}，保留第一项，请核对`);
    }
    if (mode === "equipment") for (const [key, values] of Object.entries(independent)) if (values.length) result[key] = values.join(",");
    return {values: result, warnings};
  }
  // Tooltip import is deliberately separate from panel totals: generic '+123' lines are not totals.
  function parseBreakdown(text, kind = "main") {
    if (!["main", "sub", "attack"].includes(kind)) throw new Error("请选择主属性、副属性或攻击明细");
    const values={}, warnings=[];
    const labels={
      fixed: /%\s*(?:VALUE|数值|數值|值)?\s*(?:NOT APPLIED|未套用|未应用|未應用)|(?:未套用|未应用|未應用).*?(?:%|百分比)|(?:未套用|未应用|未應用)(?:数值|數值|值)|不(?:受|套用|适用|適用|吃).*?(?:百分比|%|增加)|(?:不受百分比影响|不套用百分比|不套用能力值%|百分比未套用|未套用百分比|固定增加|固定值|固定属性|固定屬性|非百分比)|UNAFFECTED BY|NOT AFFECTED BY|FLAT INCREASE/i,
      pct: /%\s*(?:VALUE|数值|數值|值)|百分比(?:增加|加成|总和|總和)?|(?:能力值|属性|屬性|攻[擊击]力|魔攻|物攻)\s*%|(?:增加|提高|提升)\s*(?:率|比例)|PERCENTAGE/i,
      base: /基本(?:能力值|数值|數值|值|属性|屬性|攻[擊击]力)?|基[础礎](?:值|能力值|属性|屬性|攻[擊击]力)?|受%影响的基础值|BASE(?: VALUE)?/i,
      total: /合[计計]|[总總](?:和|值|属性|屬性|攻[擊击]力|能力值)|最[终終](?:值|能力值|属性|屬性|攻[擊击]力)|TOTAL/i
    };
    let textLines=String(text).normalize("NFKC").replace(/[,，](?=\d{3}(?:\D|$))/g,"").split(/\r?\n/);
    const compact=line=>line.replace(/\s+/g,"");
    const applied=textLines.findIndex(line=>/^[\[【(]?(?:套用(?:中的?)?(?:数值|數值|值)|应用(?:的?)?数值|應用(?:的?)?數值|APPLIEDVALUE)[\]】)]?$/i.test(compact(line)));
    if(applied>=0){textLines=textLines.slice(applied+1);const end=textLines.findIndex(line=>/^[\[【(]?(?:基本(?:数值|數值|值)|BASEVALUE|%?(?:VALUE|数值|數值|值|[未末]套用(?:数值|數值|值)))[\]】)]?$/i.test(compact(line)));if(end>=0)textLines=textLines.slice(0,end);}
    const conflicts=new Set();
    function add(key,value){
      if(conflicts.has(key))return;
      if(key in values){
        warnings.push(`明细中有重复${key}，请核对后手动填写`);
        if(values[key]!==value){delete values[key];conflicts.add(key);}
      }else values[key]=value;
    }
    for(const sourceLine of textLines){
      const line=compact(sourceLine);
      if(/增加量|戰鬥力|战斗力|COMBATPOWER/i.test(line))continue;
      if(/\d\s+\d/.test(sourceLine)){warnings.push(`数字之间有空白，可能混入背景文字，已跳过：${sourceLine}`);continue;}
      if(applied>=0){
        // Classify by the label, never by a missing trailing percent sign.
        // The short OCR label "值:185%" is accepted only inside this summary.
        const m=line.match(/^(基本(?:数值|數值|值)|%?[未末]套用(?:数值|數值|值)|%(?:数值|數值|值)|(?:数值|數值|值))[:：]?\+?(-?\d+(?:\.\d+)?)(%?)$/);
        if(m){
          const label=m[1],key=/基本/.test(label)?"base":/[未末]套用/.test(label)?"fixed":"pct";
          if(key==="pct"&&!label.startsWith("%")&&!m[3]){warnings.push("数值行缺少百分比标记，已留空，请核对原图");continue;}
          if(key!=="pct"&&m[3]){warnings.push("基础或固定值带有百分号，已留空，请核对原图");continue;}
          add(key,Number(m[2]));
          if(key==="pct"&&(!label.startsWith("%")||!m[3]))warnings.push("百分比行标记不完整，按汇总标签及单位提取，请核对原图");
          continue;
        }
      }
      // All supported labels share the same full-row numeric check. A partial
      // match must not turn background text such as 21040秒5%Bu into a value.
      const candidates=[sourceLine.trim(),line];
      const entry=Object.entries(labels).map(([key,re])=>({key,match:candidates.map(text=>({text,match:text.match(re)})).find(r=>r.match?.index===0)})).find(r=>r.match);
      if(!entry)continue;
      const {key,match:{text:matched,match}}=entry,tail=matched.slice(match[0].length);
      const number=tail.match(/^[:：\s+]*(-?\d+(?:\.\d+)?)\s*(%?)$/);
      if(!number||(key!=="pct"&&number[2])){warnings.push(`明细行含无法确认的文字或单位，已跳过：${sourceLine}`);continue;}
      add(key,Number(number[1]));
    }
    if(!("total" in values))warnings.push("合计请填写实际角色面板值，不自动用拆分估算覆盖");
    return {values,warnings,missing:["total","base","pct","fixed"].filter(k=>!(k in values))};
  }
  function validateBreakdown(v) {
    for(const k of ["total","base","pct","fixed"])if(v[k]===undefined||v[k]===""||!Number.isFinite(Number(v[k])))throw new Error("请补全合计、基础、百分比与固定值；确认没有的项目填 0");
    const {total,base,pct,fixed}=Object.fromEntries(Object.entries(v).map(([k,n])=>[k,Number(n)]));
    if(total<0||base<0||fixed<0||pct<=-100)throw new Error("属性明细必须非负，百分比须大于 -100");
    const expected=base*(1+pct/100)+fixed;
    if(Math.abs(total-expected)>Math.max(3,base*.01+2))throw new Error(`明细无法还原合计：按拆分应为 ${expected.toFixed(2)}。请核对百分比是否已包含全属性、固定值是否重复`);
    return {total,base,pct,fixed,residual:total-expected};
  }
  function bossGroup(row) {
    if (["unverified-current", "historical-unverified", "historical", "removed"].includes(row.availability)) return 4;
    if (/已预告/.test(row.period || "")) return 3;
    if (row.s4) return 1;
    if (/每日/.test(row.period || "")) return 0;
    return 2;
  }
  function bossOrder(a,b) {
    return bossGroup(a)-bossGroup(b) || ((a.s4?.points??0)-(b.s4?.points??0)) || ((a.historicalHp??Infinity)-(b.historicalHp??Infinity));
  }
  function farm(p) {
    for (const [key, value] of Object.entries(p)) if (!Number.isFinite(Number(value))) throw new Error(`${key}须为数字`);
    if (p.kills < 0 || p.hours <= 0 || p.baseExp < 0 || p.baseMeso < 0 || p.expMultiplier < 0 || p.mesoMultiplier < 0 || p.bagRate < 0 || p.bagRate > 100 || p.pickup < 0 || p.pickup > 100) throw new Error("击杀、基础值和倍率须非负，时间须大于0，掉袋率与拾取率须为0～100");
    const exp = p.kills * p.baseExp * p.expMultiplier;
    const meso = p.kills * p.baseMeso * p.bagRate / 100 * p.pickup / 100 * p.mesoMultiplier;
    return {exp, meso, expPerHour: exp / p.hours, mesoPerHour: meso / p.hours};
  }
  return {version:"20261206-import3", lines, replaceIed, replaceFinal, emptyEquipment, replace, factors, index, compare, parseText, parseBreakdown, validateBreakdown, farm, bossGroup, bossOrder};
});
