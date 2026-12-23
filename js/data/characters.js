/* 三位可选行者 */
(function () {
  'use strict';
  const E = globalThis.Ember;
  E.CharacterDB = {
    ember: {
      id: 'ember', name: '薪火行者', title: '守火之人', sigil: '焰', color: 'ember',
      difficulty: '均衡', tagline: '越烧越旺，以血换势',
      desc: '以灼烧缓慢吞噬敌人，用力量把每一击越推越高。偶尔烧到自己，也是薪火的一部分。',
      lore: '“火从不问燃料愿不愿意。可我还是把它留了下来。”',
      mechanics: ['灼烧', '力量', '卖血'],
      maxHp: 80, starterRelic: 'starter_ember',
      starterDeck: [
        { id: 'ember_strike', count: 4 }, { id: 'ember_defend', count: 4 },
        { id: 'ignite', count: 1 }, { id: 'hearth_strike', count: 1 }
      ]
    },
    frost: {
      id: 'frost', name: '霜镜行者', title: '照见寒夜之人', sigil: '霜', color: 'frost',
      difficulty: '入门', tagline: '以守为攻，以寒制敌',
      desc: '构筑坚不可摧的格挡，让敌人在自己的攻势里冻僵。虚弱与荆棘会替你赢下漫长的战斗。',
      lore: '“镜子里没有你的敌人。只有你还没学会的冷。”',
      mechanics: ['格挡', '虚弱', '荆棘'],
      maxHp: 74, starterRelic: 'starter_frost',
      starterDeck: [
        { id: 'frost_strike', count: 4 }, { id: 'frost_defend', count: 4 },
        { id: 'frost_shard', count: 1 }, { id: 'frost_armor', count: 1 }
      ]
    },
    shade: {
      id: 'shade', name: '暮影行者', title: '行走于黄昏之人', sigil: '影', color: 'shade',
      difficulty: '进阶', tagline: '蚀毒入骨，刃落如雨',
      desc: '用蚀毒让敌人从内部瓦解，再以漫天飞刃收尾。需要一点耐心，但毒发的那一刻格外痛快。',
      lore: '“黄昏不是白天与黑夜的交界。它是一个人可以藏身的地方。”',
      mechanics: ['蚀毒', '多段攻击', '飞刃'],
      maxHp: 72, starterRelic: 'starter_shade',
      starterDeck: [
        { id: 'shade_strike', count: 4 }, { id: 'shade_defend', count: 4 },
        { id: 'envenom', count: 1 }, { id: 'sidestep', count: 1 }
      ]
    }
  };
  E.CharacterList = ['ember', 'frost', 'shade'];
})();
