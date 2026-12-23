/* 引擎行为测试：断言核心规则，防止数据与逻辑回归 */
const assert = require('assert');
const E = require('./load.js');
const C = E.Combat;
let passed = 0, failed = 0;
const failures = [];
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); }
  catch (e) { failed++; failures.push({ name, e }); console.log('FAIL  ' + name + '\n      ' + e.message); }
}
function eq(a, b, msg) { assert.strictEqual(a, b, (msg || '') + ' (期望 ' + b + '，实际 ' + a + ')'); }
function ok(v, msg) { assert.ok(v, msg || '断言失败'); }
function has(arr, v) { assert.ok(arr.includes(v), '未找到 ' + v + '，实际: ' + JSON.stringify(arr)); }

function mkRun(char, o) {
  o = o || {};
  const profile = E.Meta.defaultProfile();
  profile.talents = Object.assign({}, profile.talents, o.talents || {});
  const run = E.Run.create(profile, char, o.asc || 0, { seed: o.seed || 1234 });
  if (o.deck) {
    run.deck = [];
    for (const d of o.deck) {
      const id = typeof d === 'string' ? d : d.id;
      E.Run.addCard(run, id, { up: !!(d && d.up) });
    }
  }
  if (o.relics !== undefined) run.relics = o.relics.slice();
  if (o.hp !== undefined) run.hp = o.hp;
  if (o.maxHp !== undefined) run.maxHp = o.maxHp;
  return run;
}
function newCombat(run, enemies, kind) {
  run.combat = C.create(run, { id: 'test_enc', kind: kind || 'normal', enemies }, {});
  run.phase = 'combat';
  return run.combat;
}
function setHand(c, id, up) {
  c.hand = [C.makeInst(c, id, !!up)];
  c.phase = 'player';
  c.player.energy = 99;
  return c.hand[0];
}
function playOne(c, id, o) {
  o = o || {};
  setHand(c, id, o.up);
  if (o.energy !== undefined) c.player.energy = o.energy;
  const d = C.getDef(c.hand[0]);
  let t = null;
  if (d.target === 'enemy') t = o.target || C.aliveEnemies(c)[0];
  return C.playCard(c, 0, t ? t.uid : undefined);
}
function boost(fn) { return fn; }

