/* 元界面：典藏阁（图鉴 / 成就）与余烬祭坛（天赋） */
(function () {
  'use strict';
  const E = globalThis.Ember;
  const U = E.U;
  const UI = E.UI;
  const V = E.Screens = E.Screens || {};
  const esc = U.escapeHtml;

  const TABS = [
    { id: 'cards', name: '卡牌', kind: 'cards' },
    { id: 'relics', name: '遗物', kind: 'relics' },
    { id: 'potions', name: '药剂', kind: 'potions' },
    { id: 'enemies', name: '敌人', kind: 'enemies' },
    { id: 'events', name: '奇遇', kind: 'events' },
    { id: 'achievements', name: '成就', kind: null }
  ];
  const FILTERS = [
    { id: 'all', name: '全部' }, { id: 'ember', name: '薪火' }, { id: 'frost', name: '霜镜' },
    { id: 'shade', name: '暮影' }, { id: 'neutral', name: '中立' }, { id: 'special', name: '特殊' }
  ];
  const RARITY_ORDER = { basic: 0, starter: 1, common: 2, uncommon: 3, rare: 4, special: 5, curse: 6, status: 7 };
  const CLASS_ORDER = { ember: 0, frost: 1, shade: 2, neutral: 3, special: 4 };
  const TIER_NAMES = { normal: '普通', elite: '精英', boss: '首领', minion: '召唤物' };

  function cardCat(d) {
    if (d.cls === 'curse' || d.cls === 'status' || d.rarity === 'special') return 'special';
    return d.cls;
  }

  function cardsTab(S) {
    const p = S.profile; const filter = S.compendium.filter || 'all';
    const all = E.Cards.allBases().filter((d) => filter === 'all' || cardCat(d) === filter);
    all.sort((a, b) => {
      const ca = CLASS_ORDER[cardCat(a)], cb = CLASS_ORDER[cardCat(b)];
      if (ca !== cb) return ca - cb;
      const ra = RARITY_ORDER[a.rarity], rb = RARITY_ORDER[b.rarity];
      if (ra !== rb) return ra - rb;
      if (a.cost !== b.cost) return a.cost - b.cost;
      return a.name.localeCompare(b.name, 'zh-Hans-CN');
    });
    const filters = '<div class="comp-filters">' + FILTERS.map((f) => {
      const count = E.Cards.allBases().filter((d) => f.id === 'all' || cardCat(d) === f.id).length;
      return '<button type="button" class="filter-pill' + (filter === f.id ? ' is-active' : '') + '" data-action="comp-filter" data-filter="' + f.id + '">' + f.name + '<small>' + count + '</small></button>';
    }).join('') + '</div>';
    const cells = all.map((d) => {
      const seen = !!p.compendium.cards[d.id];
      if (!seen) return '<div class="comp-cell comp-cell-unknown"><div class="comp-unknown-inner"><span>?</span><small>尚未发现</small></div></div>';
      return '<div class="comp-cell">' + UI.card({ id: d.id, up: false }, { size: 'comp' }) + '</div>';
    }).join('');
    return filters + '<div class="compendium-grid cards-codex">' + cells + '</div>';
  }

  function relicsTab(S) {
    const p = S.profile;
    const list = Object.values(E.RelicDB).sort((a, b) => {
      const order = { starter: 0, common: 1, uncommon: 2, rare: 3, boss: 4 };
      return (order[a.rarity] - order[b.rarity]) || a.name.localeCompare(b.name, 'zh-Hans-CN');
    });
    const cells = list.map((r) => {
      if (!p.compendium.relics[r.id]) return '<div class="codex-unknown codex-relic-unknown"><span class="unknown-mark">?</span><small>尚未发现</small></div>';
      return UI.relicTile(r.id, { extraClass: 'codex-tile' });
    }).join('');
    return '<div class="codex-intro">遗物会在拾取后持续生效——有的改变一场战斗，有的改变整场远征。</div><div class="compendium-grid relics-codex">' + cells + '</div>';
  }

  function potionsTab(S) {
    const p = S.profile;
    const list = Object.values(E.PotionDB).sort((a, b) => a.price - b.price || a.name.localeCompare(b.name, 'zh-Hans-CN'));
    const cells = list.map((pt) => {
      if (!p.compendium.potions[pt.id]) return '<div class="codex-unknown codex-potion-unknown"><span class="unknown-mark">?</span><small>尚未发现</small></div>';
      return UI.potionTile(pt.id, { extraClass: 'codex-tile' });
    }).join('');
    return '<div class="codex-intro">药剂在战斗中一次性使用，不消耗能量。药剂栏满时，奖励与商店无法再收下新的药剂。</div><div class="compendium-grid potions-codex">' + cells + '</div>';
  }

  function enemiesTab(S) {
    const p = S.profile;
    const list = Object.values(E.EnemyDB).sort((a, b) => (a.act - b.act) || (({ normal: 0, elite: 1, boss: 2, minion: 3 }[a.tier]) - ({ normal: 0, elite: 1, boss: 2, minion: 3 }[b.tier])) || a.name.localeCompare(b.name, 'zh-Hans-CN'));
    const cells = list.map((d) => {
      if (!p.compendium.enemies[d.id]) return '<div class="codex-unknown codex-enemy-unknown"><span class="unknown-mark">?</span><small>尚未遭遇</small></div>';
      return '<div class="enemy-codex-tile tier-' + d.tier + '"><div class="enemy-codex-medal tone-' + (d.tone || 'ash') + '"><span>' + esc(d.sigil) + '</span></div>'
        + '<div class="enemy-codex-copy"><div class="enemy-codex-meta"><small>第' + d.act + '幕 · ' + (TIER_NAMES[d.tier] || d.tier) + '</small><span>生命 ' + d.hp[0] + '–' + d.hp[1] + '</span></div><b>' + esc(d.name) + '</b><p>' + esc(d.trait || '') + '</p></div></div>';
    }).join('');
    return '<div class="codex-intro">知彼，方能决定何时出牌、何时格挡。<small>（召唤物只在特定战斗中现身）</small></div><div class="compendium-grid enemies-codex">' + cells + '</div>';
  }

  function eventsTab(S) {
    const p = S.profile;
    const list = E.EventList.slice().sort((a, b) => (a.act - b.act) || a.title.localeCompare(b.title, 'zh-Hans-CN'));
    const cells = list.map((ev) => {
      if (!p.compendium.events[ev.id]) return '<div class="event-codex is-unknown"><span class="event-codex-mark">?</span><div><small>尚未遭遇</small><b>未知的奇遇</b><p>它藏在某一条路的拐角后面。</p></div></div>';
      return '<article class="event-codex"><span class="event-codex-mark tone-' + (ev.tone || 'gold') + '">' + esc(ev.sigil) + '</span><div><small>' + (ev.act === 0 ? '通用奇遇' : '第 ' + ev.act + ' 幕专属') + '</small><b>' + esc(ev.title) + '</b><p>' + esc(ev.text).replace(/\n/g, '<br>') + '</p></div></article>';
    }).join('');
    return '<div class="codex-intro">每一次选择都会留下痕迹。奇遇不分好坏，只看你是否付得起代价。</div><div class="events-codex">' + cells + '</div>';
  }

  function achievementsTab(S) {
    const p = S.profile;
    const list = E.Meta.ACHIEVEMENTS;
    const rows = list.map((a) => {
      const got = p.achievements.includes(a.id);
      return '<div class="ach-row' + (got ? ' is-done' : '') + '"><span class="ach-mark">' + UI.ico(got ? 'check' : 'lock') + '</span><div class="ach-copy"><b>' + esc(a.name) + '</b><span>' + esc(a.desc) + '</span></div><span class="ach-reward">' + UI.ico('spark') + ' +' + a.reward + '</span></div>';
    }).join('');
    return '<div class="codex-intro">成就一旦达成便会永久保留，并奖励星火。已达成 <b>' + p.achievements.length + '</b> / ' + list.length + ' 项。</div><div class="achievements-list">' + rows + '</div>';
  }

  V.compendium = function (S) {
    const p = S.profile; const tab = S.compendium.tab || 'cards';
    const tabInfo = TABS.find((t) => t.id === tab) || TABS[0];
    const tabsHtml = TABS.map((t) => {
      let c = '';
      if (t.id === 'achievements') c = p.achievements.length + '/' + E.Meta.ACHIEVEMENTS.length;
      else c = E.Meta.compendiumCount(p, t.kind) + '/' + E.Meta.compendiumTotal(t.kind);
      return '<button type="button" class="comp-tab' + (tab === t.id ? ' is-active' : '') + '" data-action="comp-tab" data-tab="' + t.id + '"><span>' + t.name + '</span><small>' + c + '</small></button>';
    }).join('');
    let content = '';
    if (tab === 'cards') content = cardsTab(S);
    else if (tab === 'relics') content = relicsTab(S);
    else if (tab === 'potions') content = potionsTab(S);
    else if (tab === 'enemies') content = enemiesTab(S);
    else if (tab === 'events') content = eventsTab(S);
    else content = achievementsTab(S);
    return '<div class="screen meta-screen compendium-screen">'
      + '<header class="page-head"><button type="button" class="icon-btn" data-action="goto-title" aria-label="返回标题">' + UI.ico('back') + '</button>'
      + '<div class="page-title"><small>THE ARCHIVE</small><h2>典藏阁</h2></div>'
      + '<div class="page-head-right"><span class="ember-balance">' + UI.ico('spark') + '<b>' + p.embers + '</b><small>星火</small></span><button type="button" class="icon-btn" data-action="open-settings" aria-label="设置">' + UI.ico('gear') + '</button></div></header>'
      + '<div class="comp-hero"><div class="comp-hero-copy"><p>所有你见过的牌、走过的路、交过手的东西，都留在这里。<br><span>世界会记得每一次点亮。</span></p></div></div>'
      + '<nav class="comp-tabs" aria-label="典藏阁分类">' + tabsHtml + '</nav>'
      + '<div class="comp-scroll" tabindex="0"><div class="comp-wrap">' + content + '</div></div></div>';
  };

  V.altar = function (S) {
    const p = S.profile;
    const cards = E.Meta.TALENTS.map((t) => {
      const rank = p.talents[t.id] || 0; const maxed = rank >= t.max; const cost = E.Meta.nextTalentCost(p, t.id);
      const affordable = cost !== null && p.embers >= cost;
      const pips = Array.from({ length: t.max }, (_, i) => '<i class="' + (i < rank ? 'is-on' : '') + '"></i>').join('');
      const next = maxed ? '<span class="talent-max">已圆满</span>' : '<span class="talent-rank-text">下一级：' + t.per + '</span>';
      const button = maxed
        ? '<button type="button" class="btn btn-outline talent-buy" disabled>' + UI.ico('check') + ' 已达最高</button>'
        : '<button type="button" class="btn ' + (affordable ? 'btn-primary' : 'btn-outline cannot-afford') + ' talent-buy" data-action="buy-talent" data-id="' + t.id + '">' + UI.ico('spark') + ' ' + cost + ' 星火 <span>参悟</span></button>';
      return '<div class="talent-card' + (maxed ? ' is-maxed' : '') + '"><div class="talent-head"><div class="talent-medal"><span>' + esc(t.sigil) + '</span></div><div class="talent-title"><small>TALENT</small><b>' + esc(t.name) + '</b></div><span class="talent-level">' + rank + ' / ' + t.max + '</span></div>'
        + '<div class="talent-pips" aria-label="等级 ' + rank + ' / ' + t.max + '">' + pips + '</div>'
        + '<p class="talent-desc">' + esc(t.desc) + '</p>'
        + '<div class="talent-foot">' + next + button + '</div></div>';
    }).join('');
    return '<div class="screen meta-screen altar-screen">'
      + '<header class="page-head"><button type="button" class="icon-btn" data-action="goto-title" aria-label="返回标题">' + UI.ico('back') + '</button>'
      + '<div class="page-title"><small>ALTAR OF EMBERS</small><h2>余烬祭坛</h2></div>'
      + '<div class="page-head-right"><span class="ember-balance">' + UI.ico('spark') + '<b>' + p.embers + '</b><small>星火</small></span><button type="button" class="icon-btn" data-action="open-settings" aria-label="设置">' + UI.ico('gear') + '</button></div></header>'
      + '<div class="altar-scroll"><div class="altar-wrap">'
      + '<div class="altar-hero"><div class="altar-flame"><span class="fire-glow"></span><span class="fire-layer f1"></span><span class="fire-layer f2"></span><span class="fire-layer f3"></span></div><div><small>PERMANENT BLESSINGS</small><h2>把灰烬带回祭坛</h2><p>每一次远征结束，都会带回一些星火。让它们留在这里，照亮下一段路。<br>天赋对新开始的远征生效，永久保留。</p></div></div>'
      + '<div class="talent-grid">' + cards + '</div>'
      + '<div class="altar-statline"><span>累计获得星火 <b>' + p.totalEmbers + '</b></span><span>已解锁成就 <b>' + p.achievements.length + '</b> / ' + E.Meta.ACHIEVEMENTS.length + '</span><span>最高余烬等级 <b>' + p.ascensionMax + '</b> / 10</span></div>'
      + '</div></div></div>';
  };
})();
