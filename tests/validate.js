/* 数据完整性检查：把明显的配置错误挡在试玩之前 */
const E = require('./load.js');
const errors = [];
const warn = [];
function err(msg) { errors.push(msg); }
function ok(condition, msg) { if (!condition) err(msg); }

// 状态
for (const k of E.STATUS_KEYS) {
  const s = E.StatusDB[k];
  ok(s && s.name && s.sigil && s.desc, '状态缺字段: ' + k);
}

// 卡牌
const bases = E.Cards.allBases();
for (const d of bases) {
  for (const f of ['id', 'name', 'cls', 'type', 'rarity', 'cost', 'sigil', 'text']) {
    ok(d[f] !== undefined, '卡牌 ' + d.id + ' 缺字段 ' + f);
  }
  ok(typeof d.play === 'function', '卡牌 ' + d.id + ' 缺少 play');
  ok(['ember', 'frost', 'shade', 'neutral', 'curse', 'status'].includes(d.cls), '卡牌 ' + d.id + ' 未知 cls ' + d.cls);
  ok(['attack', 'skill', 'power', 'curse', 'status'].includes(d.type), '卡牌 ' + d.id + ' 未知 type ' + d.type);
  ok(['enemy', 'none', 'self'].includes(d.target), '卡牌 ' + d.id + ' 未知 target ' + d.target);
  const txt = E.Cards.text(d);
  ok(!/\{\w+\}/.test(txt), '卡牌 ' + d.id + ' 文本存在未解析占位符: ' + txt);
  if (d.up) {
    const up = E.Cards.get(d.id, true);
    ok(up && up.upgraded, '卡牌 ' + d.id + ' 升级版缺失');
    ok(!/\{\w+\}/.test(E.Cards.text(up)), '卡牌 ' + d.id + ' 升级文本存在未解析占位符: ' + E.Cards.text(up));
  }
  // 稀有度与价格字段
  if (d.target === 'enemy') ok(d.play.length >= 1, '卡牌 ' + d.id + ' target 声明可疑');
}
const duplicates = {};
for (const d of bases) { (duplicates[d.id] = duplicates[d.id] || []).push(d); }
for (const k of Object.keys(duplicates)) ok(duplicates[k].length === 1, '重复卡牌 id: ' + k);
for (const cls of ['ember', 'frost', 'shade']) {
  const list = bases.filter((d) => d.cls === cls && ['common', 'uncommon', 'rare'].includes(d.rarity));
  if (list.length < 18) warn.push(cls + ' 奖励池卡牌只有 ' + list.length + ' 张');
}

// 遗物
for (const [id, r] of Object.entries(E.RelicDB)) {
  for (const f of ['id', 'name', 'rarity', 'sigil', 'desc']) ok(r[f] !== undefined, '遗物 ' + id + ' 缺字段 ' + f);
  ok(['starter', 'common', 'uncommon', 'rare', 'boss'].includes(r.rarity), '遗物 ' + id + ' 未知稀有度 ' + r.rarity);
}
for (const c of E.CharacterList) {
  const ch = E.CharacterDB[c];
  ok(E.RelicDB[ch.starterRelic], '角色 ' + c + ' 初始遗物不存在');
  for (const s of ch.starterDeck) ok(E.CardDB[s.id], '角色 ' + c + ' 初始牌不存在: ' + s.id);
  ok(ch.starterDeck.reduce((n, s) => n + s.count, 0) >= 10, '角色 ' + c + ' 初始牌组不足 10 张');
}

// 药剂
for (const [id, p] of Object.entries(E.PotionDB)) {
  for (const f of ['id', 'name', 'rarity', 'sigil', 'price', 'target', 'desc']) ok(p[f] !== undefined, '药剂 ' + id + ' 缺字段 ' + f);
  ok(typeof p.use === 'function', '药剂 ' + id + ' 缺少 use');
}

