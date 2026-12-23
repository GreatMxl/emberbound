/* 卡牌库：三大职业 × 23 张 + 中立 9 张 + 特殊 5 张 */
(function () {
  'use strict';
  const E = globalThis.Ember;
  const DB = (E.CardDB = {});

  function def(c) { DB[c.id] = c; }

  // ============================================================
  //  薪火行者 · 余烬 / 力量 / 以血换势
  // ============================================================
  def({ id: 'ember_strike', name: '薪斩', cls: 'ember', type: 'attack', rarity: 'basic', cost: 1, target: 'enemy', sigil: '斩',
    dmg: 6, up: { dmg: 9 }, text: '造成 {dmg} 点伤害。',
    play: (x) => { x.C.attack(x.c, x.c.player, x.target, x.def.dmg, { isCard: true }); } });
  def({ id: 'ember_defend', name: '护火', cls: 'ember', type: 'skill', rarity: 'basic', cost: 1, target: 'self', sigil: '护',
    block: 6, up: { block: 9 }, text: '获得 {block} 点格挡。',
    play: (x) => { x.C.gainBlock(x.c, x.c.player, x.def.block, { card: true }); } });
  def({ id: 'ignite', name: '引燃', cls: 'ember', type: 'attack', rarity: 'starter', cost: 1, target: 'none', sigil: '燎',
    dmg: 5, burn: 2, up: { dmg: 7, burn: 3 }, text: '对所有敌人造成 {dmg} 点伤害，并施加 {burn} 层灼烧。',
    play: (x) => {
      const C = x.C;
      for (const e of C.aliveEnemies(x.c)) {
        C.attack(x.c, x.c.player, e, x.def.dmg, { isCard: true });
        if (e.hp > 0) C.applyBurn(x.c, e, x.def.burn);
      }
    } });
  def({ id: 'hearth_strike', name: '炉心斩', cls: 'ember', type: 'attack', rarity: 'starter', cost: 2, target: 'enemy', sigil: '炉',
    dmg: 12, burn: 2, up: { dmg: 16, burn: 3 }, text: '造成 {dmg} 点伤害，并施加 {burn} 层灼烧。',
    play: (x) => {
      const C = x.C, t = x.target;
      C.attack(x.c, x.c.player, t, x.def.dmg, { isCard: true });
      if (t.hp > 0) C.applyBurn(x.c, t, x.def.burn);
    } });
  def({ id: 'ember_knife', name: '余烬飞刀', cls: 'ember', type: 'attack', rarity: 'common', cost: 1, target: 'enemy', sigil: '刀',
    dmg: 7, burn: 2, up: { dmg: 9, burn: 3 }, text: '造成 {dmg} 点伤害，并施加 {burn} 层灼烧。',
    play: (x) => {
      const C = x.C, t = x.target;
      C.attack(x.c, x.c.player, t, x.def.dmg, { isCard: true });
      if (t.hp > 0) C.applyBurn(x.c, t, x.def.burn);
    } });
  def({ id: 'flame_guard', name: '薪火壁垒', cls: 'ember', type: 'skill', rarity: 'common', cost: 1, target: 'self', sigil: '壁',
    block: 8, up: { block: 11 }, text: '获得 {block} 点格挡。',
    play: (x) => { x.C.gainBlock(x.c, x.c.player, x.def.block, { card: true }); } });
  def({ id: 'ember_flurry', name: '连斩', cls: 'ember', type: 'attack', rarity: 'common', cost: 1, target: 'enemy', sigil: '连',
    dmg: 4, hits: 2, up: { dmg: 5 }, text: '造成 {dmg} 点伤害 {hits} 次。',
    play: (x) => { x.C.attack(x.c, x.c.player, x.target, x.def.dmg, { hits: x.def.hits, isCard: true }); } });
  def({ id: 'burn_blood', name: '燃血', cls: 'ember', type: 'skill', rarity: 'common', cost: 0, target: 'none', sigil: '血',
    lose: 3, energy: 2, exhaust: true, up: { lose: 2 }, text: '失去 {lose} 点生命，获得 {energy} 点能量。',
    play: (x) => {
      x.C.loseHp(x.c, x.c.player, x.def.lose, { source: 'self' });
      if (x.c.player.hp > 0) x.C.gainEnergy(x.c, x.def.energy);
    } });
  def({ id: 'exploit_flame', name: '趁火', cls: 'ember', type: 'attack', rarity: 'common', cost: 1, target: 'enemy', sigil: '趁',
    dmg: 7, bonus: 4, up: { dmg: 9, bonus: 5 }, text: '造成 {dmg} 点伤害。若目标处于灼烧状态，额外造成 {bonus} 点伤害。',
    play: (x) => {
      const C = x.C, t = x.target, burning = t.st.burn > 0;
      C.attack(x.c, x.c.player, t, x.def.dmg, { isCard: true });
      if (burning && t.hp > 0) C.attack(x.c, x.c.player, t, x.def.bonus, { isCard: true });
    } });
  def({ id: 'fan_flames', name: '扩燃', cls: 'ember', type: 'skill', rarity: 'common', cost: 1, up: { cost: 0 }, target: 'enemy', sigil: '扩',
    text: '使目标的灼烧层数翻倍。若目标没有灼烧，则施加 2 层灼烧。',
    play: (x) => {
      const t = x.target, n = t.st.burn;
      x.C.applyBurn(x.c, t, n > 0 ? n : 2);
    } });
  def({ id: 'warm_ember', name: '余温', cls: 'ember', type: 'skill', rarity: 'common', cost: 1, target: 'none', sigil: '温',
    block: 5, draw: 1, up: { block: 8 }, text: '获得 {block} 点格挡。抽 {draw} 张牌。',
    play: (x) => { x.C.gainBlock(x.c, x.c.player, x.def.block, { card: true }); x.C.draw(x.c, x.def.draw); } });
  def({ id: 'flame_burst', name: '炎爆', cls: 'ember', type: 'attack', rarity: 'uncommon', cost: 1, target: 'enemy', sigil: '爆',
    dmg: 8, up: { dmg: 11 }, text: '造成 {dmg} 点伤害，然后引爆目标的灼烧（造成等同层数的伤害，不减少层数）。',
    play: (x) => {
      const C = x.C, t = x.target;
      C.attack(x.c, x.c.player, t, x.def.dmg, { isCard: true });
      if (t.hp > 0 && t.st.burn > 0) C.triggerBurn(x.c, t);
    } });
  def({ id: 'everflame', name: '不灭火种', cls: 'ember', type: 'power', rarity: 'uncommon', cost: 1, target: 'none', sigil: '种',
    pv: 1, up: { pv: 2 }, text: '每当你打出一张攻击牌，对一名随机敌人施加 {pv} 层灼烧。',
    play: (x) => {} });
  def({ id: 'magma_cleave', name: '熔火斩', cls: 'ember', type: 'attack', rarity: 'uncommon', cost: 2, target: 'none', sigil: '熔',
    dmg: 10, burn: 2, up: { dmg: 14, burn: 3 }, text: '对所有敌人造成 {dmg} 点伤害，并施加 {burn} 层灼烧。',
    play: (x) => {
      const C = x.C;
      for (const e of C.aliveEnemies(x.c)) {
        C.attack(x.c, x.c.player, e, x.def.dmg, { isCard: true });
        if (e.hp > 0) C.applyBurn(x.c, e, x.def.burn);
      }
    } });
  def({ id: 'renewal', name: '灰烬重燃', cls: 'ember', type: 'skill', rarity: 'uncommon', cost: 1, target: 'none', sigil: '烬',
    heal: 5, draw: 2, exhaust: true, up: { heal: 8 }, text: '回复 {heal} 点生命，抽 {draw} 张牌。',
    play: (x) => { x.C.heal(x.c, x.c.player, x.def.heal); x.C.draw(x.c, x.def.draw); } });
  def({ id: 'sacrificial_flame', name: '献祭之焰', cls: 'ember', type: 'attack', rarity: 'uncommon', cost: 0, target: 'none', sigil: '献',
    dmg: 6, burn: 2, lose: 3, exhaust: true, up: { dmg: 8, burn: 3 }, text: '失去 {lose} 点生命。对所有敌人造成 {dmg} 点伤害并施加 {burn} 层灼烧。',
    play: (x) => {
      const C = x.C;
      C.loseHp(x.c, x.c.player, x.def.lose, { source: 'self' });
      if (x.c.player.hp <= 0) return;
      for (const e of C.aliveEnemies(x.c)) {
        C.attack(x.c, x.c.player, e, x.def.dmg, { isCard: true });
        if (e.hp > 0) C.applyBurn(x.c, e, x.def.burn);
      }
    } });
  def({ id: 'blazing_aegis', name: '烈焰护甲', cls: 'ember', type: 'skill', rarity: 'uncommon', cost: 1, target: 'none', sigil: '甲',
    block: 7, burn: 1, up: { block: 10 }, text: '获得 {block} 点格挡。对所有敌人施加 {burn} 层灼烧。',
    play: (x) => {
      const C = x.C;
      C.gainBlock(x.c, x.c.player, x.def.block, { card: true });
      for (const e of C.aliveEnemies(x.c)) C.applyBurn(x.c, e, x.def.burn);
    } });
  def({ id: 'ember_siphon', name: '焚薪', cls: 'ember', type: 'skill', rarity: 'uncommon', cost: 0, target: 'enemy', sigil: '薪',
    burnCost: 5, energy: 2, draw: 1, exhaust: true, up: { burnCost: 4 }, text: '消耗目标的 {burnCost} 层灼烧，获得 {energy} 点能量并抽 {draw} 张牌。',
    req: (x) => x.target.st.burn >= x.def.burnCost,
    reqText: (x) => '目标需要至少 ' + x.def.burnCost + ' 层灼烧',
    play: (x) => {
      const C = x.C, t = x.target;
      if (t.st.burn < x.def.burnCost) return;
      C.removeStatus(x.c, t, 'burn', x.def.burnCost);
      C.gainEnergy(x.c, x.def.energy);
      C.draw(x.c, x.def.draw);
    } });
  def({ id: 'searing_soul', name: '灼热之魂', cls: 'ember', type: 'power', rarity: 'uncommon', cost: 1, target: 'none', sigil: '魂',
    pv: 1, up: { pv: 2 }, text: '你施加的灼烧层数 +{pv}。',
    play: (x) => {} });
  def({ id: 'cinder_meteor', name: '烬天流星', cls: 'ember', type: 'attack', rarity: 'rare', cost: 3, target: 'none', sigil: '星',
    dmg: 18, burn: 4, up: { dmg: 24, burn: 6 }, text: '对所有敌人造成 {dmg} 点伤害，并施加 {burn} 层灼烧。',
    play: (x) => {
      const C = x.C;
      for (const e of C.aliveEnemies(x.c)) {
        C.attack(x.c, x.c.player, e, x.def.dmg, { isCard: true });
        if (e.hp > 0) C.applyBurn(x.c, e, x.def.burn);
      }
    } });
  def({ id: 'phoenix_eternal', name: '不灭薪王', cls: 'ember', type: 'power', rarity: 'rare', cost: 2, target: 'none', sigil: '凰',
    pv: 1, up: { pv: 2 }, text: '每回合开始时，获得 {pv} 点力量，并对所有敌人施加 1 层灼烧。',
    play: (x) => {} });
  def({ id: 'soul_ignition', name: '灵魂燃烧', cls: 'ember', type: 'attack', rarity: 'rare', cost: 2, target: 'enemy', sigil: '燃',
    dmg: 10, times: 2, up: { dmg: 14, times: 3 }, text: '造成 {dmg} 点伤害，然后立即引爆目标的灼烧 {times} 次（不减少层数）。',
    play: (x) => {
      const C = x.C, t = x.target;
      C.attack(x.c, x.c.player, t, x.def.dmg, { isCard: true });
      for (let i = 0; i < x.def.times && t.hp > 0; i++) C.triggerBurn(x.c, t);
    } });
  def({ id: 'blood_rage', name: '血怒', cls: 'ember', type: 'skill', rarity: 'rare', cost: 1, target: 'none', sigil: '怒',
    lose: 6, strength: 3, exhaust: true, up: { lose: 4 }, text: '失去 {lose} 点生命，获得 {strength} 点力量。',
    play: (x) => {
      x.C.loseHp(x.c, x.c.player, x.def.lose, { source: 'self' });
      if (x.c.player.hp > 0) x.C.applyStatus(x.c, x.c.player, 'strength', x.def.strength, { player: true });
    } });

  // ============================================================
  //  霜镜行者 · 格挡 / 荆棘 / 虚弱 / 壁垒
  // ============================================================
  def({ id: 'frost_strike', name: '霜刃', cls: 'frost', type: 'attack', rarity: 'basic', cost: 1, target: 'enemy', sigil: '刃',
    dmg: 6, up: { dmg: 9 }, text: '造成 {dmg} 点伤害。',
    play: (x) => { x.C.attack(x.c, x.c.player, x.target, x.def.dmg, { isCard: true }); } });
  def({ id: 'frost_defend', name: '冰镜', cls: 'frost', type: 'skill', rarity: 'basic', cost: 1, target: 'self', sigil: '镜',
    block: 5, up: { block: 8 }, text: '获得 {block} 点格挡。',
    play: (x) => { x.C.gainBlock(x.c, x.c.player, x.def.block, { card: true }); } });
  def({ id: 'frost_shard', name: '冰刺', cls: 'frost', type: 'attack', rarity: 'starter', cost: 1, target: 'enemy', sigil: '刺',
    dmg: 5, weak: 1, up: { dmg: 7, weak: 2 }, text: '造成 {dmg} 点伤害，并施加 {weak} 层虚弱。',
    play: (x) => {
      x.C.attack(x.c, x.c.player, x.target, x.def.dmg, { isCard: true });
      if (x.target.hp > 0) x.C.applyStatus(x.c, x.target, 'weak', x.def.weak);
    } });
  def({ id: 'frost_armor', name: '寒甲', cls: 'frost', type: 'skill', rarity: 'starter', cost: 1, target: 'self', sigil: '甲',
    block: 5, barrier: 1, up: { block: 8 }, text: '获得 {block} 点格挡和 {barrier} 层壁垒。',
    play: (x) => {
      x.C.gainBlock(x.c, x.c.player, x.def.block, { card: true });
      x.C.applyStatus(x.c, x.c.player, 'barrier', x.def.barrier, { player: true });
    } });
  def({ id: 'frost_bloom', name: '霜华', cls: 'frost', type: 'skill', rarity: 'common', cost: 1, target: 'none', sigil: '华',
    block: 5, weak: 1, up: { block: 8 }, text: '获得 {block} 点格挡。对所有敌人施加 {weak} 层虚弱。',
    play: (x) => {
      x.C.gainBlock(x.c, x.c.player, x.def.block, { card: true });
      for (const e of x.C.aliveEnemies(x.c)) x.C.applyStatus(x.c, e, 'weak', x.def.weak);
    } });
  def({ id: 'icicle', name: '冰锥', cls: 'frost', type: 'attack', rarity: 'common', cost: 1, target: 'enemy', sigil: '锥',
    dmg: 7, block: 4, up: { dmg: 10, block: 6 }, text: '造成 {dmg} 点伤害。若目标处于虚弱状态，获得 {block} 点格挡。',
    play: (x) => {
      const C = x.C, weak = x.target.st.weak > 0;
      C.attack(x.c, x.c.player, x.target, x.def.dmg, { isCard: true });
      if (weak) C.gainBlock(x.c, x.c.player, x.def.block, { card: true });
    } });
  def({ id: 'chilling_presence', name: '寒气逼人', cls: 'frost', type: 'skill', rarity: 'common', cost: 1, target: 'enemy', sigil: '寒',
    weak: 2, draw: 1, up: { weak: 3 }, text: '施加 {weak} 层虚弱。抽 {draw} 张牌。',
    play: (x) => { x.C.applyStatus(x.c, x.target, 'weak', x.def.weak); x.C.draw(x.c, x.def.draw); } });
  def({ id: 'glacial_ricochet', name: '回旋冰刃', cls: 'frost', type: 'attack', rarity: 'common', cost: 1, target: 'enemy', sigil: '旋',
    dmg: 5, hits: 2, up: { dmg: 6 }, text: '造成 {dmg} 点伤害 {hits} 次。',
    play: (x) => { x.C.attack(x.c, x.c.player, x.target, x.def.dmg, { hits: x.def.hits, isCard: true }); } });
  def({ id: 'frostward', name: '霜之护持', cls: 'frost', type: 'skill', rarity: 'common', cost: 1, target: 'none', sigil: '持',
    block: 4, draw: 1, up: { block: 6 }, text: '获得 {block} 点格挡。抽 {draw} 张牌。',
    play: (x) => { x.C.gainBlock(x.c, x.c.player, x.def.block, { card: true }); x.C.draw(x.c, x.def.draw); } });
  def({ id: 'frost_mark', name: '冰霜印记', cls: 'frost', type: 'skill', rarity: 'common', cost: 1, target: 'enemy', sigil: '印',
    weak: 1, vuln: 1, draw: 1, up: { weak: 2, vuln: 2 }, text: '施加 {weak} 层虚弱和 {vuln} 层易伤。抽 {draw} 张牌。',
    play: (x) => {
      x.C.applyStatus(x.c, x.target, 'weak', x.def.weak);
      x.C.applyStatus(x.c, x.target, 'vulnerable', x.def.vuln);
      x.C.draw(x.c, x.def.draw);
    } });
  def({ id: 'thorn_crystal', name: '荆棘冰晶', cls: 'frost', type: 'skill', rarity: 'common', cost: 1, target: 'none', sigil: '晶',
    block: 4, thorns: 2, up: { block: 6, thorns: 3 }, text: '获得 {block} 点格挡和 {thorns} 点荆棘。',
    play: (x) => {
      x.C.gainBlock(x.c, x.c.player, x.def.block, { card: true });
      x.C.applyStatus(x.c, x.c.player, 'thorns', x.def.thorns, { player: true });
    } });
  def({ id: 'ice_heart', name: '冰心', cls: 'frost', type: 'power', rarity: 'uncommon', cost: 1, target: 'none', sigil: '心',
    pv: 1, up: { cost: 0 }, text: '每回合开始时，获得 {pv} 点坚韧。',
    play: (x) => {} });
  def({ id: 'ice_lock', name: '冰封', cls: 'frost', type: 'skill', rarity: 'uncommon', cost: 1, target: 'enemy', sigil: '封',
    strDown: 2, weak: 2, exhaust: true, up: { strDown: 3, weak: 3 }, text: '使目标失去 {strDown} 点力量，并施加 {weak} 层虚弱。',
    play: (x) => {
      x.C.removeStatus(x.c, x.target, 'strength', x.def.strDown);
      x.C.applyStatus(x.c, x.target, 'weak', x.def.weak);
    } });
  def({ id: 'frost_riposte', name: '霜甲反击', cls: 'frost', type: 'attack', rarity: 'uncommon', cost: 2, target: 'enemy', sigil: '反',
    dmg: 12, block: 8, up: { dmg: 16, block: 12 }, text: '造成 {dmg} 点伤害。获得 {block} 点格挡。',
    play: (x) => {
      x.C.attack(x.c, x.c.player, x.target, x.def.dmg, { isCard: true });
      x.C.gainBlock(x.c, x.c.player, x.def.block, { card: true });
    } });
  def({ id: 'glacier_collapse', name: '冰川崩塌', cls: 'frost', type: 'attack', rarity: 'uncommon', cost: 2, target: 'none', sigil: '川',
    dmg: 10, weak: 1, up: { dmg: 14, weak: 2 }, text: '对所有敌人造成 {dmg} 点伤害，并施加 {weak} 层虚弱。',
    play: (x) => {
      const C = x.C;
      for (const e of C.aliveEnemies(x.c)) {
        C.attack(x.c, x.c.player, e, x.def.dmg, { isCard: true });
        if (e.hp > 0) C.applyStatus(x.c, e, 'weak', x.def.weak);
      }
    } });
  def({ id: 'everfrost', name: '永冻', cls: 'frost', type: 'skill', rarity: 'uncommon', cost: 1, target: 'none', sigil: '冻',
    weak: 2, block: 6, up: { weak: 3, block: 9 }, text: '对所有敌人施加 {weak} 层虚弱。获得 {block} 点格挡。',
    play: (x) => {
      const C = x.C;
      for (const e of C.aliveEnemies(x.c)) C.applyStatus(x.c, e, 'weak', x.def.weak);
      C.gainBlock(x.c, x.c.player, x.def.block, { card: true });
    } });
  def({ id: 'frost_embrace', name: '霜寒护体', cls: 'frost', type: 'power', rarity: 'uncommon', cost: 1, target: 'none', sigil: '护',
    pv: 4, up: { pv: 6 }, text: '每回合开始时，获得 {pv} 点格挡。',
    play: (x) => {} });
  def({ id: 'mirror_image', name: '镜花水月', cls: 'frost', type: 'power', rarity: 'uncommon', cost: 1, target: 'none', sigil: '镜',
    pv: 2, up: { pv: 3 }, text: '每当你打出一张攻击牌，获得 {pv} 点格挡。',
    play: (x) => {} });
  def({ id: 'winter_coming', name: '寒冬将至', cls: 'frost', type: 'skill', rarity: 'uncommon', cost: 2, target: 'none', sigil: '冬',
    weak: 2, vuln: 2, block: 8, up: { weak: 3, vuln: 3, block: 11 }, text: '对所有敌人施加 {weak} 层虚弱和 {vuln} 层易伤。获得 {block} 点格挡。',
    play: (x) => {
      const C = x.C;
      for (const e of C.aliveEnemies(x.c)) {
        C.applyStatus(x.c, e, 'weak', x.def.weak);
        C.applyStatus(x.c, e, 'vulnerable', x.def.vuln);
      }
      C.gainBlock(x.c, x.c.player, x.def.block, { card: true });
    } });
  def({ id: 'absolute_zero', name: '绝对零度', cls: 'frost', type: 'power', rarity: 'rare', cost: 2, target: 'none', sigil: '零',
    pv: 1, up: { cost: 1 }, text: '每回合开始时，对所有敌人施加 {pv} 层虚弱，并获得 2 点荆棘。',
    play: (x) => {} });
  def({ id: 'frostfall', name: '霜天陨落', cls: 'frost', type: 'attack', rarity: 'rare', cost: 3, target: 'none', sigil: '陨',
    dmg: 8, hits: 2, weak: 2, up: { dmg: 10, weak: 3 }, text: '对所有敌人造成 {dmg} 点伤害 {hits} 次，并施加 {weak} 层虚弱。',
    play: (x) => {
      const C = x.C;
      for (const e of C.aliveEnemies(x.c)) {
        C.attack(x.c, x.c.player, e, x.def.dmg, { hits: x.def.hits, isCard: true });
        if (e.hp > 0) C.applyStatus(x.c, e, 'weak', x.def.weak);
      }
    } });
  def({ id: 'eternal_coffin', name: '永封', cls: 'frost', type: 'skill', rarity: 'rare', cost: 2, target: 'enemy', sigil: '棺',
    exhaust: true, up: { cost: 1 }, text: '使目标眩晕 1 回合。',
    play: (x) => { x.C.applyStatus(x.c, x.target, 'stun', 1); } });
  def({ id: 'unmelting_ice', name: '不化冰晶', cls: 'frost', type: 'power', rarity: 'rare', cost: 2, target: 'none', sigil: '永',
    pv: 1, up: { cost: 1 }, text: '你的格挡不再在回合开始时消失。',
    play: (x) => {} });

  // ============================================================
  //  暮影行者 · 蚀毒 / 连击 / 飞刃
  // ============================================================
  def({ id: 'shade_strike', name: '影刃', cls: 'shade', type: 'attack', rarity: 'basic', cost: 1, target: 'enemy', sigil: '影',
    dmg: 6, up: { dmg: 9 }, text: '造成 {dmg} 点伤害。',
    play: (x) => { x.C.attack(x.c, x.c.player, x.target, x.def.dmg, { isCard: true }); } });
  def({ id: 'shade_defend', name: '隐遁', cls: 'shade', type: 'skill', rarity: 'basic', cost: 1, target: 'self', sigil: '遁',
    block: 6, up: { block: 9 }, text: '获得 {block} 点格挡。',
    play: (x) => { x.C.gainBlock(x.c, x.c.player, x.def.block, { card: true }); } });
  def({ id: 'envenom', name: '淬毒', cls: 'shade', type: 'attack', rarity: 'starter', cost: 1, target: 'enemy', sigil: '淬',
    dmg: 5, poison: 3, up: { dmg: 7, poison: 4 }, text: '造成 {dmg} 点伤害，并施加 {poison} 层蚀毒。',
    play: (x) => {
      x.C.attack(x.c, x.c.player, x.target, x.def.dmg, { isCard: true });
      if (x.target.hp > 0) x.C.applyPoison(x.c, x.target, x.def.poison);
    } });
  def({ id: 'sidestep', name: '回身', cls: 'shade', type: 'skill', rarity: 'starter', cost: 0, target: 'none', sigil: '步',
    draw: 1, up: { draw: 2 }, text: '抽 {draw} 张牌。',
    play: (x) => { x.C.draw(x.c, x.def.draw); } });
  def({ id: 'poison_fang', name: '毒牙', cls: 'shade', type: 'attack', rarity: 'common', cost: 1, target: 'enemy', sigil: '牙',
    dmg: 5, poison: 3, up: { dmg: 7, poison: 4 }, text: '造成 {dmg} 点伤害，并施加 {poison} 层蚀毒。',
    play: (x) => {
      x.C.attack(x.c, x.c.player, x.target, x.def.dmg, { isCard: true });
      if (x.target.hp > 0) x.C.applyPoison(x.c, x.target, x.def.poison);
    } });
  def({ id: 'evade', name: '闪避', cls: 'shade', type: 'skill', rarity: 'common', cost: 1, target: 'none', sigil: '避',
    block: 8, up: { block: 11 }, text: '获得 {block} 点格挡。',
    play: (x) => { x.C.gainBlock(x.c, x.c.player, x.def.block, { card: true }); } });
  def({ id: 'dagger_toss', name: '飞刃', cls: 'shade', type: 'attack', rarity: 'common', cost: 0, target: 'enemy', sigil: '飞',
    dmg: 5, exhaust: true, up: { dmg: 7 }, text: '造成 {dmg} 点伤害。',
    play: (x) => { x.C.attack(x.c, x.c.player, x.target, x.def.dmg, { isCard: true }); } });
  def({ id: 'rend', name: '割裂', cls: 'shade', type: 'attack', rarity: 'common', cost: 1, target: 'enemy', sigil: '裂',
    dmg: 4, vuln: 2, up: { dmg: 6, vuln: 3 }, text: '造成 {dmg} 点伤害，并施加 {vuln} 层易伤。',
    play: (x) => {
      x.C.attack(x.c, x.c.player, x.target, x.def.dmg, { isCard: true });
      if (x.target.hp > 0) x.C.applyStatus(x.c, x.target, 'vulnerable', x.def.vuln);
    } });
  def({ id: 'poison_mist', name: '毒雾', cls: 'shade', type: 'skill', rarity: 'common', cost: 1, target: 'none', sigil: '雾',
    poison: 3, up: { poison: 4 }, text: '对所有敌人施加 {poison} 层蚀毒。',
    play: (x) => { for (const e of x.C.aliveEnemies(x.c)) x.C.applyPoison(x.c, e, x.def.poison); } });
  def({ id: 'prepare', name: '准备', cls: 'shade', type: 'skill', rarity: 'common', cost: 1, target: 'none', sigil: '备',
    draw: 2, up: { draw: 3 }, text: '抽 {draw} 张牌，然后随机弃置 1 张牌。',
    play: (x) => { x.C.draw(x.c, x.def.draw); x.C.discardRandom(x.c, 1); } });
  def({ id: 'venom_guard', name: '毒刃格挡', cls: 'shade', type: 'skill', rarity: 'common', cost: 1, target: 'none', sigil: '盾',
    block: 6, poison: 2, up: { block: 8, poison: 3 }, text: '获得 {block} 点格挡。对一名随机敌人施加 {poison} 层蚀毒。',
    play: (x) => {
      x.C.gainBlock(x.c, x.c.player, x.def.block, { card: true });
      const e = x.C.randomEnemy(x.c);
      if (e) x.C.applyPoison(x.c, e, x.def.poison);
    } });
  def({ id: 'catalyze', name: '毒酿', cls: 'shade', type: 'skill', rarity: 'uncommon', cost: 1, target: 'enemy', sigil: '酿',
    up: { cost: 0 }, text: '使目标的蚀毒层数翻倍。',
    req: (x) => x.target.st.poison > 0, reqText: () => '目标需要处于蚀毒状态',
    play: (x) => {
      const n = x.target.st.poison;
      if (n > 0) x.C.applyPoison(x.c, x.target, n);
    } });
  def({ id: 'poison_burst', name: '毒爆', cls: 'shade', type: 'attack', rarity: 'uncommon', cost: 1, target: 'enemy', sigil: '蚀',
    dmg: 7, up: { dmg: 10 }, text: '造成 {dmg} 点伤害，然后引爆目标的蚀毒（造成等同层数的伤害，不减少层数）。',
    play: (x) => {
      x.C.attack(x.c, x.c.player, x.target, x.def.dmg, { isCard: true });
      if (x.target.hp > 0 && x.target.st.poison > 0) x.C.triggerPoison(x.c, x.target);
    } });
  def({ id: 'blade_rain', name: '刃雨', cls: 'shade', type: 'skill', rarity: 'uncommon', cost: 1, target: 'none', sigil: '雨',
    add: 3, up: { add: 4 }, text: '将 {add} 张「影刃·飞」加入手牌。',
    play: (x) => { x.C.addCardToHand(x.c, 'shadow_dagger', { count: x.def.add }); } });
  def({ id: 'flurry_kicks', name: '连环踢', cls: 'shade', type: 'attack', rarity: 'uncommon', cost: 1, target: 'enemy', sigil: '踢',
    dmg: 3, hits: 3, up: { dmg: 4 }, text: '造成 {dmg} 点伤害 {hits} 次。',
    play: (x) => { x.C.attack(x.c, x.c.player, x.target, x.def.dmg, { hits: x.def.hits, isCard: true }); } });
  def({ id: 'shadow_cloak', name: '暗影斗篷', cls: 'shade', type: 'skill', rarity: 'uncommon', cost: 1, target: 'none', sigil: '篷',
    block: 8, draw: 1, up: { block: 11 }, text: '获得 {block} 点格挡。抽 {draw} 张牌。',
    play: (x) => { x.C.gainBlock(x.c, x.c.player, x.def.block, { card: true }); x.C.draw(x.c, x.def.draw); } });
  def({ id: 'envenom_touch', name: '毒师之触', cls: 'shade', type: 'power', rarity: 'uncommon', cost: 1, target: 'none', sigil: '触',
    pv: 1, up: { pv: 2 }, text: '每当你打出一张攻击牌，对目标施加 {pv} 层蚀毒。',
    play: (x) => {} });
  def({ id: 'miasma', name: '瘴气', cls: 'shade', type: 'power', rarity: 'uncommon', cost: 2, target: 'none', sigil: '瘴',
    pv: 1, up: { cost: 1 }, text: '每回合开始时，对所有敌人施加 {pv} 层蚀毒。',
    play: (x) => {} });
  def({ id: 'expose_weakness', name: '弱点洞察', cls: 'shade', type: 'skill', rarity: 'uncommon', cost: 1, target: 'enemy', sigil: '洞',
    vuln: 2, draw: 1, up: { vuln: 3 }, text: '施加 {vuln} 层易伤。抽 {draw} 张牌。',
    play: (x) => { x.C.applyStatus(x.c, x.target, 'vulnerable', x.def.vuln); x.C.draw(x.c, x.def.draw); } });
  def({ id: 'heart_rend', name: '剜心', cls: 'shade', type: 'attack', rarity: 'rare', cost: 2, target: 'enemy', sigil: '剜',
    dmg: 12, up: { dmg: 16 }, text: '造成 {dmg} 点伤害。若目标处于蚀毒状态，再造成一次等量伤害。',
    play: (x) => {
      const C = x.C, t = x.target, poisoned = t.st.poison > 0;
      C.attack(x.c, x.c.player, t, x.def.dmg, { isCard: true });
      if (poisoned && t.hp > 0) C.attack(x.c, x.c.player, t, x.def.dmg, { isCard: true });
    } });
  def({ id: 'death_lotus', name: '死亡莲华', cls: 'shade', type: 'attack', rarity: 'rare', cost: 2, target: 'none', sigil: '莲',
    dmg: 6, up: { dmg: 9 }, text: '对所有敌人造成 {dmg} 点伤害，然后引爆每个敌人的蚀毒（不减少层数）。',
    play: (x) => {
      const C = x.C, es = C.aliveEnemies(x.c);
      for (const e of es) C.attack(x.c, x.c.player, e, x.def.dmg, { isCard: true });
      for (const e of es) if (e.hp > 0 && e.st.poison > 0) C.triggerPoison(x.c, e);
    } });
  def({ id: 'thousand_faces', name: '千面', cls: 'shade', type: 'power', rarity: 'rare', cost: 2, target: 'none', sigil: '面',
    pv: 1, up: { cost: 1 }, text: '每回合开始时，将 {pv} 张「影刃·飞」加入手牌，并抽 1 张牌。',
    play: (x) => {} });
  def({ id: 'toxin_master', name: '蚀骨', cls: 'shade', type: 'power', rarity: 'rare', cost: 1, target: 'none', sigil: '蚀',
    pv: 1, up: { pv: 2 }, text: '你施加的蚀毒层数 +{pv}。',
    play: (x) => {} });

  // ============================================================
  //  中立卡牌
  // ============================================================
  def({ id: 'first_aid', name: '急救', cls: 'neutral', type: 'skill', rarity: 'common', cost: 1, target: 'none', sigil: '急',
    heal: 4, exhaust: true, up: { heal: 7 }, text: '回复 {heal} 点生命。',
    play: (x) => { x.C.heal(x.c, x.c.player, x.def.heal); } });
  def({ id: 'rock', name: '飞石', cls: 'neutral', type: 'attack', rarity: 'common', cost: 0, target: 'enemy', sigil: '石',
    dmg: 4, exhaust: true, up: { dmg: 6 }, text: '造成 {dmg} 点伤害。',
    play: (x) => { x.C.attack(x.c, x.c.player, x.target, x.def.dmg, { isCard: true }); } });
  def({ id: 'inspiration', name: '灵感', cls: 'neutral', type: 'skill', rarity: 'common', cost: 0, target: 'none', sigil: '灵',
    energy: 1, draw: 0, exhaust: true, up: { draw: 1, text: '获得 {energy} 点能量，抽 1 张牌。' }, text: '获得 {energy} 点能量。',
    play: (x) => { x.C.gainEnergy(x.c, x.def.energy); if (x.def.draw) x.C.draw(x.c, x.def.draw); } });
  def({ id: 'stargaze', name: '观星', cls: 'neutral', type: 'skill', rarity: 'common', cost: 1, target: 'none', sigil: '观',
    draw: 2, up: { draw: 3 }, text: '抽 {draw} 张牌。',
    play: (x) => { x.C.draw(x.c, x.def.draw); } });
  def({ id: 'iron_wall', name: '铁壁', cls: 'neutral', type: 'skill', rarity: 'common', cost: 1, target: 'none', sigil: '铁',
    block: 6, up: { block: 9 }, text: '获得 {block} 点格挡。',
    play: (x) => { x.C.gainBlock(x.c, x.c.player, x.def.block, { card: true }); } });
  def({ id: 'armor_break', name: '破甲', cls: 'neutral', type: 'attack', rarity: 'uncommon', cost: 1, target: 'enemy', sigil: '破',
    dmg: 6, frail: 2, up: { dmg: 9, frail: 3 }, text: '造成 {dmg} 点伤害，并施加 {frail} 层脆弱。',
    play: (x) => {
      x.C.attack(x.c, x.c.player, x.target, x.def.dmg, { isCard: true });
      if (x.target.hp > 0) x.C.applyStatus(x.c, x.target, 'frail', x.def.frail);
    } });
  def({ id: 'battle_spirit', name: '战意', cls: 'neutral', type: 'skill', rarity: 'uncommon', cost: 1, target: 'none', sigil: '战',
    strength: 1, exhaust: true, up: { cost: 0 }, text: '获得 {strength} 点力量。',
    play: (x) => { x.C.applyStatus(x.c, x.c.player, 'strength', x.def.strength, { player: true }); } });
  def({ id: 'recycle', name: '能量循环', cls: 'neutral', type: 'skill', rarity: 'uncommon', cost: 1, target: 'none', sigil: '环',
    draw: 3, up: { draw: 4 }, text: '抽 {draw} 张牌，然后随机弃置 1 张牌。',
    play: (x) => { x.C.draw(x.c, x.def.draw); x.C.discardRandom(x.c, 1); } });
  def({ id: 'star_spark', name: '星火', cls: 'neutral', type: 'skill', rarity: 'rare', cost: 1, target: 'none', sigil: '辉',
    energy: 2, draw: 2, exhaust: true, up: { cost: 0 }, text: '获得 {energy} 点能量。抽 {draw} 张牌。',
    play: (x) => { x.C.gainEnergy(x.c, x.def.energy); x.C.draw(x.c, x.def.draw); } });

  // ============================================================
  //  特殊 / 状态 / 诅咒
  // ============================================================
  def({ id: 'shadow_dagger', name: '影刃·飞', cls: 'shade', type: 'attack', rarity: 'special', cost: 0, target: 'enemy', sigil: '飞',
    dmg: 5, exhaust: true, text: '造成 {dmg} 点伤害。',
    play: (x) => { x.C.attack(x.c, x.c.player, x.target, x.def.dmg, { isCard: true }); } });
  def({ id: 'status_wound', name: '伤口', cls: 'status', type: 'status', rarity: 'status', cost: -1, target: 'none', sigil: '创',
    text: '不能打出。', play: () => {} });
  def({ id: 'status_burn', name: '灼伤', cls: 'status', type: 'status', rarity: 'status', cost: -1, target: 'none', sigil: '烫',
    text: '不能打出。回合结束时若在手中，失去 2 点生命。', play: () => {} });
  def({ id: 'curse_scorch', name: '焦痕', cls: 'curse', type: 'curse', rarity: 'curse', cost: -1, target: 'none', sigil: '焦',
    text: '不能打出。回合结束时若在手中，失去 1 点生命。', play: () => {} });
  def({ id: 'curse_heavy', name: '重负', cls: 'curse', type: 'curse', rarity: 'curse', cost: -1, target: 'none', sigil: '重',
    text: '不能打出。回合结束时若在手中，获得 1 层脆弱。', play: () => {} });

  // ============================================================
  //  派生升级版本
  // ============================================================
  for (const id of Object.keys(DB)) {
    const base = DB[id];
    if (base.up) {
      const upgraded = Object.assign({}, base, base.up);
      upgraded.name = (base.up && base.up.name) || base.name + '+';
      upgraded.upgraded = true;
      upgraded.baseId = id;
      delete upgraded.up;
      DB[id + '+'] = upgraded;
    }
    base.baseId = id;
  }

  const Cards = (E.Cards = {});
  Cards.get = (id, up) => DB[up ? id + '+' : id];
  Cards.base = (id) => DB[id];
  Cards.fromInst = (inst) => DB[inst.up ? inst.id + '+' : inst.id];
  Cards.isUpgradeable = (id) => !!DB[id + '+'];
  Cards.upgradeableInst = (inst) => !!DB[inst.id + '+'] && !inst.up;
  Cards.text = (def) => {
    let t = E.U.format(def.text, def);
    const extras = [];
    if (def.innate && !t.includes('固有')) extras.push('固有');
    if (def.retain && !t.includes('保留')) extras.push('保留');
    if (def.exhaust && !t.includes('消耗')) extras.push('消耗');
    if (extras.length) t += ' ' + extras.join('、') + '。';
    return t;
  };
  // 升级额外关键词（能力牌给 innate 等）
  Cards.decorate = (def) => {
    // 预留给界面展示用的派生字段
    return def;
  };
  Cards.allBases = () => Object.keys(DB).filter((k) => !k.endsWith('+')).map((k) => DB[k]);
  Cards.rewardPool = (cls, rarities, allowNeutral) => {
    return Cards.allBases().filter((d) =>
      ['common', 'uncommon', 'rare'].includes(d.rarity) &&
      (!rarities || rarities.includes(d.rarity)) &&
      (d.cls === cls || (allowNeutral && d.cls === 'neutral'))
    );
  };
  Cards.byClass = (cls) => Cards.allBases().filter((d) => d.cls === cls);
})();