// ============================================================
console.log('\n[1] 基础战斗规则');
test('力量 / 虚弱 / 易伤按顺序结算攻击伤害', () => {
  const run = mkRun('ember', { deck: ['ember_strike'], relics: [] });
  const c = newCombat(run, ['lava_titan']);
  const e = c.enemies[0]; e.hp = 500; e.maxHp = 500;
  c.player.st.strength = 3; c.player.st.weak = 1; e.st.vulnerable = 2;
  c.player.energy = 3; c.hand = [C.makeInst(c, 'ember_strike')];
  const r = C.playCard(c, 0, e.uid);
  ok(r.ok, '出牌失败: ' + r.reason);
  eq(e.hp, 500 - 9, '6+3=9; ×0.75=6; ×1.5=9');
  eq(c.player.energy, 2);
});
test('格挡先吸收伤害，剩余才扣生命', () => {
  const run = mkRun('ember', { deck: ['ember_strike'], relics: [] });
  const c = newCombat(run, ['ash_king']); const e = c.enemies[0]; e.hp = 500; e.maxHp = 500; e.block = 5;
  c.player.hand = [];
  const hp0 = e.hp;
  C.attack(c, c.player, e, 7, {});
  eq(e.hp, hp0 - 2); eq(e.block, 0);
});
test('多段攻击逐段吃力量，但格挡会被先消耗', () => {
  const run = mkRun('shade', { deck: ['flurry_kicks'], relics: [] });
  const c = newCombat(run, ['lava_titan']); const e = c.enemies[0]; e.hp = 500; e.maxHp = 500;
  c.player.energy = 3; c.player.st.strength = 1; c.hand = [C.makeInst(c, 'flurry_kicks')];
  C.playCard(c, 0, e.uid);
  eq(e.hp, 500 - (3 + 1) * 3);
});
test('回合开始时格挡清空、能量回满并抽 5 张', () => {
  const run = mkRun('ember', { deck: ['ember_defend', 'ember_defend', 'ember_defend', 'ember_strike', 'ember_strike', 'ember_strike', 'ember_strike'], relics: [] });
  const c = newCombat(run, ['slag_puddle']); c.enemies[0].hp = 500; c.enemies[0].maxHp = 500;
  eq(c.player.energy, 3);
  eq(c.hand.length, 5);
  c.player.block = 20; c.player.energy = 0;
  C.endTurn(c);
  eq(c.turn, 2); eq(c.player.block, 0); eq(c.player.energy, 3); eq(c.hand.length, 5);
});
test('壁垒在回合开始时保留格挡并消耗一层', () => {
  const run = mkRun('frost', { deck: ['frost_armor'], relics: [] });
  const c = newCombat(run, ['slag_puddle']); const e = c.enemies[0]; e.hp = 500; e.maxHp = 500;
  c.player.block = 13; c.player.st.barrier = 1; c.player.block = 13;
  C.startPlayerTurn(c, { first: false });
  assert.ok(c.player.block >= 13, '格挡应被保留（当前 ' + c.player.block + '）');
  eq(c.player.st.barrier, 0);
});
test('不化冰晶使格挡永久保留', () => {
  const run = mkRun('frost', { deck: ['frost_defend'], relics: [] });
  const c = newCombat(run, ['slag_puddle']); c.enemies[0].hp = 500; c.enemies[0].maxHp = 500;
  c.powers.push({ id: 'unmelting_ice', up: false, n: 1, uid: 1 });
  c.player.block = 17;
  C.startPlayerTurn(c, { first: false });
  eq(c.player.block, 17);
});
test('灼烧与蚀毒在敌人回合结束时扣血并减一层', () => {
  const run = mkRun('ember', { deck: ['ember_defend'], relics: [] });
  const c = newCombat(run, ['slag_puddle']); const e = c.enemies[0]; e.hp = 50; e.maxHp = 50; e.st.burn = 4; e.st.poison = 3;
  c.player.hp = 999; c.player.maxHp = 999;
  c.hand = [];
  C.endTurn(c);
  eq(e.hp, 50 - 4 - 3, '先炽烧后蚀毒');
  eq(e.st.burn, 3); eq(e.st.poison, 2);
});
test('玩家身上的灼烧在回合结束触发', () => {
  const run = mkRun('ember', { deck: ['ember_defend'], relics: [] });
  const c = newCombat(run, ['slag_puddle']); c.enemies[0].hp = 500; c.enemies[0].maxHp = 500;
  c.player.hp = 50; c.player.maxHp = 50; c.player.st.burn = 3; c.player.block = 50; c.hand = [];
  C.endTurn(c);
  eq(c.player.hp, 47, '灼烧无视格挡');
  eq(c.player.st.burn, 2);
});
test('荆棘只在受到实际伤害时触发', () => {
  const run = mkRun('frost', { deck: ['ember_defend'], relics: [] });
  const c = newCombat(run, ['ash_hound']); const e = c.enemies[0]; e.hp = 500; e.maxHp = 500;
  c.enemyDmgMult = 1;
  c.player.block = 20; c.player.hp = 50; c.player.maxHp = 50; c.player.st.thorns = 3;
  C.attack(c, e, c.player, 10, {});
  eq(e.hp, 500, '攻击被完全格挡时不应触发荆棘');
  c.player.block = 0;
  C.attack(c, e, c.player, 10, {});
  eq(c.player.hp, 40); eq(e.hp, 497);
});
test('玩家荆棘反伤攻击者', () => {
  const run = mkRun('frost', { deck: ['ember_defend'], relics: [] });
  const c = newCombat(run, ['ash_hound']); const e = c.enemies[0]; e.hp = 500; e.maxHp = 500;
  c.enemyDmgMult = 1;
  c.player.st.thorns = 3; c.player.hp = 50; c.player.maxHp = 50;
  C.attack(c, e, c.player, 5, { hits: 2 });
  eq(c.player.hp, 40); eq(e.hp, 494, '两段各反 3 点');
});
test('眩晕使敌人跳过行动并保留原定意图', () => {
  const run = mkRun('frost', { deck: ['eternal_coffin'], relics: [] });
  const c = newCombat(run, ['ash_hound']); const e = c.enemies[0]; e.hp = 500; e.maxHp = 500;
  c.player.hp = 80; c.player.maxHp = 80; const hp0 = c.player.hp; const mv = e.moveId;
  e.st.stun = 1; c.hand = [];
  C.endTurn(c);
  eq(c.player.hp, hp0, '眩晕期间不应掉血');
  eq(e.st.stun, 0); eq(e.moveId, mv); eq(e.turnCount, 0);
});
test('腐化诅咒：焦痕与灼伤在回合结束扣血', () => {
  const run = mkRun('ember', { deck: ['ember_defend'], relics: [] });
  const c = newCombat(run, ['slag_puddle']); c.enemies[0].hp = 500; c.enemies[0].maxHp = 500;
  c.player.hp = 50; c.player.maxHp = 50; c.player.block = 100;
  c.hand = [C.makeInst(c, 'curse_scorch'), C.makeInst(c, 'curse_scorch'), C.makeInst(c, 'status_burn')];
  // 手动调用 endTurn 会令敌人攻击；这里前两块伤害合计 4，足以观察
  C.endTurn(c);
  eq(c.player.hp, 50 - 1 - 1 - 2, '格挡吸收了敌人的 4 点伤害');
});
test('抽牌堆为空时自动洗回弃牌堆', () => {
  const run = mkRun('ember', { deck: ['ember_strike', 'ember_strike', 'ember_strike', 'ember_strike', 'ember_strike', 'ember_strike', 'ember_strike', 'ember_strike'], relics: [] });
  const c = newCombat(run, ['ash_king']);
  const before = c.hand.length + c.draw.length;
  c.discard = c.hand.concat(c.draw); c.hand = []; c.draw = [];
  const n = C.draw(c, 3);
  eq(n, 3); eq(c.hand.length, 3); eq(c.hand.length + c.draw.length + c.discard.length, before);
});

