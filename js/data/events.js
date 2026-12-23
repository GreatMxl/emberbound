/* 奇遇事件库：八段通用奇遇 + 每一幕的专属事件，共二十段 */
(function () {
  'use strict';
  const E = globalThis.Ember;
  const list = (E.EventList = []);
  function ev(e) { list.push(e); return e; }
  const R = () => E.Run;
  const nm = (inst) => '「' + E.Cards.fromInst(inst).name + '」';
  const names = (arr) => (arr && arr.length ? arr.map(nm).join('、') : '（没有符合条件的牌）');
  const gold = (n) => '<b class="c-gold">' + n + '</b>';
  const hp = (n) => '<b class="c-red">' + n + '</b>';
  const good = (s) => '<b class="c-gold">' + s + '</b>';

  function relicGain(run, rng, rarities, prefix) {
    const r = R().gainRandomRelic(run, rng, rarities);
    if (!r) { R().gainGold(run, 40); return (prefix || '') + '但没有找到合适的遗物，取而代之的是 ' + gold(40) + ' 金币。'; }
    return (prefix || '') + '你获得了遗物' + good('「' + r.name + '」') + '。';
  }
  function potionGain(run, rng, prefix) {
    const p = R().gainRandomPotion(run, rng);
    if (!p) return (prefix || '') + '你什么也没有找到。';
    if (p.converted) return (prefix || '') + '你找到了「' + p.def.name + '」，但药剂栏已经满了，于是在路边把它换成了 ' + gold(25) + ' 金币。';
    return (prefix || '') + '你获得了药剂' + good('「' + p.def.name + '」') + '。';
  }
  function upText(run, rng, count) {
    const ups = R().upgradeRandom(run, rng, count);
    if (!ups.length) return '然而牌组中已没有可以升级的牌。';
    return names(ups) + ' 被升级了。';
  }

  // ============================================================
  //  通用奇遇
  // ============================================================
  ev({
    id: 'ash_shrine', title: '灰烬神龛', sigil: '龛', act: 0, tone: 'gold',
    text: '半塌的神龛里，一尊无面的神像捧着将熄的炭火。供台上刻着一行小字：\n「予我所有，或予我一时。」\n炭火在你靠近时轻轻跳动了一下。',
    options: [
      { text: '献上 50 金币', hint: '换取一件遗物', require: (run) => run.gold >= 50,
        apply(run, rng) {
          R().spendGold(run, 50);
          return relicGain(run, rng, ['common', 'uncommon'], '金币落进供台的裂缝，无面神像的掌心亮了一瞬。');
        } },
      { text: '把手伸进炭火', hint: '失去 5 点生命，随机升级 1 张牌',
        apply(run, rng) {
          R().loseHp(run, 5);
          return '炭火灼痛了你的手，却也照亮了某张牌上的暗纹。你失去 ' + hp(5) + ' 点生命，' + upText(run, rng, 1);
        } },
      { text: '离开神龛', hint: '什么也不发生', apply() { return '你向无面神像点了点头，继续赶路。'; } }
    ]
  });

  ev({
    id: 'traveling_gamble', title: '行脚商人的赌局', sigil: '骰', act: 0, tone: 'gold',
    text: '披着斗篷的商人摇动一只骨质骰盅，笑得露出两排并不属于人类的尖牙。\n“押多押少随你，运气归我。”',
    options: [
      { text: '押上 30 金币', hint: '五成概率赢回 60 金币', require: (run) => run.gold >= 30,
        apply(run, rng) {
          R().spendGold(run, 30);
          if (E.U.rng.chance(rng, 0.5)) { R().gainGold(run, 60); return '骰子停在三个六点。商人啧了一声，把 ' + gold(60) + ' 金币推到你的面前。'; }
          return '骰子滚出了三个一点。商人微笑着收走了你的 30 金币。';
        } },
      { text: '以血换金', hint: '失去 6 点生命，获得 35 金币',
        apply(run) {
          R().loseHp(run, 6); R().gainGold(run, 35);
          return '商人取走了一小管血，递给你一只沉甸甸的钱袋：' + gold(35) + ' 金币。你失去 ' + hp(6) + ' 点生命。';
        } },
      { text: '婉拒赌局', hint: '离开', apply() { return '你摇摇头。商人的笑声在身后追了很远。'; } }
    ]
  });

  ev({
    id: 'forgotten_pack', title: '被遗忘的行囊', sigil: '囊', act: 0, tone: 'ash',
    text: '荆棘丛里挂着一只鼓鼓囊囊的行囊。主人大概已经走远了——\n或者，再也没能走远。',
    options: [
      { text: '翻找遗物', hint: '获得一件遗物，但会带上 1 张「焦痕」',
        apply(run, rng) {
          E.Run.addCard(run, 'curse_scorch', { count: 1 });
          return relicGain(run, rng, ['common', 'uncommon'], '行囊深处有什么东西在发烫。') + ' 同时，行囊里的一缕黑灰钻进了你的牌组：「焦痕」×1。';
        } },
      { text: '只拿金币', hint: '获得 40 金币', apply(run) { R().gainGold(run, 40); return '你把散落的金币揣进怀里，没有回头看那件被荆棘勾住的旧斗篷。获得 ' + gold(40) + ' 金币。'; } },
      { text: '离开', hint: '让它继续躺在荆棘里', apply() { return '有些东西不属于你，至少现在不属于。'; } }
    ]
  });

  ev({
    id: 'wandering_healer', title: '篝火旁的旅人', sigil: '医', act: 0, tone: 'gold',
    text: '一位满脸风霜的药师在篝火旁烤着草药。她没有问你的名字，只指了指身旁的空位。',
    options: [
      { text: '围炉取暖', hint: '回复 12 点生命',
        apply(run) { R().heal(run, 12); return '草药的气味让人安心。你合上眼休息了片刻，回复了 ' + hp(12) + ' 点生命。'; } },
      { text: '分她一半干粮', hint: '花费 25 金币，最大生命 +6', require: (run) => run.gold >= 25,
        apply(run) { R().spendGold(run, 25); R().gainMaxHp(run, 6); return '她往你的汤里加了一撮苦根。你感到筋骨舒展开来：最大生命 +' + hp(6) + '。'; } },
      { text: '买一瓶药剂', hint: '花费 30 金币，获得随机药剂', require: (run) => run.gold >= 30,
        apply(run, rng) { R().spendGold(run, 30); return potionGain(run, rng, '她从药囊里摸出一只小瓶递给你。'); } },
      { text: '道别', hint: '不打扰她的炉火', apply() { return '你拱手道别。她没有抬头，只把一根带着余温的树枝拨向火堆中央。'; } }
    ]
  });

  ev({
    id: 'cracked_mirror', title: '碎裂的镜面', sigil: '镜', act: 0, tone: 'violet',
    text: '路边的更衣镜裂成了蛛网。镜中的你慢了一拍才抬起头，\n嘴角还挂着没来得及收起的笑。',
    options: [
      { text: '凝视镜面', hint: '随机复制一张牌',
        apply(run, rng) {
          const copy = R().duplicateRandom(run, rng);
          return copy ? '镜中的你伸出手，把一张牌按进了你的牌组：' + nm(copy) + ' 增加了一张复制品。' : '镜中的你沉默不语，什么也没有交给你。';
        } },
      { text: '击碎镜面', hint: '获得 40 金币，失去 5 点生命',
        apply(run) { R().gainGold(run, 40); R().loseHp(run, 5); return '镜片四散，底座下压着一个小钱袋。你被碎片划伤了手：获得 ' + gold(40) + ' 金币，失去 ' + hp(5) + ' 点生命。'; } },
      { text: '移开视线', hint: '离开', apply() { return '你不再看那面镜子。身后传来很轻的一声“再见”。'; } }
    ]
  });

  ev({
    id: 'ember_altar', title: '余烬祭坛', sigil: '坛', act: 0, tone: 'ember',
    text: '一座仍在呼吸的祭坛。炭火随你的心跳明灭，\n仿佛在等你交出些什么。',
    options: [
      { text: '以火重铸牌组', hint: '随机升级 2 张牌',
        apply(run, rng) { return '火焰舔过牌组的边缘。' + upText(run, rng, 2); } },
      { text: '以血饲火', hint: '失去 6 点生命，获得 40 金币',
        apply(run) { R().loseHp(run, 6); R().gainGold(run, 40); return '炭火骤然转红，又慢慢暗下去。供台下滚出 ' + gold(40) + ' 金币。你失去 ' + hp(6) + ' 点生命。'; } },
      { text: '离开', hint: '让火焰继续沉睡', apply() { return '你没有惊动那座祭坛。它的呼吸声在身后渐渐变轻。'; } }
    ]
  });

  ev({
    id: 'mist_spring', title: '迷雾泉眼', sigil: '泉', act: 0, tone: 'frost',
    text: '泉水从石缝间渗出，水面浮着一层淡蓝的雾。\n远处似乎有人在轻声哼唱。',
    options: [
      { text: '饮下泉水', hint: '回复 12 点生命',
        apply(run) { R().heal(run, 12); return '泉水冰凉，带着一丝薄荷与铁锈的味道。伤口不再疼痛，回复 ' + hp(12) + ' 点生命。'; } },
      { text: '投入 20 金币许愿', hint: '花费 20 金币，升级 1 张牌并回复 5 点生命', require: (run) => run.gold >= 20,
        apply(run, rng) { R().spendGold(run, 20); R().heal(run, 5); return '硬币沉入水底，雾气短暂地散开。' + upText(run, rng, 1) + ' 你回复了 ' + hp(5) + ' 点生命。'; } },
      { text: '离开', hint: '不惊扰水中倒影', apply() { return '你绕过泉水。歌声明明就在耳边，却一个字也听不真切。'; } }
    ]
  });

  ev({
    id: 'raven_bet', title: '三眼渡鸦', sigil: '鸦', act: 0, tone: 'violet',
    text: '一只额生三目的渡鸦落在枯枝上。它歪了歪头，\n用你的声音说：“赌一把？”',
    options: [
      { text: '献上 40 金币', hint: '花费 40 金币，获得随机药剂并升级 1 张牌', require: (run) => run.gold >= 40,
        apply(run, rng) {
          R().spendGold(run, 40);
          return potionGain(run, rng, '渡鸦从翅膀下抖落一只小瓶。') + ' ' + upText(run, rng, 1);
        } },
      { text: '接受试炼', hint: '失去 10 点生命，获得一张稀有牌',
        apply(run, rng) {
          R().loseHp(run, 10);
          const inst = R().gainRandomCard(run, rng, { rarities: ['rare'], allowNeutral: true });
          return '渡鸦的三只眼睛同时亮起，你的脑海像被啄了一下。失去 ' + hp(10) + ' 点生命，但获得稀有牌' + (inst ? nm(inst) : '（无）') + '。';
        } },
      { text: '不与它对视', hint: '离开', apply() { return '你垂下眼睛。渡鸦发出一声像叹气一样的鸣叫，扑棱棱飞远了。'; } }
    ]
  });

  // ============================================================
  //  第一幕 · 灰烬边境
  // ============================================================
  ev({
    id: 'ash_smith', title: '灰烬铁匠', sigil: '锤', act: 1, tone: 'ember',
    text: '铁匠铺只剩半堵墙，炉火却烧得正旺。独眼的铁匠敲了敲砧板：\n“付钱，或者出力。”',
    options: [
      { text: '付 40 金币', hint: '随机升级 2 张牌', require: (run) => run.gold >= 40,
        apply(run, rng) { R().spendGold(run, 40); return '铁锤起落，火星溅进夜色。' + upText(run, rng, 2); } },
      { text: '帮他拉一整夜风箱', hint: '失去 5 点生命，升级 1 张牌并获得 25 金币',
        apply(run, rng) { R().loseHp(run, 5); R().gainGold(run, 25); return '炉火烤得你口干舌燥。天亮时，铁匠丢给你一把金币，又顺手淬了你的武器。' + upText(run, rng, 1) + ' 获得 ' + gold(25) + ' 金币，失去 ' + hp(5) + ' 点生命。'; } },
      { text: '离开', hint: '不打扰炉火', apply() { return '你闻了闻空气里的焦铁味，继续向前。'; } }
    ]
  });

  ev({
    id: 'lost_miner', title: '迷路的矿工', sigil: '矿', act: 1, tone: 'ash',
    text: '一个矿工抱着满满一袋矿石，在岔路口来回踱步。\n他看见你，眼睛一亮：“你认得路吗？”',
    options: [
      { text: '替他搬开挡住矿车的碎石', hint: '失去 6 点生命，获得一件遗物',
        apply(run, rng) { R().loseHp(run, 6); return '矿车终于挪动了。矿工千恩万谢，从怀里掏出一件旧物塞给你。你失去 ' + hp(6) + ' 点生命。' + relicGain(run, rng, ['common', 'uncommon'], ''); } },
      { text: '给他指路，并塞给他 20 金币当盘缠', hint: '花费 20 金币，随机升级 1 张牌', require: (run) => run.gold >= 20,
        apply(run, rng) { R().spendGold(run, 20); return '他感激地握了握你的手，把一块还带着体温的磨刀石塞进你掌心。' + upText(run, rng, 1); } },
      { text: '指完路便离开', hint: '不取回报', apply() { return '矿工朝你挥了挥手，身影很快消失在小径尽头。'; } }
    ]
  });

  ev({
    id: 'burning_tent', title: '燃烧的营帐', sigil: '火', act: 1, tone: 'ember',
    text: '营帐在火里塌了半截，里面传来微弱的咳嗽声。\n火星正顺着夜风扑向你的脸。',
    options: [
      { text: '冲进火场', hint: '失去 6 点生命，获得一件遗物',
        apply(run, rng) { R().loseHp(run, 6); return '你把里面的人拖了出来。他咳着把一件护身之物塞进你手里，然后一瘸一拐地消失在夜里。你失去 ' + hp(6) + ' 点生命。' + relicGain(run, rng, ['common', 'uncommon'], ''); } },
      { text: '抢救尚未烧着的行囊', hint: '获得 35 金币，但会带上 1 张「灼伤」',
        apply(run) {
          R().gainGold(run, 35); E.Run.addCard(run, 'status_burn', { count: 1 });
          return '你抱出一只被烤得发烫的钱袋。火星钻进了你的牌组：「灼伤」×1。获得 ' + gold(35) + ' 金币。';
        } },
      { text: '转身离开', hint: '火势太大了', apply() { return '你退进夜色里。身后的咳嗽声渐渐低下去，最后只剩木头的爆裂声。'; } }
    ]
  });

  // ============================================================
  //  第二幕 · 永夜回廊
  // ============================================================
  ev({
    id: 'faceless_gift', title: '无面者的赠礼', sigil: '面', act: 2, tone: 'violet',
    text: '回廊尽头的石椅上坐着一位无面者。他递来三样东西：\n一张空白面具、一段褪色的记忆，以及一个沉默的邀请。',
    options: [
      { text: '戴上面具', hint: '获得一件遗物，但会带上 1 张「重负」',
        apply(run, rng) { E.Run.addCard(run, 'curse_heavy', { count: 1 }); return '面具贴合得像第二层皮肤。' + relicGain(run, rng, ['uncommon', 'rare'], '你听见脑海里多了一个声音在数数。') + ' 一张「重负」随之混入牌组。'; } },
      { text: '用 45 金币买下他的祝福', hint: '花费 45 金币，随机升级 2 张牌', require: (run) => run.gold >= 45,
        apply(run, rng) { R().spendGold(run, 45); return '无面者收下金币，用没有指尖的手指在你牌组上轻轻一划。' + upText(run, rng, 2); } },
      { text: '让他取走一段记忆', hint: '随机移除一张基础牌，并随机升级 1 张牌',
        apply(run, rng) {
          let removed = R().removeRandom(run, rng, (inst, def) => ['basic', 'starter', 'curse', 'status'].includes(def.rarity));
          if (!removed) removed = R().removeRandom(run, rng);
          const remText = removed ? nm(removed) + ' 从你的记忆中消失了。' : '他什么也没有取走。';
          return '无面者伸出手，你的脑海空了一瞬。' + remText + ' ' + upText(run, rng, 1);
        } },
      { text: '谢绝好意', hint: '离开', apply() { return '你后退一步。无面者没有挽留，只是把面具重新放回膝上。'; } }
    ]
  });

  ev({
    id: 'wishing_well', title: '钟楼的许愿井', sigil: '井', act: 2, tone: 'frost',
    text: '钟楼脚下有一口深井，井水倒映着不属于这片天空的星群。\n井沿堆满了生锈的许愿币。',
    options: [
      { text: '投入 30 金币', hint: '花费 30 金币，回复 15 点生命并升级 1 张牌', require: (run) => run.gold >= 30,
        apply(run, rng) { R().spendGold(run, 30); R().heal(run, 15); return '硬币没有落水声。一圈涟漪从井底升起，把你身上的疲惫卷走了。回复 ' + hp(15) + ' 点生命。' + upText(run, rng, 1); } },
      { text: '投入一滴血', hint: '失去 4 点生命，获得 40 金币',
        apply(run) { R().loseHp(run, 4); R().gainGold(run, 40); return '血珠悬在水面上，井底传来清脆的碰撞声。几枚金币从井沿滚到脚边：' + gold(40) + ' 金币。你失去 ' + hp(4) + ' 点生命。'; } },
      { text: '沉默离开', hint: '把愿望留在心里', apply() { return '你没有许愿。或许是因为，你比谁都清楚愿望的代价。'; } }
    ]
  });

  ev({
    id: 'evernight_library', title: '永夜书房', sigil: '书', act: 2, tone: 'violet',
    text: '书架高得看不见顶。一本没有封皮的书自己翻开了，\n停在记载着你名字的那一页。',
    options: [
      { text: '研读禁书', hint: '失去 5 点生命，随机升级 2 张牌',
        apply(run, rng) { R().loseHp(run, 5); return '书页上的墨迹爬进你的眼眶。你看到了许多不属于此刻的画面。失去 ' + hp(5) + ' 点生命。' + upText(run, rng, 2); } },
      { text: '花 40 金币请书灵抄录一页', hint: '花费 40 金币，获得一张随机稀牌或进阶牌', require: (run) => run.gold >= 40,
        apply(run, rng) {
          R().spendGold(run, 40);
          const inst = R().gainRandomCard(run, rng, { rarities: ['uncommon', 'rare'], allowNeutral: true });
          return '羽毛笔自己蘸了墨，在羊皮纸上写下一行不属于任何文字的句子。它化作了一张牌：' + (inst ? nm(inst) : '（无）') + '。';
        } },
      { text: '合上书', hint: '离开', apply() { return '你轻轻合上那本书。它在你转身后，又自己翻回了刚才那一页。'; } }
    ]
  });

  ev({
    id: 'frozen_traveler', title: '冰封的行者', sigil: '冰', act: 2, tone: 'frost',
    text: '厚厚的冰层里封着一位行者，姿势还停留在拔剑的那一刻。\n他腰间的行囊和手里的药瓶清晰可见。',
    options: [
      { text: '砸开冰层', hint: '失去 8 点生命，获得一件遗物',
        apply(run, rng) { R().loseHp(run, 8); return '冰层在你的拳头下裂开，寒气顺着手臂钻进骨缝。你从行囊里找到一件遗物。失去 ' + hp(8) + ' 点生命。' + relicGain(run, rng, ['common', 'uncommon', 'rare'], ''); } },
      { text: '取走他手里的药瓶', hint: '获得一瓶随机药剂',
        apply(run, rng) { return '你掰开冻结的手指，取出那只还封着蜡的药瓶。' + potionGain(run, rng, ''); } },
      { text: '向他致意后离开', hint: '让行者安眠', apply() { return '你向他行了一礼。风雪很快会重新盖住那层冰。'; } }
    ]
  });

  ev({
    id: 'twin_golems', title: '双生魔像的谜题', sigil: '偶', act: 2, tone: 'gold',
    text: '两尊一模一样的魔像守在门前。\n左边说：“右边在说谎。”右边说：“我们都在说谎。”\n左边的魔像眼中亮起一点期待的光。',
    options: [
      { text: '“左边说的是真话。”', hint: '认真推理，回答魔像的问题',
        apply(run, rng) { R().gainGold(run, 30); return '左边的魔像发出一声满意的轰鸣，让开了道路。它从胸腔里倒出 ' + gold(30) + ' 金币当作回礼。' + upText(run, rng, 1); } },
      { text: '“右边说的是真话。”', hint: '给出另一个答案',
        apply(run) { R().loseHp(run, 6); return '两尊魔像对视一眼，同时抬起拳头——左真右假，你答反了。它们把你揍了一顿（失去 ' + hp(6) + ' 点生命），但仍打开了一扇侧门。'; } },
      { text: '不猜了，硬闯过去', hint: '失去 7 点生命，获得 40 金币',
        apply(run) { R().loseHp(run, 7); R().gainGold(run, 40); return '你顶着魔像的拳头挤过了门，顺手还扯下了其中一尊腰间的钱袋。失去 ' + hp(7) + ' 点生命，获得 ' + gold(40) + ' 金币。'; } },
      { text: '绕路离开', hint: '不回答', apply() { return '你绕过了魔像。身后传来左边魔像的一声冷笑。'; } }
    ]
  });

  // ============================================================
  //  第三幕 · 烬海王座
  // ============================================================
  ev({
    id: 'abyss_bargain', title: '深渊交易', sigil: '渊', act: 3, tone: 'violet',
    text: '黑暗里传来一个温柔得过分的嗓音：\n“用一点寿命，换一件能让你活到最后的东西，如何？”',
    options: [
      { text: '以血为契', hint: '最大生命 -10，获得一件稀有遗物',
        apply(run, rng) { R().loseMaxHp(run, 10); return '你的影子微微缩水了一点。' + relicGain(run, rng, ['rare'], '黑暗中有什么东西落在了你的掌心。') + ' 你的最大生命减少了 ' + hp(10) + '。'; } },
      { text: '用 70 金币换一张稀有牌', hint: '花费 70 金币，获得一张随机稀有牌', require: (run) => run.gold >= 70,
        apply(run, rng) { R().spendGold(run, 70); const inst = R().gainRandomCard(run, rng, { rarities: ['rare'], allowNeutral: true }); return '金币沉进黑暗，连响声都没有。一张牌从你影子里浮了上来：' + (inst ? nm(inst) : '（无）') + '。'; } },
      { text: '拒绝交易', hint: '没有免费的礼物', apply() { return '“真可惜。”那声音叹了口气，像一阵冷风从你耳边吹过。'; } }
    ]
  });

  ev({
    id: 'cinder_lamp', title: '烬海魂灯', sigil: '灯', act: 3, tone: 'gold',
    text: '一盏青铜灯悬在熔岩之上，灯芯不是火，而是一缕挣扎的魂。\n它每跳一下，灯下的热浪便更盛一分。',
    options: [
      { text: '吹灭魂灯', hint: '获得 55 金币',
        apply(run) { R().gainGold(run, 55); return '灯灭的瞬间，一枚温热的金坠落在你脚边。周围骤然冷了下来。获得 ' + gold(55) + ' 金币。'; } },
      { text: '以生命续火', hint: '失去 8 点生命，随机升级 3 张牌',
        apply(run, rng) { R().loseHp(run, 8); return '灯火吮走了你的一点生机，随后亮得刺眼。光芒扫过你的牌组。失去 ' + hp(8) + ' 点生命。' + upText(run, rng, 3); } },
      { text: '离开', hint: '不碰那缕魂', apply() { return '你没有伸手。那缕魂在灯里安静地望着你远去。'; } }
    ]
  });

  ev({
    id: 'echo_throne', title: '王座前的回声', sigil: '座', act: 3, tone: 'ember',
    text: '空王座上坐着一个由回声构成的人影。它没有面孔，却像认识你很久了。\n“你为何而来？”',
    options: [
      { text: '“为了力量。”', hint: '最大生命 -6，获得一件稀有或进阶遗物',
        apply(run, rng) { R().loseMaxHp(run, 6); return '回声伸出手，按在你的胸口。你感到某种东西被抽走了，另一些东西燃了起来。最大生命 -' + hp(6) + '。' + relicGain(run, rng, ['uncommon', 'rare'], ''); } },
      { text: '“为了真相。”', hint: '随机升级 2 张牌',
        apply(run, rng) { return '回声沉默了一会儿，然后轻声笑了：“真相很贵的。”它挥了挥手，牌组里亮起两道微光。' + upText(run, rng, 2); } },
      { text: '“为了金币。”', hint: '获得 35 金币',
        apply(run) { R().gainGold(run, 35); return '回声大笑起来，笑声在空旷的大厅里撞来撞去。几枚金币从王座的缝隙里滚落：获得 ' + gold(35) + ' 金币。'; } },
      { text: '不回答，继续向前', hint: '沉默是金', apply() { return '你没有回答。回声安静地靠回王座，让出了通往深处的路。'; } }
    ]
  });

  ev({
    id: 'molten_forge', title: '熔炉之心', sigil: '炉', act: 3, tone: 'ember',
    text: '一座仍在运转的巨炉。炉膛里的火焰是活的，\n它邀请你投下一些东西——生命、金币，或者过去。',
    options: [
      { text: '从炉中取出一枚余烬', hint: '失去 8 点生命，获得一张稀有牌',
        apply(run, rng) {
          R().loseHp(run, 8);
          const inst = R().gainRandomCard(run, rng, { rarities: ['rare'], allowNeutral: true });
          return '你把手伸进炉膛，抓住了一枚跳动的余烬。它没有烫伤你，只是在你掌心凝成了一张牌：' + (inst ? nm(inst) : '（无）') + '。失去 ' + hp(8) + ' 点生命。';
        } },
      { text: '将 50 金币投入炉火', hint: '花费 50 金币，获得一件进阶或稀有遗物', require: (run) => run.gold >= 50,
        apply(run, rng) { R().spendGold(run, 50); return '金币在炉火中熔化、翻滚，最后重新凝成一件东西落回你面前。' + relicGain(run, rng, ['uncommon', 'rare'], ''); } },
      { text: '转身离开', hint: '让巨炉继续运转', apply() { return '热浪推着你的后背。你没有回头。'; } }
    ]
  });

  // 便于选择的索引
  E.EventDB = {};
  for (const e of list) E.EventDB[e.id] = e;
})();
