/* 远征流程：创建角色、地图前进、奖励、商店、营火、事件、结算 */
(function () {
  'use strict';
  const E = globalThis.Ember;
  const U = E.U;
  const R = (E.Run = {});

  function blankStats() {
    return {
      battlesWon: 0, elitesSlain: 0, bossesSlain: 0, enemiesSlain: 0, turns: 0,
      cardsPlayed: 0, damageDealt: 0, damageTaken: 0, burnApplied: 0, poisonApplied: 0,
      maxHit: 0, goldEarned: 0, healed: 0
    };
  }
  R.blankStats = blankStats;

  function blankDiscovered() {
    return { cards: [], relics: [], enemies: [], events: [], potions: [] };
  }
  function encById(id) { return E.Encounters.find((e) => e.id === id); }

  R.nextUid = function (run) {
    run.uidCounter = (run.uidCounter || 0) + 1;
    return 'c' + run.uidCounter;
  };

  R.discover = function (run, kind, idOrIds) {
    const arr = run.discovered && run.discovered[kind];
    if (!arr) return;
    const ids = Array.isArray(idOrIds) ? idOrIds : [idOrIds];
    for (const id of ids) if (id && !arr.includes(id)) arr.push(id);
  };

  // ---------------- 创建远征 ----------------
  R.create = function (profile, characterId, ascension, opts) {
    opts = opts || {};
    const char = E.CharacterDB[characterId] || E.CharacterDB.ember;
    const tal = Object.assign({ grit: 0, purse: 0, flask: 0, insight: 0 }, profile.talents || {});
    const asc = Math.max(0, Math.min(10, ascension || 0));
    const seed = (opts.seed !== undefined ? opts.seed : Math.floor(Math.random() * 0xffffffff)) >>> 0;
    let maxHp = char.maxHp + (tal.grit || 0) * 5;
    if (asc >= 4) maxHp = Math.max(20, maxHp - 5);
    const potionSlots = 3 + (tal.flask || 0);
    const run = {
      version: E.VERSION, seed, rng: U.rng.create(seed),
      characterId: char.id, ascension: asc,
      hp: maxHp, maxHp, gold: 99 + (tal.purse || 0) * 20,
      deck: [], relics: [], potions: new Array(potionSlots).fill(null), potionSlots,
      talents: tal, uidCounter: 0, removeCost: 60,
      act: 0, map: null, current: null, phase: 'map',
      floor: 0, reward: null, shop: null, event: null, rest: null, combat: null,
      stats: blankStats(), discovered: blankDiscovered(),
      seenEvents: [], startedAt: Date.now(), playMs: 0, finishedAt: null, result: null
    };
    for (const entry of char.starterDeck) {
      for (let i = 0; i < (entry.count || 1); i++) R.addCard(run, entry.id, { up: false });
    }
    R.addRelic(run, char.starterRelic, { silent: true });
    if (asc >= 8) R.addCard(run, 'curse_scorch', { count: 1 });
    run.map = E.Map.generate(run);
    run.phase = 'map';
    return run;
  };

  // ---------------- 基础资源操作 ----------------
  R.gainGold = function (run, n) {
    n = Math.max(0, Math.floor(n || 0));
    run.gold += n;
    run.stats.goldEarned += n;
    return n;
  };
  R.spendGold = function (run, n) {
    n = Math.max(0, Math.floor(n || 0));
    if (run.gold < n) return false;
    run.gold -= n;
    return true;
  };
  R.heal = function (run, n) {
    const actual = Math.max(0, Math.min(Math.floor(n || 0), run.maxHp - run.hp));
    run.hp += actual;
    run.stats.healed += actual;
    return actual;
  };
  R.loseHp = function (run, n, opts) {
    opts = opts || {};
    const floor = opts.floor === undefined ? 1 : opts.floor;
    const actual = Math.max(0, Math.min(Math.floor(n || 0), run.hp - floor));
    run.hp -= actual;
    return actual;
  };
  R.gainMaxHp = function (run, n) {
    n = Math.floor(n || 0);
    if (n <= 0) return 0;
    run.maxHp += n; run.hp += n;
    return n;
  };
  R.loseMaxHp = function (run, n) {
    const actual = Math.max(0, Math.min(Math.floor(n || 0), run.maxHp - 10));
    run.maxHp -= actual;
    if (run.hp > run.maxHp) run.hp = run.maxHp;
    return actual;
  };

  R.addCard = function (run, id, opts) {
    opts = opts || {};
    if (!E.CardDB[id]) throw new Error('未知卡牌: ' + id);
    const count = opts.count || 1;
    let last = null;
    for (let i = 0; i < count; i++) {
      last = { uid: R.nextUid(run), id, up: !!opts.up };
      run.deck.push(last);
    }
    R.discover(run, 'cards', id);
    return last;
  };
  R.removeCardByUid = function (run, uid) {
    const idx = run.deck.findIndex((i) => i.uid === uid);
    if (idx < 0) return null;
    return run.deck.splice(idx, 1)[0];
  };
  R.potionSlotsFree = function (run) {
    return run.potions.reduce((n, p) => n + (p ? 0 : 1), 0);
  };
  R.addPotion = function (run, id) {
    if (!E.PotionDB[id]) return false;
    const idx = run.potions.indexOf(null);
    if (idx < 0) return false;
    run.potions[idx] = id;
    R.discover(run, 'potions', id);
    return true;
  };
  R.addRelic = function (run, id, opts) {
    opts = opts || {};
    const def = E.RelicDB[id];
    if (!def || run.relics.includes(id)) return false;
    run.relics.push(id);
    R.discover(run, 'relics', id);
    if (typeof def.onPickup === 'function') def.onPickup(run, def);
    return true;
  };

  // ---------------- 事件用随机操作 ----------------
  R.gainRandomRelic = function (run, rng, rarities) {
    const weights = {};
    for (const r of (rarities || ['common', 'uncommon', 'rare'])) weights[r] = 1;
    const def = E.Reward.randomRelic(run, rng, weights);
    if (!def) return null;
    R.addRelic(run, def.id);
    return def;
  };
  R.gainRandomPotion = function (run, rng) {
    const def = E.Reward.randomPotionDef(rng);
    if (!def) return null;
    if (R.potionSlotsFree(run) > 0) {
      R.addPotion(run, def.id);
      return { def, converted: false };
    }
    R.gainGold(run, 25);
    return { def, converted: true, gold: 25 };
  };
  R.gainRandomCard = function (run, rng, opts) {
    opts = opts || {};
    const rarities = opts.rarities || ['common', 'uncommon', 'rare'];
    const weights = {};
    for (const r of rarities) weights[r] = opts.weights && opts.weights[r] !== undefined ? opts.weights[r] : 1;
    const choices = E.Reward.rollCardChoices(run, rng, {
      count: 1, weights, allowNeutral: opts.allowNeutral !== false, upgradedChance: opts.upgradedChance || 0
    });
    if (!choices.length) return null;
    return R.addCard(run, choices[0].id, { up: choices[0].up });
  };
  R.upgradeRandom = function (run, rng, count) {
    const eligible = U.rng.shuffle(rng, run.deck.filter((i) => !i.up && E.Cards.isUpgradeable(i.id)));
    const picked = eligible.slice(0, count || 1);
    for (const inst of picked) inst.up = true;
    return picked;
  };
  R.removeRandom = function (run, rng, filter) {
    if (run.deck.length <= 1) return null;
    const eligible = run.deck.filter((inst) => {
      const def = E.Cards.fromInst(inst);
      return typeof filter === 'function' ? filter(inst, def) : true;
    });
    if (!eligible.length) return null;
    const inst = U.rng.pick(rng, eligible);
    return R.removeCardByUid(run, inst.uid);
  };
  R.duplicateRandom = function (run, rng) {
    const eligible = run.deck.filter((inst) => {
      const def = E.Cards.fromInst(inst);
      return def.cls !== 'curse' && def.cls !== 'status' && def.rarity !== 'special';
    });
    if (!eligible.length) return null;
    const inst = U.rng.pick(rng, eligible);
    return R.addCard(run, inst.id, { up: inst.up });
  };

  // ---------------- 地图节点入口 ----------------
  R.pickEvent = function (run) {
    const actNum = run.act + 1;
    const pool = E.EventList.filter((e) => e.act === 0 || e.act === actNum);
    let fresh = pool.filter((e) => !run.seenEvents.includes(e.id));
    if (!fresh.length) fresh = pool;
    const ev = U.rng.pick(run.rng, fresh);
    run.seenEvents.push(ev.id);
    R.discover(run, 'events', ev.id);
    return ev;
  };

  R.enterNode = function (run, nodeId) {
    if (run.phase !== 'map' || run.result) return { ok: false, reason: '现在无法前进' };
    if (!E.Map.isAvailable(run, nodeId)) return { ok: false, reason: '这条路线暂时无法抵达' };
    const node = run.map.nodes[nodeId];
    if (!node) return { ok: false, reason: '节点不存在' };
    node.visited = true;
    run.current = nodeId;
    run.floor = (run.floor || 0) + 1;

    if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
      const enc = encById(node.encounterId);
      if (!enc) return { ok: false, reason: '遭遇数据缺失' };
      R.discover(run, 'enemies', enc.enemies);
      run.combat = E.Combat.create(run, enc, { nodeId });
      run.phase = 'combat';
      return { ok: true, type: node.type, combat: true };
    }
    if (node.type === 'event') {
      const ev = R.pickEvent(run);
      run.event = { id: ev.id, resolved: false, result: null, choice: null };
      run.phase = 'event';
      return { ok: true, type: 'event' };
    }
    if (node.type === 'rest') {
      run.rest = {};
      run.phase = 'rest';
      return { ok: true, type: 'rest' };
    }
    if (node.type === 'shop') {
      run.shop = E.Reward.makeShop(run);
      run.phase = 'shop';
      return { ok: true, type: 'shop' };
    }
    if (node.type === 'treasure') {
      const reward = E.Reward.makeNodeReward(run, node, null);
      R.discoverReward(run, reward);
      run.reward = reward;
      run.phase = 'reward';
      return { ok: true, type: 'treasure' };
    }
    return { ok: false, reason: '未知节点' };
  };

  R.discoverReward = function (run, reward) {
    if (!reward) return;
    R.discover(run, 'cards', reward.cards.map((c) => c.id));
    if (reward.relic) R.discover(run, 'relics', reward.relic);
    if (reward.relicChoices) R.discover(run, 'relics', reward.relicChoices);
    if (reward.potion) R.discover(run, 'potions', reward.potion);
  };

  // ---------------- 战斗结算 ----------------
  R.afterCombat = function (run) {
    if (run.phase !== 'combat' || !run.combat) return { outcome: 'none' };
    const c = run.combat;
    if (c.phase !== 'win' && c.phase !== 'lose') return { outcome: 'ongoing' };
    const st = run.stats, cs = c.stats;
    st.turns += cs.turns || 0;
    st.cardsPlayed += cs.cardsPlayed || 0;
    st.damageDealt += cs.damageDealt || 0;
    st.damageTaken += cs.damageTaken || 0;
    st.burnApplied += cs.burnApplied || 0;
    st.poisonApplied += cs.poisonApplied || 0;
    st.enemiesSlain += cs.enemiesSlain || 0;
    if ((cs.maxHit || 0) > st.maxHit) st.maxHit = cs.maxHit;
    const kind = c.kind;
    if (c.phase === 'win') {
      run.hp = c.player.hp;
      st.battlesWon++;
      if (kind === 'elite') st.elitesSlain++;
      if (kind === 'boss') st.bossesSlain++;
      const heal = E.Relics.mod(run, 'battleHeal');
      if (heal > 0) R.heal(run, heal);
      const node = run.map.nodes[run.current];
      const enc = encById(node.encounterId);
      const reward = E.Reward.makeNodeReward(run, node, enc);
      R.discoverReward(run, reward);
      run.reward = reward;
      run.combat = null;
      run.phase = 'reward';
      return { outcome: 'win', reward };
    }
    run.hp = 0;
    run.combat = null;
    R.finish(run, 'defeat');
    return { outcome: 'lose', result: run.result };
  };

  // ---------------- 奖励领取 ----------------
  R.chooseRewardCard = function (run, idx) {
    const rw = run.reward;
    if (run.phase !== 'reward' || !rw || rw.cardDone) return { ok: false, reason: '当前无法选择卡牌' };
    const choice = rw.cards[idx];
    if (!choice) return { ok: false, reason: '没有这张牌' };
    const inst = R.addCard(run, choice.id, { up: choice.up });
    rw.cardDone = true; rw.cardIndex = idx; rw.skipped = false;
    return { ok: true, inst };
  };
  R.skipRewardCard = function (run) {
    const rw = run.reward;
    if (run.phase !== 'reward' || !rw || rw.cardDone) return { ok: false };
    rw.cardDone = true; rw.cardIndex = -1; rw.skipped = true;
    return { ok: true };
  };
  R.chooseBossRelic = function (run, idx) {
    const rw = run.reward;
    if (run.phase !== 'reward' || !rw || !rw.relicChoices || rw.relicDone) return { ok: false, reason: '当前无法选择遗物' };
    const rid = rw.relicChoices[idx];
    if (!rid) return { ok: false, reason: '没有这件遗物' };
    R.addRelic(run, rid);
    rw.relicDone = true; rw.relicPicked = rid;
    return { ok: true, relic: E.RelicDB[rid] };
  };
  R.leaveReward = function (run) {
    const rw = run.reward;
    if (run.phase !== 'reward' || !rw) return { ok: false, reason: '现在无法离开' };
    if (!E.Reward.isComplete(rw)) return { ok: false, reason: rw.relicChoices && !rw.relicDone ? '请先选择一件首领遗物' : '请先选择一张牌或跳过' };
    const wasBoss = rw.kind === 'boss';
    run.reward = null;
    if (wasBoss) {
      if (run.act >= 2) {
        R.finish(run, 'victory');
        return { ok: true, victory: true, advanced: false };
      }
      run.act++;
      run.current = null;
      run.map = E.Map.generate(run);
      run.phase = 'map';
      return { ok: true, victory: false, advanced: true };
    }
    run.phase = 'map';
    return { ok: true, victory: false, advanced: false };
  };

  // ---------------- 营火 ----------------
  R.restHeal = function (run) {
    if (run.phase !== 'rest') return { ok: false };
    const rate = run.ascension >= 6 ? 0.24 : 0.30;
    const amount = Math.max(1, Math.floor(run.maxHp * rate));
    const healed = R.heal(run, amount);
    R.triggerRelicHooks(run, 'onRest');
    run.rest = null;
    run.phase = 'map';
    return { ok: true, healed, attempted: amount };
  };
  R.restUpgrade = function (run, uid) {
    if (run.phase !== 'rest') return { ok: false };
    const inst = run.deck.find((i) => i.uid === uid);
    if (!inst) return { ok: false, reason: '牌组中没有这张牌' };
    if (inst.up || !E.Cards.isUpgradeable(inst.id)) return { ok: false, reason: '这张牌无法升级' };
    inst.up = true;
    R.triggerRelicHooks(run, 'onRest');
    run.rest = null;
    run.phase = 'map';
    return { ok: true, inst, name: E.Cards.fromInst(inst).name };
  };
  R.restRemove = function (run, uid) {
    if (run.phase !== 'rest') return { ok: false };
    if (run.deck.length <= 1) return { ok: false, reason: '牌组不能再被移除了' };
    const inst = run.deck.find((i) => i.uid === uid);
    if (!inst) return { ok: false, reason: '牌组中没有这张牌' };
    const removed = R.removeCardByUid(run, uid);
    R.loseMaxHp(run, 4);
    R.triggerRelicHooks(run, 'onRest');
    run.rest = null;
    run.phase = 'map';
    return { ok: true, removed, name: E.Cards.fromInst(inst).name };
  };
  R.triggerRelicHooks = function (run, hook, ...args) {
    for (const rid of run.relics) {
      const d = E.RelicDB[rid];
      if (d && typeof d[hook] === 'function') d[hook](run, ...args);
    }
  };

  // ---------------- 事件 ----------------
  R.canEventOption = function (run, idx) {
    if (run.phase !== 'event' || !run.event || run.event.resolved) return false;
    const ev = E.EventDB[run.event.id];
    const opt = ev && ev.options[idx];
    if (!opt) return false;
    return !opt.require || !!opt.require(run);
  };
  R.chooseEventOption = function (run, idx) {
    if (!R.canEventOption(run, idx)) return { ok: false, reason: '这个选项现在无法选择' };
    const ev = E.EventDB[run.event.id];
    const opt = ev.options[idx];
    const text = opt.apply(run, run.rng);
    run.event.resolved = true;
    run.event.choice = idx;
    run.event.result = text || '';
    return { ok: true, result: run.event.result };
  };
  R.leaveEvent = function (run) {
    if (run.phase !== 'event' || !run.event || !run.event.resolved) return false;
    run.event = null;
    run.phase = 'map';
    return true;
  };

  // ---------------- 商店 ----------------
  R.buyShopCard = function (run, idx) {
    if (run.phase !== 'shop' || !run.shop) return { ok: false, reason: '现在不在商店' };
    const item = run.shop.cards[idx];
    if (!item || item.sold) return { ok: false, reason: '这件商品已经售出' };
    if (run.gold < item.price) return { ok: false, reason: '金币不足' };
    R.spendGold(run, item.price);
    item.sold = true;
    const inst = R.addCard(run, item.id, { up: item.up });
    return { ok: true, inst };
  };
  R.buyShopRelic = function (run, idx) {
    if (run.phase !== 'shop' || !run.shop) return { ok: false, reason: '现在不在商店' };
    const item = run.shop.relics[idx];
    if (!item || item.sold) return { ok: false, reason: '这件遗物已经售出' };
    if (run.gold < item.price) return { ok: false, reason: '金币不足' };
    R.spendGold(run, item.price);
    item.sold = true;
    R.addRelic(run, item.id);
    return { ok: true, relic: E.RelicDB[item.id] };
  };
  R.buyShopPotion = function (run, idx) {
    if (run.phase !== 'shop' || !run.shop) return { ok: false, reason: '现在不在商店' };
    const item = run.shop.potions[idx];
    if (!item || item.sold) return { ok: false, reason: '这瓶药剂已经售出' };
    if (run.gold < item.price) return { ok: false, reason: '金币不足' };
    if (R.potionSlotsFree(run) <= 0) return { ok: false, reason: '药剂栏已满' };
    R.spendGold(run, item.price);
    item.sold = true;
    R.addPotion(run, item.id);
    return { ok: true, potion: E.PotionDB[item.id] };
  };
  R.shopRemove = function (run, uid) {
    if (run.phase !== 'shop' || !run.shop) return { ok: false, reason: '现在不在商店' };
    if (run.deck.length <= 1) return { ok: false, reason: '牌组不能再被移除了' };
    if (run.shop.removeUsed) return { ok: false, reason: '本店已经提供过一次移除服务' };
    if (run.gold < run.shop.removePrice) return { ok: false, reason: '金币不足' };
    const inst = run.deck.find((i) => i.uid === uid);
    if (!inst) return { ok: false, reason: '牌组中没有这张牌' };
    R.spendGold(run, run.shop.removePrice);
    const removed = R.removeCardByUid(run, uid);
    run.shop.removeUsed = true;
    run.removeCost = (run.removeCost || 60) + 25;
    return { ok: true, removed, name: E.Cards.fromInst(inst).name };
  };
  R.leaveShop = function (run) {
    if (run.phase !== 'shop') return false;
    run.shop = null;
    run.phase = 'map';
    return true;
  };

  // ---------------- 结束远征 ----------------
  R.finish = function (run, outcome) {
    if (run.result) return run.result;
    const stats = U.clone(run.stats);
    const score = Math.max(0,
      run.floor * 8 + stats.battlesWon * 6 + stats.elitesSlain * 22 + stats.bossesSlain * 60 +
      Math.min(150, Math.floor(stats.damageDealt / 25)) +
      Math.min(80, Math.floor(stats.goldEarned / 10)) +
      (outcome === 'victory' ? 300 : 0)
    );
    let embers = Math.floor(score / 12) + (outcome === 'victory' ? 40 : 0);
    if (outcome === 'abandoned') embers = Math.floor(embers / 2);
    run.finishedAt = Date.now();
    run.result = {
      outcome, act: run.act, floor: run.floor, stats, score, embersEarned: embers,
      characterId: run.characterId, ascension: run.ascension,
      lastedMs: run.playMs || (run.finishedAt - run.startedAt),
      timestamp: run.finishedAt
    };
    run.phase = 'ended';
    return run.result;
  };
  R.abandon = function (run) {
    if (run.result) return run.result;
    return R.finish(run, 'abandoned');
  };
})();