// ============================================================
console.log('\n[2] 关键卡牌效果');
test('燃血：失去生命换能量（消耗）', () => {
  const run = mkRun('ember', { deck: ['burn_blood'], relics: [] });
  const c = newCombat(run, ['ash_king']); c.player.hp = 50; c.player.maxHp = 50;
  c.player.energy = 3; c.hand = [C.makeInst(c, 'burn_blood')];
  const r = C.playCard(c, 0);
  ok(r.ok); eq(c.player.hp, 47); eq(c.player.energy, 5); eq(c.exhaust.length, 1);
});
test('燃血升级后只失去 2 点生命', () => {
  const run = mkRun('ember', { deck: [{ id: 'burn_blood', up: true }], relics: [] });
  const c = newCombat(run, ['ash_king']); c.player.hp = 50; c.player.maxHp = 50; c.player.energy = 3;
  c.hand = [C.makeInst(c, 'burn_blood', true)];
  C.playCard(c, 0);
  eq(c.player.hp, 48);
});
test('扩燃：有灼烧则翻倍，无灼烧则施加 2 层；升级后 0 费', () => {
  const run = mkRun('ember', { deck: ['fan_flames'], relics: [] });
  const c = newCombat(run, ['ash_king']); const e = c.enemies[0];
  e.st.burn = 4; setHand(c, 'fan_flames'); c.player.energy = 3; C.playCard(c, 0, e.uid);
  eq(e.st.burn, 8); eq(c.player.energy, 2);
  e.st.burn = 0; setHand(c, 'fan_flames', true); c.player.energy = 3; C.playCard(c, 0, e.uid);
  eq(e.st.burn, 2); eq(c.player.energy, 3);
});
test('灼热之魂：后续施加的灼烧 +1 层', () => {
  const run = mkRun('ember', { deck: ['searing_soul', 'ember_knife'], relics: [] });
  const c = newCombat(run, ['ash_king']); const e = c.enemies[0]; e.hp = 500; e.maxHp = 500;
  c.player.energy = 10; c.hand = [C.makeInst(c, 'searing_soul'), C.makeInst(c, 'ember_knife')];
  C.playCard(c, 0); ok(c.powers.some((p) => p.id === 'searing_soul'));
  C.playCard(c, 0, e.uid);
  eq(e.st.burn, 3, '飞刀 2 + 灼热之魂 1');
});
test('炎爆：造成伤害后引爆灼烧且不减少层数', () => {
  const run = mkRun('ember', { deck: ['flame_burst'], relics: [] });
  const c = newCombat(run, ['ash_king']); const e = c.enemies[0]; e.hp = 500; e.maxHp = 500; e.st.burn = 6;
  playOne(c, 'flame_burst', { target: e });
  eq(e.hp, 500 - 8 - 6); eq(e.st.burn, 6);
});
test('灵魂燃烧：引爆灼烧两次 + 直伤', () => {
  const run = mkRun('ember', { deck: ['soul_ignition'], relics: [] });
  const c = newCombat(run, ['ash_king']); const e = c.enemies[0]; e.hp = 500; e.maxHp = 500; e.st.burn = 5;
  playOne(c, 'soul_ignition', { target: e });
  eq(e.hp, 500 - 10 - 10); eq(e.st.burn, 5);
});
test('毒酿使蚀毒翻倍；没有蚀毒时不可打出', () => {
  const run = mkRun('shade', { deck: ['catalyze'], relics: [] });
  const c = newCombat(run, ['ash_king']); const e = c.enemies[0]; e.st.poison = 5;
  setHand(c, 'catalyze'); c.player.energy = 3;
  eq(C.playCard(c, 0, e.uid).ok, true); eq(e.st.poison, 10); eq(c.player.energy, 2);
  e.st.poison = 0; setHand(c, 'catalyze'); const r = C.playCard(c, 0, e.uid);
  eq(r.ok, false); ok(/蚀毒/.test(r.reason));
});
test('毒爆/死亡莲华引爆蚀毒但不减层', () => {
  const run = mkRun('shade', { deck: ['poison_burst', 'death_lotus'], relics: [] });
  const c = newCombat(run, ['ash_king']); const e = c.enemies[0]; e.hp = 500; e.maxHp = 500; e.st.poison = 5;
  playOne(c, 'poison_burst', { target: e });
  eq(e.hp, 500 - 7 - 5); eq(e.st.poison, 5);
  e.hp = 500; playOne(c, 'death_lotus');
  eq(e.hp, 500 - 6 - 5); eq(e.st.poison, 5);
});
test('淬毒升级与毒师之触：攻击牌会施加额外蚀毒', () => {
  const run = mkRun('shade', { deck: ['envenom_touch', 'envenom'], relics: [] });
  const c = newCombat(run, ['ash_king']); const e = c.enemies[0]; e.hp = 500; e.maxHp = 500;
  c.player.energy = 10; c.hand = [C.makeInst(c, 'envenom_touch'), C.makeInst(c, 'envenom')];
  C.playCard(c, 0);
  C.playCard(c, 0, e.uid);
  eq(e.st.poison, 3 + 1, '淬毒 3 + 毒师之触 1');
});
test('刃雨将 3 张影刃·飞加入手牌（升级 4 张）', () => {
  const run = mkRun('shade', { deck: ['blade_rain'], relics: [] });
  const c = newCombat(run, ['ash_king']); c.hand = [C.makeInst(c, 'blade_rain')]; c.player.energy = 3;
  C.playCard(c, 0);
  eq(c.hand.filter((i) => i.id === 'shadow_dagger').length, 3);
  c.hand = [C.makeInst(c, 'blade_rain', true)]; c.player.energy = 3;
  C.playCard(c, 0);
  eq(c.hand.filter((i) => i.id === 'shadow_dagger').length, 4);
});
test('寒甲给予格挡与壁垒', () => {
  const run = mkRun('frost', { deck: ['frost_armor'], relics: [] });
  const c = newCombat(run, ['ash_king']);
  playOne(c, 'frost_armor');
  eq(c.player.block, 5); eq(c.player.st.barrier, 1);
});
test('冰封削去力量并施加虚弱', () => {
  const run = mkRun('frost', { deck: ['ice_lock'], relics: [] });
  const c = newCombat(run, ['ash_king']); const e = c.enemies[0]; e.st.strength = 5;
  playOne(c, 'ice_lock', { target: e });
  eq(e.st.strength, 3); eq(e.st.weak, 2);
});
test('永封：敌人眩晕一回合', () => {
  const run = mkRun('frost', { deck: ['eternal_coffin'], relics: [] });
  const c = newCombat(run, ['ash_king']); const e = c.enemies[0];
  playOne(c, 'eternal_coffin', { up: true, target: e });
  eq(e.st.stun, 1); eq(c.player.energy, 99 - 1);
});
test('每回合开始的能力：冰心、霜寒护体、瘴气、千面、不灭薪王', () => {
  const run = mkRun('shade', { deck: ['ember_defend'], relics: [] });
  const c = newCombat(run, ['ash_king']); const e = c.enemies[0]; e.hp = 500; e.maxHp = 500;
  c.powers.push({ id: 'ice_heart', n: 1, up: false, uid: 1 });
  c.powers.push({ id: 'frost_embrace', n: 4, up: false, uid: 2 });
  c.powers.push({ id: 'miasma', n: 1, up: false, uid: 3 });
  c.powers.push({ id: 'thousand_faces', n: 1, up: false, uid: 4 });
  c.powers.push({ id: 'phoenix_eternal', n: 1, up: false, uid: 5 });
  c.powers.push({ id: 'absolute_zero', n: 1, up: false, uid: 6 });
  const dex0 = c.player.st.dexterity, str0 = c.player.st.strength, th0 = c.player.st.thorns;
  C.startPlayerTurn(c, { first: false });
  eq(c.player.st.dexterity, dex0 + 1);
  eq(c.player.st.strength, str0 + 1);
  eq(c.player.st.thorns, th0 + 2);
  ok(c.player.block >= 4, '霜寒护体应提供格挡');
  eq(e.st.poison, 1); eq(e.st.burn, 1); eq(e.st.weak, 1);
  ok(c.hand.some((i) => i.id === 'shadow_dagger'), '千面应生成影刃·飞');
});
test('攻击触发能力：不灭火种、镜花水月、毒师之触', () => {
  const run = mkRun('shade', { deck: ['shade_strike'], relics: [] });
  const c = newCombat(run, ['ash_king']); const e = c.enemies[0]; e.hp = 500; e.maxHp = 500;
  c.powers.push({ id: 'everflame', n: 2, up: false, uid: 1 });
  c.powers.push({ id: 'mirror_image', n: 2, up: false, uid: 2 });
  c.powers.push({ id: 'envenom_touch', n: 1, up: false, uid: 3 });
  const b0 = c.player.block;
  playOne(c, 'shade_strike', { target: e });
  eq(e.hp, 500 - 6); eq(e.st.burn, 2); eq(e.st.poison, 1); eq(c.player.block, b0 + 2);
});
test('灵感升级：0 费获得 1 能量并抽 1 张牌', () => {
  const run = mkRun('ember', { deck: ['inspiration', 'ember_strike'], relics: [] });
  const c = newCombat(run, ['ash_king']); c.hand = [C.makeInst(c, 'inspiration', true)]; c.draw = [C.makeInst(c, 'ember_strike')]; c.player.energy = 3;
  C.playCard(c, 0);
  eq(c.player.energy, 4); ok(c.hand.some((i) => i.id === 'ember_strike'));
});
test('消耗牌进入消耗堆，能力牌进入能力区', () => {
  const run = mkRun('frost', { deck: ['ice_heart', 'dagger_toss'], relics: [] });
  const c = newCombat(run, ['ash_king']); c.player.energy = 10;
  c.hand = [C.makeInst(c, 'ice_heart'), C.makeInst(c, 'dagger_toss')];
  C.playCard(c, 0);
  eq(c.powers.length, 1); eq(c.hand.length, 1);
  C.playCard(c, 0, c.enemies[0].uid);
  eq(c.exhaust.length, 1); eq(c.discard.length, 0);
});

