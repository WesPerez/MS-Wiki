const assert = require("node:assert/strict");
const { test } = require("node:test");
const core = require("../docs/assets/search-core.js");

test("literal substring search supports single Chinese characters, numbers and symbols", () => {
  const docs = [
    { location: "pets/luna-skills/#tiers", pageTitle: "P 宠登记", title: "4／5／6 宠技能", text: "月光力量提升 +30 攻击力 230 次" },
    { location: "gear/flames-tables/#bow", pageTitle: "星火数值", title: "创世弓", text: "T3 58 物攻 + 33 DEX" }
  ];
  assert.equal(core.search(docs, "量")[0].location, docs[0].location);
  assert.equal(core.search(docs, "58")[0].location, docs[1].location);
  assert.equal(core.search(docs, "+30")[0].location, docs[0].location);
  assert.equal(core.search(docs, "ｄｅｘ ５８")[0].location, docs[1].location);
  assert.equal(core.search(docs, "4/5/6")[0].location, docs[0].location);
  assert.equal(core.search(docs, ".*").length, 0);
  assert.equal(core.search(docs, "").length, 0);
});

test("highlights retain original offsets through width and whitespace normalization", () => {
  assert.deepEqual(core.ranges("５８ 物攻", "58"), [[0, 2]]);
  assert.deepEqual(core.ranges("月\u200b光力量", "月光"), [[0, 3]]);
  assert.deepEqual(core.ranges("a   b", "a\u3000b"), [[0, 1], [4, 5]]);
  assert.deepEqual(core.ranges("月光力量", "月光 光力"), [[0, 3]]);
  assert.deepEqual(core.ranges("ﬃ技能", "ffi"), [[0, 1]]);
});

test("snippets show the match even late in a long paragraph", () => {
  const text = "前".repeat(250) + "300 秒" + "后".repeat(250);
  const snippet = core.snippet(text, "300");
  assert.match(snippet, /300 秒/);
  assert.ok(snippet.length < 150);
});

test("guild spelling aliases match full phrases and preserve literal unrelated words", () => {
  const docs = [
    { location: "events/challenger-s4/", pageTitle: "S4", title: "资源", text: "加入公会后准备装备" },
    { location: "character/guild-castle/", pageTitle: "公会城", title: "公会城", text: "每周任务奖励" }
  ];
  for (const spelling of ["工会", "公会", "工會", "公會"]) {
    assert.equal(core.search(docs, spelling)[0].location, docs[1].location);
    assert.equal(core.search(docs, spelling + "城 奖励")[0].location, docs[1].location);
    for (const text of ["工会城", "公会城", "工會城", "公會城"]) {
      assert.ok(core.matches(text, spelling));
      assert.deepEqual(core.ranges(text, spelling), [[0, 2]]);
    }
  }
  assert.equal(core.matches("公园", "工园"), false);
  assert.equal(core.matches("加工", "加公"), false);
  assert.equal(core.matches("公会", "工"), false);
  assert.deepEqual(core.ranges("😀公\u200b會城＋３０", "工会城 +30"), [[2, 9]]);
  const snippet = core.snippet("前".repeat(250) + "公會城领奖" + "后".repeat(250), "工会");
  assert.match(snippet, /公會城领奖/);
  assert.ok(snippet.length < 150);
});
