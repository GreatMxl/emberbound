/* 遗物库：初始 3 + 普通 10 + 进阶 10 + 稀有 8 + 首领 6 */
(function () {
  'use strict';
  const E = globalThis.Ember;
  const DB = (E.RelicDB = {});
  const U = E.U;
  const C = () => E.Combat;
  function def(r) { DB[r.id] = r; }

  // ---------- 初始遗物 ----------
  def({ id: 'starter_ember', name: '余烬护符', rarity: 'starter', sigil: '烬',
    desc: '战斗开始时，获得 1 点力量；战斗胜利后回复 4 点生命。', battleHeal: 4,
    onCombatStart(c) { E.Combat.applyStatus(c, c.player, 'strength', 1, { player: true }); } });
  def({ id: 'starter_frost', name: '霜镜', rarity: 'starter', sigil: '镜',
    desc: '战斗开始时，获得 1 点坚韧。',
    onCombatStart(c) { E.Combat.applyStatus(c, c.player, 'dexterity', 1, { player: true }); } });
  def({ id: 'starter_shade', name: '暮色之刃', rarity: 'starter', sigil: '刃',
    desc: '战斗开始时，将一张「影刃·飞」加入手牌；战斗胜利后回复 3 点生命。', battleHeal: 3,
    onCombatStart(c) { E.Combat.addCardToHand(c, 'shadow_dagger', { count: 1 }); } });

  // ---------- 普通遗物 ----------
  def({ id: 'candle_stub', name: '残烛', rarity: 'common', sigil: '烛',
    desc: '战斗开始时，获得 4 点格挡。',
    onCombatStart(c) { E.Combat.gainBlock(c, c.player, 4, { fixed: true, silent: false }); } });
  def({ id: 'lucky_coin', name: '幸运铜币', rarity: 'common', sigil: '币',
    desc: '战斗胜利后，额外获得 8 金币。', battleGold: 8 });
  def({ id: 'moss', name: '回春苔藓', rarity: 'common', sigil: '苔',
    desc: '战斗胜利后，回复 3 点生命。', battleHeal: 3 });
  def({ id: 'tinder', name: '引火绒', rarity: 'common', sigil: '绒',
    desc: '战斗开始时，对所有敌人施加 1 层灼烧。',
    onCombatStart(c) { for (const e of E.Combat.aliveEnemies(c)) E.Combat.applyStatus(c, e, 'burn', 1); } });
  def({ id: 'frost_shard', name: '冰晶碎屑', rarity: 'common', sigil: '屑',
    desc: '战斗开始时，获得 2 点荆棘。',
    onCombatStart(c) { E.Combat.applyStatus(c, c.player, 'thorns', 2, { player: true }); } });
  def({ id: 'spyglass', name: '窥镜', rarity: 'common', sigil: '窥',
    desc: '战斗开始时，额外抽 2 张牌。', openingDraw: 2 });
  def({ id: 'iron_ring', name: '铁指环', rarity: 'common', sigil: '指',
    desc: '每回合打出的第一张攻击牌结算后，获得 3 点格挡。',
    onCardPlayed(c, def, inst) {
      if (def.type === 'attack' && c.turnStats.attacksPlayed === 1) E.Combat.gainBlock(c, c.player, 3, { fixed: true });
    } });
  def({ id: 'night_cloak', name: '守夜斗篷', rarity: 'common', sigil: '篷',
    desc: '每回合开始时，获得 2 点格挡。',
    onTurnStart(c) { E.Combat.gainBlock(c, c.player, 2, { fixed: true }); } });
  def({ id: 'ruby', name: '红玉', rarity: 'common', sigil: '玉',
    desc: '战斗开始时，获得 1 点坚韧。',
    onCombatStart(c) { E.Combat.applyStatus(c, c.player, 'dexterity', 1, { player: true }); } });
  def({ id: 'bloodstone', name: '温血石', rarity: 'common', sigil: '石',
    desc: '每回合开始时，回复 1 点生命。',
    onTurnStart(c) { if (c.player.hp < c.player.maxHp) E.Combat.heal(c, c.player, 1); } });

  // ---------- 进阶遗物 ----------
  def({ id: 'battle_charm', name: '战意护符', rarity: 'uncommon', sigil: '战',
    desc: '每回合打出的第一张攻击牌结算后，获得 1 点力量。',
    onCardPlayed(c, def, inst) {
      if (def.type === 'attack' && c.turnStats.attacksPlayed === 1) E.Combat.applyStatus(c, c.player, 'strength', 1, { player: true });
    } });
  def({ id: 'ember_bottle', name: '余火之瓶', rarity: 'uncommon', sigil: '瓶',
    desc: '回合结束时，若本回合你施加过灼烧，获得 4 点格挡。',
    onTurnEnd(c) { if (c.turnStats.burnApplied > 0) E.Combat.gainBlock(c, c.player, 4, { fixed: true }); } });
  def({ id: 'venom_vial', name: '蚀毒瓶', rarity: 'uncommon', sigil: '毒',
    desc: '战斗开始时，对所有敌人施加 2 层蚀毒。',
    onCombatStart(c) { for (const e of E.Combat.aliveEnemies(c)) E.Combat.applyStatus(c, e, 'poison', 2); } });
  def({ id: 'frost_crest', name: '霜纹徽章', rarity: 'uncommon', sigil: '纹',
    desc: '每回合开始时，获得 1 点坚韧。',
    onTurnStart(c) { E.Combat.applyStatus(c, c.player, 'dexterity', 1, { player: true }); } });
  def({ id: 'scholar_hat', name: '学者帽', rarity: 'uncommon', sigil: '帽',
    desc: '每回合额外抽 1 张牌。', drawBonus: 1 });
  def({ id: 'merchant_abacus', name: '行商算盘', rarity: 'uncommon', sigil: '算',
    desc: '商店中的所有商品价格降低 20%。', shopDiscount: 0.2 });
  def({ id: 'recovery_ring', name: '复苏指环', rarity: 'uncommon', sigil: '戒',
    desc: '战斗胜利后，回复 5 点生命。', battleHeal: 5 });
  def({ id: 'storm_lantern', name: '风灯', rarity: 'uncommon', sigil: '灯',
    desc: '每 3 回合开始时，获得 1 点能量。',
    onTurnStart(c) { if (c.turn % 3 === 0) E.Combat.gainEnergy(c, 1); } });
  def({ id: 'thorn_mail', name: '荆棘胸甲', rarity: 'uncommon', sigil: '甲',
    desc: '战斗开始时，获得 3 点荆棘。',
    onCombatStart(c) { E.Combat.applyStatus(c, c.player, 'thorns', 3, { player: true }); } });
  def({ id: 'iron_knuckles', name: '锈蚀拳套', rarity: 'uncommon', sigil: '拳',
    desc: '战斗开始时，获得 2 点力量。',
    onCombatStart(c) { E.Combat.applyStatus(c, c.player, 'strength', 2, { player: true }); } });

  // ---------- 稀有遗物 ----------
  def({ id: 'ember_torch', name: '余烬火炬', rarity: 'rare', sigil: '炬',
    desc: '每回合开始时，获得 1 点力量。',
    onTurnStart(c) { E.Combat.applyStatus(c, c.player, 'strength', 1, { player: true }); } });
  def({ id: 'hourglass', name: '漏刻', rarity: 'rare', sigil: '漏',
    desc: '每 3 回合开始时，获得 1 点能量并抽 1 张牌。',
    onTurnStart(c) { if (c.turn % 3 === 0) { E.Combat.gainEnergy(c, 1); E.Combat.draw(c, 1); } } });
  def({ id: 'thorn_crown', name: '荆棘王冠', rarity: 'rare', sigil: '冠',
    desc: '战斗开始时，获得 5 点荆棘。',
    onCombatStart(c) { E.Combat.applyStatus(c, c.player, 'thorns', 5, { player: true }); } });
  def({ id: 'venom_seed', name: '蚀毒之种', rarity: 'rare', sigil: '种',
    desc: '你施加的蚀毒层数 +1。', poisonBonus: 1 });
  def({ id: 'everfrost_heart', name: '永冻之心', rarity: 'rare', sigil: '永',
    desc: '每回合开始时，获得 1 层壁垒。',
    onTurnStart(c) { E.Combat.applyStatus(c, c.player, 'barrier', 1, { player: true }); } });
  def({ id: 'snake_ring', name: '蛇纹戒指', rarity: 'rare', sigil: '蛇',
    desc: '战斗开始时，对所有敌人施加 4 层蚀毒。',
    onCombatStart(c) { for (const e of E.Combat.aliveEnemies(c)) E.Combat.applyStatus(c, e, 'poison', 4); } });
  def({ id: 'soul_gem', name: '噬魂珠', rarity: 'rare', sigil: '珠',
    desc: '每当你击杀一名敌人，获得 1 点力量。',
    onEnemyKilled(c) { E.Combat.applyStatus(c, c.player, 'strength', 1, { player: true }); } });
  def({ id: 'fate_dice', name: '命运骰子', rarity: 'rare', sigil: '骰',
    desc: '每回合开始时，随机获得以下之一：1 点力量、1 点坚韧，或 2 点格挡。',
    onTurnStart(c) {
      const roll = E.U.rng.int(c.rng, 0, 2);
      if (roll === 0) E.Combat.applyStatus(c, c.player, 'strength', 1, { player: true });
      else if (roll === 1) E.Combat.applyStatus(c, c.player, 'dexterity', 1, { player: true });
      else E.Combat.gainBlock(c, c.player, 2, { fixed: true });
    } });

  // ---------- 首领遗物 ----------
  def({ id: 'molten_heart', name: '熔火之心', rarity: 'boss', sigil: '熔',
    desc: '每回合额外获得 1 点能量；每回合少抽 1 张牌。', energyBonus: 1, drawBonus: -1 });
  def({ id: 'sleepless_crown', name: '不眠之冠', rarity: 'boss', sigil: '眠',
    desc: '每回合额外抽 1 张牌；回合结束时失去 1 点生命。', drawBonus: 1,
    onTurnEnd(c) { E.Combat.loseHp(c, c.player, 1, { source: 'relic' }); } });
  def({ id: 'kings_token', name: '王者之证', rarity: 'boss', sigil: '王',
    desc: '战斗开始时，获得 2 点力量与 2 点坚韧。',
    onCombatStart(c) {
      E.Combat.applyStatus(c, c.player, 'strength', 2, { player: true });
      E.Combat.applyStatus(c, c.player, 'dexterity', 2, { player: true });
    } });
  def({ id: 'giant_heart', name: '巨人之心', rarity: 'boss', sigil: '巨',
    desc: '获得时，最大生命 +25 并回复 25 点生命。',
    onPickup(run) { run.maxHp += 25; run.hp = Math.min(run.maxHp, run.hp + 25); } });
  def({ id: 'greedy_goblet', name: '贪婪金杯', rarity: 'boss', sigil: '杯',
    desc: '战斗胜利后额外获得 25 金币；战斗开始时，将一张「伤口」加入抽牌堆。', battleGold: 25,
    onCombatStart(c) { E.Combat.addCardToDraw(c, 'status_wound', { count: 1 }); } });
  def({ id: 'war_mask', name: '战鬼面具', rarity: 'boss', sigil: '面',
    desc: '每回合打出的第一张攻击牌结算后，获得 2 点力量并抽 1 张牌。',
    onCardPlayed(c, def, inst) {
      if (def.type === 'attack' && c.turnStats.attacksPlayed === 1) {
        E.Combat.applyStatus(c, c.player, 'strength', 2, { player: true });
        E.Combat.draw(c, 1);
      }
    } });

  const Relics = (E.Relics = {});
  Relics.get = (id) => DB[id];
  Relics.pool = (rarities) => Object.values(DB).filter((r) => r.rarity !== 'starter' && (!rarities || rarities.includes(r.rarity)));
  Relics.unowned = (run, rarities) => Relics.pool(rarities).filter((r) => !run.relics.includes(r.id));
  Relics.mod = (run, key) => run.relics.reduce((n, id) => n + ((DB[id] && DB[id][key]) || 0), 0);
  Relics.has = (run, id) => run.relics.includes(id);
  // 显示用：合并基础与临时（战斗内）遗物列表
  Relics.list = (run) => run.relics.map((id) => DB[id]).filter(Boolean);
})();