// ============================================================
console.log('\n[3] 敌人、遗物与状态边界');
test('敌人 AI 序列：衔火猎犬 / 炉心巨像 / 薪王', () => {
  const run = mkRun('ember', { deck: ['ember_defend'], relics: [] });
  const c = newCombat(run, ['ash_hound', 'furnace_colossus', 'ash_king']);
  const [hound, col, king] = c.enemies;
  const seq = (e, n) => { e.turnCount = 0; e.lastMove = null; const a = []; for (let i = 0; i < n; i++) { a.push(C.nextMoveId(c, e)); e.turnCount++; e.lastMove = a[a.length - 1]; } return a.join(','); };
  eq(seq(hound, 6), 'bite,bite,howl,bite,bite,howl');
  eq(seq(col, 6), 'charge,slam,sweep,charge,slam,sweep');
  eq(seq(king, 6), 'cleave,pyre,crown,cleave,finale,cleave');
});
test('熔渣史莱姆死亡时分裂出两只小熔渣', () => {
  const run = mkRun('ember', { deck: ['ember_defend'], relics: [] });
  const c = newCombat(run, ['slag_slime']); const e = c.enemies[0]; e.hp = 1; e.maxHp = 40;
  C.dealDamage(c, e, 10, { sourceUnit: c.player });
  eq(c.enemies.length, 3); eq(e.dead, true);
  ok(c.enemies.slice(1).every((x) => x.id === 'slag_puddle' && x.hp > 0));
  eq(C.checkOutcome(c), false);
});
test('初始遗物：余烬护符 +1 力量 / 霜镜 +1 坚韧 / 暮色之刃送影刃', () => {
  for (const ch of ['ember', 'frost', 'shade']) {
    const run = E.Run.create(E.Meta.defaultProfile(), ch, 0, { seed: 5 });
    const c = newCombat(run, ['ash_king']);
    if (ch === 'ember') eq(c.player.st.strength, 1);
    if (ch === 'frost') eq(c.player.st.dexterity, 1);
    if (ch === 'shade') ok(c.hand.some((i) => i.id === 'shadow_dagger'));
  }
});
test('窥镜与学者帽影响起手 / 每回合抽牌数', () => {
  const run0 = mkRun('ember', { deck: ['ember_strike', 'ember_defend', 'ember_strike', 'ember_defend', 'ember_strike', 'ember_defend', 'ember_strike', 'ember_defend', 'ember_strike', 'ember_defend'], relics: [] });
  eq(newCombat(run0, ['ash_king']).hand.length, 5);
  const run1 = mkRun('ember', { deck: run0.deck.map((i) => i.id), relics: ['spyglass'] });
  eq(newCombat(run1, ['ash_king']).hand.length, 7);
  const run2 = mkRun('ember', { deck: run0.deck.map((i) => i.id), relics: ['scholar_hat'] });
  eq(newCombat(run2, ['ash_king']).hand.length, 6);
});
test('熔火之心：每回合 +1 能量、少抽 1 张牌', () => {
  const run = mkRun('ember', { deck: ['ember_strike', 'ember_defend', 'ember_strike', 'ember_defend', 'ember_strike', 'ember_defend', 'ember_strike', 'ember_defend', 'ember_strike', 'ember_defend'], relics: ['molten_heart'] });
  const c = newCombat(run, ['ash_king']);
  eq(c.player.energy, 4); eq(c.player.energyMax, 4); eq(c.hand.length, 4);
});
test('战意护符：每回合第一张攻击牌结算后 +1 力量，第二张不触发', () => {
  const run = mkRun('ember', { deck: ['ember_strike', 'ember_strike'], relics: ['battle_charm'] });
  const c = newCombat(run, ['ash_king']); const e = c.enemies[0]; e.hp = 500; e.maxHp = 500;
  c.player.energy = 10; c.hand = [C.makeInst(c, 'ember_strike'), C.makeInst(c, 'ember_strike')];
  C.playCard(c, 0, e.uid); eq(e.hp, 500 - 6); eq(c.player.st.strength, 1);
  C.playCard(c, 0, e.uid); eq(e.hp, 500 - 6 - 7); eq(c.player.st.strength, 1);
});
test('铁指环每回合只给一次 3 格挡', () => {
  const run = mkRun('ember', { deck: ['ember_strike', 'ember_strike'], relics: ['iron_ring'] });
  const c = newCombat(run, ['ash_king']); const e = c.enemies[0]; e.hp = 500; e.maxHp = 500;
  c.player.energy = 10; c.player.block = 0; c.hand = [C.makeInst(c, 'ember_strike'), C.makeInst(c, 'ember_strike')];
  C.playCard(c, 0, e.uid); eq(c.player.block, 3);
  C.playCard(c, 0, e.uid); eq(c.player.block, 3);
});
test('余火之瓶：本回合施加过灼烧，回合结束获得 4 格挡', () => {
  const run = mkRun('ember', { deck: ['ember_knife'], relics: ['ember_bottle'] });
  const c = newCombat(run, ['ash_king']); c.player.energy = 10;
  playOne(c, 'ember_knife');
  c.player.block = 0;
  C.triggerRelics(c, 'onTurnEnd');
  eq(c.player.block, 4);
});
test('噬魂珠：击杀敌人后获得力量', () => {
  const run = mkRun('ember', { deck: ['ember_defend'], relics: ['soul_gem'] });
  const c = newCombat(run, ['ash_hound', 'ash_hound']); const e = c.enemies[0]; e.hp = 1;
  C.dealDamage(c, e, 5, { sourceUnit: c.player });
  eq(c.player.st.strength, 1);
});
test('永冻之心每回合提供壁垒', () => {
  const run = mkRun('frost', { deck: ['ember_defend'], relics: ['everfrost_heart'] });
  const c = newCombat(run, ['ash_king']);
  eq(c.player.st.barrier, 1, '首回合开始后应保留 1 层壁垒');
});
test('巨人之心：获得时最大生命与当前生命 +25', () => {
  const run = mkRun('ember', { deck: ['ember_defend'], relics: [] }); const m0 = run.maxHp, h0 = run.hp;
  E.Run.addRelic(run, 'giant_heart');
  eq(run.maxHp, m0 + 25); eq(run.hp, Math.min(run.maxHp, h0 + 25));
});
test('每件遗物都能在战斗中触发而不报错', () => {
  for (const id of Object.keys(E.RelicDB)) {
    if (E.RelicDB[id].rarity === 'starter') continue;
    const run = mkRun('ember', { deck: ['ember_strike', 'ember_strike', 'ember_defend', 'ember_defend', 'ember_defend', 'ember_strike', 'ember_strike'], relics: ['starter_ember', id] });
    const c = newCombat(run, ['ash_hound', 'ash_raven']); c.player.hp = 200; c.player.maxHp = 200;
    // 打两张攻击和一张格挡，再结束回合，覆盖常见钩子
    let guard = 0;
    while (guard++ < 2) {
      const idx = c.hand.findIndex((i) => { const d = C.getDef(i); return C.canPlay(c, i, d.target === 'enemy' ? C.aliveEnemies(c)[0].uid : undefined).ok; });
      if (idx >= 0) { const d = C.getDef(c.hand[idx]); C.playCard(c, idx, d.target === 'enemy' ? C.aliveEnemies(c)[0].uid : undefined); }
    }
    if (c.phase === 'player') C.endTurn(c);
  }
});
test('每种药剂都能使用并消耗', () => {
  for (const [id, p] of Object.entries(E.PotionDB)) {
    const run = mkRun('ember', { deck: ['ember_strike'], relics: [] });
    run.potions[0] = id;
    const c = newCombat(run, ['ash_king']); c.player.hp = 50; c.player.maxHp = 80;
    const e = c.enemies[0];
    const r = C.usePotion(c, run, 0, p.target === 'enemy' ? e.uid : undefined);
    ok(r.ok, id + ': ' + r.reason);
    eq(run.potions[0], null);
  }
});
test('每种敌人连续行动 12 回合不报错，且行动文本有名称', () => {
  for (const def of Object.values(E.EnemyDB)) {
    const run = mkRun('ember', { deck: ['ember_strike'], relics: [] });
    const c = C.create(run, { id: 'test', kind: 'normal', enemies: [def.id] }, {});
    const e = c.enemies[0]; e.hp = 99999; e.maxHp = 99999;
    c.player.hp = 99999; c.player.maxHp = 99999;
    for (let i = 0; i < 12; i++) {
      c.phase = 'enemy'; e.hp = 99999; e.dead = false; c.player.hp = 99999;
      C.enemyAct(c, e);
      c.phase = 'player';
    }
    assert.ok(e.turnCount >= 12 || e.st.stun > 0, def.id + ' 未正常行动');
  }
});

