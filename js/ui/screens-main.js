/* 主要界面：标题、选角、地图、奖励、商店、营火、奇遇、结算 */
(function () {
  'use strict';
  const E = globalThis.Ember;
  const U = E.U;
  const UI = E.UI;
  const esc = U.escapeHtml;
  const V = (E.Screens = E.Screens || {});
  const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

  // ============================================================
  //  标题
  // ============================================================
  V.title = function (S) {
    const p = S.profile;
    const cr = p.currentRun && !p.currentRun.result ? p.currentRun : null;
    let cont = '';
    if (cr) {
      const ch = E.CharacterDB[cr.characterId]; const act = E.Acts[cr.act] || E.Acts[0];
      cont = '<button type="button" class="btn btn-primary btn-xl title-continue" data-action="continue-run">'
        + '<span class="btn-lead">' + UI.ico('flame') + '</span>'
        + '<span class="btn-stack"><b>继续远征</b><small>' + ch.name + ' · 第' + CN[cr.act + 1] + '幕 ' + act.name + ' · ' + cr.hp + '/' + cr.maxHp + ' 生命</small></span>'
        + '<span class="btn-tail">' + UI.ico('arrow') + '</span></button>';
    }
    const heroCards = E.CharacterList.map((id, i) => {
      const c = E.CharacterDB[id];
      return '<div class="hero-card hero-' + id + '" style="--i:' + i + '">'
        + '<span class="hero-card-frame"><span class="hero-card-cost">' + (i === 0 ? 'I' : i === 1 ? 'II' : 'III') + '</span>'
        + '<span class="hero-card-name">' + c.name + '</span>'
        + '<span class="hero-card-art"><span class="hero-card-ring"></span><span class="hero-card-sigil">' + c.sigil + '</span></span>'
        + '<span class="hero-card-sub">' + c.title + '</span></span></div>';
    }).join('');
    let last = '';
    if (p.lastResult) {
      const lr = p.lastResult; const lc = E.CharacterDB[lr.characterId];
      const label = lr.outcome === 'victory' ? '已抵达王座' : lr.outcome === 'abandoned' ? '暂别远征' : '止步第 ' + (lr.act + 1) + ' 幕';
      last = '<div class="last-record" ' + UI.tip('上一局：' + (lc ? lc.name : '') + ' · ' + label + ' · 得分 ' + lr.score) + '><span>上次远征</span><b>' + (lc ? lc.name : '—') + '</b><i>' + label + '</i></div>';
    }
    const best = p.stats.bestAct || 0;
    return '<div class="screen title-screen">'
      + '<div class="title-bar"><div class="title-bar-left"><span class="eyebrow">ROGUELIKE DECKBUILDER · 三幕远征</span></div>'
      + '<div class="title-bar-right"><span class="ember-balance" ' + UI.tip('星火：在远征中积攒的余烬结晶，可在余烬祭坛兑换永久天赋。') + '>' + UI.ico('spark') + '<b>' + p.embers + '</b><small>星火</small></span>'
      + '<button type="button" class="icon-btn" data-action="open-help" aria-label="玩法说明">' + UI.ico('question') + '</button>'
      + '<button type="button" class="icon-btn" data-action="open-settings" aria-label="设置">' + UI.ico('gear') + '</button></div></div>'
      + '<div class="title-main"><div class="title-left">'
      + '<div class="title-seal"><span></span>' + UI.ico('flame') + '<span></span></div>'
      + '<h1 class="game-title"><span>余烬</span><span>牌局</span></h1>'
      + '<div class="game-title-en">EMBERBOUND</div>'
      + '<p class="title-tagline">在熄灭之前，再赌一局。</p>'
      + '<p class="title-lore">火焰熄灭后的第三百年，旧王在灰烬之下醒来。<br>你带着一副残破的牌组走向王座——每一次出牌，都是在向黑暗借一点光。</p>'
      + '<nav class="title-menu" aria-label="主菜单">' + cont
      + '<button type="button" class="btn ' + (cont ? 'btn-outline' : 'btn-primary') + ' btn-xl" data-action="goto-select"><span class="btn-lead">' + UI.ico('cards') + '</span><span class="btn-stack"><b>' + (cont ? '开始新征程' : '点燃第一根蜡烛') + '</b><small>' + (cont ? '旧远征会被覆盖' : '选择行者，踏入灰烬边境') + '</small></span><span class="btn-tail">' + UI.ico('arrow') + '</span></button>'
      + '<div class="title-menu-row"><button type="button" class="btn btn-ghost" data-action="goto-altar">' + UI.ico('altar') + ' 余烬祭坛</button><button type="button" class="btn btn-ghost" data-action="goto-compendium">' + UI.ico('book') + ' 典藏阁</button></div>'
      + '</nav>'
      + '<div class="title-foot"><span>v' + E.VERSION + '</span><span>本地存档 · 无需联网</span><span>三行者 · 三幕 · 八十三张牌</span></div>'
      + '</div><div class="title-right"><div class="hero-stack">' + heroCards + '</div>'
      + '<div class="title-record panel"><div class="record-cell"><small>最远抵达</small><b>' + best + '<i>/3 幕</i></b></div><div class="record-cell"><small>远征战绩</small><b>' + p.stats.wins + '<i>胜 / ' + p.stats.runs + ' 局</i></b></div><div class="record-cell"><small>余烬等级</small><b>' + p.ascensionMax + '<i>/10</i></b></div>' + last + '</div>'
      + '</div></div>'
      + '</div>';
  };

  // ============================================================
  //  选择行者
  // ============================================================
  V.select = function (S) {
    const p = S.profile; const sel = S.select;
    const panels = E.CharacterList.map((id, i) => {
      const ch = E.CharacterDB[id]; const r = E.RelicDB[ch.starterRelic];
      const picked = sel.charId === id;
      return '<button type="button" class="char-panel cls-' + ch.id + (picked ? ' is-selected' : '') + '" data-action="select-char" data-char="' + id + '" aria-pressed="' + picked + '">'
        + '<span class="char-panel-top"><span class="char-num">0' + (i + 1) + '</span><span class="char-diff">难度 · ' + ch.difficulty + '</span></span>'
        + '<span class="char-emblem"><span class="char-emblem-ring"></span><span class="char-sigil">' + ch.sigil + '</span></span>'
        + '<span class="char-name">' + ch.name + '</span><span class="char-title">' + ch.title + '</span>'
        + '<span class="char-tagline">' + ch.tagline + '</span>'
        + '<span class="char-mechanics">' + ch.mechanics.map((m) => '<i>' + m + '</i>').join('') + '</span>'
        + '<span class="char-desc">' + ch.desc + '</span>'
        + '<span class="char-quote">' + ch.lore + '</span>'
        + '<span class="char-relic-line"><span class="relic-chip rarity-starter"><span class="relic-chip-inner">' + r.sigil + '</span></span><span><small>初始遗物</small><b>' + r.name + '</b></span></span>'
        + '<span class="char-pick-mark">' + UI.ico('check') + ' 已选择</span>'
        + '</button>';
    }).join('');
    const ch = E.CharacterDB[sel.charId]; const relic = E.RelicDB[ch.starterRelic]; const act = E.Acts[0];
    const asc = sel.asc || 0;
    const activeAsc = asc > 0 ? E.Meta.ASCENSIONS.slice(0, asc).map((a) => U.roman(a.level) + ' ' + a.name).join(' · ') : '标准远征 · 无额外试炼';
    const ascNote = p.ascensionMax <= 0 ? '完成一次远征后解锁' : asc > 0 ? E.Meta.ASCENSIONS[asc - 1].desc + '（累计生效）' : '已解锁 0 ~ ' + p.ascensionMax + ' 级';
    return '<div class="screen select-screen">'
      + '<header class="page-head"><button type="button" class="icon-btn" data-action="goto-title" aria-label="返回标题">' + UI.ico('back') + '</button>'
      + '<div class="page-title"><small>CHOOSE YOUR WALKER</small><h2>选择你的行者</h2></div>'
      + '<div class="page-head-right"><span class="ember-balance">' + UI.ico('spark') + '<b>' + p.embers + '</b><small>星火</small></span>'
      + '<button type="button" class="icon-btn" data-action="open-settings" aria-label="设置">' + UI.ico('gear') + '</button></div></header>'
      + '<div class="select-grid">' + panels + '</div>'
      + '<div class="select-bottom panel">'
      + '<div class="select-summary"><div class="select-chosen cls-' + ch.id + '"><span class="small-sigil">' + ch.sigil + '</span><div><small>已选择</small><b>' + ch.name + ' · ' + ch.title + '</b><div class="select-relic">' + relic.name + ' — ' + relic.desc + '</div></div></div>'
      + '<button type="button" class="btn btn-ghost btn-sm" data-action="open-starter-deck">' + UI.ico('cards') + ' 查看初始牌组（' + ch.starterDeck.reduce((n, x) => n + x.count, 0) + '）</button></div>'
      + '<div class="asc-picker"><button type="button" class="icon-btn asc-btn" data-action="asc-minus" aria-label="降低余烬等级" ' + (asc <= 0 ? 'disabled' : '') + '>' + UI.ico('minus') + '</button>'
      + '<div class="asc-info"><small>余烬等级</small><b>' + U.roman(asc) + '</b><span class="asc-names">' + activeAsc + '</span><i>' + ascNote + '</i></div>'
      + '<button type="button" class="icon-btn asc-btn" data-action="asc-plus" aria-label="提高余烬等级" ' + (asc >= p.ascensionMax ? 'disabled' : '') + '>' + UI.ico('plus') + '</button></div>'
      + '<button type="button" class="btn btn-primary btn-xl start-btn" data-action="start-run"><span class="btn-stack"><b>开始远征</b><small>' + act.name + ' · ' + ch.name + (asc > 0 ? ' · 余烬 ' + U.roman(asc) : '') + '</small></span><span class="btn-tail">' + UI.ico('arrow') + '</span></button>'
      + '</div></div>';
  };

  // ============================================================
  //  地图
  // ============================================================
  V.map = function (S) {
    const run = S.run; const map = run.map; const act = E.Acts[run.act]; const avail = E.Map.available(run);
    const Y0 = 62, GAP = 108, W = 800; const H = Y0 + 13 * GAP + 80;
    const xOf = (col) => 100 + col * 200;
    const yOf = (row) => Y0 + row * GAP;
    let edges = '';
    for (const n of Object.values(map.nodes)) {
      const x1 = xOf(n.col), y1 = yOf(n.row);
      for (const nid of n.next) {
        const m = map.nodes[nid]; const x2 = xOf(m.col), y2 = yOf(m.row);
        const open = run.current === n.id;
        const lit = n.visited && m.visited;
        const bend = Math.max(34, (y2 - y1) * 0.5);
        edges += '<path class="map-edge' + (open ? ' is-open' : '') + (lit ? ' is-traversed' : '') + '" d="M ' + x1 + ' ' + (y1 + 30) + ' C ' + x1 + ' ' + (y1 + bend) + ', ' + x2 + ' ' + (y2 - bend) + ', ' + x2 + ' ' + (y2 - 30) + '"/>';
      }
    }
    let nodesHtml = '';
    for (const n of Object.values(map.nodes)) {
      const meta = E.Map.META[n.type]; const isAvail = avail.includes(n.id); const isCurrent = run.current === n.id;
      let tip = meta.name + ' · ' + meta.desc;
      if (n.type === 'boss') {
        const enc = E.Encounters.find((e) => e.id === n.encounterId);
        if (enc && enc.enemies[0] && E.EnemyDB[enc.enemies[0]]) tip = '首领 · ' + E.EnemyDB[enc.enemies[0]].name;
      }
      if (n.visited) tip = (n.type === 'boss' ? '首领' : meta.name) + ' · 已走过';
      else if (!isAvail) tip = meta.name + ' · 尚未连通';
      const cls = 'map-node type-' + n.type + (isAvail ? ' is-available' : '') + (isCurrent ? ' is-current' : '') + (n.visited ? ' is-visited' : '') + (!isAvail && !isCurrent && !n.visited ? ' is-locked' : '');
      nodesHtml += '<button type="button" class="' + cls + '" data-action="map-node" data-id="' + n.id + '" ' + UI.tip(tip) + ' aria-label="' + esc(meta.name) + '" style="left:' + (xOf(n.col) / W * 100).toFixed(2) + '%;top:' + yOf(n.row) + 'px">'
        + '<span class="node-aura"></span><span class="node-core"><span>' + meta.sigil + '</span></span>'
        + (n.visited ? '<span class="node-check">' + UI.ico('check') + '</span>' : '') + '</button>';
    }
    const legend = Object.keys(E.Map.META).map((t) => '<div class="legend-item"><span class="legend-dot type-' + t + '">' + E.Map.META[t].sigil + '</span><span><b>' + E.Map.META[t].name + '</b><small>' + E.Map.META[t].desc.split('。')[0] + '</small></span></div>').join('');
    const st = run.stats;
    return '<div class="screen run-screen map-screen tone-' + act.tone + '">'
      + UI.hud(run) + UI.runSubbar(run)
      + '<div class="map-layout"><aside class="map-aside">'
      + '<div class="act-kicker">' + act.en + '</div><h2 class="act-title">' + act.name + '</h2><div class="ornament"><span></span>' + UI.ico('flame') + '<span></span></div>'
      + '<p class="act-lore">' + esc(act.lore).replace(/\n/g, '<br>') + '</p>'
      + '<div class="map-stats"><div><small>战斗胜利</small><b>' + st.battlesWon + '</b></div><div><small>击败精英</small><b>' + st.elitesSlain + '</b></div><div><small>击败首领</small><b>' + st.bossesSlain + '</b></div></div>'
      + '<div class="map-legend"><div class="panel-title"><small>LEGEND</small><b>图例</b></div>' + legend + '</div>'
      + '<div class="map-tip">' + UI.ico('spark') + ' 点击发光的节点，选择下一步。</div>'
      + '</aside>'
      + '<div class="map-wrap panel"><div class="map-head"><div class="panel-title"><small>THE PATH</small><b>路线图</b></div><span>' + (run.current ? '选择通往下一层的路' : '选择启程的方向') + '</span></div>'
      + '<div class="map-scroll" id="map-scroll"><div class="map-canvas" style="height:' + H + 'px">'
      + '<svg class="map-edges" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' + edges + '</svg>'
      + nodesHtml + '</div></div></div></div></div>';
  };

  // ============================================================
  //  奖励
  // ============================================================
  V.reward = function (S) {
    const run = S.run; const rw = run.reward; if (!rw) return '';
    const complete = E.Reward.isComplete(rw);
    const isBoss = Array.isArray(rw.relicChoices) && rw.relicChoices.length > 0;
    const tone = isBoss ? 'gold' : rw.kind === 'elite' ? 'ember' : rw.kind === 'treasure' ? 'gold' : 'ash';
    const emblem = rw.kind === 'treasure' ? '宝' : isBoss ? '王' : rw.kind === 'elite' ? '精' : '胜';
    const kicker = rw.kind === 'treasure' ? 'TREASURE' : isBoss ? 'VICTORY' : rw.kind === 'elite' ? 'ELITE SLAIN' : 'VICTORY';
    let cardsSection = '';
    if (rw.cards && rw.cards.length) {
      const cardsHtml = rw.cards.map((c, i) => UI.card(c, {
        action: rw.cardDone ? null : 'reward-card', index: i, size: 'reward',
        selected: rw.cardIndex === i, dim: rw.cardDone && rw.cardIndex !== i,
        playable: !rw.cardDone, extraClass: rw.cardDone ? 'is-locked-choice' : ''
      })).join('');
      cardsSection = '<section class="reward-section"><div class="section-heading"><span class="section-index">I</span><div><h3>选择一张牌加入牌组</h3><p>三选一。也可以放弃这次机会，让牌组保持精简。</p></div></div>'
        + '<div class="reward-cards">' + cardsHtml + '</div>'
        + '<div class="reward-choice-note">' + (rw.cardDone ? (rw.skipped ? '你跳过了卡牌奖励。' : '已加入牌组：<b>' + esc(E.Cards.get(rw.cards[rw.cardIndex].id, rw.cards[rw.cardIndex].up).name) + '</b>') : '点击卡牌以选择') + '</div>'
        + (rw.cardDone ? '' : '<button type="button" class="btn btn-ghost btn-sm skip-card-btn" data-action="skip-card">不要卡牌，直接跳过</button>')
        + '</section>';
    }
    let bossSection = '';
    if (isBoss) {
      const choices = rw.relicChoices.map((rid, i) => {
        const r = E.RelicDB[rid]; const picked = rw.relicPicked === rid;
        return '<button type="button" class="boss-relic-choice rarity-' + r.rarity + (picked ? ' is-picked' : '') + (rw.relicDone && !picked ? ' is-dim' : '') + '" data-action="boss-relic" data-index="' + i + '" ' + (rw.relicDone && !picked ? 'disabled' : '') + '>'
          + '<span class="relic-medal rarity-' + r.rarity + '"><span>' + r.sigil + '</span></span>'
          + '<span class="boss-relic-rarity">' + (UI.RARITY_NAMES[r.rarity] || r.rarity) + '遗物</span><b class="boss-relic-name">' + r.name + '</b>'
          + '<span class="boss-relic-desc">' + r.desc + '</span>'
          + (picked ? '<span class="picked-label">' + UI.ico('check') + ' 已选择</span>' : (rw.relicDone ? '' : '<span class="picked-label ghost">选择</span>'))
          + '</button>';
      }).join('');
      bossSection = '<section class="reward-section boss-relic-section"><div class="section-heading"><span class="section-index">II</span><div><h3>选择一件首领遗物</h3><p>它将陪伴你走完余下的远征。选择后不可更改。</p></div></div>'
        + '<div class="boss-relic-choices">' + choices + '</div></section>';
    }
    const gains = [];
    gains.push('<span class="gain-chip gain-gold">' + UI.ico('coin') + ' <b>+' + rw.gold + '</b> 金币</span>');
    if (rw.relic) gains.push('<span class="gain-chip gain-relic">' + UI.ico('spark') + ' 获得遗物 <b>' + E.RelicDB[rw.relic].name + '</b></span>');
    if (rw.relicPicked) gains.push('<span class="gain-chip gain-relic">' + UI.ico('spark') + ' 获得遗物 <b>' + E.RelicDB[rw.relicPicked].name + '</b></span>');
    if (rw.potion) gains.push('<span class="gain-chip gain-potion">' + UI.ico('potion') + ' 获得药剂 <b>' + E.PotionDB[rw.potion].name + '</b></span>');
    const contLabel = isBoss && run.act >= 2 ? '完成远征' : run.reward.kind === 'boss' ? '深入下一幕' : '继续前进';
    return '<div class="screen run-screen reward-screen">'
      + UI.hud(run) + UI.runSubbar(run)
      + '<div class="reward-scroll"><div class="reward-wrap">'
      + '<div class="reward-head"><div class="reward-emblem tone-' + tone + '"><span>' + emblem + '</span></div><div class="reward-heading"><small>' + kicker + '</small><h2>' + rw.title + '</h2><div class="ornament"><span></span>' + UI.ico('flame') + '<span></span></div><p>你从灰烬里带走了什么。</p></div></div>'
      + '<div class="reward-gains">' + gains.join('') + '</div>'
      + (rw.relic ? '<div class="reward-relic-show">' + UI.relicTile(rw.relic, { extraClass: 'is-gained' }) + '</div>' : '')
      + cardsSection + bossSection
      + '<div class="reward-continue"><button type="button" class="btn btn-primary btn-xl" data-action="reward-continue" ' + (complete ? '' : 'disabled') + '><span class="btn-stack"><b>' + contLabel + '</b><small>' + (complete ? '继续向前' : !rw.cardDone ? '选择一张牌或跳过' : '请选择一件首领遗物') + '</small></span><span class="btn-tail">' + UI.ico('arrow') + '</span></button></div>'
      + '</div></div></div>';
  };

  // ============================================================
  //  商店
  // ============================================================
  V.shop = function (S) {
    const run = S.run; const shop = run.shop; if (!shop) return '';
    const cardItems = shop.cards.map((it, i) => {
      const sold = it.sold; const afford = run.gold >= it.price;
      const priceBtn = '<button type="button" class="price-btn' + (!afford && !sold ? ' cannot-afford' : '') + '" data-action="buy-card" data-index="' + i + '" ' + (sold || !afford ? 'disabled' : '') + '>' + (sold ? '已售出' : UI.ico('coin') + ' ' + it.price + ' <span>购买</span>') + '</button>';
      return '<div class="shop-card' + (sold ? ' is-sold' : '') + '">' + UI.card({ id: it.id, up: it.up }, { size: 'shop' }) + priceBtn + '</div>';
    }).join('');
    const relicItems = shop.relics.map((it, i) => {
      const sold = it.sold; const afford = run.gold >= it.price;
      return '<div class="shop-relic' + (sold ? ' is-sold' : '') + '">' + UI.relicTile(it.id, { extraClass: 'is-shop' })
        + '<button type="button" class="price-btn' + (!afford && !sold ? ' cannot-afford' : '') + '" data-action="buy-relic" data-index="' + i + '" ' + (sold || !afford ? 'disabled' : '') + '>' + (sold ? '已售出' : UI.ico('coin') + ' ' + it.price + ' <span>购买</span>') + '</button></div>';
    }).join('');
    const potionItems = shop.potions.map((it, i) => {
      const sold = it.sold; const afford = run.gold >= it.price; const room = E.Run.potionSlotsFree(run) > 0;
      return '<div class="shop-potion' + (sold ? ' is-sold' : '') + '">' + UI.potionTile(it.id)
        + '<button type="button" class="price-btn' + (!afford || !room ? ' cannot-afford' : '') + '" data-action="buy-potion" data-index="' + i + '" ' + (sold || !afford || !room ? 'disabled' : '') + '>' + (sold ? '已售出' : UI.ico('coin') + ' ' + it.price + ' <span>' + (room ? '购买' : '药剂栏已满') + '</span>') + '</button></div>';
    }).join('');
    const remDisabled = shop.removeUsed || run.gold < shop.removePrice;
    return '<div class="screen run-screen shop-screen">'
      + UI.hud(run) + UI.runSubbar(run)
      + '<div class="shop-scroll"><div class="shop-wrap">'
      + '<div class="shop-head"><div class="shop-keeper"><div class="keeper-medallion"><span>商</span></div><div><small>THE WANDERING MERCHANT</small><h2>流浪商栈</h2><p>“金币是好东西。它不问你从哪来，也不问你今晚会不会死。”</p></div></div>'
      + '<button type="button" class="btn btn-ghost leave-btn" data-action="leave-shop">' + UI.ico('back') + ' 离开商店</button></div>'
      + '<section class="shop-section"><div class="section-heading"><span class="section-index">I</span><div><h3>卡牌</h3><p>为牌组添一点新的可能。每张牌只此一张。</p></div></div><div class="shop-cards">' + cardItems + '</div></section>'
      + '<section class="shop-section"><div class="section-heading"><span class="section-index">II</span><div><h3>遗物</h3><p>遗物的力量会在整场远征中生效。</p></div></div><div class="shop-relics">' + relicItems + '</div></section>'
      + '<section class="shop-section shop-two-col"><div><div class="section-heading"><span class="section-index">III</span><div><h3>药剂</h3><p>战斗中的一次转机。</p></div></div><div class="shop-potions">' + potionItems + '</div></div>'
      + '<div><div class="section-heading"><span class="section-index">IV</span><div><h3>移除一张牌</h3><p>让牌组更精简。每次光顾只能使用一次，之后价格会上涨。</p></div></div>'
      + '<div class="shop-remove panel"><div class="shop-remove-icon">' + UI.ico('flame') + '</div><div class="shop-remove-copy"><b>让炉火吞掉一段记忆</b><span>从牌组中永久移除一张牌。</span></div><button type="button" class="price-btn" data-action="shop-remove" ' + (remDisabled ? 'disabled' : '') + '>' + (shop.removeUsed ? '已使用' : UI.ico('coin') + ' ' + shop.removePrice + ' <span>移除</span>') + '</button></div></div></section>'
      + '<div class="shop-foot"><button type="button" class="btn btn-outline" data-action="leave-shop">' + UI.ico('arrow') + ' 离开商店，继续赶路</button></div>'
      + '</div></div></div>';
  };

  // ============================================================
  //  营火
  // ============================================================
  V.rest = function (S) {
    const run = S.run; const rate = run.ascension >= 6 ? 0.24 : 0.30; const healAmount = Math.max(1, Math.floor(run.maxHp * rate));
    const hasUpgrade = run.deck.some((i) => !i.up && E.Cards.isUpgradeable(i.id));
    const canRemove = run.deck.length > 1;
    return '<div class="screen run-screen rest-screen">'
      + UI.hud(run) + UI.runSubbar(run)
      + '<div class="rest-wrap"><div class="rest-hero"><div class="rest-fire" aria-hidden="true"><span class="fire-glow"></span><span class="fire-layer f1"></span><span class="fire-layer f2"></span><span class="fire-layer f3"></span><span class="fire-sparks">' + UI.ico('flame') + '</span></div>'
      + '<small>THE CAMPFIRE</small><h2>营火</h2><p>火焰不大，但足够照亮你手里的牌。<br>只够做一件事。</p></div>'
      + '<div class="rest-options">'
      + '<button type="button" class="rest-option" data-action="rest-heal"><span class="rest-opt-icon i-heal">' + UI.ico('heart') + '</span><span class="rest-opt-kicker">REST</span><span class="rest-opt-name">休息</span><span class="rest-opt-desc">合上眼，听一会儿木柴的噼啪声。回复 <b>' + healAmount + '</b> 点生命（最大生命的 ' + Math.round(rate * 100) + '%）。</span><span class="rest-opt-state">当前生命 ' + run.hp + ' / ' + run.maxHp + '</span><span class="rest-opt-go">坐下歇息 ' + UI.ico('arrow') + '</span></button>'
      + '<button type="button" class="rest-option" data-action="rest-upgrade" ' + (hasUpgrade ? '' : 'disabled') + '><span class="rest-opt-icon i-forge">' + UI.ico('hammer') + '</span><span class="rest-opt-kicker">FORGE</span><span class="rest-opt-name">锻造</span><span class="rest-opt-desc">把一张牌放在炭火上重新淬炼。选择牌组中的一张牌，将其<b>升级</b>。</span><span class="rest-opt-state">' + (hasUpgrade ? '牌组中有可升级的牌' : '牌组中已没有可升级的牌') + '</span><span class="rest-opt-go">挑选一张牌 ' + UI.ico('arrow') + '</span></button>'
      + '<button type="button" class="rest-option" data-action="rest-remove" ' + (canRemove ? '' : 'disabled') + '><span class="rest-opt-icon i-remember">' + UI.ico('spark') + '</span><span class="rest-opt-kicker">FORGET</span><span class="rest-opt-name">深想</span><span class="rest-opt-desc">把一段记忆交给火焰，让牌组更精简。从牌组中<b>移除一张牌</b>，最大生命 -4。</span><span class="rest-opt-state">当前最大生命 ' + run.maxHp + (run.maxHp <= 14 ? '（已无法再失去）' : '') + '</span><span class="rest-opt-go">舍弃一段记忆 ' + UI.ico('arrow') + '</span></button>'
      + '</div><div class="rest-foot">' + UI.ico('hourglass') + ' 只能选择一项。选择后便不能再回头。</div></div></div>';
  };

  // ============================================================
  //  奇遇
  // ============================================================
  V.event = function (S) {
    const run = S.run; const st = run.event; if (!st) return '';
    const ev = E.EventDB[st.id]; const tone = ev.tone || 'gold';
    let body = '';
    if (!st.resolved) {
      body = '<div class="event-options">' + ev.options.map((op, i) => {
        const can = E.Run.canEventOption(run, i);
        return '<button type="button" class="event-option" data-action="event-option" data-index="' + i + '" ' + (can ? '' : 'disabled') + '>'
          + '<span class="event-opt-mark">' + (can ? UI.ico('arrow') : UI.ico('lock')) + '</span>'
          + '<span class="event-opt-copy"><b>' + esc(op.text) + '</b><small>' + esc(op.hint || '') + '</small></span>'
          + (can ? '' : '<span class="event-opt-locked">条件不足</span>') + '</button>';
      }).join('') + '</div>';
    } else {
      body = '<div class="event-result"><span class="event-result-mark">' + UI.ico('spark') + '</span><div><small>OUTCOME</small><p>' + st.result + '</p></div></div>'
        + '<div class="event-continue"><button type="button" class="btn btn-primary btn-lg" data-action="event-continue"><span class="btn-stack"><b>继续前进</b><small>把这段遭遇留在身后</small></span><span class="btn-tail">' + UI.ico('arrow') + '</span></button></div>';
    }
    return '<div class="screen run-screen event-screen">'
      + UI.hud(run) + UI.runSubbar(run)
      + '<div class="event-scroll"><div class="event-wrap tone-' + tone + '">'
      + '<div class="event-art"><div class="event-art-glow"></div><div class="event-medallion"><span class="event-medallion-ring"></span><span class="event-sigil">' + esc(ev.sigil) + '</span></div><div class="event-art-caption"><small>ENCOUNTER</small><span>奇遇</span></div></div>'
      + '<div class="event-panel panel"><div class="event-head"><small>' + (ev.act === 0 ? 'A WAYSIDE ENCOUNTER' : 'ACT ' + U.roman(ev.act) + ' · ENCOUNTER') + '</small><h2>' + esc(ev.title) + '</h2><div class="ornament"><span></span>' + UI.ico('flame') + '<span></span></div></div>'
      + '<p class="event-text">' + esc(ev.text).replace(/\n/g, '<br>') + '</p>' + body + '</div></div></div></div>';
  };

  // ============================================================
  //  结算
  // ============================================================
  V.summary = function (S) {
    const run = S.run; const r = run.result; if (!r) return '';
    const ch = E.CharacterDB[run.characterId]; const act = E.Acts[Math.min(2, r.act)];
    const win = r.outcome === 'victory'; const abandon = r.outcome === 'abandoned';
    const title = win ? '余烬未熄' : abandon ? '暂别余烬' : '灯火熄灭';
    const kicker = win ? 'THE FLAME ENDURES' : abandon ? 'A PAUSE IN THE DARK' : 'THE LIGHT FADES';
    const line = win ? '王座在身后坍塌，你带着最后一簇火走了出来。<br>这一次，黑夜没能等到你熄灭。'
      : abandon ? '你吹熄了手中的火，决定稍后再来。<br>灰烬不会逃走，王座也不会。'
      : '火焰熄灭了，但余温还在。<br>下一次，你会带着更合适的牌回来。';
    const emblem = win ? '王' : abandon ? '熄' : '烬';
    const s = r.stats;
    const tiles = [
      ['行者', ch.name], ['余烬等级', U.roman(run.ascension)], ['抵达', '第 ' + (r.act + 1) + ' 幕 · ' + r.floor + ' 步'],
      ['战斗胜利', s.battlesWon], ['击败精英', s.elitesSlain], ['击败首领', s.bossesSlain],
      ['打出卡牌', s.cardsPlayed], ['累计回合', s.turns], ['单次最高伤害', s.maxHit],
      ['造成伤害', s.damageDealt], ['承受伤害', s.damageTaken], ['最终牌组', run.deck.length + ' 张']
    ];
    const ach = (S.summaryNewAchievements || []);
    const achHtml = ach.length ? '<div class="summary-achievements"><div class="summary-ach-head">' + UI.ico('star') + ' 新成就解锁</div>' + ach.map((a) => '<div class="summary-ach"><b>' + a.name + '</b><span>' + a.desc + '</span><em>+' + a.reward + ' 星火</em></div>').join('') + '</div>' : '';
    return '<div class="screen summary-screen ' + (win ? 'is-victory' : 'is-defeat') + '">'
      + '<div class="summary-scroll"><div class="summary-wrap">'
      + '<div class="summary-head"><div class="summary-emblem tone-' + (win ? 'gold' : abandon ? 'ash' : 'ember') + '"><span>' + emblem + '</span></div><small>' + kicker + '</small><h1>' + title + '</h1><div class="ornament"><span></span>' + UI.ico('flame') + '<span></span></div><p>' + line + '</p></div>'
      + '<div class="summary-score panel"><div class="score-main"><small>远征评分</small><b>' + r.score + '</b></div><div class="score-embers"><small>带回星火</small><b>' + UI.ico('spark') + ' +' + r.embersEarned + '</b><span>现有 ' + S.profile.embers + ' 星火</span></div><div class="score-route"><small>' + (win ? '远征终点' : '止步之地') + '</small><b>' + act.name + '</b><span>' + ch.name + (run.ascension > 0 ? ' · 余烬 ' + U.roman(run.ascension) : '') + '</span></div></div>'
      + '<div class="summary-tiles">' + tiles.map((t) => '<div class="summary-tile"><small>' + t[0] + '</small><b>' + t[1] + '</b></div>').join('') + '</div>'
      + achHtml
      + '<div class="summary-card-preview">' + UI.card({ id: run.deck[0].id, up: run.deck[0].up }, { size: 'small', extraClass: 'summary-card' }) + UI.card({ id: run.deck[Math.min(1, run.deck.length - 1)].id, up: run.deck[Math.min(1, run.deck.length - 1)].up }, { size: 'small', extraClass: 'summary-card' }) + '</div>'
      + '<div class="summary-actions"><button type="button" class="btn btn-primary btn-lg" data-action="summary-again"><span class="btn-stack"><b>再启远征</b><small>' + ch.name + ' · 新的灰烬边境</small></span><span class="btn-tail">' + UI.ico('flame') + '</span></button>'
      + '<button type="button" class="btn btn-outline" data-action="summary-deck">' + UI.ico('cards') + ' 查看最终牌组</button>'
      + '<button type="button" class="btn btn-ghost" data-action="summary-title">' + UI.ico('back') + ' 返回大厅</button></div>'
      + '</div></div></div>';
  };
})();
