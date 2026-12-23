/* 敌人库与遭遇编组：三幕、三十余种敌人 */
(function () {
  'use strict';
  const E = globalThis.Ember;
  const DB = (E.EnemyDB = {});
  const C = () => E.Combat;
  function def(e) { DB[e.id] = e; }

  // ============================================================
  //  第一幕 · 灰烬边境
  // ============================================================
  def({ id: 'ash_hound', name: '衔火猎犬', sigil: '犬', act: 1, tier: 'normal', tone: 'ember', hp: [26, 31],
    trait: '每隔几回合会淬火强化，随后咬得更狠。',
    moves: [
      { id: 'bite', name: '噬咬', dmg: 7, text: '造成 7 点伤害。' },
      { id: 'howl', name: '淬火嚎叫', block: 5, buff: { strength: 2 }, text: '获得 5 点格挡和 2 点力量。' }
    ],
    ai(c, e, last, turn) { return turn % 3 === 0 ? 'howl' : 'bite'; } });

  def({ id: 'scavenger', name: '灰烬拾荒者', sigil: '拾', act: 1, tier: 'normal', tone: 'ash', hp: [30, 36],
    trait: '进攻、格挡、虚晃一刀，节奏分明。',
    moves: [
      { id: 'stab', name: '生锈短刀', dmg: 6, text: '造成 6 点伤害。' },
      { id: 'guard', name: '破布缠腕', block: 7, text: '获得 7 点格挡。' },
      { id: 'feint', name: '虚晃一刀', dmg: 4, debuff: { weak: 1 }, text: '造成 4 点伤害，并施加 1 层虚弱。' }
    ],
    ai(c, e, last, turn) { const k = turn % 4; return k === 2 ? 'guard' : k === 3 ? 'feint' : 'stab'; } });

  def({ id: 'ash_acolyte', name: '余烬信徒', sigil: '祷', act: 1, tier: 'normal', tone: 'ember', hp: [28, 34],
    trait: '会为所有同伴布道，让整支队伍的力量增长。',
    moves: [
      { id: 'bolt', name: '余烬弹', dmg: 5, debuff: { burn: 2 }, text: '造成 5 点伤害，并施加 2 层灼烧。' },
      { id: 'pray', name: '布道', intent: '强化', block: 5,
        exec(c, e) { for (const a of C().aliveEnemies(c)) C().applyStatus(c, a, 'strength', 2); },
        text: '所有敌人获得 2 点力量，自身获得 5 点格挡。' }
    ],
    ai(c, e, last, turn) { return turn % 3 === 2 ? 'pray' : 'bolt'; } });

  def({ id: 'bramble_fiend', name: '枯枝魔像', sigil: '枝', act: 1, tier: 'normal', tone: 'bone', hp: [36, 42],
    trait: '荆棘之躯：战斗开始时获得 2 点荆棘。',
    init(c, e) { C().applyStatus(c, e, 'thorns', 2); },
    moves: [
      { id: 'smash', name: '朽枝重击', dmg: 9, text: '造成 9 点伤害。' },
      { id: 'fortify', name: '盘根', block: 8, text: '获得 8 点格挡。' }
    ],
    ai(c, e, last, turn) { return turn % 3 === 0 ? 'fortify' : 'smash'; } });

  def({ id: 'ash_raven', name: '灰羽渡鸦', sigil: '鸦', act: 1, tier: 'normal', tone: 'ash', hp: [22, 27],
    trait: '身轻如羽，叫声却令人双腿发软。',
    moves: [
      { id: 'peck', name: '啄击', dmg: 4, hits: 2, text: '造成 4 点伤害 2 次。' },
      { id: 'screech', name: '刺耳哀鸣', dmg: 3, debuff: { weak: 2 }, text: '造成 3 点伤害，并施加 2 层虚弱。' }
    ],
    pattern: ['peck', 'screech'] });

  def({ id: 'slag_slime', name: '熔渣史莱姆', sigil: '泥', act: 1, tier: 'normal', tone: 'ember', hp: [34, 40],
    trait: '死亡时会分裂成两只小熔渣。',
    moves: [
      { id: 'slam', name: '熔渣扑击', dmg: 8, text: '造成 8 点伤害。' },
      { id: 'spit', name: '溅射火星', dmg: 4, debuff: { burn: 2 }, text: '造成 4 点伤害，并施加 2 层灼烧。' }
    ],
    pattern: ['slam', 'spit'],
    onDeath(c, e) { C().summonEnemy(c, 'slag_puddle', { count: 2 }); } });

  def({ id: 'slag_puddle', name: '小熔渣', sigil: '渣', act: 1, tier: 'minion', tone: 'ember', hp: [10, 12], summonOnly: true,
    trait: '从大熔渣中分裂出来的黏稠残片。',
    moves: [{ id: 'bump', name: '黏附', dmg: 4, text: '造成 4 点伤害。' }],
    pattern: ['bump'] });

  def({ id: 'cinder_crawler', name: '焦壳爬虫', sigil: '爬', act: 1, tier: 'normal', tone: 'ash', hp: [32, 38],
    trait: '硬壳上布满倒刺：战斗开始时获得 1 点荆棘。',
    init(c, e) { C().applyStatus(c, e, 'thorns', 1); },
    moves: [
      { id: 'gnaw', name: '啃噬', dmg: 6, text: '造成 6 点伤害。' },
      { id: 'curl', name: '蜷缩', block: 8, text: '获得 8 点格挡。' },
      { id: 'roll', name: '滚压', dmg: 4, hits: 2, text: '造成 4 点伤害 2 次。' }
    ],
    ai(c, e, last, turn) { return ['gnaw', 'curl', 'gnaw', 'roll'][(turn - 1) % 4]; } });

  def({ id: 'grave_moth', name: '冥灯飞蛾', sigil: '蛾', act: 1, tier: 'normal', tone: 'violet', hp: [24, 29],
    trait: '鳞粉会腐蚀护甲与盾牌。',
    moves: [
      { id: 'wing', name: '振翅', dmg: 5, hits: 2, text: '造成 5 点伤害 2 次。' },
      { id: 'dust', name: '腐蚀鳞粉', dmg: 4, debuff: { frail: 2 }, text: '造成 4 点伤害，并施加 2 层脆弱。' }
    ],
    pattern: ['wing', 'dust'] });

  def({ id: 'iron_taxman', name: '铁面税吏', sigil: '税', act: 1, tier: 'elite', tone: 'gold', hp: [82, 90],
    trait: '收税、没收、重锤——他从不做亏本买卖。',
    moves: [
      { id: 'levy', name: '强征', dmg: 8, block: 6, text: '造成 8 点伤害，获得 6 点格挡。' },
      { id: 'seize', name: '没收', block: 10, buff: { strength: 2 }, text: '获得 10 点格挡和 2 点力量。' },
      { id: 'heavy', name: '铁秤重锤', dmg: 15, text: '造成 15 点伤害。' }
    ],
    ai(c, e, last, turn) { const k = turn % 4; return k === 2 ? 'seize' : k === 0 ? 'heavy' : 'levy'; } });

  def({ id: 'ash_dancer', name: '烬中舞者', sigil: '舞', act: 1, tier: 'elite', tone: 'ember', hp: [76, 84],
    trait: '舞步越燃越烈，烬绸会点燃她的力量。',
    moves: [
      { id: 'feint', name: '试探舞步', dmg: 7, debuff: { weak: 1 }, text: '造成 7 点伤害，并施加 1 层虚弱。' },
      { id: 'spin', name: '旋身双刃', dmg: 5, hits: 2, text: '造成 5 点伤害 2 次。' },
      { id: 'flourish', name: '烬绸飞扬', block: 8, buff: { strength: 2 }, text: '获得 8 点格挡和 2 点力量。' }
    ],
    pattern: ['feint', 'spin', 'flourish', 'spin'] });

  def({ id: 'twin_ember_beast', name: '双首炉犬', sigil: '獒', act: 1, tier: 'elite', tone: 'ember', hp: [88, 96],
    trait: '两只头颅共用一个炉心，轮流喷吐与撕咬。',
    moves: [
      { id: 'twin', name: '双首噬咬', dmg: 7, hits: 2, text: '造成 7 点伤害 2 次。' },
      { id: 'breath', name: '熔息', dmg: 10, debuff: { burn: 2 }, text: '造成 10 点伤害，并施加 2 层灼烧。' },
      { id: 'howl', name: '狂嚎', block: 6, buff: { strength: 2 }, text: '获得 6 点格挡和 2 点力量。' }
    ],
    ai(c, e, last, turn) { const k = turn % 3; return k === 0 ? 'howl' : k === 1 ? 'twin' : 'breath'; } });

  def({ id: 'furnace_colossus', name: '炉心巨像', sigil: '像', act: 1, tier: 'boss', tone: 'ember', hp: [150, 160],
    trait: '炉心每蓄能一次，它的下一次重击便更沉一分。',
    moves: [
      { id: 'charge', name: '炉心蓄能', block: 12, buff: { strength: 2 }, text: '获得 12 点格挡和 2 点力量。' },
      { id: 'slam', name: '熔炉重锤', dmg: 14, debuff: { burn: 2 }, text: '造成 14 点伤害，并施加 2 层灼烧。' },
      { id: 'sweep', name: '熔流扫荡', dmg: 7, hits: 2, text: '造成 7 点伤害 2 次。' }
    ],
    ai(c, e, last, turn) { return ['charge', 'slam', 'sweep'][(turn - 1) % 3]; } });

  def({ id: 'ash_bishop', name: '灰烬主教', sigil: '主', act: 1, tier: 'boss', tone: 'violet', hp: [138, 148],
    trait: '布道、灼印、缄默。他把灼伤塞进你的牌堆，再慢慢欣赏。',
    moves: [
      { id: 'sermon', name: '灰烬祷言', block: 8, buff: { strength: 2 }, text: '获得 8 点格挡和 2 点力量。' },
      { id: 'sear', name: '灼印', dmg: 11, debuff: { burn: 2 }, text: '造成 11 点伤害，并施加 2 层灼烧。' },
      { id: 'silence', name: '缄默', intent: '诅咒',
        exec(c, e) { C().addCardToDiscard(c, 'status_burn', { count: 1 }); },
        text: '将一张「灼伤」加入你的弃牌堆。' }
    ],
    ai(c, e, last, turn) { return ['sermon', 'sear', 'silence', 'sear'][(turn - 1) % 4]; } });

  // ============================================================
  //  第二幕 · 永夜回廊
  // ============================================================
  def({ id: 'frost_wolf', name: '霜蚀狼', sigil: '狼', act: 2, tier: 'normal', tone: 'frost', hp: [48, 55],
    trait: '霜嚎之后，它的每一次扑击都带着白雾。',
    moves: [
      { id: 'bite', name: '霜噬', dmg: 11, text: '造成 11 点伤害。' },
      { id: 'howl', name: '霜嚎', block: 6, buff: { strength: 2 }, text: '获得 6 点格挡和 2 点力量。' },
      { id: 'pounce', name: '扑袭', dmg: 6, hits: 2, text: '造成 6 点伤害 2 次。' }
    ],
    ai(c, e, last, turn) { return ['bite', 'howl', 'pounce'][(turn - 1) % 3]; } });

  def({ id: 'lantern_keeper', name: '守夜执灯人', sigil: '灯', act: 2, tier: 'normal', tone: 'gold', hp: [44, 52],
    trait: '灯火既能护身，也能点燃你的牌桌。',
    moves: [
      { id: 'brand', name: '灯火灼烧', dmg: 8, debuff: { burn: 3 }, text: '造成 8 点伤害，并施加 3 层灼烧。' },
      { id: 'shelter', name: '护灯', block: 12, text: '获得 12 点格挡。' },
      { id: 'flare', name: '爆燃', dmg: 14, text: '造成 14 点伤害。' }
    ],
    ai(c, e, last, turn) { const k = turn % 4; return k === 2 ? 'shelter' : k === 0 ? 'flare' : 'brand'; } });

  def({ id: 'clockwork_sentinel', name: '钟摆机偶', sigil: '偶', act: 2, tier: 'normal', tone: 'gold', hp: [55, 62],
    trait: '上弦、摆动、再摆动——精准得令人厌烦。',
    moves: [
      { id: 'tick', name: '滴答双刃', dmg: 7, hits: 2, text: '造成 7 点伤害 2 次。' },
      { id: 'pendulum', name: '钟摆重击', dmg: 9, debuff: { weak: 2 }, text: '造成 9 点伤害，并施加 2 层虚弱。' },
      { id: 'tock', name: '上弦', block: 14, text: '获得 14 点格挡。' }
    ],
    pattern: ['tick', 'pendulum', 'tock'] });

  def({ id: 'mirror_wraith', name: '镜中残影', sigil: '残', act: 2, tier: 'normal', tone: 'violet', hp: [46, 54],
    trait: '你越用力打它，它映回来的裂痕就越深。',
    moves: [
      { id: 'mimic', name: '仿形', dmg: 9, debuff: { vulnerable: 1 }, text: '造成 9 点伤害，并施加 1 层易伤。' },
      { id: 'shatter', name: '碎镜', dmg: 5, hits: 2, text: '造成 5 点伤害 2 次。' },
      { id: 'veil', name: '匿影', block: 10, buff: { strength: 1 }, text: '获得 10 点格挡和 1 点力量。' }
    ],
    pattern: ['mimic', 'shatter', 'veil'] });

  def({ id: 'moonshade_priest', name: '蚀月祭司', sigil: '祭', act: 2, tier: 'normal', tone: 'violet', hp: [46, 53],
    trait: '为同伴祝福，也为同伴疗伤。优先解决他。',
    moves: [
      { id: 'bolt', name: '蚀月弹', dmg: 8, debuff: { weak: 2 }, text: '造成 8 点伤害，并施加 2 层虚弱。' },
      { id: 'bless', name: '黑暗祝福', intent: '强化',
        exec(c, e) { for (const a of C().aliveEnemies(c)) C().applyStatus(c, a, 'strength', 2); },
        text: '所有敌人获得 2 点力量。' },
      { id: 'mend', name: '蚀月祷文', intent: '治疗',
        exec(c, e) { for (const a of C().aliveEnemies(c)) C().heal(c, a, 9); },
        text: '所有敌人回复 9 点生命。' }
    ],
    ai(c, e, last, turn) { return ['bolt', 'bless', 'bolt', 'mend'][(turn - 1) % 4]; } });

  def({ id: 'frost_weaver', name: '霜巢织网者', sigil: '织', act: 2, tier: 'normal', tone: 'frost', hp: [44, 50],
    trait: '被寒丝缠住的人，连盾牌都会变脆。',
    moves: [
      { id: 'web', name: '寒丝缠网', dmg: 5, debuff: { frail: 2 }, text: '造成 5 点伤害，并施加 2 层脆弱。' },
      { id: 'sting', name: '霜棘刺击', dmg: 10, text: '造成 10 点伤害。' }
    ],
    pattern: ['web', 'sting'] });

  def({ id: 'penitent_knight', name: '悔罪骑士', sigil: '骑', act: 2, tier: 'normal', tone: 'gold', hp: [58, 66],
    trait: '每一次立誓都让他更沉、更重、更难对付。',
    moves: [
      { id: 'vow', name: '悔罪之誓', block: 15, buff: { strength: 2 }, text: '获得 15 点格挡和 2 点力量。' },
      { id: 'smite', name: '惩击', dmg: 15, text: '造成 15 点伤害。' },
      { id: 'lash', name: '苦修鞭笞', dmg: 6, hits: 2, text: '造成 6 点伤害 2 次。' }
    ],
    ai(c, e, last, turn) { return ['vow', 'smite', 'lash'][(turn - 1) % 3]; } });

  def({ id: 'nightmoth', name: '魇语蛾', sigil: '梦', act: 2, tier: 'normal', tone: 'violet', hp: [42, 48],
    trait: '它的低语会让你的手变软，盾变薄。',
    moves: [
      { id: 'dive', name: '俯冲', dmg: 11, text: '造成 11 点伤害。' },
      { id: 'hex', name: '魇语', debuff: { weak: 2, frail: 2 }, text: '施加 2 层虚弱和 2 层脆弱。' },
      { id: 'scatter', name: '鳞粉散射', dmg: 4, hits: 2, text: '造成 4 点伤害 2 次。' }
    ],
    pattern: ['dive', 'hex', 'scatter'] });

  def({ id: 'faceless_mirror', name: '无面镜卫', sigil: '面', act: 2, tier: 'elite', tone: 'violet', hp: [118, 126],
    trait: '镜面之肤：战斗开始时获得 3 点荆棘。',
    init(c, e) { C().applyStatus(c, e, 'thorns', 3); },
    moves: [
      { id: 'refract', name: '折射', dmg: 8, hits: 2, text: '造成 8 点伤害 2 次。' },
      { id: 'polish', name: '研磨', block: 15, buff: { strength: 2 }, text: '获得 15 点格挡和 2 点力量。' },
      { id: 'rupture', name: '镜裂', dmg: 15, debuff: { vulnerable: 2 }, text: '造成 15 点伤害，并施加 2 层易伤。' }
    ],
    ai(c, e, last, turn) { return ['refract', 'polish', 'rupture'][(turn - 1) % 3]; } });

  def({ id: 'frost_warden', name: '冰狱典狱长', sigil: '狱', act: 2, tier: 'elite', tone: 'frost', hp: [126, 136],
    trait: '锁链、寒息、判决。他执掌的冰狱从不放人。',
    moves: [
      { id: 'chains', name: '霜狱锁链', block: 15, buff: { strength: 2 }, text: '获得 15 点格挡和 2 点力量。' },
      { id: 'freeze', name: '寒狱吐息', dmg: 9, debuff: { weak: 2 }, text: '造成 9 点伤害，并施加 2 层虚弱。' },
      { id: 'sentence', name: '极寒判决', dmg: 18, text: '造成 18 点伤害。' }
    ],
    ai(c, e, last, turn) { return ['chains', 'freeze', 'sentence'][(turn - 1) % 3]; } });

  def({ id: 'bell_raven', name: '报时鸦', sigil: '报', act: 2, tier: 'elite', tone: 'gold', hp: [105, 115],
    trait: '每一次催钟，丧钟都会来得更早、更响。',
    moves: [
      { id: 'chime', name: '急促钟鸣', dmg: 5, hits: 3, text: '造成 5 点伤害 3 次。' },
      { id: 'hasten', name: '催钟', block: 8, buff: { strength: 3 }, text: '获得 8 点格挡和 3 点力量。' },
      { id: 'toll', name: '丧钟', dmg: 12, text: '造成 12 点伤害。' }
    ],
    pattern: ['chime', 'hasten', 'toll'] });

  def({ id: 'frost_queen', name: '霜冠女王', sigil: '后', act: 2, tier: 'boss', tone: 'frost', hp: [185, 200],
    trait: '敕令使你虚弱易伤，冰镜挡下你的攻势，随后才是冰枪与永冻之心。',
    moves: [
      { id: 'edict', name: '凛冬敕令', debuff: { weak: 2, vulnerable: 2 }, text: '施加 2 层虚弱和 2 层易伤。' },
      { id: 'mirror', name: '冰镜', block: 18, buff: { strength: 2 }, text: '获得 18 点格挡和 2 点力量。' },
      { id: 'spear', name: '冰川之枪', dmg: 14, block: 10, text: '造成 14 点伤害，获得 10 点格挡。' },
      { id: 'heart', name: '永冻之心', dmg: 20, text: '造成 20 点伤害。' }
    ],
    ai(c, e, last, turn) { return ['edict', 'mirror', 'spear', 'heart'][(turn - 1) % 4]; } });

  def({ id: 'thousand_eye_belfry', name: '千目钟楼', sigil: '楼', act: 2, tier: 'boss', tone: 'violet', hp: [195, 210],
    trait: '千目凝视，钟鸣三响；发条回卷之后，丧钟便会长鸣。',
    moves: [
      { id: 'gaze', name: '千目凝视', debuff: { vulnerable: 2 }, text: '施加 2 层易伤。' },
      { id: 'chime', name: '钟鸣', dmg: 6, hits: 3, text: '造成 6 点伤害 3 次。' },
      { id: 'wind', name: '发条回卷', block: 16, buff: { strength: 2 }, text: '获得 16 点格挡和 2 点力量。' },
      { id: 'toll', name: '丧钟长鸣', dmg: 22, text: '造成 22 点伤害。' }
    ],
    ai(c, e, last, turn) { return ['gaze', 'chime', 'wind', 'toll'][(turn - 1) % 4]; } });

  // ============================================================
  //  第三幕 · 烬海王座
  // ============================================================
  def({ id: 'molten_imp', name: '熔火小鬼', sigil: '鬼', act: 3, tier: 'normal', tone: 'ember', hp: [62, 70],
    trait: '抓一下，躲一下，再丢一团火。',
    moves: [
      { id: 'scratch', name: '熔爪', dmg: 11, text: '造成 11 点伤害。' },
      { id: 'fade', name: '遁火', block: 10, buff: { strength: 1 }, text: '获得 10 点格挡和 1 点力量。' },
      { id: 'flame', name: '投火', dmg: 8, debuff: { burn: 2 }, text: '造成 8 点伤害，并施加 2 层灼烧。' }
    ],
    ai(c, e, last, turn) { return ['scratch', 'fade', 'flame'][(turn - 1) % 3]; } });

  def({ id: 'soul_hunter', name: '裂魂猎手', sigil: '猎', act: 3, tier: 'normal', tone: 'blood', hp: [66, 74],
    trait: '先留下猎印，再一刀裂魂。别在它标记你时吝啬格挡。',
    moves: [
      { id: 'carve', name: '裂魂二连', dmg: 8, hits: 2, text: '造成 8 点伤害 2 次。' },
      { id: 'mark', name: '猎印', debuff: { vulnerable: 2 }, text: '施加 2 层易伤。' },
      { id: 'rend', name: '裂魂', dmg: 19, text: '造成 19 点伤害。' }
    ],
    pattern: ['carve', 'mark', 'rend'] });

  def({ id: 'abyss_priest', name: '深渊祭司', sigil: '司', act: 3, tier: 'normal', tone: 'violet', hp: [68, 76],
    trait: '为所有同伴血祭，再以噬魂补回自己。',
    moves: [
      { id: 'bolt', name: '深渊诅咒', dmg: 10, debuff: { weak: 2 }, text: '造成 10 点伤害，并施加 2 层虚弱。' },
      { id: 'blessing', name: '血祭', intent: '强化', block: 10,
        exec(c, e) { for (const a of C().aliveEnemies(c)) C().applyStatus(c, a, 'strength', 2); },
        text: '所有敌人获得 2 点力量，自身获得 10 点格挡。' },
      { id: 'drain', name: '噬魂', dmg: 8, heal: 10, text: '回复 10 点生命，造成 8 点伤害。' }
    ],
    ai(c, e, last, turn) { return ['bolt', 'blessing', 'drain'][(turn - 1) % 3]; } });

  def({ id: 'lava_titan', name: '熔岩泰坦', sigil: '泰', act: 3, tier: 'normal', tone: 'ember', hp: [86, 96],
    trait: '先以熔壳护身，再砸下足以熔穿盾牌的重拳。',
    moves: [
      { id: 'harden', name: '熔壳', block: 16, text: '获得 16 点格挡。' },
      { id: 'smash', name: '熔岩重拳', dmg: 18, text: '造成 18 点伤害。' },
      { id: 'eruption', name: '喷发', dmg: 7, hits: 2, debuff: { burn: 1 }, text: '造成 7 点伤害 2 次，并施加 1 层灼烧。' }
    ],
    pattern: ['harden', 'smash', 'eruption'] });

  def({ id: 'cursed_shade', name: '咒缚幽影', sigil: '咒', act: 3, tier: 'normal', tone: 'violet', hp: [60, 68],
    trait: '低语削弱你，幽爪撕开你，摄魂再喂饱它自己。',
    moves: [
      { id: 'claw', name: '幽爪', dmg: 7, hits: 2, text: '造成 7 点伤害 2 次。' },
      { id: 'whisper', name: '低语', debuff: { weak: 2, frail: 2 }, text: '施加 2 层虚弱和 2 层脆弱。' },
      { id: 'drain', name: '摄魂', dmg: 12, heal: 8, text: '回复 8 点生命，造成 12 点伤害。' }
    ],
    pattern: ['claw', 'whisper', 'drain'] });

  def({ id: 'void_tuner', name: '虚空调律者', sigil: '律', act: 3, tier: 'normal', tone: 'violet', hp: [70, 78],
    trait: '失谐让你的盾变薄，归零让你的手变软，然后是共鸣。',
    moves: [
      { id: 'discord', name: '失谐', dmg: 6, hits: 2, debuff: { frail: 2 }, text: '造成 6 点伤害 2 次，并施加 2 层脆弱。' },
      { id: 'nullify', name: '归零', block: 12, debuff: { weak: 2 }, text: '获得 12 点格挡，并施加 2 层虚弱。' },
      { id: 'resonate', name: '共鸣', dmg: 15, text: '造成 15 点伤害。' }
    ],
    pattern: ['discord', 'nullify', 'resonate'] });

  def({ id: 'ash_wyrmling', name: '烬翼幼龙', sigil: '翼', act: 3, tier: 'normal', tone: 'ember', hp: [72, 80],
    trait: '尚是幼龙，却已学会振翼蓄势与灰烬吐息。',
    moves: [
      { id: 'claw', name: '裂爪', dmg: 8, hits: 2, text: '造成 8 点伤害 2 次。' },
      { id: 'breath', name: '灰烬吐息', dmg: 9, debuff: { burn: 2 }, text: '造成 9 点伤害，并施加 2 层灼烧。' },
      { id: 'fledge', name: '振翼', block: 8, buff: { strength: 2 }, text: '获得 8 点格挡和 2 点力量。' }
    ],
    pattern: ['claw', 'breath', 'fledge'] });

  def({ id: 'dread_echo', name: '绝望回响', sigil: '响', act: 3, tier: 'normal', tone: 'ash', hp: [64, 72],
    trait: '悲鸣让你无力，回声刃紧随其后，随后它又隐入黑暗。',
    moves: [
      { id: 'wail', name: '悲鸣', debuff: { weak: 2, vulnerable: 1 }, text: '施加 2 层虚弱和 1 层易伤。' },
      { id: 'strike', name: '回声刃', dmg: 15, text: '造成 15 点伤害。' },
      { id: 'fade', name: '消散', block: 12, buff: { strength: 1 }, text: '获得 12 点格挡和 1 点力量。' }
    ],
    pattern: ['wail', 'strike', 'fade'] });

  def({ id: 'dread_rider', name: '憎恨铁骑', sigil: '骑', act: 3, tier: 'elite', tone: 'blood', hp: [175, 190],
    trait: '战旗之下，冲锋与践踏会一轮比一轮沉重。',
    moves: [
      { id: 'banner', name: '憎恨战旗', block: 20, buff: { strength: 2 }, text: '获得 20 点格挡和 2 点力量。' },
      { id: 'lance', name: '铁骑冲锋', dmg: 16, text: '造成 16 点伤害。' },
      { id: 'trample', name: '践踏', dmg: 8, hits: 2, text: '造成 8 点伤害 2 次。' }
    ],
    ai(c, e, last, turn) { return ['banner', 'lance', 'trample', 'lance'][(turn - 1) % 4]; } });

  def({ id: 'abyss_maw', name: '深渊巨口', sigil: '口', act: 3, tier: 'elite', tone: 'violet', hp: [180, 195],
    trait: '蓄势之后便是吞噬。它从不介意把吞下的东西再长回来。',
    moves: [
      { id: 'charge', name: '蓄势', block: 14, buff: { strength: 2 }, text: '获得 14 点格挡和 2 点力量。' },
      { id: 'devour', name: '吞噬', dmg: 20, heal: 12, text: '回复 12 点生命，造成 20 点伤害。' },
      { id: 'gnaw', name: '咀嚼', dmg: 8, hits: 2, text: '造成 8 点伤害 2 次。' }
    ],
    pattern: ['charge', 'devour', 'gnaw'] });

  def({ id: 'ember_dragon', name: '烬龙·奥瑞克斯', sigil: '龙', act: 3, tier: 'boss', tone: 'ember', hp: [250, 270],
    trait: '烬息、龙爪、振翼、烬灭。当它展开双翼，下一击便足以焚尽天穹。',
    moves: [
      { id: 'breath', name: '烬息', dmg: 12, debuff: { burn: 4 }, text: '造成 12 点伤害，并施加 4 层灼烧。' },
      { id: 'rend', name: '龙爪', dmg: 7, hits: 3, text: '造成 7 点伤害 3 次。' },
      { id: 'wing', name: '振翼', block: 16, buff: { strength: 3 }, text: '获得 16 点格挡和 3 点力量。' },
      { id: 'cataclysm', name: '烬灭', dmg: 26, text: '造成 26 点伤害。' }
    ],
    ai(c, e, last, turn) { return ['breath', 'rend', 'wing', 'cataclysm'][(turn - 1) % 4]; } });

  def({ id: 'ash_king', name: '薪王·阿撒洛斯', sigil: '王', act: 3, tier: 'boss', tone: 'gold', hp: [260, 280],
    trait: '薪王斩、王座之焰、加冕、再斩，最后是终焉薪火。五步一轮，永劫不复。',
    moves: [
      { id: 'cleave', name: '薪王斩', dmg: 16, text: '造成 16 点伤害。' },
      { id: 'pyre', name: '王座之焰', dmg: 7, hits: 2, debuff: { burn: 3 }, text: '造成 7 点伤害 2 次，并施加 3 层灼烧。' },
      { id: 'crown', name: '加冕', block: 18, buff: { strength: 3 }, text: '获得 18 点格挡和 3 点力量。' },
      { id: 'finale', name: '终焉薪火', dmg: 13, hits: 2, text: '造成 13 点伤害 2 次。' }
    ],
    ai(c, e, last, turn) { return ['cleave', 'pyre', 'crown', 'cleave', 'finale'][(turn - 1) % 5]; } });

  // ============================================================
  //  遭遇编组
  // ============================================================
  const EN = (E.Encounters = []);
  function enc(id, act, kind, enemies, name) { EN.push({ id, act, kind, enemies, name: name || '' }); }

  // 第一幕
  enc('a1_easy_1', 1, 'easy', ['scavenger']);
  enc('a1_easy_2', 1, 'easy', ['ash_hound']);
  enc('a1_easy_3', 1, 'easy', ['ash_raven']);
  enc('a1_easy_4', 1, 'easy', ['cinder_crawler']);
  enc('a1_n_1', 1, 'normal', ['ash_hound', 'ash_hound']);
  enc('a1_n_2', 1, 'normal', ['scavenger', 'ash_raven']);
  enc('a1_n_3', 1, 'normal', ['ash_acolyte', 'cinder_crawler']);
  enc('a1_n_4', 1, 'normal', ['bramble_fiend', 'ash_raven']);
  enc('a1_n_5', 1, 'normal', ['grave_moth', 'ash_hound']);
  enc('a1_n_6', 1, 'normal', ['cinder_crawler', 'scavenger']);
  enc('a1_n_7', 1, 'normal', ['ash_acolyte', 'grave_moth']);
  enc('a1_n_8', 1, 'normal', ['slag_slime', 'ash_raven']);
  enc('a1_elite_1', 1, 'elite', ['iron_taxman']);
  enc('a1_elite_2', 1, 'elite', ['ash_dancer']);
  enc('a1_elite_3', 1, 'elite', ['twin_ember_beast']);
  enc('a1_boss_1', 1, 'boss', ['furnace_colossus']);
  enc('a1_boss_2', 1, 'boss', ['ash_bishop']);

  // 第二幕
  enc('a2_easy_1', 2, 'easy', ['frost_wolf']);
  enc('a2_easy_2', 2, 'easy', ['lantern_keeper']);
  enc('a2_easy_3', 2, 'easy', ['mirror_wraith']);
  enc('a2_n_1', 2, 'normal', ['frost_wolf', 'nightmoth']);
  enc('a2_n_2', 2, 'normal', ['clockwork_sentinel', 'lantern_keeper']);
  enc('a2_n_3', 2, 'normal', ['mirror_wraith', 'mirror_wraith']);
  enc('a2_n_4', 2, 'normal', ['moonshade_priest', 'frost_weaver']);
  enc('a2_n_5', 2, 'normal', ['penitent_knight', 'frost_weaver']);
  enc('a2_n_6', 2, 'normal', ['frost_wolf', 'lantern_keeper']);
  enc('a2_n_7', 2, 'normal', ['nightmoth', 'clockwork_sentinel']);
  enc('a2_n_8', 2, 'normal', ['moonshade_priest', 'mirror_wraith']);
  enc('a2_elite_1', 2, 'elite', ['faceless_mirror']);
  enc('a2_elite_2', 2, 'elite', ['frost_warden']);
  enc('a2_elite_3', 2, 'elite', ['bell_raven']);
  enc('a2_boss_1', 2, 'boss', ['frost_queen']);
  enc('a2_boss_2', 2, 'boss', ['thousand_eye_belfry']);

  // 第三幕
  enc('a3_easy_1', 3, 'easy', ['molten_imp']);
  enc('a3_easy_2', 3, 'easy', ['cursed_shade']);
  enc('a3_easy_3', 3, 'easy', ['dread_echo']);
  enc('a3_n_1', 3, 'normal', ['molten_imp', 'molten_imp']);
  enc('a3_n_2', 3, 'normal', ['soul_hunter', 'molten_imp']);
  enc('a3_n_3', 3, 'normal', ['abyss_priest', 'cursed_shade']);
  enc('a3_n_4', 3, 'normal', ['lava_titan', 'cursed_shade']);
  enc('a3_n_5', 3, 'normal', ['abyss_priest', 'ash_wyrmling']);
  enc('a3_n_6', 3, 'normal', ['void_tuner', 'molten_imp']);
  enc('a3_n_7', 3, 'normal', ['ash_wyrmling', 'dread_echo']);
  enc('a3_n_8', 3, 'normal', ['soul_hunter', 'void_tuner']);
  enc('a3_elite_1', 3, 'elite', ['dread_rider']);
  enc('a3_elite_2', 3, 'elite', ['abyss_maw']);
  enc('a3_boss_1', 3, 'boss', ['ember_dragon']);
  enc('a3_boss_2', 3, 'boss', ['ash_king']);

  const Enemies = (E.EnemyDBHelper = {});
  Enemies.get = (id) => DB[id];
  Enemies.list = () => Object.values(DB);
  Enemies.enc = (id) => EN.find((e) => e.id === id);
  Enemies.pool = (act, kind) => EN.filter((e) => e.act === act && e.kind === kind);
  Enemies.normalCount = Object.values(DB).filter((e) => e.tier === 'normal').length;
  Enemies.forCompendium = () => Object.values(DB);

})();