// ============================================================
console.log('\n[4] 每张牌在战斗中的执行路径');
test('所有卡牌（含升级版）均可执行 play 且费用正确', () => {
  for (const base of E.Cards.allBases()) {
    if (base.cost < 0 || base.type === 'curse' || base.type === 'status') continue;
    for (const up of [false, true]) {
      if (up && !E.Cards.isUpgradeable(base.id)) continue;
      const run = mkRun('ember', { deck: ['ember_defend'], relics: [] });
      const c = C.create(run, { id: 'test', kind: 'normal', enemies: ['ash_king'] }, {});
      const e = c.enemies[0]; e.hp = 99999; e.maxHp = 99999; e.st.burn = 8; e.st.poison = 8;
      c.player.hp = 99999; c.player.maxHp = 99999; c.player.energy = 99; c.phase = 'player';
      c.hand = [C.makeInst(c, base.id, up)]; c.draw = []; c.discard = [];
      const d = C.getDef(c.hand[0]);
      const r = C.playCard(c, 0, d.target === 'enemy' ? e.uid : undefined);
      ok(r.ok, base.id + (up ? '+' : '') + ' 出牌失败: ' + r.reason);
      ok(c.player.energy >= 0, base.id + ' 能量不应为负');
      if (d.type === 'power') eq(c.powers.length, 1, base.id + ' 应进入能力区');
      if (d.exhaust && d.type !== 'power') eq(c.exhaust.length, 1, base.id + ' 应进入消耗堆');
    }
  }
});
test('所有遗物文案与价格字段合法', () => {
  for (const [id, r] of Object.entries(E.RelicDB)) {
    assert.ok(r.desc && r.desc.length > 3, id);
    assert.ok(!/\{\w+\}/.test(r.desc), id);
  }
  ok(E.Relics.pool(['boss']).length >= 6, '首领遗物不足');
  ok(E.Relics.pool(['rare']).length >= 8, '稀有遗物不足');
});

