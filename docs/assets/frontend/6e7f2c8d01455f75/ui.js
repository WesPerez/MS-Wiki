
const num = value => Number(value || 0);
const format = n => Number(n).toLocaleString("zh-CN", {maximumFractionDigits: 2});
const gain = n => n === null ? "基准伤害为 0，无法比较" : `${n >= 0 ? "+" : ""}${n.toFixed(3)}%`;
const hpUnit=n=>n>=1e12?`${Number((n/1e12).toPrecision(3))} 兆`:n>=1e8?`${Number((n/1e8).toPrecision(3))} 亿`:format(n);
function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function field(parent, key, label, value, hint, type = "number") {
  const wrap = element("label", undefined, "ms-field");
  wrap.append(element("span", label));
  const input = document.createElement("input");
  input.type = type; input.dataset.field = key; input.value = value;
  if (type === "number") { input.step = "any"; input.inputMode = "decimal"; }
  wrap.append(input);
  if (hint) wrap.append(element("small", hint));
  parent.append(wrap);
  return input;
}
function select(parent, key, label, options) {
  const wrap = element("label", undefined, "ms-field"); wrap.append(element("span", label));
  const input = document.createElement("select"); input.dataset.field = key;
  for (const [value, text] of options) {const o = element("option", text);o.value = value;input.append(o);}
  wrap.append(input);parent.append(wrap);return input;
}
function read(parent) {
  return Object.fromEntries([...parent.querySelectorAll("[data-field]")].map(input => [input.dataset.field, input.type === "number" ? num(input.value) : input.value]));
}
function setValues(parent, values) {
  for (const [key, value] of Object.entries(values)) {
    const input = [...parent.querySelectorAll("[data-field]")].find(el => el.dataset.field === key);
    if (input) input.value = value;
  }
}
function table(parent, heads, rows) {
  const scroll = element("div", undefined, "ms-scroll"), t = document.createElement("table");
  const head = document.createElement("thead"), tr = document.createElement("tr");
  heads.forEach(h => tr.append(element("th", h)));head.append(tr);t.append(head);
  const body = document.createElement("tbody");
  rows.forEach(row => {const tr = document.createElement("tr");row.forEach(cell => tr.append(element("td", cell)));body.append(tr);});t.append(body);scroll.append(t);parent.append(scroll);return body;
}
function button(parent, text, click) {const b = element("button", text, "md-button ms-button");b.type="button";b.addEventListener("click",click);parent.append(b);return b;}
function details(parent, title) {const d = document.createElement("details");d.open=true;d.append(element("summary",title));parent.append(d);return d;}

export { num, format, gain, hpUnit, element, field, select, read, setValues, table, button, details };