// 敌人
for (const [id, def] of Object.entries(E.EnemyDB)) {
  for (const f of ['id', 'name', 'sigil', 'act', 'tier', 'hp', 'moves']) ok(def[f] !== undefined, '敌人 ' + id + ' 缺字段 ' + f);
  ok(Array.isArray(def.hp) && def.hp.length === 2 && def.hp[1] >= def.hp[0], '敌人 ' + id + ' hp 范围不合法');
  ok(Array.isArray(def.moves) && def.moves.length > 0, '敌人 ' + id + ' 没有技能');
  const mids = new Set();
  for (const m of def.moves) {
    ok(m.id && m.name && m.text, '敌人 ' + id + ' 技能缺 id/name/text: ' + JSON.stringify(m));
    ok(!mids.has(m.id), '敌人 ' + id + ' 技能 id 重复: ' + m.id);
    mids.add(m.id);
    if (m.debuff) for (const k of Object.keys(m.debuff)) ok(E.StatusDB[k], '敌人 ' + id + ' 技能 ' + m.id + ' 未知 debuff ' + k);
    if (m.buff) for (const k of Object.keys(m.buff)) ok(E.StatusDB[k], '敌人 ' + id + ' 技能 ' + m.id + ' 未知 buff ' + k);
    if (m.dmg !== undefined) ok(typeof m.dmg === 'number' && m.dmg >= 0, '敌人 ' + id + ' 技能 ' + m.id + ' dmg 不合法');
    for (const k of Object.keys(m)) {
      if (k === 'exec') ok(typeof m[k] === 'function', '敌人 ' + id + ' 技能 ' + m.id + ' exec 必须是函数');
    }
  }
  if (def.pattern) for (const p of def.pattern) ok(mids.has(p), '敌人 ' + id + ' pattern 指向不存在技能: ' + p);
  if (def.ai) ok(typeof def.ai === 'function', '敌人 ' + id + ' ai 必须是函数');
}

// 遭遇
const encIds = new Set();
for (const enc of E.Encounters) {
  ok(!encIds.has(enc.id), '遭遇 id 重复: ' + enc.id); encIds.add(enc.id);
  ok([1, 2, 3].includes(enc.act), '遭遇 ' + enc.id + ' act 不合法');
  ok(['easy', 'normal', 'elite', 'boss'].includes(enc.kind), '遭遇 ' + enc.id + ' kind 不合法');
  for (const eid of enc.enemies) ok(E.EnemyDB[eid], '遭遇 ' + enc.id + ' 敌人不存在: ' + eid);
}
for (const act of [1, 2, 3]) {
  for (const kind of ['easy', 'normal', 'elite', 'boss']) {
    ok(E.Encounters.some((e) => e.act === act && e.kind === kind), '第 ' + act + ' 幕缺少 ' + kind + ' 遭遇组');
  }
}

// 事件
for (const ev of E.EventList) {
  for (const f of ['id', 'title', 'sigil', 'text', 'options']) ok(ev[f] !== undefined, '事件 ' + (ev.id || '?') + ' 缺字段 ' + f);
  ok(Array.isArray(ev.options) && ev.options.length >= 2, '事件 ' + ev.id + ' 选项不足 2 个');
  for (const op of ev.options) {
    ok(op.text && typeof op.apply === 'function', '事件 ' + ev.id + ' 选项缺少 text/apply');
    if (op.require) ok(typeof op.require === 'function', '事件 ' + ev.id + ' require 必须是函数');
  }
}

// 成就
for (const a of E.Meta.ACHIEVEMENTS) ok(a.id && a.name && a.desc && typeof a.test === 'function', '成就缺字段: ' + (a.id || '?'));
for (const t of E.Meta.TALENTS) ok(t.costs.length === t.max, '天赋 ' + t.id + ' 费用档位与最大等级不一致');

if (warn.length) console.log('[warn]\n' + warn.map((w) => ' - ' + w).join('\n'));
if (errors.length) {
  console.error('[validate] ' + errors.length + ' 个问题：\n' + errors.slice(0, 80).map((e) => ' - ' + e).join('\n'));
  process.exit(1);
}
console.log('[validate] OK');
console.log('  cards:', bases.length, '| upgrades:', Object.keys(E.CardDB).length - bases.length,
  '| relics:', Object.keys(E.RelicDB).length, '| enemies:', Object.keys(E.EnemyDB).length,
  '| encounters:', E.Encounters.length, '| events:', E.EventList.length, '| potions:', Object.keys(E.PotionDB).length);
for (const cls of ['ember', 'frost', 'shade', 'neutral']) {
  console.log('  pool ' + cls + ':', bases.filter((d) => d.cls === cls && ['common', 'uncommon', 'rare'].includes(d.rarity)).length);
}
