/* 局外成长：档案、余烬祭坛、余烬等级（Ascension）、成就、图鉴同步 */
(function () {
  'use strict';
  const E = globalThis.Ember;
  const M = (E.Meta = {});

  M.TALENTS = [
    { id: 'grit', name: '余温', sigil: '温', max: 3, costs: [60, 140, 260],
      desc: '炉火余温护住心脉。每级使所有行者的最大生命 +5。', per: '最大生命 +5' },
    { id: 'purse', name: '积攒', sigil: '囊', max: 3, costs: [50, 110, 200],
      desc: '出发前多塞几枚金币。每级使初始金币 +20。', per: '初始金币 +20' },
    { id: 'insight', name: '开卷', sigil: '卷', max: 2, costs: [90, 200],
      desc: '在黑暗里多看见一行字。每级使每场战斗的第一回合额外抽 1 张牌。', per: '首回合额外抽 1 张牌' },
    { id: 'flask', name: '行囊', sigil: '瓶', max: 1, costs: [150],
      desc: '缝在腰带内侧的暗袋。药剂栏 +1。', per: '药剂栏 +1' }
  ];

  M.ASCENSIONS = [
    { level: 1, name: '余火未熄', desc: '所有敌人的生命 +10%。' },
    { level: 2, name: '囊中羞涩', desc: '普通战斗的金币奖励 -20%。' },
    { level: 3, name: '百战之敌', desc: '精英敌人在战斗开始时获得 1 点力量。' },
    { level: 4, name: '风中残烛', desc: '最大生命 -5。' },
    { level: 5, name: '炉心过载', desc: '首领的生命额外 +10%。' },
    { level: 6, name: '寒夜漫长', desc: '营火的治疗量降为最大生命的 24%。' },
    { level: 7, name: '利爪淬火', desc: '敌人造成的伤害 +8%。' },
    { level: 8, name: '旧日回响', desc: '起始牌组加入一张「焦痕」。' },
    { level: 9, name: '坐地起价', desc: '商店中的所有价格 +20%。' },
    { level: 10, name: '终焉逼近', desc: '所有敌人的生命与伤害额外 +5%。' }
  ];

  M.ACHIEVEMENTS = [
    { id: 'first_step', name: '初次点火', desc: '赢下一场战斗。', reward: 10,
      test: (c) => !!(c.run.stats && c.run.stats.battlesWon >= 1) },
    { id: 'elite_hunter', name: '猎人，还是猎物？', desc: '击败一名精英敌人。', reward: 20,
      test: (c) => !!(c.run.stats && c.run.stats.elitesSlain >= 1) },
    { id: 'first_boss', name: '越过灰烬', desc: '击败任意一位首领。', reward: 30,
      test: (c) => !!(c.run.stats && c.run.stats.bossesSlain >= 1) },
    { id: 'victory', name: '余烬未熄', desc: '完成一次远征。', reward: 100,
      test: (c) => !!(c.run.result && c.run.result.outcome === 'victory') },
    { id: 'win_ember', name: '薪火长明', desc: '以薪火行者完成远征。', reward: 60,
      test: (c) => !!(c.run.result && c.run.result.outcome === 'victory' && c.run.characterId === 'ember') },
    { id: 'win_frost', name: '霜心不化', desc: '以霜镜行者完成远征。', reward: 60,
      test: (c) => !!(c.run.result && c.run.result.outcome === 'victory' && c.run.characterId === 'frost') },
    { id: 'win_shade', name: '暗影之主', desc: '以暮影行者完成远征。', reward: 60,
      test: (c) => !!(c.run.result && c.run.result.outcome === 'victory' && c.run.characterId === 'shade') },
    { id: 'asc1', name: '余烬试炼', desc: '在余烬等级 1 或以上完成远征。', reward: 80,
      test: (c) => !!(c.run.result && c.run.result.outcome === 'victory' && c.run.ascension >= 1) },
    { id: 'asc5', name: '百炼成钢', desc: '在余烬等级 5 或以上完成远征。', reward: 150,
      test: (c) => !!(c.run.result && c.run.result.outcome === 'victory' && c.run.ascension >= 5) },
    { id: 'asc10', name: '十重余烬', desc: '在余烬等级 10 完成远征。', reward: 300,
      test: (c) => !!(c.run.result && c.run.result.outcome === 'victory' && c.run.ascension >= 10) },
    { id: 'collector', name: '收藏家', desc: '在一局远征中拥有 30 张或更多牌。', reward: 40,
      test: (c) => !!(c.run.deck && c.run.deck.length >= 30) },
    { id: 'wealthy', name: '腰缠万贯', desc: '在一局远征中累计获得 500 金币。', reward: 40,
      test: (c) => !!(c.run.stats && c.run.stats.goldEarned >= 500) },
    { id: 'pyromancer', name: '燎原', desc: '在一局远征中累计施加 100 层灼烧。', reward: 40,
      test: (c) => !!(c.run.stats && c.run.stats.burnApplied >= 100) },
    { id: 'plague', name: '万毒噬心', desc: '在一局远征中累计施加 100 层蚀毒。', reward: 40,
      test: (c) => !!(c.run.stats && c.run.stats.poisonApplied >= 100) },
    { id: 'one_hit', name: '一击入魂', desc: '单次对敌人造成 50 点或更多伤害。', reward: 40,
      test: (c) => !!(c.run.stats && c.run.stats.maxHit >= 50) },
    { id: 'minimalist', name: '化繁为简', desc: '以不超过 8 张牌的牌组完成远征。', reward: 80,
      test: (c) => !!(c.run.result && c.run.result.outcome === 'victory' && c.run.deck.length <= 8) },
    { id: 'veteran', name: '百战余生', desc: '累计击败 100 名敌人。', reward: 60,
      test: (c) => !!(c.profile.stats && c.profile.stats.totalKills >= 100) }
  ];

  M.defaultProfile = function () {
    return {
      version: E.VERSION,
      embers: 0, totalEmbers: 0,
      talents: { grit: 0, purse: 0, insight: 0, flask: 0 },
      ascensionMax: 0,
      stats: {
        runs: 0, wins: 0, bestAct: 0, bestFloor: 0, bestScore: 0,
        totalKills: 0, totalCardsPlayed: 0, totalDamage: 0, highestHit: 0, fastestWinMs: null
      },
      compendium: { cards: {}, relics: {}, enemies: {}, events: {}, potions: {} },
      achievements: [],
      currentRun: null, lastResult: null,
      settings: { sfx: true, music: true, hints: true },
      lastCharacter: 'ember', tutorialSeen: false,
      createdAt: Date.now()
    };
  };

  M.normalize = function (p) {
    const d = M.defaultProfile();
    if (!p || typeof p !== 'object') return d;
    const out = Object.assign({}, d, p);
    out.talents = Object.assign({}, d.talents, p.talents || {});
    out.stats = Object.assign({}, d.stats, p.stats || {});
    out.settings = Object.assign({}, d.settings, p.settings || {});
    out.compendium = Object.assign({}, d.compendium, p.compendium || {});
    for (const k of ['cards', 'relics', 'enemies', 'events', 'potions']) {
      if (!out.compendium[k] || typeof out.compendium[k] !== 'object') out.compendium[k] = {};
    }
    if (!Array.isArray(out.achievements)) out.achievements = [];
    out.version = E.VERSION;
    return out;
  };

  M.nextTalentCost = function (profile, id) {
    const t = M.TALENTS.find((x) => x.id === id);
    if (!t) return null;
    const rank = (profile.talents && profile.talents[id]) || 0;
    if (rank >= t.max) return null;
    return t.costs[rank];
  };
  M.buyTalent = function (profile, id) {
    const t = M.TALENTS.find((x) => x.id === id);
    if (!t) return { ok: false, reason: '未知天赋' };
    const rank = (profile.talents[id] || 0);
    if (rank >= t.max) return { ok: false, reason: '已经达到最高等级' };
    const cost = t.costs[rank];
    if (profile.embers < cost) return { ok: false, reason: '星火不足' };
    profile.embers -= cost;
    profile.talents[id] = rank + 1;
    return { ok: true, level: rank + 1 };
  };

  M.talentSummary = function (profile) {
    const t = profile.talents || {};
    return {
      grit: t.grit || 0, purse: t.purse || 0, insight: t.insight || 0, flask: t.flask || 0
    };
  };

  M.syncDiscoveries = function (profile, run) {
    if (!run || !profile.compendium) return;
    const comp = profile.compendium;
    for (const kind of ['cards', 'relics', 'enemies', 'events', 'potions']) {
      if (!comp[kind]) comp[kind] = {};
      const arr = run.discovered && run.discovered[kind];
      if (arr) for (const id of arr) comp[kind][id] = true;
    }
    if (run.combat) {
      for (const e of run.combat.enemies) comp.enemies[e.id] = true;
    }
    if (run.reward) {
      for (const c of run.reward.cards || []) comp.cards[c.id] = true;
      if (run.reward.relic) comp.relics[run.reward.relic] = true;
      for (const r of run.reward.relicChoices || []) comp.relics[r] = true;
      if (run.reward.potion) comp.potions[run.reward.potion] = true;
    }
    if (run.event) comp.events[run.event.id] = true;
    if (run.shop) {
      for (const it of run.shop.cards) comp.cards[it.id] = true;
      for (const it of run.shop.relics) comp.relics[it.id] = true;
      for (const it of run.shop.potions) comp.potions[it.id] = true;
    }
  };

  M.evaluateAchievements = function (profile, run) {
    const unlocked = [];
    const have = new Set(profile.achievements || []);
    for (const a of M.ACHIEVEMENTS) {
      if (have.has(a.id)) continue;
      let ok = false;
      try { ok = !!a.test({ run, profile, result: run.result }); } catch (e) { ok = false; }
      if (ok) {
        profile.achievements.push(a.id);
        profile.embers += a.reward;
        profile.totalEmbers += a.reward;
        unlocked.push(a);
      }
    }
    return unlocked;
  };

  M.applyRunResult = function (profile, run) {
    if (!run || !run.result) return [];
    if (run.result.applied) return [];
    M.syncDiscoveries(profile, run);
    const res = run.result, s = res.stats;
    const ps = profile.stats;
    ps.runs++;
    if (res.outcome === 'victory') ps.wins++;
    ps.bestAct = Math.max(ps.bestAct || 0, Math.min(3, run.act + 1));
    ps.bestFloor = Math.max(ps.bestFloor || 0, res.floor || 0);
    ps.bestScore = Math.max(ps.bestScore || 0, res.score || 0);
    ps.totalKills += s.enemiesSlain || 0;
    ps.totalCardsPlayed += s.cardsPlayed || 0;
    ps.totalDamage += s.damageDealt || 0;
    ps.highestHit = Math.max(ps.highestHit || 0, s.maxHit || 0);
    if (res.outcome === 'victory') {
      ps.fastestWinMs = ps.fastestWinMs ? Math.min(ps.fastestWinMs, res.lastedMs || Infinity) : (res.lastedMs || null);
    }
    profile.embers += res.embersEarned || 0;
    profile.totalEmbers += res.embersEarned || 0;
    if (res.outcome === 'victory' && run.ascension === (profile.ascensionMax || 0) && (profile.ascensionMax || 0) < 10) {
      profile.ascensionMax = (profile.ascensionMax || 0) + 1;
    }
    profile.lastResult = {
      outcome: res.outcome, characterId: run.characterId, ascension: run.ascension,
      floor: res.floor, act: res.act, score: res.score, embersEarned: res.embersEarned,
      timestamp: res.timestamp, stats: Object.assign({}, s), deckSize: run.deck.length
    };
    res.applied = true;
    const newly = M.evaluateAchievements(profile, run);
    return newly;
  };

  M.compendiumCount = function (profile, kind) {
    const map = (profile.compendium && profile.compendium[kind]) || {};
    return Object.keys(map).filter((k) => map[k]).length;
  };
  M.compendiumTotal = function (kind) {
    if (kind === 'cards') return E.Cards.allBases().length;
    if (kind === 'relics') return Object.keys(E.RelicDB).length;
    if (kind === 'enemies') return Object.keys(E.EnemyDB).length;
    if (kind === 'events') return E.EventList.length;
    if (kind === 'potions') return Object.keys(E.PotionDB).length;
    return 0;
  };
})();
