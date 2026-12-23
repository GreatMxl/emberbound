/* 回合制卡牌战斗引擎（纯数据，可在 Node 中独立测试） */
(function () {
  'use strict';
  const E = globalThis.Ember;
  const U = E.U;
  const C = (E.Combat = {});
  const MAX_HAND = 10;

  function blankStatuses() {
    const st = {};
    for (const k of E.STATUS_KEYS) st[k] = 0;
    return st;
  }
  function blankTurnStats() {
    return { cardsPlayed: 0, attacksPlayed: 0, skillsPlayed: 0, powersPlayed: 0, burnApplied: 0, poisonApplied: 0 };
  }
  function blankStats() {
    return { turns: 0, cardsPlayed: 0, damageDealt: 0, damageTaken: 0, burnApplied: 0, poisonApplied: 0, maxHit: 0, enemiesSlain: 0 };
  }
  C.blankStatuses = blankStatuses;

  C.newUid = function (c) {
    c.uidCounter = (c.uidCounter || 1000000) + 1;
    return c.uidCounter;
  };
  C.makeInst = function (c, id, up) {
    return { uid: C.newUid(c), id, up: !!up };
  };
  C.getDef = (inst) => E.Cards.get(inst.id, inst.up);
  C.enemyDef = (e) => E.EnemyDB[e.id];
  C.aliveEnemies = (c) => c.enemies.filter((e) => !e.dead && e.hp > 0);
  C.findEnemy = (c, uid) => c.enemies.find((e) => e.uid === uid && !e.dead && e.hp > 0);
  C.randomEnemy = (c) => {
    const es = C.aliveEnemies(c);
    return es.length ? U.rng.pick(c.rng, es) : null;
  };
  C.unitName = (u) => (u && u.uid === 'player' ? '你' : (u ? u.name : '—'));
  C.powerTotal = function (c, id) {
    let n = 0;
    for (const p of c.powers || []) if (p.id === id) n += p.n || 1;
    return n;
  };
  C.powerEntries = (c, id) => (c.powers || []).filter((p) => p.id === id);

  C.log = function (c, text, opts) {
    c.logSeq = (c.logSeq || 0) + 1;
    const entry = Object.assign({ seq: c.logSeq, text, kind: 'info', turn: c.turn || 0 }, opts || {});
    (c.log || (c.log = [])).push(entry);
    if (c.log.length > 120) c.log.splice(0, c.log.length - 120);
    return entry;
  };

  C.checkOutcome = function (c) {
    if (!c.player || c.player.hp <= 0) { c.phase = 'lose'; return true; }
    if (C.aliveEnemies(c).length === 0) { c.phase = 'win'; return true; }
    return false;
  };

  C.triggerRelics = function (c, hook, ...args) {
    for (const rid of c.relics || []) {
      const d = E.RelicDB[rid];
      if (d && typeof d[hook] === 'function') d[hook](c, ...args);
    }
  };

  C.calcAttack = function (c, attacker, target, base) {
    let d = base;
    if (attacker.uid !== 'player') d = Math.floor(d * (c.enemyDmgMult || 1));
    d += (attacker.st.strength || 0);
    if ((attacker.st.weak || 0) > 0) d = Math.floor(d * 0.75);
    if (target && (target.st.vulnerable || 0) > 0) d = Math.floor(d * 1.5);
    return Math.max(0, d);
  };

  C.dealDamage = function (c, target, amount, opts) {
    opts = opts || {};
    if (!target || target.dead || target.hp <= 0 || amount <= 0) return { hpLoss: 0, absorbed: 0, killed: false };
    const absorbed = Math.min(target.block || 0, amount);
    target.block = (target.block || 0) - absorbed;
    const left = amount - absorbed;
    const hpLoss = Math.min(target.hp, left);
    target.hp -= hpLoss;
    if (target.uid === 'player') {
      c.stats.damageTaken += hpLoss;
    } else if (opts.sourceUnit === c.player) {
      c.stats.damageDealt += hpLoss;
      if (hpLoss > c.stats.maxHit) c.stats.maxHit = hpLoss;
    }
    if (target.uid !== 'player' && target.hp <= 0) C.handleEnemyDeath(c, target);
    return { hpLoss, absorbed, killed: target.hp <= 0 };
  };

  C.loseHp = function (c, unit, amount, opts) {
    opts = opts || {};
    if (!unit || unit.dead || unit.hp <= 0 || amount <= 0) return 0;
    const actual = Math.min(unit.hp, Math.floor(amount));
    if (actual <= 0) return 0;
    unit.hp -= actual;
    if (unit.uid === 'player') {
      c.stats.damageTaken += actual;
    } else if (opts.creditPlayer !== false) {
      c.stats.damageDealt += actual;
      if (actual > c.stats.maxHit) c.stats.maxHit = actual;
    }
    const who = C.unitName(unit);
    let text;
    if (opts.kind === 'burn') text = who + ' 受到 ' + actual + ' 点灼烧伤害';
    else if (opts.kind === 'poison') text = who + ' 受到 ' + actual + ' 点蚀毒伤害';
    else if (opts.kind === 'curse') text = who + ' 受到 ' + actual + ' 点诅咒伤害';
    else if (opts.source === 'self' || opts.source === 'relic' || opts.source === 'potion') text = who + (unit.uid === 'player' ? ' 失去了 ' : ' 失去了 ') + actual + ' 点生命';
    else text = who + ' 失去了 ' + actual + ' 点生命';
    C.log(c, text, { kind: opts.kind === 'burn' ? 'burn' : opts.kind === 'poison' ? 'poison' : 'hpLoss', unitId: unit.uid, amount: actual });
    if (unit.uid !== 'player' && unit.hp <= 0) C.handleEnemyDeath(c, unit);
    C.checkOutcome(c);
    return actual;
  };

  C.gainBlock = function (c, unit, base, opts) {
    opts = opts || {};
    if (!unit || unit.dead || unit.hp <= 0 || base <= 0) return 0;
    let amt = base;
    if (!opts.fixed) {
      amt += unit.st.dexterity || 0;
      if ((unit.st.frail || 0) > 0) amt = Math.floor(amt * 0.75);
    }
    amt = Math.max(0, Math.floor(amt));
    unit.block = (unit.block || 0) + amt;
    if (!opts.silent) C.log(c, C.unitName(unit) + ' 获得 ' + amt + ' 点格挡', { kind: 'block', unitId: unit.uid, amount: amt });
    return amt;
  };

  C.heal = function (c, unit, amount) {
    if (!unit || unit.dead || unit.hp <= 0 || amount <= 0) return 0;
    const actual = Math.min(amount, unit.maxHp - unit.hp);
    if (actual <= 0) return 0;
    unit.hp += actual;
    C.log(c, C.unitName(unit) + ' 回复了 ' + actual + ' 点生命', { kind: 'heal', unitId: unit.uid, amount: actual });
    return actual;
  };

  C.applyStatus = function (c, target, key, amount, opts) {
    opts = opts || {};
    if (!target || target.dead || target.hp <= 0 || !amount) return 0;
    const sd = E.StatusDB[key];
    if (!sd) return 0;
    target.st[key] = (target.st[key] || 0) + amount;
    if (target.st[key] < 0) target.st[key] = 0;
    C.log(c, C.unitName(target) + ' 获得 ' + amount + ' 层' + sd.name, { kind: 'status', unitId: target.uid, amount, status: key });
    return amount;
  };

  C.removeStatus = function (c, target, key, amount) {
    if (!target || target.dead || amount <= 0) return 0;
    const cur = target.st[key] || 0;
    const removed = Math.min(cur, amount);
    if (removed <= 0) return 0;
    target.st[key] = cur - removed;
    const sd = E.StatusDB[key];
    C.log(c, C.unitName(target) + ' 失去了 ' + removed + ' 层' + (sd ? sd.name : key), { kind: 'status', unitId: target.uid, amount: -removed, status: key });
    return removed;
  };

  C.applyBurn = function (c, target, amount) {
    if (!target || target.dead || target.hp <= 0 || amount <= 0) return 0;
    const add = amount + C.powerTotal(c, 'searing_soul');
    C.applyStatus(c, target, 'burn', add);
    c.turnStats.burnApplied += add;
    c.stats.burnApplied += add;
    return add;
  };
  C.applyPoison = function (c, target, amount) {
    if (!target || target.dead || target.hp <= 0 || amount <= 0) return 0;
    const add = amount + C.powerTotal(c, 'toxin_master') + (c.poisonBonus || 0);
    C.applyStatus(c, target, 'poison', add);
    c.turnStats.poisonApplied += add;
    c.stats.poisonApplied += add;
    return add;
  };
  C.triggerBurn = function (c, target) {
    if (!target || target.dead) return 0;
    const n = target.st.burn || 0;
    if (n <= 0) return 0;
    return C.loseHp(c, target, n, { kind: 'burn', sourceUnit: c.player, creditPlayer: true });
  };
  C.triggerPoison = function (c, target) {
    if (!target || target.dead) return 0;
    const n = target.st.poison || 0;
    if (n <= 0) return 0;
    return C.loseHp(c, target, n, { kind: 'poison', sourceUnit: c.player, creditPlayer: true });
  };

  C.attack = function (c, attacker, target, base, opts) {
    opts = opts || {};
    if (!attacker || !target || attacker.dead || target.dead || attacker.hp <= 0 || target.hp <= 0) return 0;
    if (c.phase === 'lose' || c.phase === 'win') return 0;
    const hits = Math.max(1, opts.hits || 1);
    let total = 0;
    for (let h = 0; h < hits; h++) {
      if (attacker.dead || target.dead || attacker.hp <= 0 || target.hp <= 0) break;
      const dmg = C.calcAttack(c, attacker, target, base);
      const res = C.dealDamage(c, target, dmg, { sourceUnit: attacker });
      total += res.hpLoss;
      if (res.hpLoss > 0 || res.absorbed > 0) {
        let txt;
        if (res.hpLoss > 0 && res.absorbed > 0) txt = C.unitName(attacker) + ' 对 ' + C.unitName(target) + ' 造成 ' + dmg + ' 点伤害（格挡抵消 ' + res.absorbed + '）';
        else if (res.hpLoss > 0) txt = C.unitName(attacker) + ' 对 ' + C.unitName(target) + ' 造成 ' + dmg + ' 点伤害';
        else txt = C.unitName(target) + ' 的格挡抵消了 ' + res.absorbed + ' 点伤害';
        C.log(c, txt, { kind: 'attack', unitId: target.uid, amount: res.hpLoss, absorbed: res.absorbed, blocked: res.absorbed, attacker: attacker.uid });
      }
      // 荆棘：只有实际受到攻击伤害才会触发
      if (res.hpLoss > 0 && target.hp > 0 && !target.dead && (target.st.thorns || 0) > 0 && attacker.hp > 0 && !attacker.dead) {
        const th = target.st.thorns;
        const tr = C.dealDamage(c, attacker, th, { sourceUnit: target });
        if (tr.hpLoss > 0 || tr.absorbed > 0) {
          C.log(c, C.unitName(target) + ' 的荆棘对 ' + C.unitName(attacker) + ' 造成 ' + th + ' 点伤害', { kind: 'thorns', unitId: attacker.uid, amount: tr.hpLoss, absorbed: tr.absorbed });
        }
      }
      if (C.checkOutcome(c)) break;
      if (target.dead) break;
    }
    return total;
  };

  // ---------------- 抽牌 / 牌堆 ----------------
  C.draw = function (c, n) {
    if (!n || n <= 0) return 0;
    let drew = 0;
    for (let i = 0; i < n; i++) {
      if (c.hand.length >= MAX_HAND) break;
      if (c.draw.length === 0) {
        if (c.discard.length === 0) break;
        c.draw = U.rng.shuffle(c.rng, c.discard);
        c.discard = [];
        C.log(c, '[洗牌] 弃牌堆重新洗入抽牌堆。', { kind: 'system' });
      }
      const inst = c.draw.pop();
      c.hand.push(inst);
      drew++;
    }
    return drew;
  };

  C.discardRandom = function (c, n) {
    let count = 0;
    for (let i = 0; i < n && c.hand.length > 0; i++) {
      const idx = U.rng.int(c.rng, 0, c.hand.length - 1);
      const inst = c.hand.splice(idx, 1)[0];
      c.discard.push(inst);
      count++;
    }
    if (count > 0) C.log(c, '你随机弃置了 ' + count + ' 张牌', { kind: 'system' });
    return count;
  };

  C.addCardToHand = function (c, id, opts) {
    opts = opts || {};
    const count = opts.count || 1;
    const made = [];
    for (let i = 0; i < count; i++) {
      const inst = C.makeInst(c, id, !!opts.up);
      if (c.hand.length < MAX_HAND) c.hand.push(inst);
      else c.discard.push(inst);
      made.push(inst);
    }
    const nm = E.Cards.get(id, opts.up).name;
    C.log(c, '将 ' + count + ' 张「' + nm + '」加入了手牌', { kind: 'system', cardId: id });
    return made;
  };
  C.addCardToDraw = function (c, id, opts) {
    opts = opts || {};
    const count = opts.count || 1;
    for (let i = 0; i < count; i++) {
      const inst = C.makeInst(c, id, !!opts.up);
      const pos = U.rng.int(c.rng, 0, c.draw.length);
      c.draw.splice(pos, 0, inst);
    }
    const nm = E.Cards.get(id, opts.up).name;
    C.log(c, '将 ' + count + ' 张「' + nm + '」洗入了抽牌堆', { kind: 'system', cardId: id });
  };
  C.addCardToDiscard = function (c, id, opts) {
    opts = opts || {};
    const count = opts.count || 1;
    for (let i = 0; i < count; i++) c.discard.push(C.makeInst(c, id, !!opts.up));
    const nm = E.Cards.get(id, opts.up).name;
    C.log(c, '将 ' + count + ' 张「' + nm + '」加入了弃牌堆', { kind: 'system', cardId: id });
  };
  C.gainEnergy = function (c, n) {
    if (!n) return;
    c.player.energy += n;
    C.log(c, '你获得了 ' + n + ' 点能量', { kind: 'energy', unitId: 'player', amount: n });
  };

  // ---------------- 敌人 ----------------
  C.nextMoveId = function (c, e) {
    const def = C.enemyDef(e);
    const upcoming = (e.turnCount || 0) + 1;
    let id = null;
    if (typeof def.ai === 'function') id = def.ai(c, e, e.lastMove || null, upcoming);
    if (!id && def.pattern) id = def.pattern[(upcoming - 1) % def.pattern.length];
    if (!id) id = def.moves[0].id;
    if (!def.moves.some((m) => m.id === id)) id = def.moves[0].id;
    return id;
  };
  C.enemyMove = function (e) {
    const def = C.enemyDef(e);
    return def.moves.find((m) => m.id === e.moveId) || def.moves[0];
  };

  C.summonEnemy = function (c, id, opts) {
    opts = opts || {};
    const def = E.EnemyDB[id];
    if (!def) return null;
    const count = opts.count || 1;
    let last = null;
    for (let i = 0; i < count; i++) {
      let hp = U.rng.int(c.rng, def.hp[0], def.hp[1]);
      hp = Math.max(1, Math.round(hp * (c.enemyHpMult || 1)));
      const e = {
        uid: 'e' + (c.nextEnemyUid++), id, name: def.name, sigil: def.sigil, tier: def.tier, tone: def.tone,
        hp, maxHp: hp, block: 0, st: blankStatuses(), dead: false, turnCount: 0, lastMove: null, moveId: null
      };
      c.enemies.push(e);
      if (def.init) def.init(c, e);
      e.moveId = C.nextMoveId(c, e);
      C.log(c, e.name + ' 加入了战场', { kind: 'enemy', unitId: e.uid });
      last = e;
    }
    return last;
  };

  C.handleEnemyDeath = function (c, e) {
    if (!e || e.dead) return;
    e.dead = true;
    e.hp = 0;
    c.stats.enemiesSlain = (c.stats.enemiesSlain || 0) + 1;
    C.log(c, e.name + ' 倒下了', { kind: 'death', unitId: e.uid });
    const def = C.enemyDef(e);
    if (def && typeof def.onDeath === 'function') def.onDeath(c, e);
    for (const rid of c.relics || []) {
      const r = E.RelicDB[rid];
      if (r && typeof r.onEnemyKilled === 'function') r.onEnemyKilled(c, e);
    }
  };

  C.intentInfo = function (c, e) {
    if (!e || e.dead) return null;
    const def = C.enemyDef(e);
    const mv = C.enemyMove(e);
    if ((e.st.stun || 0) > 0) {
      return { move: mv, name: mv.name, chips: [{ kind: 'stun', label: '眩晕' }], title: '眩晕中', text: '它被冰封住了，下一次行动将被跳过。' };
    }
    const chips = [];
    if (mv.dmg) {
      const per = C.calcAttack(c, e, c.player, mv.dmg);
      const hits = mv.hits || 1;
      chips.push({ kind: 'attack', value: per, hits, label: per + (hits > 1 ? '×' + hits : '') });
    }
    if (mv.block) chips.push({ kind: 'block', value: mv.block, label: String(mv.block) });
    if (mv.heal) chips.push({ kind: 'heal', value: mv.heal, label: '+' + mv.heal });
    if (mv.buff) chips.push({ kind: 'buff', label: '强化' });
    if (mv.debuff) chips.push({ kind: 'debuff', label: '削弱' });
    if (mv.intent) chips.push({ kind: mv.intent === '治疗' ? 'heal' : mv.intent === '诅咒' ? 'debuff' : mv.intent === '强化' ? 'buff' : 'special', label: mv.intent });
    if (mv.exec && chips.length === 0) chips.push({ kind: 'special', label: '特殊' });
    return { move: mv, name: mv.name, chips, title: mv.name + '：' + mv.text, text: mv.text };
  };

  C.enemyAct = function (c, e) {
    if (!e || e.dead || c.phase === 'lose' || c.phase === 'win') return;
    const def = C.enemyDef(e);
    if ((e.st.barrier || 0) > 0) e.st.barrier--; else e.block = 0;

    if ((e.st.stun || 0) > 0) {
      e.st.stun--;
      C.log(c, e.name + ' 处于眩晕，无法行动', { kind: 'stun', unitId: e.uid });
    } else {
      const mv = C.enemyMove(e);
      if (mv.block) C.gainBlock(c, e, mv.block, { fixed: true });
      if (mv.heal) C.heal(c, e, mv.heal);
      if (mv.buff) for (const k of Object.keys(mv.buff)) C.applyStatus(c, e, k, mv.buff[k]);
      if (mv.dmg) {
        C.attack(c, e, c.player, mv.dmg, { hits: mv.hits || 1, isAttack: true });
        if (C.checkOutcome(c)) return;
      }
      if (mv.debuff && c.player.hp > 0) for (const k of Object.keys(mv.debuff)) C.applyStatus(c, c.player, k, mv.debuff[k]);
      if (typeof mv.exec === 'function') {
        mv.exec(c, e, mv);
        if (C.checkOutcome(c)) return;
      }
      e.lastMove = mv.id;
      e.turnCount = (e.turnCount || 0) + 1;
      e.moveId = C.nextMoveId(c, e);
    }
    if (e.dead) return;
    // 敌方回合结束时的状态结算
    if ((e.st.ritual || 0) > 0) C.applyStatus(c, e, 'strength', e.st.ritual);
    for (const key of ['burn', 'poison']) {
      const n = e.st[key] || 0;
      if (n > 0 && !e.dead) {
        C.loseHp(c, e, n, { kind: key, sourceUnit: c.player, creditPlayer: true });
        if (e.dead) return;
        e.st[key] = Math.max(0, e.st[key] - 1);
      }
    }
    for (const key of ['weak', 'vulnerable', 'frail']) if (e.st[key] > 0) e.st[key]--;
  };

  // ---------------- 牌手回合 ----------------
  C.startPlayerTurn = function (c, opts) {
    opts = opts || {};
    const first = !!opts.first;
    c.turn = first ? 1 : (c.turn || 1) + 1;
    c.phase = 'player';
    c.stats.turns = c.turn;
    c.turnStats = blankTurnStats();

    // 格挡：不化冰晶 / 壁垒
    if (C.powerTotal(c, 'unmelting_ice') <= 0) {
      if ((c.player.st.barrier || 0) > 0) c.player.st.barrier--;
      else c.player.block = 0;
    }
    c.player.energy = c.player.energyMax;
    if ((c.player.st.regen || 0) > 0) {
      C.heal(c, c.player, c.player.st.regen);
      c.player.st.regen--;
    }
    C.triggerRelics(c, 'onTurnStart');

    // 能力牌：回合开始效果
    const str = C.powerTotal(c, 'phoenix_eternal');
    if (str > 0) {
      C.applyStatus(c, c.player, 'strength', str, { player: true });
      for (const e of C.aliveEnemies(c)) C.applyBurn(c, e, 1);
    }
    const emb = C.powerTotal(c, 'frost_embrace');
    if (emb > 0) C.gainBlock(c, c.player, emb, { fixed: true });
    const dex = C.powerTotal(c, 'ice_heart');
    if (dex > 0) C.applyStatus(c, c.player, 'dexterity', dex, { player: true });
    const mia = C.powerTotal(c, 'miasma');
    if (mia > 0) for (const e of C.aliveEnemies(c)) C.applyPoison(c, e, mia);
    const faces = C.powerEntries(c, 'thousand_faces');
    if (faces.length > 0) {
      const tokenN = faces.reduce((n, p) => n + (p.n || 1), 0);
      C.addCardToHand(c, 'shadow_dagger', { count: tokenN });
      C.draw(c, faces.length);
    }
    const zero = C.powerTotal(c, 'absolute_zero');
    if (zero > 0) {
      for (const e of C.aliveEnemies(c)) C.applyStatus(c, e, 'weak', zero);
      C.applyStatus(c, c.player, 'thorns', 2 * zero, { player: true });
    }

    const drawN = Math.max(1, 5 + (c.drawBonus || 0) + (first ? (c.openingDrawBonus || 0) : 0));
    C.draw(c, drawN);
  };

  C.basePlayable = function (c, inst) {
    if (!inst) return { ok: false, reason: '没有这张牌' };
    const d = C.getDef(inst);
    if (!d) return { ok: false, reason: '未知卡牌' };
    if (c.phase !== 'player') return { ok: false, reason: '现在不是你的回合' };
    if (d.cost < 0 || d.type === 'curse' || d.type === 'status') return { ok: false, reason: '这张牌无法打出' };
    if (d.cost > c.player.energy) return { ok: false, reason: '能量不足' };
    if (d.target === 'enemy' && C.aliveEnemies(c).length === 0) return { ok: false, reason: '没有可选择的目标' };
    return { ok: true };
  };

  C.canPlay = function (c, inst, targetUid) {
    const base = C.basePlayable(c, inst);
    if (!base.ok) return base;
    const d = C.getDef(inst);
    if (d.target === 'enemy') {
      const target = targetUid ? C.findEnemy(c, targetUid) : null;
      if (!target) return { ok: false, reason: '需要选择一个敌人' };
      if (typeof d.req === 'function' && !d.req({ c, def: d, inst, target, C })) {
        const reason = typeof d.reqText === 'function' ? d.reqText({ c, def: d, inst, target, C }) : d.reqText;
        return { ok: false, reason: reason || '目标不满足条件' };
      }
    }
    return { ok: true };
  };

  C.playCard = function (c, handIndex, targetUid) {
    if (c.phase !== 'player') return { ok: false, reason: '现在不是你的回合' };
    const inst = c.hand[handIndex];
    if (!inst) return { ok: false, reason: '没有这张牌' };
    const def = C.getDef(inst);
    let target = null;
    if (def.target === 'enemy') {
      target = C.findEnemy(c, targetUid);
      if (!target) return { ok: false, reason: '需要选择一个敌人' };
    }
    const check = C.canPlay(c, inst, targetUid);
    if (!check.ok) return check;

    c.player.energy -= def.cost;
    c.hand.splice(handIndex, 1);
    c.turnStats.cardsPlayed++;
    c.stats.cardsPlayed++;
    if (def.type === 'attack') c.turnStats.attacksPlayed++;
    else if (def.type === 'skill') c.turnStats.skillsPlayed++;
    else if (def.type === 'power') c.turnStats.powersPlayed++;
    C.log(c, '你打出了「' + def.name + '」' + (target ? ' → ' + target.name : ''), { kind: 'card', unitId: target ? target.uid : 'player', cardId: def.baseId || def.id });

    def.play({ c, inst, def, target, C });

    if (def.type === 'power') {
      c.powers.push({ id: inst.id, up: !!inst.up, n: def.pv || 1, uid: inst.uid });
    } else if (def.exhaust) {
      c.exhaust.push(inst);
    } else {
      c.discard.push(inst);
    }

    if (def.type === 'attack') {
      const ever = C.powerTotal(c, 'everflame');
      if (ever > 0) {
        const e = C.randomEnemy(c);
        if (e) C.applyBurn(c, e, ever);
      }
      const mirror = C.powerTotal(c, 'mirror_image');
      if (mirror > 0) C.gainBlock(c, c.player, mirror, { fixed: true });
      const touch = C.powerTotal(c, 'envenom_touch');
      if (touch > 0 && target && !target.dead && target.hp > 0) C.applyPoison(c, target, touch);
    }
    if (c.phase !== 'lose') C.triggerRelics(c, 'onCardPlayed', def, inst);
    C.checkOutcome(c);
    return { ok: true };
  };

  C.usePotion = function (c, run, slot, targetUid) {
    if (c.phase !== 'player') return { ok: false, reason: '只能在你的回合使用药剂' };
    const pid = run.potions && run.potions[slot];
    if (!pid) return { ok: false, reason: '药剂栏是空的' };
    const def = E.PotionDB[pid];
    if (!def) return { ok: false, reason: '未知药剂' };
    let target = null;
    if (def.target === 'enemy') {
      target = C.findEnemy(c, targetUid);
      if (!target) return { ok: false, reason: '需要选择一个敌人' };
    }
    C.log(c, '你使用了「' + def.name + '」', { kind: 'potion', unitId: target ? target.uid : 'player' });
    run.potions[slot] = null;
    def.use(c, target);
    C.checkOutcome(c);
    return { ok: true };
  };

  C.endTurn = function (c) {
    if (c.phase !== 'player') return;
    c.phase = 'enemy';
    C.triggerRelics(c, 'onTurnEnd');
    if (C.checkOutcome(c)) return;

    // 手牌中的回合结束效果
    for (const inst of c.hand.slice()) {
      if (inst.id === 'curse_scorch') {
        C.loseHp(c, c.player, 1, { kind: 'curse' });
        if (C.checkOutcome(c)) return;
      } else if (inst.id === 'status_burn') {
        C.loseHp(c, c.player, 2, { kind: 'burn' });
        if (C.checkOutcome(c)) return;
      } else if (inst.id === 'curse_heavy') {
        C.applyStatus(c, c.player, 'frail', 1);
      }
    }
    // 弃置未保留的手牌
    const keep = [];
    for (const inst of c.hand) {
      if (C.getDef(inst).retain) keep.push(inst);
      else c.discard.push(inst);
    }
    c.hand = keep;

    // 牌手回合结束的状态结算
    if ((c.player.st.ritual || 0) > 0) C.applyStatus(c, c.player, 'strength', c.player.st.ritual, { player: true });
    for (const key of ['burn', 'poison']) {
      const n = c.player.st[key] || 0;
      if (n > 0) {
        C.loseHp(c, c.player, n, { kind: key });
        if (C.checkOutcome(c)) return;
        c.player.st[key] = Math.max(0, c.player.st[key] - 1);
      }
    }
    for (const key of ['weak', 'vulnerable', 'frail']) if (c.player.st[key] > 0) c.player.st[key]--;

    for (const e of c.enemies.slice()) {
      if (c.phase === 'lose' || c.phase === 'win') break;
      if (e.dead) continue;
      C.enemyAct(c, e);
    }
    if (C.checkOutcome(c)) return;
    C.startPlayerTurn(c, { first: false });
  };

  // ---------------- 战斗创建 ----------------
  C.create = function (run, enc, opts) {
    opts = opts || {};
    const char = E.CharacterDB[run.characterId];
    const asc = run.ascension || 0;
    const boss = enc.kind === 'boss';
    // 第一幕是入门幕：基础数值略微放软，后两幕回归全力；余烬等级在此之上继续叠加。
    const encAct = enc.act || (E.Encounters.find((x) => x.id === enc.id) || {}).act || 1;
    const actHpScale = encAct === 1 ? 0.88 : 1;
    const actDmgScale = encAct === 1 ? 0.86 : 1;
    const enemyHpMult = (1 + (asc >= 1 ? 0.10 : 0) + (boss && asc >= 5 ? 0.10 : 0) + (asc >= 10 ? 0.05 : 0)) * actHpScale;
    const enemyDmgMult = (1 + (asc >= 7 ? 0.08 : 0) + (asc >= 10 ? 0.05 : 0)) * actDmgScale;
    const c = {
      version: E.VERSION,
      rng: run.rng,
      turn: 0, phase: 'setup',
      characterId: run.characterId, characterName: char.name,
      encounterId: enc.id, kind: enc.kind, nodeId: opts.nodeId || null, ascension: asc,
      enemyHpMult, enemyDmgMult,
      relics: run.relics.slice(),
      poisonBonus: E.Relics.mod(run, 'poisonBonus'),
      drawBonus: E.Relics.mod(run, 'drawBonus'),
      openingDrawBonus: E.Relics.mod(run, 'openingDraw') + ((run.talents && run.talents.insight) || 0),
      player: {
        uid: 'player', name: char.name, hp: run.hp, maxHp: run.maxHp, block: 0,
        st: blankStatuses(), energy: 0, energyMax: 3 + E.Relics.mod(run, 'energyBonus')
      },
      enemies: [], nextEnemyUid: 0,
      hand: [], draw: [], discard: [], exhaust: [], powers: [],
      turnStats: blankTurnStats(), stats: blankStats(),
      log: [], logSeq: 0, uidCounter: 1000000,
      flags: {}
    };
    c.stats.turns = 0;

    for (const eid of enc.enemies) {
      const def = E.EnemyDB[eid];
      let hp = U.rng.int(c.rng, def.hp[0], def.hp[1]);
      hp = Math.max(1, Math.round(hp * enemyHpMult));
      const e = {
        uid: 'e' + (c.nextEnemyUid++), id: eid, name: def.name, sigil: def.sigil, tier: def.tier, tone: def.tone,
        hp, maxHp: hp, block: 0, st: blankStatuses(), dead: false, turnCount: 0, lastMove: null, moveId: null
      };
      c.enemies.push(e);
    }
    // 战斗牌堆
    const deck = run.deck.map((i) => ({ uid: i.uid, id: i.id, up: !!i.up }));
    const shuffled = U.rng.shuffle(c.rng, deck);
    const innates = [], rest = [];
    for (const inst of shuffled) (C.getDef(inst).innate ? innates : rest).push(inst);
    c.draw = rest.concat(U.rng.shuffle(c.rng, innates));

    // 敌方初始状态与意图
    for (const e of c.enemies) {
      const def = C.enemyDef(e);
      if (asc >= 3 && def.tier === 'elite') C.applyStatus(c, e, 'strength', 1);
      if (typeof def.init === 'function') def.init(c, e);
      e.moveId = C.nextMoveId(c, e);
    }
    C.log(c, '遭遇：' + c.enemies.map((e) => e.name).join('、'), { kind: 'system' });
    C.startPlayerTurn(c, { first: true });
    C.triggerRelics(c, 'onCombatStart');
    C.checkOutcome(c);
    return c;
  };

  // 给测试 / 界面用的摘要
  C.summary = function (c) {
    return {
      turn: c.turn, phase: c.phase,
      hp: c.player.hp, maxHp: c.player.maxHp, block: c.player.block, energy: c.player.energy,
      enemies: c.enemies.map((e) => ({ uid: e.uid, name: e.name, hp: e.hp, maxHp: e.maxHp, block: e.block, dead: e.dead })),
      hand: c.hand.map((i) => C.getDef(i).name),
      draw: c.draw.length, discard: c.discard.length, exhaust: c.exhaust.length, powers: c.powers.length
    };
  };
})();
