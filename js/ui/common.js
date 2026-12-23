/* 通用界面组件：图标、卡牌、遗物、状态、HUD、提示 */
(function () {
  'use strict';
  const E = globalThis.Ember;
  const U = E.U;
  const UI = (E.UI = {});
  const esc = U.escapeHtml;

  const ICONS = {
    sword: '<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6"/><path d="m16 16 4 4"/><path d="m19 21 2-2"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',
    flame: '<path d="M12 2c1.2 4 5.5 5.2 5.5 10a5.5 5.5 0 0 1-11 0c0-2 1-3.2 2.1-4.2 0 2 1 3.1 2.1 3.1C10.2 7.8 10.6 4.4 12 2Z"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 1 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="m12 6 6 6-6 6-6-6 6-6Z"/>',
    cards: '<rect x="7" y="3" width="11" height="16" rx="1.5"/><path d="M4 7v14h11"/>',
    potion: '<path d="M9 3h6v5l5 9a2 2 0 0 1-1.8 3H5.8A2 2 0 0 1 4 17l5-9V3Z"/><path d="M9 9h6"/>',
    drawpile: '<rect x="5" y="3" width="12" height="16" rx="1.5"/><path d="M8 21h11V7"/>',
    discard: '<path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13"/>',
    energy: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
    skull: '<path d="M12 2a8 8 0 0 0-8 8c0 2.8 1.5 4.6 3 5.8V20h10v-4.2c1.5-1.2 3-3 3-5.8a8 8 0 0 0-8-8Z"/><circle cx="9" cy="11" r="1"/><circle cx="15" cy="11" r="1"/><path d="M10 16v3M14 16v3"/>',
    back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M18 13l-6 6-6-6"/>',
    star: '<path d="m12 2 3 7 7 .8-5.2 4.7 1.5 7-6.3-3.7L5.7 21.5l1.5-7L2 9.8 9 9l3-7Z"/>',
    crown: '<path d="M3 18h18l-2-11-4 4-3-6-3 6-4-4-2 11Z"/><path d="M5 21h14"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    hammer: '<path d="m14 6 4 4M3 21l9-9"/><path d="m11 4 9 9-4 4-9-9 4-4Z"/>',
    spark: '<path d="M12 2c.5 6 4 9.5 10 10-6 .5-9.5 4-10 10-.5-6-4-9.5-10-10 6-.5 9.5-4 10-10Z"/>',
    snow: '<path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M12 5 10 3M12 5l2-2M12 19l-2 2M12 19l2 2M5 8 3 7M5 8l.4-2M19 16l2 1M19 16l-.4 2"/>',
    hourglass: '<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>',
    question: '<circle cx="12" cy="12" r="9"/><path d="M9.2 9a3 3 0 1 1 5.2 2c-1.3 1-2.4 1.5-2.4 3M12 17.2v.1"/>',
    book: '<path d="M4 5c4-2 6-1 8 1 2-2 4-3 8-1v14c-4-2-6-1-8 1-2-2-4-3-8-1V5Z"/><path d="M12 6v14"/>',
    altar: '<path d="M4 21h16M6 21V10h12v11M3 10h18l-3-4H6L3 10ZM12 3v3"/>'
  };
  UI.ico = function (name, cls) {
    const inner = ICONS[name] || ICONS.spark;
    return '<svg class="ico ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + inner + '</svg>';
  };

  UI.TYPE_NAMES = { attack: '攻击', skill: '技能', power: '能力', curse: '诅咒', status: '状态' };
  UI.RARITY_NAMES = { starter: '初始', basic: '基础', common: '普通', uncommon: '进阶', rare: '稀有', boss: '首领', special: '特殊', curse: '诅咒', status: '状态' };

  const KEYWORDS = {
    '灼烧': 'burn', '蚀毒': 'poison', '易伤': 'vuln', '虚弱': 'weak', '脆弱': 'frail', '荆棘': 'thorns',
    '力量': 'str', '坚韧': 'dex', '格挡': 'block', '壁垒': 'barrier', '眩晕': 'stun', '再生': 'regen',
    '仪式': 'ritual', '消耗': 'exhaust', '固有': 'innate', '保留': 'retain', '飞刃': 'feather'
  };
  const KW_RE = new RegExp('(' + Object.keys(KEYWORDS).sort((a, b) => b.length - a.length).join('|') + '|\\d+)', 'g');
  UI.richText = function (text) {
    const parts = String(text).split(KW_RE);
    let out = '';
    for (const part of parts) {
      if (!part) continue;
      if (/^\d+$/.test(part)) out += '<b class="num">' + part + '</b>';
      else if (KEYWORDS[part]) out += '<em class="kw kw-' + KEYWORDS[part] + '">' + part + '</em>';
      else out += esc(part);
    }
    return out;
  };
  UI.tip = (text) => 'data-tip="' + esc(text) + '"';

  UI.card = function (inst, o) {
    o = o || {};
    const def = o.def || E.Cards.get(inst.id, inst.up);
    const tag = o.action ? 'button' : 'div';
    let attrs = '';
    if (o.action) {
      attrs += ' type="button" data-action="' + o.action + '"';
      if (o.index !== undefined) attrs += ' data-index="' + o.index + '"';
      if (o.value !== undefined) attrs += ' data-value="' + o.value + '"';
      if (inst.uid) attrs += ' data-uid="' + esc(inst.uid) + '"';
      if (o.disabled) attrs += ' disabled';
      if (o.aria) attrs += ' aria-label="' + esc(o.aria) + '"';
    }
    const classes = ['card', 'card--' + def.type, 'cls-' + def.cls, 'rarity-' + def.rarity];
    if (o.size) classes.push('card--' + o.size);
    if (o.playable === false) classes.push('is-unplayable');
    if (o.selected) classes.push('is-selected');
    if (o.dim) classes.push('is-dim');
    if (o.extraClass) classes.push(o.extraClass);
    if (def.upgraded) classes.push('is-up');
    const costText = def.cost < 0 ? '×' : def.cost;
    return '<' + tag + ' class="' + classes.join(' ') + '"' + attrs + '>'
      + '<span class="card-frame">'
      + '<span class="card-cost">' + costText + '</span>'
      + '<span class="card-name">' + esc(def.name) + '</span>'
      + '<span class="card-art"><span class="card-art-ring"></span><span class="card-sigil">' + esc(def.sigil) + '</span></span>'
      + '<span class="card-type">' + (UI.TYPE_NAMES[def.type] || def.type) + '<i>◆</i>' + (UI.RARITY_NAMES[def.rarity] || def.rarity) + '</span>'
      + '<span class="card-text"><span class="card-text-inner">' + UI.richText(E.Cards.text(def)) + '</span></span>'
      + (o.hotkey ? '<span class="hand-hotkey">' + o.hotkey + '</span>' : '')
      + '</span></' + tag + '>';
  };
  UI.cardBack = function (cls) {
    return '<div class="card card-back ' + (cls || '') + '"><span class="card-frame"><span class="card-back-mark">?</span></span></div>';
  };

  UI.relicChip = function (id) {
    const r = E.RelicDB[id];
    if (!r) return '';
    return '<span class="relic-chip rarity-' + r.rarity + ' has-tip" ' + UI.tip(r.name + ' — ' + r.desc) + ' aria-label="' + esc(r.name + '：' + r.desc) + '"><span class="relic-chip-inner">' + esc(r.sigil) + '</span></span>';
  };
  UI.relicTile = function (id, o) {
    o = o || {};
    const r = E.RelicDB[id];
    if (!r) return '';
    const inner = '<span class="relic-medal rarity-' + r.rarity + '"><span>' + esc(r.sigil) + '</span></span>'
      + '<span class="relic-info"><span class="relic-rarity">' + (UI.RARITY_NAMES[r.rarity] || r.rarity) + '</span><span class="relic-name">' + esc(r.name) + '</span><span class="relic-desc">' + esc(r.desc) + '</span></span>';
    if (o.action) {
      return '<button type="button" class="relic-tile' + (o.extraClass ? ' ' + o.extraClass : '') + '" data-action="' + o.action + '"' + (o.index !== undefined ? ' data-index="' + o.index + '"' : '') + (o.id ? ' data-relic="' + esc(o.id) + '"' : '') + (o.disabled ? ' disabled' : '') + '>' + inner + '</button>';
    }
    return '<div class="relic-tile' + (o.extraClass ? ' ' + o.extraClass : '') + '">' + inner + '</div>';
  };
  UI.potionTile = function (id, o) {
    o = o || {};
    const p = E.PotionDB[id];
    if (!p) return '';
    return '<div class="potion-tile' + (o.extraClass ? ' ' + o.extraClass : '') + '"><span class="potion-vial"><span>' + esc(p.sigil) + '</span></span><span class="potion-info"><span class="potion-name">' + esc(p.name) + '</span><span class="potion-desc">' + esc(p.desc) + '</span></span></div>';
  };
  UI.potionSlots = function (run, o) {
    o = o || {};
    let html = '';
    for (let i = 0; i < run.potions.length; i++) {
      const pid = run.potions[i];
      if (pid) {
        const p = E.PotionDB[pid];
        const tip = p.name + ' — ' + p.desc + (o.interactive ? '（点击使用）' : '');
        if (o.interactive && o.action) {
          html += '<button type="button" class="potion-slot is-filled has-tip" ' + UI.tip(tip) + ' data-action="' + o.action + '" data-slot="' + i + '"' + (o.disabled ? ' disabled' : '') + ' aria-label="' + esc(p.name) + '"><span>' + esc(p.sigil) + '</span></button>';
        } else {
          html += '<span class="potion-slot is-filled has-tip" ' + UI.tip(tip) + ' aria-label="' + esc(p.name) + '"><span>' + esc(p.sigil) + '</span></span>';
        }
      } else {
        html += '<span class="potion-slot is-empty" aria-label="空药剂栏"></span>';
      }
    }
    return html;
  };
  UI.statusChips = function (unit) {
    if (!unit || !unit.st) return '';
    let html = '';
    for (const k of E.STATUS_KEYS) {
      const n = unit.st[k] || 0;
      if (n <= 0) continue;
      const sd = E.StatusDB[k];
      html += '<span class="status-chip status-' + k + ' has-tip" ' + UI.tip(sd.name + '：' + sd.desc) + '><i>' + sd.sigil + '</i><b>' + n + '</b></span>';
    }
    return html;
  };
  UI.hpBar = function (hp, maxHp, cls) {
    const pct = maxHp > 0 ? Math.max(0, Math.min(100, hp / maxHp * 100)) : 0;
    return '<span class="hp-track ' + (cls || '') + '"><span class="hp-fill" style="width:' + pct.toFixed(1) + '%"></span></span>';
  };
  UI.unitClass = (c) => (c.uid === 'player' ? 'player' : 'enemy');
  UI.enemyIntentIcon = function (kind) {
    if (kind === 'attack') return 'sword';
    if (kind === 'block') return 'shield';
    if (kind === 'heal') return 'heart';
    if (kind === 'buff') return 'up';
    if (kind === 'debuff') return 'down';
    if (kind === 'stun') return 'snow';
    return 'spark';
  };

  UI.hud = function (run) {
    const ch = E.CharacterDB[run.characterId];
    const act = E.Acts[run.act] || E.Acts[0];
    const node = run.current && run.map && run.map.nodes[run.current];
    const floorText = node ? '第 ' + (node.row + 1) + ' 层' : '起点';
    const asc = run.ascension > 0 ? '<span class="asc-tag" ' + UI.tip('余烬等级 ' + run.ascension + '：' + E.Meta.ASCENSIONS.slice(0, run.ascension).map((a) => a.name).join('、')) + '>余烬 ' + U.roman(run.ascension) + '</span>' : '';
    return '<header class="hud">'
      + '<div class="hud-left"><div class="hud-portrait cls-' + ch.id + '"><span>' + ch.sigil + '</span></div>'
      + '<div class="hud-id"><div class="hud-name">' + ch.name + ' ' + asc + '</div><div class="hud-act">' + act.en.split(' · ')[0] + ' · ' + act.name + ' <i>·</i> ' + floorText + '</div></div></div>'
      + '<div class="hud-hp"><div class="hud-hp-label"><span class="hp-heart">' + UI.ico('heart') + '</span><b>' + run.hp + '</b><span>/ ' + run.maxHp + '</span></div>' + UI.hpBar(run.hp, run.maxHp) + '</div>'
      + '<div class="hud-right"><span class="hud-gold" ' + UI.tip('金币') + '>' + UI.ico('coin') + '<b>' + run.gold + '</b></span>'
      + '<button type="button" class="hud-btn" data-action="open-deck" aria-label="查看牌组">' + UI.ico('cards') + '<span>牌组</span><b>' + run.deck.length + '</b></button>'
      + '<button type="button" class="hud-btn hud-btn-icon" data-action="open-menu" aria-label="菜单">' + UI.ico('menu') + '</button></div>'
      + '</header>';
  };
  UI.runSubbar = function (run) {
    return '<div class="run-subbar"><div class="relic-strip">' + run.relics.map(UI.relicChip).join('') + '</div>'
      + '<div class="sub-potions">' + UI.potionSlots(run, {}) + '</div></div>';
  };

  // 简单可访问的 toast 通知
  UI.toast = function (text, type) {
    const host = document.getElementById('toasts');
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'toast toast-' + (type || 'info');
    el.innerHTML = (type === 'achieve' ? UI.ico('star') : '') + '<span>' + esc(text) + '</span>';
    host.appendChild(el);
    while (host.children.length > 4) host.removeChild(host.firstChild);
    setTimeout(() => { el.classList.add('is-leaving'); setTimeout(() => el.remove(), 320); }, 2700);
  };
})();
