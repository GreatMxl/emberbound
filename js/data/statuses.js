/* 状态效果定义（牌手与敌人通用） */
(function () {
  'use strict';
  const E = globalThis.Ember;
  E.StatusDB = {
    strength:   { name: '力量',   sigil: '力', kind: 'good', desc: '每层使攻击伤害 +1。' },
    dexterity:  { name: '坚韧',   sigil: '韧', kind: 'good', desc: '每层使卡牌获得的格挡 +1。' },
    thorns:     { name: '荆棘',   sigil: '棘', kind: 'good', desc: '受到攻击时，对攻击者造成等量伤害。' },
    regen:      { name: '再生',   sigil: '生', kind: 'good', desc: '回合开始时回复等量生命，然后层数 -1。' },
    ritual:     { name: '仪式',   sigil: '仪', kind: 'good', desc: '回合结束时获得等量力量。' },
    barrier:    { name: '壁垒',   sigil: '壁', kind: 'good', desc: '下回合开始时保留格挡，然后层数 -1。' },
    burn:       { name: '灼烧',   sigil: '灼', kind: 'bad',  desc: '回合结束时失去等量生命（无视格挡），然后层数 -1。' },
    poison:     { name: '蚀毒',   sigil: '毒', kind: 'bad',  desc: '回合结束时失去等量生命（无视格挡），然后层数 -1。' },
    vulnerable: { name: '易伤',   sigil: '伤', kind: 'bad',  desc: '受到的攻击伤害提高 50%。回合结束时层数 -1。' },
    weak:       { name: '虚弱',   sigil: '弱', kind: 'bad',  desc: '造成的攻击伤害降低 25%。回合结束时层数 -1。' },
    frail:      { name: '脆弱',   sigil: '碎', kind: 'bad',  desc: '卡牌提供的格挡降低 25%。回合结束时层数 -1。' },
    stun:       { name: '眩晕',   sigil: '晕', kind: 'bad',  desc: '跳过下一次行动，然后层数 -1。' }
  };
  E.STATUS_KEYS = Object.keys(E.StatusDB);
  // 在回合结束时递减的临时减益
  E.DECAYING_STATUSES = ['weak', 'vulnerable', 'frail'];
})();
