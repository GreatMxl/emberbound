/* 战斗场景渲染、手牌布局与飘字 / 受击反馈 */
(function () {
  'use strict';
  const E = globalThis.Ember;
  const U = E.U; const UI = E.UI; const C = E.Combat;
  const esc = U.escapeHtml;
  const CV = (E.CombatView = {});
  const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

  function intentChips(c, e) {
    const info = C.intentInfo(c, e);
    if (!info) return { html: '', title: '' };
    const html = info.chips.map((ch) => {
      const ic = UI.enemyIntentIcon(ch.kind);
      return '<span class="intent-chip chip-' + ch.kind + '">' + UI.ico(ic) + '<b>' + ch.label + '</b></span>';
    }).join('');
    return { html, title: info.title, name: info.name };
  }

  function enemyHtml(c, e, S) {
    const targeting = S.targeting && S.targeting.needsTarget;
    const info = intentChips(c, e);
    const pct = Math.max(0, Math.min(100, e.hp / e.maxHp * 100));
    const block = e.block > 0 ? '<span class="enemy-block has-tip" ' + UI.tip('格挡：抵挡下一次受到的伤害，在你的回合开始时清零（敌方在其行动前清零）。') + '>' + UI.ico('shield') + '<b>' + e.block + '</b></span>' : '';
    const targetAttrs = targeting ? ' data-action="enemy-target" data-uid="' + e.uid + '"' : '';
    return '<div class="enemy tier-' + e.tier + ' tone-' + (e.tone || 'ash') + (targeting ? ' is-targetable' : '') + '" data-unit="' + e.uid + '"' + targetAttrs + '>'
      + '<div class="enemy-intent has-tip" ' + UI.tip(info.title) + '><div class="intent-row">' + info.html + '</div><span class="intent-name">' + esc(info.name || '') + '</span></div>'
      + '<div class="enemy-body"><span class="enemy-aura"></span><span class="enemy-medallion"><span class="enemy-sigil">' + esc(e.sigil) + '</span></span>' + block
      + (targeting ? '<span class="enemy-crosshair">' + UI.ico('sword') + '</span>' : '') + '</div>'
      + '<div class="enemy-name">' + esc(e.name) + '</div>'
      + '<div class="hp-track enemy-hp"><span class="hp-fill" style="width:' + pct.toFixed(1) + '%"></span></div>'
      + '<div class="enemy-hpnum"><b>' + e.hp + '</b> / ' + e.maxHp + '</div>'
      + '<div class="enemy-status">' + UI.statusChips(e) + '</div>'
      + '</div>';
  }

  function powersHtml(c) {
    if (!c.powers || !c.powers.length) return '';
    const grouped = {};
    for (const p of c.powers) {
      const key = p.id + (p.up ? '+' : '');
      if (!grouped[key]) grouped[key] = { id: p.id, up: p.up, count: 0 };
      grouped[key].count++;
    }
    return '<div class="power-strip">' + Object.values(grouped).map((p) => {
      const d = E.Cards.get(p.id, p.up);
      return '<span class="power-chip has-tip" ' + UI.tip(E.Cards.text(d)) + '>' + esc(d.name) + (p.count > 1 ? ' ×' + p.count : '') + '</span>';
    }).join('') + '</div>';
  }

  CV.render = function (S) {
    const run = S.run; const c = run.combat; if (!c) return '';
    const ch = E.CharacterDB[run.characterId]; const act = E.Acts[run.act] || E.Acts[0];
    const node = run.current && run.map && run.map.nodes[run.current];
    const alive = C.aliveEnemies(c);
    const targeting = S.targeting;
    const enemiesHtml = alive.map((e) => enemyHtml(c, e, S)).join('');
    const enemyCount = alive.length;
    const player = c.player;
    const hpPct = Math.max(0, Math.min(100, player.hp / player.maxHp * 100));
    const incoming = alive.reduce((n, e) => {
      const info = C.intentInfo(c, e);
      if (!info) return n;
      for (const chip of info.chips) if (chip.kind === 'attack') n += chip.value * (chip.hits || 1);
      return n;
    }, 0);
    const busy = !!S.busy;
    const canAct = c.phase === 'player' && !busy;
    const handHtml = c.hand.length ? c.hand.map((inst, i) => {
      const base = C.basePlayable(c, inst);
      const selected = targeting && targeting.kind === 'card' && targeting.handIndex === i;
      return UI.card(inst, {
        action: 'hand-card', index: i, size: 'hand', playable: base.ok && canAct, selected,
        hotkey: base.ok && canAct ? String(i + 1) : '', extraClass: canAct ? '' : 'is-locked-hand'
      });
    }).join('') : '<div class="hand-empty">手牌已尽<br><small>结束回合，把时间交给敌人</small></div>';
    const logLines = c.log.slice(-8).map((l) => '<div class="log-line log-' + l.kind + '">' + (l.turn > 0 ? '<i>T' + l.turn + '</i>' : '') + '<span>' + esc(l.text) + '</span></div>').join('');
    let banner = '';
    if (busy) banner = '<div class="combat-banner is-busy">' + UI.ico('hourglass') + ' 敌方行动中…</div>';
    else if (targeting) {
      const what = targeting.kind === 'potion' ? E.PotionDB[run.potions[targeting.slot]].name : E.Cards.fromInst(c.hand[targeting.handIndex]).name;
      banner = '<div class="combat-banner is-target"><span>' + UI.ico('sword') + ' 为「' + esc(what) + '」选择一名敌人</span><button type="button" class="btn btn-ghost btn-xs" data-action="cancel-target">取消 <kbd>Esc</kbd></button></div>';
    }
    const blockBadge = player.block > 0 ? '<span class="player-block has-tip" ' + UI.tip('格挡：抵挡下一次受到的伤害。回合开始时清零，除非有壁垒或不化冰晶。') + '>' + UI.ico('shield') + '<b>' + player.block + '</b></span>' : '';
    const pPowers = powersHtml(c);
    const phaseLabel = c.phase === 'player' ? '你的回合' : c.phase === 'enemy' ? '敌方回合' : c.phase === 'win' ? '战斗胜利' : '战斗失败';
    const energyPct = Math.max(0, Math.min(100, player.energy / Math.max(1, player.energyMax) * 100));
    return '<div class="screen combat-screen char-' + ch.id + ' tone-' + act.tone + (busy ? ' is-busy' : '') + '">'
      + '<header class="combat-top">'
      + '<div class="ct-left"><button type="button" class="icon-btn" data-action="open-menu" aria-label="暂停菜单">' + UI.ico('menu') + '</button>'
      + '<div class="ct-place"><small>' + act.en + '</small><b>' + act.name + ' <i>·</i> ' + (node ? '第 ' + (node.row + 1) + ' 层' : '战斗中') + '</b></div></div>'
      + '<div class="ct-center"><span class="ct-phase phase-' + c.phase + '">' + phaseLabel + '</span><span class="ct-turn">回合 <b>' + c.turn + '</b></span></div>'
      + '<div class="ct-right"><span class="ct-gold">' + UI.ico('coin') + ' <b>' + run.gold + '</b></span><button type="button" class="hud-btn" data-action="open-deck">' + UI.ico('cards') + '<span>牌组</span><b>' + run.deck.length + '</b></button></div>'
      + '</header>'
      + '<div class="combat-subbar"><div class="relic-strip">' + run.relics.map(UI.relicChip).join('') + '</div>'
      + '<div class="combat-potions"><small>药剂</small>' + UI.potionSlots(run, { interactive: true, action: 'use-potion', disabled: !canAct }) + '</div></div>'
      + '<div class="combat-stage count-' + enemyCount + '">'
      + '<div class="stage-ambient"></div>'
      + '<section class="player-panel" data-unit="player">'
      + '<div class="pp-portrait cls-' + ch.id + '"><span class="pp-ring"></span><span>' + ch.sigil + '</span></div>'
      + '<div class="pp-body"><div class="pp-name">' + ch.name + ' ' + blockBadge + '</div>'
      + '<div class="hp-track pp-hp"><span class="hp-fill" style="width:' + hpPct.toFixed(1) + '%"></span></div>'
      + '<div class="pp-hpnum"><b>' + player.hp + '</b> / ' + player.maxHp + '</div>'
      + '<div class="pp-status">' + UI.statusChips(player) + '</div>' + pPowers + '</div>'
      + '</section>'
      + '<div class="enemy-row count-' + enemyCount + '">' + enemiesHtml + '</div>'
      + '<aside class="combat-log panel"><div class="log-head">' + UI.ico('book') + '<span>战报</span><small>' + (c.kind === 'boss' ? '首领战' : c.kind === 'elite' ? '精英战' : '遭遇战') + '</small></div><div class="log-body" id="combat-log-body">' + (logLines || '<div class="log-line log-system">静候第一张牌。</div>') + '</div></aside>'
      + banner
      + '</div>'
      + '<footer class="combat-dock">'
      + '<div class="dock-left"><button type="button" class="pile-btn pile-draw" data-action="open-pile" data-pile="draw">' + UI.ico('drawpile') + '<span>抽牌堆</span><b>' + c.draw.length + '</b></button>'
      + '<div class="energy-orb' + (player.energy === 0 ? ' is-empty' : '') + '" style="--energy-pct:' + energyPct.toFixed(0) + '%"><span class="energy-sun"></span><b class="energy-value">' + player.energy + '</b><small>/ ' + player.energyMax + '</small><em>能量</em></div></div>'
      + '<div class="hand" id="hand">' + handHtml + '</div>'
      + '<div class="dock-right"><button type="button" class="end-turn-btn' + (canAct ? '' : ' is-locked') + '" data-action="end-turn" ' + (canAct ? '' : 'disabled') + '><span class="et-main">' + (busy ? '敌方行动中' : '结束回合') + '</span><span class="et-sub">' + (busy ? '稍候片刻' : incoming > 0 ? '来袭 ' + incoming + ' · 格挡 ' + player.block : '敌方暂无攻击意图') + '</span></button>'
      + '<div class="dock-piles"><button type="button" class="pile-btn pile-discard" data-action="open-pile" data-pile="discard">' + UI.ico('discard') + '<span>弃牌堆</span><b>' + c.discard.length + '</b></button>'
      + '<button type="button" class="pile-btn pile-exhaust" data-action="open-pile" data-pile="exhaust">' + UI.ico('skull') + '<span>消耗堆</span><b>' + c.exhaust.length + '</b></button></div></div>'
      + '</footer></div>';
  };

  CV.afterRender = function () {
    // 手牌重叠排布：根据可用宽度动态计算
    const hand = document.getElementById('hand');
    if (hand) {
      const cards = Array.from(hand.querySelectorAll(':scope > .card'));
      if (cards.length > 1) {
        const cw = cards[0].offsetWidth || 132;
        const avail = hand.clientWidth;
        const step = Math.max(52, Math.min(cw - 6, (avail - 16 - cw) / (cards.length - 1)));
        cards.forEach((el, i) => {
          if (i > 0) el.style.marginLeft = (step - cw) + 'px';
          el.style.zIndex = String(i + 1);
        });
      }
    }
    const log = document.getElementById('combat-log-body');
    if (log) log.scrollTop = log.scrollHeight;
  };

  // 根据引擎日志生成飘字与受击反馈
  CV.spawnFx = function (c, entries) {
    let idx = 0;
    for (const l of entries) {
      if (!l.unitId) continue;
      if (!['attack', 'burn', 'poison', 'hpLoss', 'thorns', 'block', 'heal'].includes(l.kind)) continue;
      let cls = '', text = '';
      if (l.kind === 'block') { cls = 'block'; text = '+' + l.amount; }
      else if (l.kind === 'heal') { cls = 'heal'; text = '+' + l.amount; }
      else {
        if (!(l.amount > 0)) continue;
        cls = (l.kind === 'burn' || l.kind === 'poison') ? l.kind : (l.kind === 'thorns' ? 'thorns' : 'damage');
        text = '−' + l.amount;
      }
      const anchor = l.unitId === 'player'
        ? document.querySelector('.player-panel .pp-portrait')
        : document.querySelector('.enemy[data-unit="' + l.unitId + '"] .enemy-medallion');
      if (!anchor) continue;
      const el = document.createElement('span');
      el.className = 'float-num float-' + cls;
      el.textContent = text;
      el.style.left = (30 + ((idx * 37) % 45)) + '%';
      el.style.top = (4 + ((idx * 23) % 30)) + '%';
      el.style.animationDelay = (Math.min(idx, 8) * 0.045) + 's';
      anchor.appendChild(el);
      idx++;
      setTimeout(() => el.remove(), 1150);
      if (cls === 'damage' || cls === 'burn' || cls === 'poison' || cls === 'thorns') {
        anchor.classList.remove('is-hit');
        void anchor.offsetWidth;
        anchor.classList.add('is-hit');
        setTimeout(() => anchor.classList.remove('is-hit'), 380);
      }
    }
  };
})();