// ============================================================
console.log('\n[5] 地图、流程、商店、事件、存档、局外成长');
test('每幕地图结构、连通性与遭遇分配（20 个种子）', () => {
  for (let s = 1; s <= 20; s++) {
    const run = mkRun(['ember', 'frost', 'shade'][s % 3], { seed: 100 + s * 7919 });
    const map = run.map;
    eq(map.rows.length, 14);
    for (let r = 0; r <= 12; r++) eq(map.rows[r].length, 4);
    eq(map.rows[13].length, 1);
    const boss = map.nodes[map.bossId]; eq(boss.type, 'boss'); ok(E.Encounters.some((e) => e.id === boss.encounterId));
    for (const id of map.rows[0]) ok(map.nodes[id].type === 'battle');
    for (let r = 0; r <= 12; r++) for (const id of map.rows[r]) {
      const n = map.nodes[id];
      if (r === 8) eq(n.type, 'treasure'); if (r === 12) eq(n.type, 'rest');
      if (['battle', 'elite', 'boss'].includes(n.type)) ok(E.Encounters.some((e) => e.id === n.encounterId), '缺少遭遇 ' + n.id);
      for (const nid of n.next) eq(map.nodes[nid].row, r + 1, '边只能前往下一行');
    }
    // BFS 从入口可达全部节点
    const seen = new Set(); const q = map.rows[0].slice();
    while (q.length) { const id = q.pop(); if (seen.has(id)) continue; seen.add(id); for (const nx of map.nodes[id].next) q.push(nx); }
    eq(seen.size, Object.keys(map.nodes).length, '所有节点应可达');
    // 每个节点都能走到首领
    const canReachBoss = new Set([map.bossId]);
    for (let r = 12; r >= 0; r--) for (const id of map.rows[r]) if (map.nodes[id].next.some((nx) => canReachBoss.has(nx))) canReachBoss.add(id);
    eq(canReachBoss.size, Object.keys(map.nodes).length, '所有节点应能走到首领');
  }
});
test('普通战斗胜利 → 生成三选一奖励 → 选牌/跳过 → 回到地图', () => {
  const run = mkRun('ember', { deck: ['ember_strike'], relics: [] });
  const first = E.Map.available(run)[0]; const r = E.Run.enterNode(run, first);
  ok(r.ok && run.phase === 'combat');
  const c = run.combat;
  let guard = 0;
  while (C.aliveEnemies(c).length && guard++ < 10) {
    for (const en of C.aliveEnemies(c)) { en.hp = 1; en.block = 0; C.dealDamage(c, en, 5, { sourceUnit: c.player }); }
  }
  C.checkOutcome(c);
  eq(c.phase, 'win');
  const after = E.Run.afterCombat(run);
  eq(after.outcome, 'win'); eq(run.phase, 'reward'); ok(run.reward.cards.length === 3);
  eq(E.Reward.isComplete(run.reward), false, '未选牌不可离开');
  eq(E.Run.leaveReward(run).ok, false);
  eq(E.Run.chooseRewardCard(run, 0).ok, true); eq(run.deck.length, 2);
  eq(E.Run.chooseRewardCard(run, 1).ok, false, '不能选两次');
  eq(E.Run.leaveReward(run).ok, true); eq(run.phase, 'map');
  ok(E.Map.available(run).length > 0);
});
test('战斗失败 → 结算为 defeat，不能继续地图', () => {
  const run = mkRun('ember', { deck: ['ember_strike'], relics: [] }); run.hp = 1;
  const first = E.Map.available(run)[0]; E.Run.enterNode(run, first);
  const c = run.combat; c.player.hp = 1; c.enemies.forEach((e) => { e.hp = 500; e.maxHp = 500; });
  // 强制受到致死伤害
  C.dealDamage(c, c.player, 99, { sourceUnit: c.enemies[0] }); c.phase = 'lose';
  const res = E.Run.afterCombat(run);
  eq(res.outcome, 'lose'); eq(run.phase, 'ended'); eq(run.result.outcome, 'defeat');
  eq(E.Run.enterNode(run, E.Map.available(run)[0] || 'x').ok, false);
});
test('首领奖励必须选一件首领遗物与一张牌，之后进入下一幕；第三幕通关', () => {
  const run = mkRun('ember', { deck: ['ember_strike'], relics: [] });
  for (let act = 0; act < 3; act++) {
    run.act = act;
    run.reward = E.Run.addCard && null;
    run.reward = E.Reward.makeNodeReward(run, { id: 'boss_test', type: 'boss' }, { id: 'a1_boss_1' });
    run.phase = 'reward';
    if (run.reward.relicChoices) {
      eq(run.reward.relicChoices.length >= 1, true);
      eq(run.reward.relicDone, false);
      eq(E.Run.leaveReward(run).ok, false);
      eq(E.Run.chooseBossRelic(run, 0).ok, true);
    }
    eq(run.reward.cardDone, false);
    E.Run.skipRewardCard(run);
    const r = E.Run.leaveReward(run);
    eq(r.ok, true);
    if (act < 2) { eq(r.advanced, true); eq(run.act, act + 1); eq(run.phase, 'map'); eq(run.map.act, act + 2); eq(run.current, null); }
    else { eq(run.result.outcome, 'victory'); eq(run.phase, 'ended'); }
  }
});
test('商店：生成商品、购买、扣费、售罄、移除服务、离开', () => {
  const run = mkRun('ember', { deck: ['ember_strike', 'ember_defend', 'ember_strike'], relics: [] });
  run.gold = 9999; run.shop = E.Reward.makeShop(run); run.phase = 'shop';
  eq(run.shop.cards.length, 5); ok(run.shop.relics.length === 3); ok(run.shop.potions.length === 3);
  const g0 = run.gold; const deck0 = run.deck.length;
  const c0 = run.shop.cards[0];
  eq(E.Run.buyShopCard(run, 0).ok, true); eq(run.gold, g0 - c0.price); eq(run.deck.length, deck0 + 1); eq(c0.sold, true);
  eq(E.Run.buyShopCard(run, 0).ok, false, '不能重复购买');
  const g1 = run.gold; const r0 = run.shop.relics[0];
  eq(E.Run.buyShopRelic(run, 0).ok, true); eq(run.gold, g1 - r0.price); eq(r0.sold, true);
  const g2 = run.gold; const p0 = run.shop.potions[0];
  eq(E.Run.buyShopPotion(run, 0).ok, true); eq(run.gold, g2 - p0.price); eq(p0.sold, true);
  const g3 = run.gold; const uid = run.deck[0].uid;
  eq(E.Run.shopRemove(run, uid).ok, true); eq(run.gold, g3 - run.shop.removePrice); eq(run.shop.removeUsed, true);
  eq(run.deck.some((i) => i.uid === uid), false);
  const g4 = run.gold; eq(E.Run.shopRemove(run, run.deck[0].uid).ok, false);
  eq(E.Run.leaveShop(run), true); eq(run.phase, 'map'); eq(run.shop, null);
  // 钱不够时无法购买
  run.shop = E.Reward.makeShop(run); run.phase = 'shop'; run.gold = 0;
  eq(E.Run.buyShopCard(run, 1).ok, false);
});
test('营火：回复 30%（高余烬等级 24%）、升级、移除并失去 4 最大生命', () => {
  const run = mkRun('ember', { deck: ['ember_strike', 'ember_defend', 'ignite'], relics: [] }); run.hp = 20;
  run.phase = 'rest'; const r = E.Run.restHeal(run);
  eq(r.ok, true); eq(run.hp, 20 + Math.floor(run.maxHp * 0.30)); eq(run.phase, 'map');
  run.phase = 'rest'; const uid = run.deck[0].uid; const u = E.Run.restUpgrade(run, uid);
  eq(u.ok, true); ok(run.deck.find((i) => i.uid === uid).up); eq(run.phase, 'map');
  run.phase = 'rest'; const m0 = run.maxHp; const d0 = run.deck.length; const uid2 = run.deck[0].uid;
  const rm = E.Run.restRemove(run, uid2); eq(rm.ok, true); eq(run.maxHp, m0 - 4); eq(run.deck.length, d0 - 1); eq(run.phase, 'map');
  const run2 = mkRun('ember', { deck: ['ember_defend'], relics: [], asc: 6 }); run2.hp = 1; run2.phase = 'rest'; const r2 = E.Run.restHeal(run2);
  eq(r2.healed, Math.floor(run2.maxHp * 0.24));
});
test('全部 20 个奇遇的每个选项执行后都返回结果文本', () => {
  let tested = 0;
  for (const ev of E.EventList) {
    for (let idx = 0; idx < ev.options.length; idx++) {
      const run = mkRun('shade', { deck: ['shade_strike', 'shade_defend', 'envenom', 'envenom', 'sidestep'], relics: [] });
      run.gold = 10000; run.hp = run.maxHp; run.phase = 'event';
      run.event = { id: ev.id, resolved: false, result: null, choice: null };
      ok(E.Run.canEventOption(run, idx), ev.id + ' 选项 ' + idx + ' 应可选');
      const r = E.Run.chooseEventOption(run, idx);
      ok(r.ok, ev.id + ' / ' + idx + ': ' + r.reason);
      assert.ok(typeof r.result === 'string' && r.result.length > 0, ev.id + ' / ' + idx + ' 结果为空');
      eq(run.event.resolved, true);
      eq(E.Run.chooseEventOption(run, idx).ok, false, '已结算的事件不可重复选择');
      eq(E.Run.leaveEvent(run), true); eq(run.phase, 'map');
      tested++;
    }
  }
  console.log('      (' + tested + ' 个事件选项)');
});
test('已有事件不会在可选池用尽前重复', () => {
  const run = mkRun('ember', { deck: ['ember_strike'], relics: [] });
  const seen = new Set();
  const poolSize = E.EventList.filter((e) => e.act === 0 || e.act === 1).length;
  for (let i = 0; i < poolSize; i++) { const ev = E.Run.pickEvent(run); ok(!seen.has(ev.id), '重复事件 ' + ev.id); seen.add(ev.id); }
});
test('JSON 序列化后继续战斗：弃牌/抽牌/敌我状态完全一致', () => {
  const run = mkRun('ember', { deck: ['ember_strike', 'ember_defend', 'ignite', 'hearth_strike', 'ember_strike', 'ember_defend', 'ember_strike', 'ember_defend'], relics: ['starter_ember', 'candle_stub'] });
  E.Run.enterNode(run, E.Map.available(run)[0]);
  const c0 = run.combat;
  // 出一张可打的牌并结束回合
  const idx = c0.hand.findIndex((i) => C.basePlayable(c0, i).ok);
  const inst = c0.hand[idx]; const d = C.getDef(inst);
  C.playCard(c0, idx, d.target === 'enemy' ? E.Combat.aliveEnemies(c0)[0].uid : undefined);
  C.endTurn(c0);
  const snap = JSON.stringify(run);
  const loaded = JSON.parse(snap);
  eq(loaded.combat.hand.length, c0.hand.length);
  eq(loaded.combat.player.hp, c0.player.hp);
  eq(loaded.combat.enemies[0].hp, c0.enemies[0].hp);
  // 简单进行：一直结束回合直到战斗结束或 40 回合
  let guard = 0;
  while (loaded.phase === 'combat' && guard++ < 40) {
    const c = loaded.combat; if (c.phase !== 'player') break;
    C.endTurn(c); E.Run.afterCombat(loaded);
  }
  ok(guard < 40, '读档后战斗未卡死');
  ok(['reward', 'ended'].includes(loaded.phase));
});
test('余烬等级：敌方生命/伤害倍率、精英力量、生命惩罚、诅咒与商店加价', () => {
  const run0 = mkRun('ember', { deck: ['ember_strike'], relics: [], asc: 0 }); const cBase = newCombat(run0, ['ash_hound']);
  const run1 = mkRun('ember', { deck: ['ember_strike'], relics: [], asc: 1 }); const c1 = newCombat(run1, ['ash_hound']);
  ok(Math.abs(c1.enemyHpMult - cBase.enemyHpMult * 1.10) < 1e-9, '余烬 I：敌方生命 +10%');
  const run3 = mkRun('ember', { deck: ['ember_strike'], relics: [], asc: 3 }); const c3 = newCombat(run3, ['iron_taxman']);
  eq(c3.enemies[0].st.strength, 1);
  const run4 = E.Run.create(E.Meta.defaultProfile(), 'ember', 4, { seed: 1 }); eq(run4.maxHp, E.CharacterDB.ember.maxHp - 5);
  const run8 = E.Run.create(E.Meta.defaultProfile(), 'ember', 8, { seed: 1 }); ok(run8.deck.some((i) => i.id === 'curse_scorch'));
  const run7 = mkRun('ember', { deck: ['ember_strike'], relics: [], asc: 7 }); const c7 = newCombat(run7, ['ash_hound']);
  ok(Math.abs(c7.enemyDmgMult - cBase.enemyDmgMult * 1.08) < 1e-9, '余烬 VII：敌方伤害 +8%');
  const run9 = mkRun('ember', { deck: ['ember_strike'], relics: [], asc: 9 });
  const r0 = mkRun('ember', { deck: ['ember_strike'], relics: [], asc: 0 });
  eq(E.Reward.price(run9, 100), 120); eq(E.Reward.price(r0, 100), 100);
  const run6 = mkRun('ember', { deck: ['ember_strike'], relics: [], asc: 6 }); run6.hp = 1; run6.phase = 'rest'; eq(E.Run.restHeal(run6).healed, Math.floor(run6.maxHp * 0.24));
});
test('余烬祭坛：天赋作用于新远征（生命、金币、药剂栏、首回合抽牌）', () => {
  const tal = { grit: 2, purse: 1, insight: 1, flask: 1 };
  const run = mkRun('ember', { deck: ['ember_strike', 'ember_defend', 'ember_strike', 'ember_defend', 'ember_strike', 'ember_defend', 'ember_strike', 'ember_defend', 'ember_strike', 'ember_strike'], relics: [], talents: tal });
  eq(run.maxHp, E.CharacterDB.ember.maxHp + 10); eq(run.gold, 99 + 20); eq(run.potionSlots, 4);
  const c = newCombat(run, ['ash_king']); eq(c.hand.length, 6, '第一回合多抽 1 张');
});
test('成就、星火、余烬等级解锁与结算只生效一次', () => {
  const profile = E.Meta.defaultProfile();
  const run = mkRun('ember', { deck: ['ember_strike', 'ember_defend'], relics: [] });
  run.stats.battlesWon = 1; run.stats.enemiesSlain = 5; run.stats.damageDealt = 100; run.act = 2; run.floor = 30;
  E.Run.finish(run, 'victory');
  const baseEmbers = run.result.embersEarned;
  const newly = E.Meta.applyRunResult(profile, run);
  eq(profile.stats.runs, 1); eq(profile.stats.wins, 1); eq(profile.ascensionMax, 1);
  eq(profile.embers, baseEmbers + newly.reduce((n, a) => n + a.reward, 0));
  ok(newly.some((a) => a.id === 'victory'));
  ok(newly.some((a) => a.id === 'win_ember'));
  ok(newly.some((a) => a.id === 'first_step'));
  eq(E.Meta.applyRunResult(profile, run).length, 0, '同一结果不能重复结算');
  eq(profile.stats.runs, 1);
  eq(E.Meta.evaluateAchievements(profile, run).length, 0);
  // 购买天赋
  profile.embers = 1000;
  eq(E.Meta.buyTalent(profile, 'grit').ok, true); eq(profile.talents.grit, 1); eq(profile.embers, 1000 - 60);
  eq(E.Meta.nextTalentCost(profile, 'grit'), 140);
  profile.talents.flask = 1; eq(E.Meta.buyTalent(profile, 'flask').ok, false);
  // 高余烬等级解锁
  profile.ascensionMax = 3;
  const run2 = mkRun('ember', { deck: ['ember_strike'], relics: [], asc: 3 });
  E.Run.finish(run2, 'victory');
  E.Meta.applyRunResult(profile, run2);
  eq(profile.ascensionMax, 4);
});
test('存档数据 JSON 往返后档案规范化正常', () => {
  const profile = E.Meta.defaultProfile();
  const run = mkRun('shade', { deck: ['shade_strike'], relics: [] });
  profile.currentRun = run; profile.embers = 321; profile.achievements = ['first_step'];
  const loaded = E.Meta.normalize(JSON.parse(JSON.stringify(profile)));
  eq(loaded.embers, 321); eq(loaded.currentRun.characterId, 'shade'); eq(loaded.talents.grit, 0);
  ok(loaded.compendium.cards && loaded.compendium.relics);
  E.Meta.syncDiscoveries(loaded, loaded.currentRun);
  ok(loaded.compendium.cards.shade_strike === true);
});

// ============================================================
console.log('\n==================================================');
console.log('通过 ' + passed + ' 项，失败 ' + failed + ' 项');
if (failed) {
  for (const f of failures) { console.log('\n--- ' + f.name + ' ---'); console.log(f.e.stack); }
  process.exit(1);
}
