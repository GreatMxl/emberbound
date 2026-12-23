/* 简单但会看意图的试玩机器人：用于全流程冒烟与粗略平衡采样 */
(function () {
  'use strict';
  const path = require('path');
  const E = require('./load.js');
  const C = E.Combat;
  const U = E.U;

  const CARD_BONUS = {
    everflame: 1.5, searing_soul: 1.0, phoenix_eternal: 2.0, magma_cleave: 1.2, flame_burst: 0.8, cinder_meteor: 1.4,
    sacrifice_flame: 0, sacrificial_flame: 0.8, ember_siphon: 0.6, blood_rage: 0.5, renewal: 0.4,
    mirror_image: 1.2, frost_embrace: 1.2, ice_heart: 1.0, absolute_zero: 1.4, unmelting_ice: 1.8, eternal_coffin: 1.0,
    envenom_touch: 1.3, miasma: 1.2, thousand_faces: 1.8, toxin_master: 1.2, heart_rend: 1.0, blade_rain: 1.0,
    arms: 0, armistice: 0
  };
  const RARITY_SCORE = { basic: 0.2, starter: 0.5, common: 2.6, uncommon: 3.6, rare: 5.2, special: 0, curse: 0, status: 0 };

  function cardRewardScore(def) {
    let s = RARITY_SCORE[def.rarity] || 0;
    if (def.type === 'power') s += 0.6;
    if (def.cost === 0) s += 0.5;
    if (def.cost >= 3) s -= 0.4;
    if (def.cls === 'neutral') s -= 0.6;
    s += CARD_BONUS[def.id] || 0;
    if (def.type === 'attack' && def.dmg && def.hits) s += 0.3;
    if (def.block) s += 0.85;
    if (def.draw) s += 0.35;
    if (def.heal) s += 0.55;
    if (['blood_rage', 'burn_blood', 'sacrificial_flame'].includes(def.id)) s -= 1.4;
    if (['magma_cleave', 'glacier_collapse', 'death_lotus', 'cinder_meteor', 'frostfall', 'blade_rain', 'poison_mist', 'frost_bloom', 'ignite', 'blazing_aegis', 'winter_coming'].includes(def.id)) s += 0.6;
    if (def.thorns) s += 0.4;
    return s;
  }
  const RELIC_VALUE = { molten_heart: 9, sleepless_crown: 8, kings_token: 8, giant_heart: 7, greedy_goblet: 5, war_mask: 8 };

  function chooseRewardIndex(run) {
    const rw = run.reward;
    if (!rw || rw.cardDone) return -1;
    let best = -1, bestScore = -1;
    for (let i = 0; i < rw.cards.length; i++) {
      const c = rw.cards[i];
      const d = E.Cards.get(c.id, c.up);
      let s = cardRewardScore(d) + (c.up ? 0.5 : 0);
      // 牌组越大，选牌门槛越高
      if (run.deck.length > 22) s -= 1.2;
      if (s > bestScore) { bestScore = s; best = i; }
    }
    const threshold = run.deck.length < 16 ? 2.2 : 3.0;
    return bestScore >= threshold ? best : -1;
  }
  function chooseBossRelicIndex(run) {
    const rw = run.reward;
    if (!rw || !rw.relicChoices) return 0;
    let best = 0, bs = -1;
    rw.relicChoices.forEach((id, i) => {
      const s = RELIC_VALUE[id] || 4;
      if (s > bs) { bs = s; best = i; }
    });
    return best;
  }

  function incomingDamage(c) {
    let incoming = 0;
    for (const e of C.aliveEnemies(c)) {
      const info = C.intentInfo(c, e);
      if (!info) continue;
      for (const ch of info.chips) if (ch.kind === 'attack') incoming += ch.value * (ch.hits || 1);
    }
    return incoming;
  }

  function estimateCardValue(c, def, target) {
    const p = c.player;
    let v = 0;
    const incoming = incomingDamage(c);
    const needBlock = Math.max(0, incoming - p.block);
    const strength = p.st.strength || 0;
    const enemies = C.aliveEnemies(c);
    const aliveCount = enemies.length;

    // 伤害
    if (def.type === 'attack' && def.dmg) {
      const hits = def.hits || 1;
      if (def.target === 'enemy' && target) {
        let dmg = C.calcAttack(c, p, target, def.dmg) * hits;
        if (def.id === 'flame_burst' && target.st.burn > 0) dmg += target.st.burn;
        if (def.id === 'poison_burst' && target.st.poison > 0) dmg += target.st.poison;
        if (def.id === 'soul_ignition') dmg += target.st.burn * (def.times || 2);
        if (def.id === 'heart_rend' && target.st.poison > 0) dmg += C.calcAttack(c, p, target, def.dmg);
        if (def.id === 'death_lotus' && target.st.poison > 0) dmg += target.st.poison;
        if (def.id === 'exploit_flame' && target.st.burn > 0) dmg += C.calcAttack(c, p, target, def.bonus || 0);
        const effectiveHp = target.hp + (target.block || 0);
        v += dmg;
        if (dmg >= effectiveHp) v += 7 + target.hp * 0.3;
        else if (effectiveHp < 20) v += 1.5;
      } else {
        let total = 0, kills = 0;
        for (const e of enemies) {
          let dmg = C.calcAttack(c, p, e, def.dmg) * hits;
          if (def.id === 'death_lotus' && e.st.poison > 0) dmg += e.st.poison;
          total += dmg;
          if (dmg >= e.hp + (e.block || 0)) kills++;
        }
        v += total * 1.05 + kills * 6;
      }
    }
    // 格挡
    if (def.block) {
      let amt = def.block + (p.st.dexterity || 0);
      if (p.st.frail > 0) amt = Math.floor(amt * 0.75);
      if (needBlock > 0) v += Math.min(amt, needBlock) * 1.15 + Math.max(0, amt - needBlock) * 0.18;
      else v += amt * 0.12;
    }
    // 词条
    if (def.draw) v += def.draw * (c.hand.length < 8 ? 2.7 : 0.5);
    if (def.energy) v += def.energy * 4.6;
    if (def.heal) v += Math.min(def.heal, p.maxHp - p.hp) * (p.hp < p.maxHp * 0.45 ? 1.8 : 0.9);
    if (def.lose) {
      if (p.hp <= def.lose + 2) v -= 100;
      else v -= def.lose * (p.hp < p.maxHp * 0.35 ? 2.6 : 1.0);
    }
    if (def.burn) {
      const n = def.burn + C.powerTotal(c, 'searing_soul');
      if (def.target === 'enemy' && target) v += n * 1.9 + (target.st.burn > 0 ? 1 : 0);
      else v += n * 1.5 * Math.min(aliveCount, 3);
      if (def.id === 'fan_flames' && target) {
        v = target.st.burn > 0 ? target.st.burn * 1.7 : 2 * 1.6;
      }
    }
    if (def.poison) {
      const n = def.poison + C.powerTotal(c, 'toxin_master') + (c.poisonBonus || 0);
      if (def.target === 'enemy' && target) v += n * 2.0;
      else v += n * 1.5 * Math.min(aliveCount, 3);
      if (def.id === 'catalyze' && target) v = target.st.poison * 1.8;
    }
    if (def.weak) v += def.weak * (enemies.reduce((n, e) => n + (((C.intentInfo(c, e) || {}).chips || []).some((ch) => ch.kind === 'attack') ? 2.3 : 0.6), 0));
    if (def.vuln) v += def.vuln * 2.5 * (def.target === 'enemy' && target && target.hp > 40 ? 1 : 0.6);
    if (def.frail) v += 0.1 * def.frail;
    if (def.thorns) v += def.thorns * 1.8;
    if (def.strength) v += def.strength * 4.2;
    if (def.barrier) v += def.barrier * (p.block > 0 ? 2.2 : 0.4);
    if (def.energy === undefined && def.dmg === undefined && def.block === undefined && def.draw === undefined && def.burn === undefined && def.poison === undefined && !def.heal) {
      // 能力牌 / 其他效果
      v += 1.0;
    }
    if (def.type === 'power') {
      const early = c.turn <= 2 ? 4.5 : c.turn <= 4 ? 2.0 : -1.5;
      v += 9 + early + (CARD_BONUS[def.id] || 0) * 2.5 - def.cost * 1.2;
      if (def.id === 'everflame' && !c.hand.concat(c.draw, c.discard).some((i) => C.getDef(i).type === 'attack')) v -= 6;
    }
    if (def.exhaust && def.id === 'eternal_coffin') v += 8;
    if (def.id === 'ember_siphon') v += 4;
    v -= def.cost * 0.15;
    return v;
  }

  function chooseCard(c) {
    let best = null;
    const enemies = C.aliveEnemies(c);
    for (let i = 0; i < c.hand.length; i++) {
      const inst = c.hand[i];
      const base = C.basePlayable(c, inst);
      if (!base.ok) continue;
      const def = C.getDef(inst);
      if (def.target === 'enemy') {
        let used = false;
        for (const e of enemies) {
          const chk = C.canPlay(c, inst, e.uid);
          if (!chk.ok) continue;
          used = true;
          const v = estimateCardValue(c, def, e);
          if (!best || v > best.v) best = { idx: i, uid: e.uid, v, id: def.id };
        }
        if (!used) continue;
      } else {
        const chk = C.canPlay(c, inst);
        if (!chk.ok) continue;
        const v = estimateCardValue(c, def, null);
        if (!best || v > best.v) best = { idx: i, uid: null, v, id: def.id };
      }
    }
    return best;
  }

  function useUsefulPotion(c, run) {
    if (c.phase !== 'player') return false;
    const p = c.player;
    const incoming = incomingDamage(c);
    for (let i = 0; i < run.potions.length; i++) {
      const pid = run.potions[i]; if (!pid) continue;
      const def = E.PotionDB[pid];
      let use = false;
      if (pid === 'moon_dew' && p.hp < p.maxHp * 0.5) use = true;
      if (pid === 'amber_tonic' && incoming > p.hp + p.block && incoming - p.block >= 8) use = true;
      if ((pid === 'ether_tonic' || pid === 'haste_tonic') && run.combat.kind === 'boss' && c.turn === 1) use = true;
      if (pid === 'titan_blood' && run.combat.kind === 'boss' && c.turn === 1) use = true;
      if (use) {
        let target = null;
        if (def.target === 'enemy' && C.aliveEnemies(c).length) target = C.aliveEnemies(c).sort((a, b) => a.hp - b.hp)[0].uid;
        const r = C.usePotion(c, run, i, target);
        if (r.ok) return true;
      }
    }
    return false;
  }

  function playPlayerTurn(run) {
    let c = run.combat;
    let safety = 0;
    if (useUsefulPotion(c, run)) E.Run.afterCombat(run);
    while (run.phase === 'combat' && c.phase === 'player' && safety++ < 30) {
      const pick = chooseCard(c);
      if (!pick || pick.v <= 0.5) break;
      const r = C.playCard(c, pick.idx, pick.uid === null ? undefined : pick.uid);
      if (!r.ok) break;
      E.Run.afterCombat(run);
      c = run.combat;
      if (run.phase !== 'combat') return;
    }
    if (run.phase === 'combat' && c.phase === 'player') {
      C.endTurn(c);
      E.Run.afterCombat(run);
    }
  }

  function chooseNode(run) {
    const avail = E.Map.available(run);
    if (!avail.length) return null;
    const hpRatio = run.hp / run.maxHp;
    function score(node) {
      let s = 0;
      switch (node.type) {
        case 'treasure': s = 100; break;
        case 'boss': s = 100; break;
        case 'rest': s = hpRatio < 0.62 ? 9 : (run.deck.some((i) => E.Cards.isUpgradeable(i.id) && !i.up) ? 5 : 3); break;
        case 'elite': s = hpRatio > 0.72 ? 7 : (hpRatio > 0.55 ? 3 : 0.5); break;
        case 'shop': s = run.gold >= 120 ? 5 : 2; break;
        case 'event': s = 4; break;
        case 'battle': s = hpRatio > 0.5 ? 4 : 2; break;
      }
      return s; // 并列时按地图给出的节点顺序取第一个，保证模拟可复现
    }
    return avail.slice().sort((a, b) => score(run.map.nodes[b]) - score(run.map.nodes[a]))[0];
  }

  function restAction(run) {
    const hpRatio = run.hp / run.maxHp;
    if (hpRatio < 0.58) { E.Run.restHeal(run); return; }
    const ups = run.deck.filter((i) => !i.up && E.Cards.isUpgradeable(i.id));
    if (ups.length) {
      // 升级稀有 / 非基础牌优先
      ups.sort((a, b) => {
        const da = E.Cards.fromInst(a), db = E.Cards.fromInst(b);
        return (RARITY_SCORE[db.rarity] + (db.type === 'power' ? 1 : 0)) - (RARITY_SCORE[da.rarity] + (da.type === 'power' ? 1 : 0));
      });
      E.Run.restUpgrade(run, ups[0].uid);
      return;
    }
    E.Run.restHeal(run);
  }

  function shopAction(run) {
    let guard = 0;
    while (run.phase === 'shop' && guard++ < 12) {
      let bought = false;
      const shop = run.shop;
      // 先买高价值遗物
      for (let i = 0; i < shop.relics.length; i++) {
        const it = shop.relics[i];
        if (!it.sold && run.gold >= it.price && (RELIC_VALUE[it.id] === undefined || RELIC_VALUE[it.id] > 3)) {
          if (E.Run.buyShopRelic(run, i).ok) { bought = true; break; }
        }
      }
      if (bought) continue;
      // 买评分高的牌
      for (let i = 0; i < shop.cards.length; i++) {
        const it = shop.cards[i];
        const d = E.Cards.get(it.id, it.up);
        const s = cardRewardScore(d);
        if (!it.sold && run.gold >= it.price + 20 && s >= (run.deck.length < 18 ? 3.5 : 4.5)) {
          if (E.Run.buyShopCard(run, i).ok) { bought = true; break; }
        }
      }
      if (bought) continue;
      // 移除基础牌或诅咒
      if (!shop.removeUsed && run.gold >= shop.removePrice + 40) {
        const bad = run.deck.find((i) => ['curse', 'status'].includes(E.Cards.fromInst(i).cls)) ||
          run.deck.find((i) => E.Cards.fromInst(i).rarity === 'basic');
        if (bad && E.Run.shopRemove(run, bad.uid).ok) { bought = true; continue; }
      }
      break;
    }
    if (run.phase === 'shop') E.Run.leaveShop(run);
  }

  function eventAction(run) {
    const ev = E.EventDB[run.event.id];
    const hpRatio = run.hp / run.maxHp;
    let idx = -1;
    for (let i = 0; i < ev.options.length; i++) {
      const op = ev.options[i];
      if (!E.Run.canEventOption(run, i)) continue;
      if (op.require && hpRatio < 0.4) continue;
      const hint = op.hint || '';
      if (hpRatio < 0.42 && /失去\s*\d+\s*点生命|最大生命\s*-/.test(hint)) continue;
      idx = i; break;
    }
    if (idx < 0) idx = ev.options.length - 1;
    if (!E.Run.canEventOption(run, idx)) idx = ev.options.length - 1;
    E.Run.chooseEventOption(run, idx);
    E.Run.leaveEvent(run);
  }

  function chooseReward(run) {
    const rw = run.reward;
    if (!rw.cardDone) {
      const idx = chooseRewardIndex(run);
      if (idx >= 0) E.Run.chooseRewardCard(run, idx); else E.Run.skipRewardCard(run);
    }
    if (rw.relicChoices && !rw.relicDone) E.Run.chooseBossRelic(run, chooseBossRelicIndex(run));
    return E.Run.leaveReward(run);
  }

  function simulate(charId, seed, opts) {
    opts = opts || {};
    const profile = E.Meta.defaultProfile();
    if (opts.talents) Object.assign(profile.talents, opts.talents);
    let run = E.Run.create(profile, charId, opts.asc || 0, { seed });
    const log = { decisions: 0 };
    const trace = [];
    let lastCombat = null;
    let guard = 0;
    while (run.phase !== 'ended' && guard++ < 3000) {
      log.decisions++;
      try {
        if (run.phase === 'combat') {
          const c = run.combat;
          lastCombat = c;
          if (c.phase === 'player') playPlayerTurn(run);
          else if (c.phase === 'win' || c.phase === 'lose') E.Run.afterCombat(run);
          else throw new Error('unexpected combat phase ' + c.phase);
        } else if (run.phase === 'reward') {
          chooseReward(run);
        } else if (run.phase === 'map') {
          const id = chooseNode(run); if (!id) throw new Error('map has no available nodes');
          const hpBefore = run.hp;
          const res = E.Run.enterNode(run, id); if (!res.ok) throw new Error(res.reason || 'enterNode failed');
          trace.push(id + ':' + run.map.nodes[id].type + (run.map.nodes[id].encounterId ? '/' + run.map.nodes[id].encounterId : '') + '@hp' + hpBefore + '>' + run.hp);
        } else if (run.phase === 'shop') {
          shopAction(run);
        } else if (run.phase === 'rest') {
          restAction(run);
        } else if (run.phase === 'event') {
          eventAction(run);
        } else throw new Error('unknown run phase ' + run.phase);
      } catch (e) {
        return { ok: false, char: charId, seed, error: e.stack || String(e), run, log, trace, lastCombat };
      }
      // 让出控制权，避免长时间同步阻塞（对 CLI 单次运行无影响）
    }
    if (guard >= 3000) return { ok: false, char: charId, seed, error: 'simulation did not finish', run, log, trace, lastCombat };
    return { ok: true, char: charId, seed, run, log, trace, lastCombat };
  }

  module.exports = { simulate, playPlayerTurn, chooseCard, estimateCardValue, incomingDamage, cardRewardScore };
})();
