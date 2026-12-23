/* 奖励与商店生成 */
(function () {
  'use strict';
  const E = globalThis.Ember;
  const U = E.U;
  const R = (E.Reward = {});

  const RARITY_WEIGHTS = {
    normal: { common: 62, uncommon: 30, rare: 8 },
    easy:   { common: 66, uncommon: 27, rare: 7 },
    elite:  { common: 44, uncommon: 38, rare: 18 },
    boss:   { common: 22, uncommon: 42, rare: 36 }
  };
  R.RARITY_WEIGHTS = RARITY_WEIGHTS;

  function weightedRarity(rng, weights, availableRarities) {
    const keys = Object.keys(weights).filter((k) => weights[k] > 0 && (!availableRarities || availableRarities.includes(k)));
    if (!keys.length) return null;
    let total = 0; for (const k of keys) total += weights[k];
    let roll = U.rng.next(rng) * total;
    for (const k of keys) { roll -= weights[k]; if (roll < 0) return k; }
    return keys[keys.length - 1];
  }

  R.rollCardChoices = function (run, rng, opts) {
    opts = opts || {};
    const count = opts.count || 3;
    const weights = opts.weights || RARITY_WEIGHTS.normal;
    const upgradedChance = opts.upgradedChance || 0;
    const allowNeutral = opts.allowNeutral !== false;
    const chosen = [];
    const usedBase = new Set();
    for (let i = 0; i < count; i++) {
      // 先选稀有度；若该稀有度已无可用牌，轮换到其他稀有度
      let rarity = weightedRarity(rng, weights, Object.keys(weights));
      let candidates = E.Cards.allBases().filter((d) =>
        d.cls !== 'neutral' && d.cls !== 'status' && d.cls !== 'curse' &&
        d.rarity === rarity && d.cls === run.characterId && !usedBase.has(d.id)
      );
      if (allowNeutral) {
        const neutrals = E.Cards.allBases().filter((d) => d.cls === 'neutral' && d.rarity === rarity && !usedBase.has(d.id));
        candidates = candidates.concat(neutrals);
      }
      if (!candidates.length) {
        candidates = E.Cards.allBases().filter((d) =>
          ['common', 'uncommon', 'rare'].includes(d.rarity) && !usedBase.has(d.id) &&
          (d.cls === run.characterId || (allowNeutral && d.cls === 'neutral')));
      }
      if (!candidates.length) break;
      const weightsArr = candidates.map((d) => (d.cls === 'neutral' ? 0.45 : 1));
      const def = U.rng.weighted(rng, candidates, weightsArr);
      usedBase.add(def.id);
      chosen.push({ id: def.id, up: U.rng.chance(rng, upgradedChance) });
    }
    return chosen;
  };

  R.randomRelic = function (run, rng, weights) {
    const candidates = E.Relics.unowned(run, Object.keys(weights));
    if (!candidates.length) return null;
    const def = U.rng.weighted(rng, candidates, candidates.map((r) => weights[r.rarity] || 0));
    return def || null;
  };
  R.randomPotionDef = function (rng) {
    return U.rng.pick(rng, E.Potions.pool());
  };
  R.randomRarity = weightedRarity;

  R.price = function (run, base) {
    const discount = E.Relics.mod(run, 'shopDiscount');
    const asc = run.ascension >= 9 ? 1.2 : 1;
    return Math.max(1, Math.round(base * (1 - discount) * asc));
  };

  R.isComplete = function (reward) {
    if (!reward) return true;
    return !!reward.cardDone && !!reward.relicDone;
  };

  R.makeNodeReward = function (run, node, enc) {
    const rng = run.rng;
    const kind = node.type === 'treasure' ? 'treasure' : node.type === 'boss' ? 'boss' : node.type === 'elite' ? 'elite' : 'battle';
    let goldBase;
    if (kind === 'treasure') goldBase = U.rng.int(rng, 35, 55) + run.act * 6;
    else if (kind === 'boss') goldBase = U.rng.int(rng, 60, 85) + run.act * 12;
    else if (kind === 'elite') goldBase = U.rng.int(rng, 28, 38) + run.act * 6;
    else {
      goldBase = U.rng.int(rng, 12, 20) + run.act * 4;
      if (run.ascension >= 2) goldBase = Math.floor(goldBase * 0.8);
    }
    const battleGoldBonus = kind === 'treasure' ? 0 : E.Relics.mod(run, 'battleGold');
    const gold = goldBase + battleGoldBonus;
    const reward = {
      kind, nodeId: node.id, encounterId: enc ? enc.id : null,
      gold, relic: null, relicChoices: null, relicDone: true, potion: null,
      cards: [], cardDone: true, cardIndex: null, skipped: false,
      title: kind === 'treasure' ? '尘封的宝箱' : kind === 'boss' ? '首领陨落' : kind === 'elite' ? '精英狩猎' : '战斗胜利'
    };
    E.Run.gainGold(run, gold);

    if (kind === 'treasure' || kind === 'elite') {
      const weights = kind === 'treasure' ? { common: 48, uncommon: 35, rare: 17 } : { common: 58, uncommon: 33, rare: 9 };
      const relic = R.randomRelic(run, rng, weights);
      if (relic) { E.Run.addRelic(run, relic.id, { silent: true }); reward.relic = relic.id; }
    }
    if (kind === 'boss') {
      const owned = new Set(run.relics);
      let pool = E.Relics.pool(['boss']).filter((r) => !owned.has(r.id));
      // 首领遗物三选一；若池子不足则补入稀有遗物
      if (pool.length < 3) pool = pool.concat(E.Relics.unowned(run, ['rare']).slice(0, 3 - pool.length));
      pool = U.rng.shuffle(rng, pool).slice(0, 3);
      reward.relicChoices = pool.map((r) => r.id);
      reward.relicDone = false;
    }

    if (kind !== 'treasure') {
      const weights = kind === 'boss' ? RARITY_WEIGHTS.boss : kind === 'elite' ? RARITY_WEIGHTS.elite : RARITY_WEIGHTS.normal;
      const upgradeChance = kind === 'boss' ? 0.25 : kind === 'elite' ? 0.12 : 0;
      reward.cards = R.rollCardChoices(run, rng, { weights, upgradedChance: upgradeChance });
      reward.cardDone = reward.cards.length === 0;
    }

    // 药剂
    let potionChance = kind === 'boss' ? 1 : kind === 'elite' ? 0.6 : kind === 'treasure' ? 0.25 : 0.35;
    if (kind === 'boss' && run.ascension >= 2) potionChance = 1;
    if (U.rng.chance(rng, potionChance) && E.Run.potionSlotsFree(run) > 0) {
      const p = R.randomPotionDef(rng);
      E.Run.addPotion(run, p.id);
      reward.potion = p.id;
    }
    return reward;
  };

  R.makeShop = function (run) {
    const rng = run.rng;
    const cards = [];
    const usedCards = new Set();
    const rarities = ['common', 'common', 'uncommon', 'uncommon', 'rare'];
    for (const rarity of rarities) {
      const all = E.Cards.allBases().filter((d) =>
        (d.cls === run.characterId || d.cls === 'neutral') && d.rarity === rarity && !usedCards.has(d.id));
      if (!all.length) continue;
      const def = U.rng.weighted(rng, all, all.map((d) => (d.cls === 'neutral' ? 0.5 : 1)));
      usedCards.add(def.id);
      const base = rarity === 'common' ? U.rng.int(rng, 42, 56) : rarity === 'uncommon' ? U.rng.int(rng, 70, 92) : U.rng.int(rng, 108, 140);
      cards.push({ id: def.id, up: false, price: R.price(run, base + run.act * 3), sold: false });
    }
    const relics = [];
    const usedRelics = new Set();
    for (let i = 0; i < 3; i++) {
      const all = E.Relics.unowned(run, ['common', 'uncommon', 'rare']).filter((r) => !usedRelics.has(r.id));
      if (!all.length) break;
      const def = U.rng.weighted(rng, all, all.map((r) => r.rarity === 'common' ? 45 : r.rarity === 'uncommon' ? 36 : 19));
      usedRelics.add(def.id);
      const base = def.rarity === 'common' ? U.rng.int(rng, 120, 145) : def.rarity === 'uncommon' ? U.rng.int(rng, 170, 205) : U.rng.int(rng, 235, 285);
      relics.push({ id: def.id, price: R.price(run, base + run.act * 8), sold: false });
    }
    const potions = [];
    const usedPotions = new Set();
    for (let i = 0; i < 3; i++) {
      const all = E.Potions.pool().filter((p) => !usedPotions.has(p.id));
      if (!all.length) break;
      const def = U.rng.pick(rng, all);
      usedPotions.add(def.id);
      potions.push({ id: def.id, price: R.price(run, def.price + U.rng.int(rng, -4, 8)), sold: false });
    }
    const removeBase = run.removeCost || 60;
    return {
      cards, relics, potions, removeUsed: false,
      removePrice: R.price(run, removeBase)
    };
  };
})();
