/* 应用状态、路由、交互与存档 */
(function () {
  'use strict';
  const E = globalThis.Ember;
  const U = E.U; const UI = E.UI; const C = E.Combat;
  const V = E.Screens; const CV = E.CombatView;
  const esc = U.escapeHtml;
  const KEY = 'emberbound_save_v1';
  const S = (E.AppState = {
    screen: 'title', profile: null, run: null,
    select: { charId: 'ember', asc: 0 },
    compendium: { tab: 'cards', filter: 'all' },
    modal: null, targeting: null, busy: false, fxSeq: 0,
    summaryNewAchievements: [], _turnTimer: null, _saveWarned: false
  });

  // ============================================================
  //  粒子背景
  // ============================================================
  const P = (E.Particles = {});
  let canvas, ctx, PW = 0, PH = 0, parts = [], pal = [];
  const PALETTES = {
    title: ['#ffb15c', '#ff7b3f', '#ffd88f', '#ffd2a1'],
    ember: ['#ffb15c', '#ff7b3f', '#ffd88f', '#ff9e6b'],
    frost: ['#9bd8ff', '#70b8ee', '#d8ecff', '#bfc5ff'],
    shade: ['#c5a6ff', '#a482ef', '#e3d0ff', '#ffb68f'],
    gold: ['#ffe0a0', '#e8bd6d', '#ffcf7a', '#fff0c8'],
    violet: ['#c7a1ff', '#a583ff', '#ffe0aa', '#ffb273'],
    ash: ['#d8b28e', '#c58e66', '#ffc482', '#ffe2b8'],
    blood: ['#ff9b7d', '#e86a5d', '#ffd0a8', '#ffb460']
  };
  P.init = function () {
    canvas = document.getElementById('embers-canvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    P.setTone('title');
    resize(); window.addEventListener('resize', resize);
    parts = [];
    const n = window.innerWidth < 800 ? 34 : 64;
    for (let i = 0; i < n; i++) parts.push(newPart(true));
    requestAnimationFrame(loop);
  };
  function palFor(tone) { return PALETTES[tone] || PALETTES.title; }
  function newPart(initial) {
    const col = pal[Math.floor(Math.random() * pal.length)] || '#ffb15c';
    return {
      x: Math.random() * PW, y: initial ? Math.random() * PH : PH + Math.random() * 50,
      r: 0.6 + Math.random() * 2.3, vy: -(0.12 + Math.random() * 0.5), vx: (Math.random() - 0.5) * 0.28,
      ph: Math.random() * Math.PI * 2, tw: 0.5 + Math.random() * 1.4, col, a: 0.18 + Math.random() * 0.5
    };
  }
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    PW = window.innerWidth; PH = window.innerHeight;
    canvas.width = Math.floor(PW * dpr); canvas.height = Math.floor(PH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  P.setTone = function (tone) {
    pal = palFor(tone);
    if (parts.length) for (const p of parts) { p.col = pal[Math.floor(Math.random() * pal.length)]; }
  };
  function loop(t) {
    if (!ctx) return;
    ctx.clearRect(0, 0, PW, PH);
    const time = t / 1000;
    for (const p of parts) {
      p.y += p.vy; p.x += p.vx + Math.sin(time * 0.7 + p.ph) * 0.14;
      if (p.y < -20) { Object.assign(p, newPart(false)); p.y = PH + 12; }
      if (p.x < -20) p.x = PW + 20; if (p.x > PW + 20) p.x = -20;
      const flicker = 0.55 + 0.45 * Math.sin(time * p.tw + p.ph);
      ctx.globalAlpha = p.a * flicker;
      ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      if (p.r > 1.6) { ctx.globalAlpha *= 0.35; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 2.6, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(loop);
  }

  // ============================================================
  //  存档
  // ============================================================
  function loadProfile() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return E.Meta.normalize(JSON.parse(raw));
    } catch (e) { /* ignore broken saves */ }
    return E.Meta.defaultProfile();
  }
  function saveGame(opts) {
    opts = opts || {};
    if (!S.profile) return;
    if (S.run) {
      if (!S.run.result) S.profile.currentRun = S.run;
      else if (S.profile.currentRun === S.run) S.profile.currentRun = null;
    }
    // 清理已结束但仍在档案里的远征
    if (S.profile.currentRun && S.profile.currentRun.result && S.profile.currentRun.result.applied) {
      S.profile.currentRun = null;
    }
    const rr = S.profile.currentRun;
    if (rr && !rr.result) {
      rr.rng = rr.rng || U.rng.create(rr.seed);
      if (rr.combat) rr.combat.rng = rr.rng;
      E.Meta.syncDiscoveries(S.profile, rr);
      if (!opts.quiet) {
        const newly = E.Meta.evaluateAchievements(S.profile, rr);
        if (newly.length) announceAchievements(newly);
      }
    }
    try { localStorage.setItem(KEY, JSON.stringify(S.profile)); }
    catch (e) {
      if (!S._saveWarned) { S._saveWarned = true; UI.toast('浏览器禁止了本地存储，本次进度不会被保留', 'error'); }
    }
  }
  function announceAchievements(list) {
    list.forEach((a, i) => setTimeout(() => UI.toast('成就解锁：' + a.name + ' · 星火 +' + a.reward, 'achieve'), i * 420));
  }
  function hydrateRun(run) {
    if (!run) return;
    if (!run.rng) run.rng = U.rng.create(run.seed || 1);
    if (run.combat) run.combat.rng = run.rng;
  }

  // ============================================================
  //  渲染
  // ============================================================
  function themeForScreen() {
    if (S.screen === 'title') return 'title';
    if (S.screen === 'select') return S.select.charId;
    if (S.screen === 'compendium' || S.screen === 'altar') return 'gold';
    if (S.screen === 'summary') return (S.run && S.run.result && S.run.result.outcome === 'victory') ? 'gold' : 'ash';
    if (S.run) {
      const a = E.Acts[S.run.act] || E.Acts[0];
      return a.tone;
    }
    return 'title';
  }
  function render() {
    let html = '';
    try {
      switch (S.screen) {
        case 'title': html = V.title(S); break;
        case 'select': html = V.select(S); break;
        case 'map': html = V.map(S); break;
        case 'combat': html = CV.render(S); break;
        case 'reward': html = V.reward(S); break;
        case 'shop': html = V.shop(S); break;
        case 'rest': html = V.rest(S); break;
        case 'event': html = V.event(S); break;
        case 'summary': html = V.summary(S); break;
        case 'compendium': html = V.compendium(S); break;
        case 'altar': html = V.altar(S); break;
        default: html = '<div class="screen"><h1>迷路了</h1></div>';
      }
    } catch (e) {
      console.error(e);
      html = '<div class="screen error-screen"><h2>火焰闪了一下</h2><p>界面渲染时遇到了一点问题。</p><pre>' + U.escapeHtml(e.stack || String(e)) + '</pre><button type="button" class="btn btn-primary" data-action="return-title">返回标题</button></div>';
    }
    document.getElementById('scene').innerHTML = html;
    renderOverlay();
    const theme = themeForScreen();
    document.body.dataset.screen = S.screen;
    document.body.dataset.theme = theme;
    P.setTone(theme);
    if (S.screen === 'combat') CV.afterRender();
    if (S.screen === 'map') scrollMap();
  }
  function renderOverlay() {
    const ov = document.getElementById('overlay');
    if (!S.modal) { ov.innerHTML = ''; ov.classList.remove('is-open'); S._overlayKey = ''; return; }
    const key = S.modal.type + '|' + (S.modal.purpose || '') + '|' + (S.modal.title || '');
    const oldBody = ov.querySelector('.modal-body');
    const oldScroll = oldBody ? oldBody.scrollTop : 0;
    ov.classList.add('is-open');
    ov.innerHTML = '<div class="modal-backdrop" data-action="modal-backdrop"></div><div class="modal-panel" role="dialog" aria-modal="true">' + modalHtml() + '</div>';
    if (key === S._overlayKey) {
      const body = ov.querySelector('.modal-body');
      if (body) body.scrollTop = oldScroll;
    }
    S._overlayKey = key;
  }
  function scrollMap() {
    const sc = document.getElementById('map-scroll'); if (!sc) return;
    const focus = sc.querySelector('.map-node.is-available') || sc.querySelector('.map-node.is-current');
    if (focus) sc.scrollTop = Math.max(0, focus.offsetTop - sc.clientHeight * 0.55);
  }
  function openModal(modal) { S.modal = modal; renderOverlay(); }
  function closeModal() { S.modal = null; renderOverlay(); }

  function modalShell(title, kicker, body, wide) {
    return '<div class="modal-head"><div><small>' + (kicker || 'EMBERBOUND') + '</small><h2>' + title + '</h2></div><button type="button" class="icon-btn modal-close" data-action="close-modal" aria-label="关闭">' + UI.ico('close') + '</button></div><div class="modal-divider"><span></span>' + UI.ico('spark') + '<span></span></div><div class="modal-body' + (wide ? ' is-wide' : '') + '">' + body + '</div>';
  }
  function deckModal(opts) {
    // opts: {title, kicker, subtitle, cards, mode:'view'|'choose', purpose, selectedUid}
    const m = Object.assign({ type: 'deck', mode: 'view', purpose: null, selectedUid: null, cards: [] }, opts);
    if (m.mode === 'view') {
      const cardsHtml = m.cards.length ? m.cards.map((inst) => UI.card(inst, { size: 'modal' })).join('') : '<div class="deck-empty">这里空空如也。</div>';
      const body = '<p class="modal-sub">' + (m.subtitle || ('共 ' + m.cards.length + ' 张牌')) + '</p><div class="modal-card-grid">' + cardsHtml + '</div><div class="modal-actions"><button type="button" class="btn btn-primary" data-action="close-modal">收起</button></div>';
      openModal(Object.assign(m, { html: null }));
    } else {
      const cardsHtml = m.cards.length ? m.cards.map((inst) => UI.card(inst, { action: 'modal-card', size: 'modal', selected: m.selectedUid === inst.uid, aria: E.Cards.fromInst(inst).name })).join('') : '<div class="deck-empty">没有符合条件的牌。</div>';
      const canConfirm = !!m.selectedUid;
      const body = '<p class="modal-sub">' + (m.subtitle || '点击选择一张牌。') + '</p><div class="modal-card-grid is-choosing">' + cardsHtml + '</div><div class="modal-actions"><button type="button" class="btn btn-primary" data-action="modal-confirm" ' + (canConfirm ? '' : 'disabled') + '>' + (m.confirmLabel || '确认选择') + '</button><button type="button" class="btn btn-ghost" data-action="close-modal">取消</button></div>';
      openModal(Object.assign(m, { html: null }));
    }
  }
  function showDeck(cards, title, subtitle) {
    // 按费用 / 名称排序，方便查阅
    const sorted = cards.slice().sort((a, b) => {
      const da = E.Cards.get(a.id, a.up), db = E.Cards.get(b.id, b.up);
      const t = { attack: 0, skill: 1, power: 2, curse: 3, status: 4 }[da.type] - { attack: 0, skill: 1, power: 2, curse: 3, status: 4 }[db.type];
      return t || da.cost - db.cost || da.name.localeCompare(db.name, 'zh-Hans-CN');
    });
    deckModal({ title: title || '牌组', kicker: 'YOUR DECK', subtitle: subtitle || ('共 ' + cards.length + ' 张牌 — 点击可查看的牌面'), cards: sorted, mode: 'view' });
  }

  function statusHelpHtml() {
    return Object.keys(E.StatusDB).map((k) => {
      const s = E.StatusDB[k];
      return '<div class="help-status"><span class="status-chip status-' + k + '"><i>' + s.sigil + '</i></span><div><b>' + s.name + '</b><small>' + s.desc + '</small></div></div>';
    }).join('');
  }
  function modalHtml() {
    const m = S.modal; if (!m) return '';
    if (m.type === 'deck') {
      if (m.mode === 'view') {
        return modalShell(esc(m.title), m.kicker || 'CARDS', '<p class="modal-sub">' + (m.subtitle || ('共 ' + m.cards.length + ' 张牌')) + '</p><div class="modal-card-grid">' + (m.cards.length ? m.cards.map((inst) => UI.card(inst, { size: 'modal' })).join('') : '<div class="deck-empty">这里空空如也。</div>') + '</div><div class="modal-actions"><button type="button" class="btn btn-primary" data-action="close-modal">收起</button></div>', true);
      }
      const cardsHtml = m.cards.length ? m.cards.map((inst) => UI.card(inst, { action: 'modal-card', size: 'modal', selected: m.selectedUid === inst.uid, aria: E.Cards.fromInst(inst).name })).join('') : '<div class="deck-empty">没有符合条件的牌。</div>';
      return modalShell(esc(m.title), m.kicker || 'CHOOSE A CARD', '<p class="modal-sub">' + (m.subtitle || '点击选择一张牌。') + '</p><div class="modal-card-grid is-choosing">' + cardsHtml + '</div><div class="modal-actions"><button type="button" class="btn btn-primary" data-action="modal-confirm" ' + (m.selectedUid ? '' : 'disabled') + '>' + (m.confirmLabel || '确认选择') + '</button><button type="button" class="btn btn-ghost" data-action="close-modal">取消</button></div>', true);
    }
    if (m.type === 'help' || m.type === 'tutorial') {
      const body = '<div class="help-grid"><section class="help-card"><h3>' + UI.ico('flame') + ' 目标</h3><p>带着一位行者穿过三幕试炼——<b>灰烬边境</b>、<b>永夜回廊</b>、<b>烬海王座</b>，击败每一幕的首领。每次远征都会遇到不同的地图、敌人与奇遇。</p><p>倒下并不意味着白费：你带回来的<b>星火</b>可以在余烬祭坛兑换永久天赋。</p></section>'
        + '<section class="help-card"><h3>' + UI.ico('sword') + ' 出牌与能量</h3><p>每回合有 <b>3 点能量</b>，打出卡牌需要支付左上角的费用。手牌左上角是你的能量，右下角是抽牌堆 / 弃牌堆 / 消耗堆。</p><p>回合结束时，未打出的手牌进入弃牌堆（带「保留」的牌除外），你的格挡清零；敌人会按照头顶的<b>意图</b>行动，然后你抽 5 张新牌。</p><p><b>点击手牌</b>：不需要目标的牌直接生效；需要目标的牌会进入选敌状态，再点击发光的敌人。<kbd>数字键 1-9</kbd> 也可以出牌，<kbd>E</kbd> 或 <kbd>空格</kbd> 结束回合，<kbd>Esc</kbd> 取消选择或打开暂停菜单。</p></section>'
        + '<section class="help-card"><h3>' + UI.ico('shield') + ' 意图与格挡</h3><p>敌人头顶的意图会实时计算力量、虚弱、易伤：<b>剑</b> 是攻击，<b>盾</b> 是格挡，<b>向上箭头</b> 是强化，<b>向下箭头</b> 是削弱，<b>雪花</b> 表示被眩晕。攻击意图显示的是你实际会受到的伤害（若有多段，显示每段伤害×次数）。</p><p>格挡会先于生命被消耗，但只持续到你的下个回合开始——除非你拥有「壁垒」或「不化冰晶」。</p></section>'
        + '<section class="help-card"><h3>' + UI.ico('cards') + ' 构筑与前进</h3><p>战斗胜利后从三张牌中选一张加入牌组，也可以跳过；精英与宝箱会给予遗物；营火可以回血、升级一张牌，或牺牲 4 点最大生命移除一张牌；商店用金币补强。</p><p>留意路线：精英更强，但奖励更丰厚；牌组越精简，越容易抽到关键牌。</p></section></div>'
        + (m.type === 'help'
          ? '<section class="help-status-section"><h3>状态一览</h3><div class="help-status-grid">' + statusHelpHtml() + '</div></section>'
          : '<p class="help-footnote">战斗时，把鼠标停在敌人的意图、状态或遗物图标上，就能看到详细说明。</p>')
        + '<div class="modal-actions"><button type="button" class="btn btn-primary btn-lg" data-action="close-modal">' + (m.type === 'tutorial' ? '点燃第一根蜡烛' : '知道了，继续前行') + '</button></div>';
      return modalShell(m.type === 'tutorial' ? '欢迎来到余烬牌局' : '玩法说明', m.type === 'tutorial' ? 'A QUICK GUIDE' : 'HOW TO PLAY', body, true);
    }
    if (m.type === 'settings') {
      const st = S.profile.settings;
      const body = '<div class="settings-list"><div class="setting-row"><span><b>音效</b><small>出牌、命中、金币与界面提示音</small></span><button type="button" class="toggle-btn' + (st.sfx ? ' is-on' : '') + '" data-action="toggle-setting" data-key="sfx" aria-pressed="' + st.sfx + '"><i></i>' + (st.sfx ? '开启' : '关闭') + '</button></div>'
        + '<div class="setting-row"><span><b>氛围低鸣</b><small>持续的微弱炉火环境音</small></span><button type="button" class="toggle-btn' + (st.music ? ' is-on' : '') + '" data-action="toggle-setting" data-key="music" aria-pressed="' + st.music + '"><i></i>' + (st.music ? '开启' : '关闭') + '</button></div></div>'
        + '<div class="settings-note">存档保存在当前浏览器中。清理浏览器数据会一并清空。</div>'
        + '<div class="modal-actions settings-actions"><button type="button" class="btn btn-ghost" data-action="open-help">' + UI.ico('question') + ' 玩法说明</button><button type="button" class="btn btn-danger-ghost" data-action="ask-reset">重置存档</button><button type="button" class="btn btn-primary" data-action="close-modal">完成</button></div>';
      return modalShell('设置', 'SETTINGS', body, false);
    }
    if (m.type === 'pause') {
      const run = S.run;
      const info = run ? (E.CharacterDB[run.characterId].name + ' · ' + (E.Acts[run.act] || E.Acts[0]).name + ' · 第 ' + run.floor + ' 步') : '';
      const body = '<p class="modal-sub">' + info + '</p><div class="pause-actions"><button type="button" class="btn btn-primary btn-lg" data-action="close-modal">' + UI.ico('flame') + ' 继续游戏</button>'
        + '<button type="button" class="btn btn-outline" data-action="open-help">' + UI.ico('question') + ' 玩法说明</button>'
        + '<button type="button" class="btn btn-outline" data-action="open-settings">' + UI.ico('gear') + ' 设置</button>'
        + '<button type="button" class="btn btn-ghost" data-action="return-title">' + UI.ico('back') + ' 返回大厅 <small>（自动保存）</small></button>'
        + '<button type="button" class="btn btn-danger-ghost" data-action="ask-abandon">放弃本次远征</button></div>'
        + '<div class="pause-note">' + UI.ico('hourglass') + ' 当前远征会自动保存；回到标题后可从「继续远征」接着走。</div>';
      return modalShell('暂停', 'PAUSED', body, false);
    }
    if (m.type === 'confirm') {
      const body = '<p class="confirm-text">' + (m.message || '') + '</p><div class="modal-actions"><button type="button" class="btn ' + (m.danger ? 'btn-danger' : 'btn-primary') + '" data-action="confirm-yes">' + esc(m.confirmLabel || '确认') + '</button><button type="button" class="btn btn-ghost" data-action="close-modal">' + esc(m.cancelLabel || '取消') + '</button></div>';
      return modalShell(esc(m.title || '确认'), m.kicker || 'CONFIRM', body, false);
    }
    return '';
  }

  function modalError(message) {
    const m = S.modal; if (!m) return;
    m.error = message; renderOverlay();
  }

  // ============================================================
  //  远征状态切换
  // ============================================================
  function cancelTurnTimer() {
    if (S._turnTimer) { clearTimeout(S._turnTimer); S._turnTimer = null; }
    S.busy = false;
  }
  function finalizeRun() {
    const run = S.run;
    if (!run || !run.result) return false;
    let newly = [];
    if (!run.result.applied) {
      newly = E.Meta.applyRunResult(S.profile, run);
      S.summaryNewAchievements = newly;
    } else if (!S.summaryNewAchievements) S.summaryNewAchievements = [];
    S.profile.currentRun = null;
    S.screen = 'summary';
    S.modal = null; S.targeting = null; S.busy = false;
    if (S._turnTimer) { clearTimeout(S._turnTimer); S._turnTimer = null; }
    saveGame({ quiet: true });
    E.Audio.play(run.result.outcome === 'victory' ? 'win' : run.result.outcome === 'defeat' ? 'lose' : 'click');
    return true;
  }
  function routeFromRun() {
    const run = S.run;
    if (!run) { S.screen = 'title'; render(); return; }
    if (run.result) { finalizeRun(); render(); return; }
    if (run.phase === 'combat' && !run.combat) run.phase = 'map';
    S.screen = run.phase;
    if (S.screen === 'combat') { S.fxSeq = run.combat.logSeq || 0; S.targeting = null; S.busy = false; }
    render();
  }
  function beginRun(charId, asc) {
    cancelTurnTimer();
    S.modal = null; S.targeting = null; S.summaryNewAchievements = [];
    S.run = E.Run.create(S.profile, charId, asc);
    S.select.charId = charId; S.select.asc = asc;
    S.profile.lastCharacter = charId;
    S.profile.currentRun = S.run;
    S.fxSeq = 0; S.screen = S.run.phase;
    if (!S.profile.tutorialSeen) {
      S.profile.tutorialSeen = true;
      S.modal = { type: 'tutorial' };
    }
    saveGame({ quiet: true });
    E.Audio.play('turn');
    render();
  }

  // ============================================================
  //  战斗操作
  // ============================================================
  function sfxForLogs(entries) {
    if (!entries || !entries.length) return;
    if (entries.some((l) => l.kind === 'heal' && l.unitId === 'player' && l.amount > 0)) { E.Audio.play('heal'); return; }
    if (entries.some((l) => l.kind === 'attack' && l.attacker === 'player' && l.amount > 0)) { E.Audio.play('attack'); return; }
    if (entries.some((l) => l.kind === 'attack' && l.amount > 0)) { E.Audio.play('hit'); return; }
    if (entries.some((l) => l.kind === 'block' && l.unitId === 'player')) { E.Audio.play('block'); return; }
    if (entries.some((l) => l.kind === 'burn' || l.kind === 'poison')) { E.Audio.play('burn'); return; }
  }
  function onCombatAction(c, beforeSeq) {
    const run = S.run;
    const out = E.Run.afterCombat(run);
    S.busy = false;
    if (run.phase === 'combat') {
      S.targeting = null;
      S.screen = 'combat';
      render();
      if (run.combat === c) {
        const entries = c.log.filter((l) => l.seq > beforeSeq);
        CV.spawnFx(c, entries);
        sfxForLogs(entries);
        S.fxSeq = c.logSeq;
      }
      saveGame();
      return;
    }
    S.targeting = null; S.busy = false;
    if (out.outcome === 'win') {
      S.fxSeq = 0; S.screen = 'reward';
      E.Audio.play('win');
      saveGame();
      render();
      return;
    }
    if (out.outcome === 'lose') {
      finalizeRun();
      render();
      return;
    }
    // 理论上不会到这里
    routeFromRun(); saveGame();
  }
  function attemptHand(idx) {
    if (!S.run || S.run.phase !== 'combat' || S.busy) return;
    const c = S.run.combat; if (!c || c.phase !== 'player') return;
    const inst = c.hand[idx]; if (!inst) return;
    const base = C.basePlayable(c, inst);
    if (!base.ok) { UI.toast(base.reason || '现在无法打出', 'info'); E.Audio.play('error'); return; }
    const def = C.getDef(inst);
    if (def.target === 'enemy') {
      if (S.targeting && S.targeting.kind === 'card' && S.targeting.handIndex === idx) S.targeting = null;
      else S.targeting = { kind: 'card', handIndex: idx, needsTarget: true };
      render();
      return;
    }
    playCard(idx, undefined);
  }
  function playCard(idx, uid) {
    if (!S.run || S.run.phase !== 'combat' || S.busy) return;
    const run = S.run; const c = run.combat; if (!c) return;
    const before = c.logSeq;
    E.Audio.play('card');
    const res = C.playCard(c, idx, uid);
    if (!res.ok) { E.Audio.play('error'); UI.toast(res.reason || '无法打出这张牌', 'warn'); if (S.targeting) render(); return; }
    S.targeting = null;
    onCombatAction(c, before);
  }
  function playPotion(slot, uid) {
    if (!S.run || S.run.phase !== 'combat' || S.busy) return;
    const run = S.run; const c = run.combat; if (!c) return;
    const before = c.logSeq;
    const res = C.usePotion(c, run, slot, uid);
    if (!res.ok) { E.Audio.play('error'); UI.toast(res.reason || '现在无法使用', 'warn'); return; }
    S.targeting = null;
    onCombatAction(c, before);
  }
  function endTurn() {
    if (!S.run || S.run.phase !== 'combat' || S.busy) return;
    const run = S.run; const c = run.combat; if (!c || c.phase !== 'player') return;
    S.targeting = null; S.busy = true;
    render();
    E.Audio.play('turn');
    const before = c.logSeq;
    S._turnTimer = setTimeout(() => {
      S._turnTimer = null;
      if (!S.run || S.run.phase !== 'combat' || S.run.combat !== c) return;
      C.endTurn(c);
      onCombatAction(c, before);
    }, 500);
  }

  // ============================================================
  //  确认与选择卡牌后的回调
  // ============================================================
  function confirmDeckChoice(uid) {
    const m = S.modal; if (!m) return;
    const run = S.run;
    if (m.purpose === 'shop-remove') {
      const res = E.Run.shopRemove(run, uid);
      if (!res.ok) { UI.toast(res.reason || '无法移除', 'warn'); return; }
      S.modal = null; render(); saveGame(); E.Audio.play('rest');
      UI.toast('已移除「' + res.name + '」', 'good');
    } else if (m.purpose === 'rest-upgrade') {
      const res = E.Run.restUpgrade(run, uid);
      if (!res.ok) { UI.toast(res.reason || '无法升级', 'warn'); return; }
      S.modal = null; S.screen = 'map'; render(); saveGame(); E.Audio.play('buff');
      UI.toast('「' + res.name + '」升级完成', 'good');
    } else if (m.purpose === 'rest-remove') {
      const res = E.Run.restRemove(run, uid);
      if (!res.ok) { UI.toast(res.reason || '无法移除', 'warn'); return; }
      S.modal = null; S.screen = 'map'; render(); saveGame(); E.Audio.play('rest');
      UI.toast('「' + res.name + '」已被移除 · 最大生命 -4', 'info');
    }
  }

  // ============================================================
  //  交互动作
  // ============================================================
  function openSettings() { openModal({ type: 'settings' }); }
  function openHelp(tutorial) { openModal({ type: tutorial ? 'tutorial' : 'help' }); }
  function returnTitleFromPause() {
    cancelTurnTimer();
    S.modal = null; S.targeting = null;
    if (S.run && !S.run.result) { S.profile.currentRun = S.run; saveGame({ quiet: true }); }
    S.run = null; S.screen = 'title';
    saveGame({ quiet: true });
    render();
  }
  function resetProgress() {
    cancelTurnTimer();
    const fresh = E.Meta.defaultProfile();
    S.profile = fresh; S.run = null; S.modal = null; S.targeting = null; S.summaryNewAchievements = [];
    S.select = { charId: 'ember', asc: 0 }; S.compendium = { tab: 'cards', filter: 'all' };
    E.Audio.applySettings(S.profile.settings);
    saveGame({ quiet: true });
    S.screen = 'title';
    UI.toast('进度已重置', 'info');
    render();
  }
  function handleAction(action, el, e) {
    const run = S.run;
    const ds = el.dataset;
    // 模态框核心动作
    if (action === 'modal-backdrop' || action === 'close-modal') { closeModal(); return; }
    if (action === 'confirm-yes') {
      const cb = S.modal && S.modal.onConfirm; S.modal = null; renderOverlay(); if (cb) cb(); return;
    }
    if (action === 'modal-card') {
      const m = S.modal; if (!m || m.type !== 'deck' || m.mode !== 'choose') return;
      m.selectedUid = ds.uid; renderOverlay(); return;
    }
    if (action === 'modal-confirm') {
      const m = S.modal; if (!m || m.type !== 'deck' || m.mode !== 'choose' || !m.selectedUid) return;
      confirmDeckChoice(m.selectedUid); return;
    }
    if (action === 'toggle-setting') {
      const key = ds.key; if (!['sfx', 'music'].includes(key)) return;
      S.profile.settings[key] = !S.profile.settings[key];
      E.Audio.applySettings(S.profile.settings);
      saveGame({ quiet: true }); renderOverlay(); return;
    }
    if (action === 'open-settings') { openSettings(); return; }
    if (action === 'open-help') { openHelp(false); return; }
    if (action === 'open-menu') { if (S.screen === 'combat' || S.screen === 'map' || S.screen === 'reward' || S.screen === 'shop' || S.screen === 'rest' || S.screen === 'event') openModal({ type: 'pause' }); return; }

    // 标题与元界面
    if (action === 'goto-title') { S.modal = null; S.screen = 'title'; saveGame({ quiet: true }); render(); return; }
    if (action === 'goto-select') {
      S.select.charId = E.CharacterDB[S.profile.lastCharacter] ? S.profile.lastCharacter : 'ember';
      S.select.asc = Math.min(S.select.asc || 0, S.profile.ascensionMax || 0);
      S.screen = 'select'; saveGame({ quiet: true }); render(); return;
    }
    if (action === 'goto-altar') { S.screen = 'altar'; saveGame({ quiet: true }); render(); return; }
    if (action === 'goto-compendium') { S.screen = 'compendium'; render(); return; }
    if (action === 'comp-tab') { S.compendium.tab = ds.tab || 'cards'; S.compendium.filter = 'all'; render(); return; }
    if (action === 'comp-filter') { S.compendium.filter = ds.filter || 'all'; render(); return; }
    if (action === 'buy-talent') {
      const res = E.Meta.buyTalent(S.profile, ds.id);
      if (!res.ok) { UI.toast(res.reason || '无法参悟', 'warn'); E.Audio.play('error'); return; }
      E.Audio.play('relic'); saveGame({ quiet: true }); render(); UI.toast('天赋已提升', 'good'); return;
    }
    if (action === 'continue-run') {
      const rr = S.profile.currentRun;
      if (!rr) { UI.toast('没有可以继续的远征', 'info'); return; }
      hydrateRun(rr); S.run = rr; S.targeting = null; S.busy = false; S.summaryNewAchievements = [];
      if (rr.result) { finalizeRun(); render(); return; }
      if (rr.phase === 'combat' && !rr.combat) rr.phase = 'map';
      S.screen = rr.phase; S.fxSeq = rr.combat ? (rr.combat.logSeq || 0) : 0;
      E.Audio.play('turn'); render(); return;
    }

    // 选角
    if (action === 'select-char') {
      if (!E.CharacterDB[ds.char]) return;
      S.select.charId = ds.char; S.select.asc = Math.min(S.select.asc || 0, S.profile.ascensionMax || 0);
      render(); return;
    }
    if (action === 'asc-minus') { S.select.asc = Math.max(0, (S.select.asc || 0) - 1); render(); return; }
    if (action === 'asc-plus') { S.select.asc = Math.min(S.profile.ascensionMax || 0, (S.select.asc || 0) + 1); render(); return; }
    if (action === 'open-starter-deck') {
      const ch = E.CharacterDB[S.select.charId];
      const cards = [];
      for (const entry of ch.starterDeck) for (let i = 0; i < (entry.count || 1); i++) cards.push({ id: entry.id, up: false });
      deckModal({ title: ch.name + ' · 初始牌组', kicker: 'STARTER DECK', subtitle: '共 ' + cards.length + ' 张牌。战斗胜利后你可以添加更强的牌。', cards, mode: 'view' }); return;
    }
    if (action === 'start-run') {
      const cr = S.profile.currentRun;
      if (cr && !cr.result && !cr.result.applied) {
        openModal({ type: 'confirm', title: '覆盖进行中的远征？', message: '你还有一段未完成的远征（' + E.CharacterDB[cr.characterId].name + ' · ' + (E.Acts[cr.act] || E.Acts[0]).name + ' · 第 ' + cr.floor + ' 步）。开始新的远征会失去它。', confirmLabel: '覆盖并启程', onConfirm: () => beginRun(S.select.charId, S.select.asc || 0) });
      } else {
        beginRun(S.select.charId, S.select.asc || 0);
      }
      return;
    }
    if (action === 'return-title') { returnTitleFromPause(); return; }
    if (action === 'ask-abandon') {
      openModal({ type: 'confirm', title: '放弃本次远征？', message: '你会带着已获得的星火回到大厅，但这段远征将就此结束。', confirmLabel: '熄灭火把，放弃远征', danger: true, onConfirm: () => { cancelTurnTimer(); S.modal = null; E.Run.abandon(S.run); finalizeRun(); render(); } });
      return;
    }
    if (action === 'ask-reset') {
      openModal({ type: 'confirm', title: '重置全部进度？', message: '这会清空星火、天赋、成就、图鉴与当前远征，且无法恢复。', confirmLabel: '确认重置一切', danger: true, onConfirm: resetProgress });
      return;
    }

    // 地图
    if (action === 'map-node') {
      if (!run || run.phase !== 'map') return;
      const id = ds.id;
      if (!E.Map.isAvailable(run, id)) { E.Audio.play('error'); UI.toast('这条路现在走不通', 'info'); return; }
      const res = E.Run.enterNode(run, id);
      if (!res.ok) { UI.toast(res.reason || '无法进入', 'warn'); return; }
      S.targeting = null; S.busy = false;
      if (run.phase === 'combat') { S.fxSeq = run.combat.logSeq || 0; S.screen = 'combat'; E.Audio.play('turn'); render(); }
      else if (run.phase === 'reward' && run.reward && run.reward.relic) { S.fxSeq = 0; S.screen = 'reward'; E.Audio.play('relic'); render(); }
      else { S.screen = run.phase; if (run.phase === 'event' || run.phase === 'shop' || run.phase === 'rest') E.Audio.play('click'); render(); }
      saveGame({ quiet: true });
      return;
    }

    // 通用：牌组 / 牌堆
    if (action === 'open-deck') {
      if (run) showDeck(run.deck, '牌组', '共 ' + run.deck.length + ' 张牌 — 按类型与费用排列。'); return;
    }
    if (action === 'open-pile') {
      if (!run || !run.combat) return;
      const c = run.combat; const pile = ds.pile; const names = { draw: '抽牌堆', discard: '弃牌堆', exhaust: '消耗堆' };
      if (!names[pile]) return;
      const cards = c[pile].slice();
      if (pile === 'draw') cards.sort((a, b) => E.Cards.fromInst(a).name.localeCompare(E.Cards.fromInst(b).name, 'zh-Hans-CN'));
      deckModal({ title: names[pile], kicker: 'COMBAT PILES', subtitle: pile === 'draw' ? '只展示内容，不代表抽牌顺序。共 ' + cards.length + ' 张。' : '共 ' + cards.length + ' 张牌。', cards, mode: 'view' });
      return;
    }

    // 战斗动作
    if (action === 'hand-card') { attemptHand(Number(ds.index)); return; }
    if (action === 'enemy-target') {
      if (!S.targeting || S.busy) return;
      const uid = ds.uid;
      if (S.targeting.kind === 'card') playCard(S.targeting.handIndex, uid);
      else if (S.targeting.kind === 'potion') playPotion(S.targeting.slot, uid);
      return;
    }
    if (action === 'cancel-target') { S.targeting = null; render(); return; }
    if (action === 'use-potion') {
      if (!run || run.phase !== 'combat' || S.busy || run.combat.phase !== 'player') return;
      const slot = Number(ds.slot); const pid = run.potions[slot]; if (!pid) return;
      const def = E.PotionDB[pid];
      if (def.target === 'enemy') {
        if (S.targeting && S.targeting.kind === 'potion' && S.targeting.slot === slot) S.targeting = null;
        else S.targeting = { kind: 'potion', slot, needsTarget: true };
        render(); return;
      }
      playPotion(slot, undefined); return;
    }
    if (action === 'end-turn') { endTurn(); return; }

    // 奖励
    if (action === 'reward-card') {
      if (!run || run.phase !== 'reward') return;
      const res = E.Run.chooseRewardCard(run, Number(ds.index));
      if (!res.ok) { UI.toast(res.reason || '无法选择', 'warn'); return; }
      E.Audio.play('card'); saveGame(); render();
      UI.toast('「' + E.Cards.fromInst(res.inst).name + '」已加入牌组', 'good'); return;
    }
    if (action === 'skip-card') {
      if (!run || run.phase !== 'reward') return;
      E.Run.skipRewardCard(run); saveGame(); render(); return;
    }
    if (action === 'boss-relic') {
      if (!run || run.phase !== 'reward') return;
      const res = E.Run.chooseBossRelic(run, Number(ds.index));
      if (!res.ok) { UI.toast(res.reason || '无法选择', 'warn'); return; }
      E.Audio.play('relic'); saveGame(); render();
      UI.toast('获得首领遗物「' + res.relic.name + '」', 'good'); return;
    }
    if (action === 'reward-continue') {
      if (!run || run.phase !== 'reward') return;
      const res = E.Run.leaveReward(run);
      if (!res.ok) { UI.toast(res.reason || '还不能离开', 'info'); E.Audio.play('error'); return; }
      E.Audio.play('turn');
      if (run.result) { finalizeRun(); render(); return; }
      S.screen = 'map'; S.fxSeq = 0; saveGame({ quiet: true }); render();
      return;
    }

    // 商店
    if (action === 'buy-card') {
      if (!run || run.phase !== 'shop') return;
      const res = E.Run.buyShopCard(run, Number(ds.index));
      if (!res.ok) { UI.toast(res.reason || '无法购买', 'warn'); E.Audio.play('error'); return; }
      E.Audio.play('gold'); saveGame(); render(); UI.toast('获得卡牌「' + E.Cards.fromInst(res.inst).name + '」', 'good'); return;
    }
    if (action === 'buy-relic') {
      if (!run || run.phase !== 'shop') return;
      const res = E.Run.buyShopRelic(run, Number(ds.index));
      if (!res.ok) { UI.toast(res.reason || '无法购买', 'warn'); E.Audio.play('error'); return; }
      E.Audio.play('relic'); saveGame(); render(); UI.toast('获得遗物「' + res.relic.name + '」', 'good'); return;
    }
    if (action === 'buy-potion') {
      if (!run || run.phase !== 'shop') return;
      const res = E.Run.buyShopPotion(run, Number(ds.index));
      if (!res.ok) { UI.toast(res.reason || '无法购买', 'warn'); E.Audio.play('error'); return; }
      E.Audio.play('gold'); saveGame(); render(); UI.toast('获得药剂「' + res.potion.name + '」', 'good'); return;
    }
    if (action === 'shop-remove') {
      if (!run || run.phase !== 'shop' || !run.shop || run.shop.removeUsed) return;
      if (run.gold < run.shop.removePrice) { UI.toast('金币不足', 'info'); return; }
      deckModal({ title: '选择要移除的牌', kicker: 'LET THE FLAME TAKE IT', subtitle: '花费 ' + run.shop.removePrice + ' 金币，从牌组中永久移除一张牌。', cards: run.deck.slice().sort((a, b) => E.Cards.fromInst(a).cost - E.Cards.fromInst(b).cost), mode: 'choose', purpose: 'shop-remove', confirmLabel: '让炉火吞掉它' }); return;
    }
    if (action === 'leave-shop') { if (!run || run.phase !== 'shop') return; E.Run.leaveShop(run); S.screen = 'map'; saveGame({ quiet: true }); render(); return; }

    // 营火
    if (action === 'rest-heal') {
      if (!run || run.phase !== 'rest') return;
      const res = E.Run.restHeal(run);
      if (res.ok) { S.screen = 'map'; E.Audio.play('heal'); saveGame({ quiet: true }); render(); UI.toast(res.healed >= res.attempted ? '回复了 ' + res.healed + ' 点生命' : '回复了 ' + res.healed + ' 点生命（已接近满血）', 'good'); }
      return;
    }
    if (action === 'rest-upgrade') {
      if (!run || run.phase !== 'rest') return;
      const cards = run.deck.filter((i) => !i.up && E.Cards.isUpgradeable(i.id));
      if (!cards.length) { UI.toast('牌组中已没有可升级的牌', 'info'); return; }
      deckModal({ title: '选择一张牌升级', kicker: 'FORGE YOUR DECK', subtitle: '升级后，这张牌会以更强的形式继续陪伴你。', cards: cards, mode: 'choose', purpose: 'rest-upgrade', confirmLabel: '放在炭火上淬炼' }); return;
    }
    if (action === 'rest-remove') {
      if (!run || run.phase !== 'rest') return;
      if (run.deck.length <= 1) { UI.toast('牌组不能再被移除了', 'info'); return; }
      deckModal({ title: '选择要移除的牌', kicker: 'GIVE THE FLAME A MEMORY', subtitle: '这张牌会永久离开牌组，最大生命 -4。', cards: run.deck.slice(), mode: 'choose', purpose: 'rest-remove', confirmLabel: '把这段记忆交给火焰' }); return;
    }

    // 奇遇
    if (action === 'event-option') {
      if (!run || run.phase !== 'event') return;
      const res = E.Run.chooseEventOption(run, Number(ds.index));
      if (!res.ok) { UI.toast(res.reason || '无法选择', 'warn'); return; }
      saveGame(); render(); return;
    }
    if (action === 'event-continue') {
      if (!run || run.phase !== 'event') return;
      E.Run.leaveEvent(run); S.screen = 'map'; saveGame({ quiet: true }); render(); return;
    }

    // 结算
    if (action === 'summary-title') {
      S.run = null; S.screen = 'title'; S.summaryNewAchievements = []; saveGame({ quiet: true }); render(); return;
    }
    if (action === 'summary-again') {
      if (!S.run || !S.run.result) return;
      const ch = S.run.characterId, asc = S.run.ascension; beginRun(ch, asc); return;
    }
    if (action === 'summary-deck') {
      if (!S.run) return;
      showDeck(S.run.deck, '最终牌组', '共 ' + S.run.deck.length + ' 张牌。'); return;
    }
  }

  // ============================================================
  //  事件绑定
  // ============================================================
  function bindEvents() {
    document.addEventListener('pointerdown', () => E.Audio.unlock(), { once: true });
    document.addEventListener('click', (e) => {
      E.Audio.unlock();
      const el = e.target.closest ? e.target.closest('[data-action]') : null;
      if (!el) return;
      if (el.disabled) return;
      const action = el.dataset.action;
      if (action === 'modal-backdrop') { closeModal(); return; }
      const silent = ['hand-card', 'enemy-target', 'reward-card', 'skip-card', 'boss-relic', 'use-potion', 'event-option', 'modal-card'].includes(action);
      if (!silent && el.tagName === 'BUTTON') E.Audio.play('click');
      try { handleAction(action, el, e); }
      catch (err) {
        console.error(err);
        UI.toast('操作遇到了一点问题：' + (err.message || err), 'error');
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (S.modal) { closeModal(); e.preventDefault(); return; }
        if (S.targeting) { S.targeting = null; render(); e.preventDefault(); return; }
        if (S.screen === 'combat' && !S.busy) openModal({ type: 'pause' });
        else if (S.screen === 'select') { S.screen = 'title'; render(); }
        return;
      }
      if (S.modal || S.screen !== 'combat' || S.busy) return;
      const run = S.run; const c = run && run.combat; if (!c || c.phase !== 'player') return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (/^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx < c.hand.length) { e.preventDefault(); attemptHand(idx); }
        return;
      }
      if (e.key === 'e' || e.key === 'E' || (e.key === ' ' && tag !== 'BUTTON')) {
        e.preventDefault(); endTurn();
      }
    });
  }

  function init() {
    S.profile = loadProfile();
    E.Audio.applySettings(S.profile.settings);
    S.select.charId = E.CharacterDB[S.profile.lastCharacter] ? S.profile.lastCharacter : 'ember';
    S.select.asc = 0;
    const saved = S.profile.currentRun;
    if (saved) {
      hydrateRun(saved);
      S.run = saved;
      if (saved.result) { finalizeRun(); }
      else {
        if (saved.phase === 'combat' && !saved.combat) saved.phase = 'map';
        S.screen = saved.phase || 'map';
        S.fxSeq = saved.combat ? (saved.combat.logSeq || 0) : 0;
      }
    }
    P.init();
    bindEvents();
    render();
  }

  // 调试与自动化入口（也方便在控制台查看当前状态）
  E.App = { state: S, render, save: saveGame, beginRun, finalizeRun, closeModal };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
