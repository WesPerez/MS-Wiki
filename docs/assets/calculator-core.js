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
  const fields = ["main", "sub", "attack", "mainPct", "subPct", "allPct", "attackPct", "damage", "boss", "normal", "critRate", "critDamage"];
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
      const base = (finite(profile[stat], stat) - excluded) / (1 + finite(profile[pct] || 0, pct) / 100);
      const newPercent = finite(profile[pct] || 0, pct) + delta(pct) + delta("allPct");
      if (base < 0 || newPercent <= -100) throw new Error("属性百分比或不吃百分比的固定属性不合理");
      p[pct] = newPercent;
      p[stat] = (base + delta(stat)) * (1 + newPercent / 100) + excluded;
    }
    const fixedAttack = finite(profile.fixedAttack || 0, "固定攻击");
    const attackPercent = finite(profile.attackPct || 0, "攻击百分比");
    if (attackPercent <= -100 || fixedAttack > profile.attack) throw new Error("攻击拆分不合理");
    const baseAttack = (profile.attack - fixedAttack) / (1 + attackPercent / 100);
    p.attackPct = (profile.attackPct || 0) + delta("attackPct");
    p.attack = (baseAttack + delta("attack")) * (1 + p.attackPct / 100) + fixedAttack;
    for (const k of ["damage", "boss", "normal", "critRate", "critDamage"]) p[k] = (profile[k] || 0) + delta(k);
    p.ied = replaceIed(profile.ied, old.ied, next.ied);
    p.final = replaceFinal(profile.final || 0, old.final, next.final);
    return p;
  }
  function factors(p, target) {
    const main = finite(p.main, "主属性"), sub = finite(p.sub, "副属性");
    const attack = finite(p.attack, "攻击力");
    const defense = finite(target.defense, "怪物防御率");
    const ied = finite(p.ied, "总无视");
    if (main < 0 || sub < 0 || attack <= 0 || defense < 0 || ied < 0 || ied > 100) throw new Error("属性须非负、攻击力须大于 0、总无视须在 0～100");
    const critRate = Math.min(100, Math.max(0, finite(p.critRate, "爆击率"))) / 100;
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
    const normalized = String(text).normalize("NFKC").replace(/[,，](?=\d{3}(?:\D|$))/g, "").replace(/(?<=[\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, "");
    const labels = [
      ["final", /最[终終]傷害|最[终終]伤害|FINAL DAMAGE/i],
      ["ied", /無視.*?防[禦御](?:率)?|无视.*?防[御禦](?:率)?|IGNORE.*?DEF/i],
      ["boss", /BOSS.*?(?:傷害|伤害)|頭目.*?傷害|首[领領].*?伤害/i],
      ["normal", /(?:一般|普通)怪物.*?(?:傷害|伤害)|NORMAL MONSTER/i],
      ["critDamage", /(?:爆|暴)[擊击]傷害|(?:爆|暴)[擊击]伤害|CRITICAL DAMAGE/i],
      ["critRate", /(?:爆|暴)[擊击](?:率|機率)|CRITICAL RATE/i],
      ["allPct", /全[屬属]性|ALL STAT/i],
      ["attack", attackType === "魔攻" ? /魔法攻[擊击]力|魔攻|MAGIC ATT/i : /(?<!魔法)(?:物理)?攻[擊击]力|物攻|ATTACK POWER/i],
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
      const tail = line.slice(line.search(regex) + line.match(regex)[0].length);
      const valueMatch = tail.match(/^[:：\s+]*(?:[率力]\s*)?(-?\d+(?:\.\d+)?)\s*(%?)/);
      if (!valueMatch) continue;
      const value = Number(valueMatch[1]), percent = valueMatch[2] === "%";
      if (key === "allPct" && !percent) {
        warnings.push("发现全属性平值，请分别计入主／副属性，不自动当全属性%");
        continue;
      }
      if (["attack", "main", "sub"].includes(key) && percent) key += "Pct";
      if (mode === "equipment" && key in independent) independent[key].push(value);
      else if (mode === "equipment") result[key] = (result[key] || 0) + value;
      else if (!(key in result)) result[key] = value;
      else warnings.push(`重复字段 ${key}，保留第一项，请核对`);
    }
    if (mode === "equipment") for (const [key, values] of Object.entries(independent)) if (values.length) result[key] = values.join(",");
    return {values: result, warnings};
  }
  function bossGroup(row) {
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
  return {lines, replaceIed, replaceFinal, emptyEquipment, replace, factors, index, compare, parseText, farm, bossGroup, bossOrder};
});
