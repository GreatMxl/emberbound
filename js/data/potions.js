/* 药剂库：十种可在战斗中使用的一次性消耗品 */
(function () {
  'use strict';
  const E = globalThis.Ember;
  const DB = (E.PotionDB = {});
  function def(p) { DB[p.id] = p; }

  def({ id: 'ember_tonic', name: '烬火药水', rarity: 'common', sigil: '火', price: 45, target: 'enemy',
    desc: '使一名敌人失去 12 点生命。',
    use(c, t) { E.Combat.loseHp(c, t, 12, { source: 'potion' }); } });
  def({ id: 'amber_tonic', name: '琥珀药水', rarity: 'common', sigil: '琥', price: 45, target: 'none',
    desc: '获得 12 点格挡。',
    use(c) { E.Combat.gainBlock(c, c.player, 12, { fixed: true }); } });
  def({ id: 'blaze_oil', name: '炽焰油', rarity: 'common', sigil: '油', price: 50, target: 'enemy',
    desc: '对一名敌人施加 5 层灼烧。',
    use(c, t) { E.Combat.applyBurn(c, t, 5); } });
  def({ id: 'venom_draught', name: '蚀毒药剂', rarity: 'uncommon', sigil: '毒', price: 55, target: 'enemy',
    desc: '对一名敌人施加 6 层蚀毒。',
    use(c, t) { E.Combat.applyPoison(c, t, 6); } });
  def({ id: 'haste_tonic', name: '迅捷药剂', rarity: 'common', sigil: '迅', price: 50, target: 'none',
    desc: '抽 3 张牌。',
    use(c) { E.Combat.draw(c, 3); } });
  def({ id: 'ether_tonic', name: '以太药剂', rarity: 'uncommon', sigil: '以', price: 60, target: 'none',
    desc: '获得 2 点能量。',
    use(c) { E.Combat.gainEnergy(c, 2); } });
  def({ id: 'titan_blood', name: '泰坦之血', rarity: 'uncommon', sigil: '泰', price: 60, target: 'none',
    desc: '获得 2 点力量。',
    use(c) { E.Combat.applyStatus(c, c.player, 'strength', 2, { player: true }); } });
  def({ id: 'moon_dew', name: '月露', rarity: 'uncommon', sigil: '露', price: 55, target: 'none',
    desc: '回复 12 点生命。',
    use(c) { E.Combat.heal(c, c.player, 12); } });
  def({ id: 'smoke_bomb', name: '烟幕弹', rarity: 'uncommon', sigil: '烟', price: 55, target: 'none',
    desc: '对所有敌人施加 2 层虚弱。',
    use(c) { for (const e of E.Combat.aliveEnemies(c)) E.Combat.applyStatus(c, e, 'weak', 2); } });
  def({ id: 'steel_bark', name: '铁皮药剂', rarity: 'uncommon', sigil: '皮', price: 55, target: 'none',
    desc: '获得 3 点荆棘。',
    use(c) { E.Combat.applyStatus(c, c.player, 'thorns', 3, { player: true }); } });

  const Potions = (E.Potions = {});
  Potions.get = (id) => DB[id];
  Potions.pool = () => Object.values(DB);
})();
