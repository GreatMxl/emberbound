/* 浏览器端到端冒烟：通过 CDP 驱动无头 Edge，真实点击界面并截图。
   截图写入系统临时目录（默认 %TEMP%/emberbound-shots），不依赖额外 npm 包。 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const gameDir = path.resolve(__dirname, '..');
const EDGE = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9334 + Math.floor(Math.random() * 200);
const profileDir = path.join(os.tmpdir(), 'emberbound-cdp-profile-' + Date.now());
const shotsDir = path.join(os.tmpdir(), 'emberbound-shots');
fs.mkdirSync(shotsDir, { recursive: true });
// 默认测试本地 index.html；设置 GAME_URL 可对线上站点（如 GitHub Pages）做同一套验收。
const url = process.env.GAME_URL || pathToFileURL(path.join(gameDir, 'index.html')).href;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const errors = [];
const consoleLines = [];
const notes = [];
const shots = [];
let child;
let ws;
let nextId = 1;
const pending = new Map();

function fail(msg) { errors.push(msg); console.log('  [ERROR] ' + msg); }
function ok(msg) { notes.push(msg); console.log('  [ok] ' + msg); }
function check(cond, msg) { if (cond) ok(msg); else fail(msg); }

async function connect() {
  const start = Date.now();
  let targets;
  while (Date.now() - start < 15000) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      targets = await res.json();
      if (targets && targets.some((t) => t.type === 'page')) break;
    } catch (e) { /* browser still starting */ }
    await sleep(150);
  }
  const page = targets && targets.find((t) => t.type === 'page');
  if (!page) throw new Error('CDP page not available');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', () => reject(new Error('CDP websocket error')), { once: true });
  });
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id) {
      const p = pending.get(msg.id); if (!p) return;
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message)); else p.resolve(msg.result);
      return;
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      errors.push('JS exception: ' + (d.exception && (d.exception.description || d.exception.value) || d.text));
    } else if (msg.method === 'Runtime.consoleAPICalled') {
      const text = msg.params.args.map((a) => a.value !== undefined ? String(a.value) : (a.description || '')).join(' ');
      consoleLines.push(msg.params.type + ': ' + text);
      if (msg.params.type === 'error') errors.push('console.error: ' + text);
    } else if (msg.method === 'Log.entryAdded') {
      const e = msg.params.entry;
      if (e.level === 'error') errors.push('log.' + e.source + ': ' + e.text + (e.url ? ' <' + e.url + '>' : ''));
    } else if (msg.method === 'Network.loadingFailed') {
      errors.push('resource failed: ' + msg.params.errorText + ' ' + (msg.params.type || ''));
    } else if (msg.method === 'Page.javascriptDialogOpening') {
      send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
    }
  });
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
}

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
  if (res.exceptionDetails) {
    const d = res.exceptionDetails;
    throw new Error('evaluate failed: ' + (d.exception && (d.exception.description || d.exception.value) || d.text) + ' :: ' + expression.slice(0, 220));
  }
  return res.result && res.result.value;
}

async function waitFor(expression, timeout = 7000) {
  const t0 = Date.now();
  let last;
  while (Date.now() - t0 < timeout) {
    try { last = await evaluate(expression); if (last) return last; } catch (e) { last = e.message; }
    await sleep(70);
  }
  throw new Error('waitFor timed out: ' + expression + ' (last=' + JSON.stringify(last) + ')');
}

async function click(sel, wait = 90) {
  const r = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return 'missing'; if (el.disabled) return 'disabled'; el.click(); return 'ok'; })()`);
  if (r !== 'ok') throw new Error('click failed for ' + sel + ': ' + r);
  await sleep(wait);
}

async function realClick(sel) {
  const pos = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return null; el.scrollIntoView({ block: 'center', inline: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; })()`);
  if (!pos || pos.w <= 0 || pos.h <= 0) throw new Error('realClick target not visible: ' + sel + ' ' + JSON.stringify(pos));
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pos.x, y: pos.y });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pos.x, y: pos.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pos.x, y: pos.y, button: 'left', clickCount: 1 });
  await sleep(120);
}

async function pressKey(key, code, vk, modifiers = 0) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
  await sleep(160);
}

async function shot(name, width = 1440, height = 900) {
  if (width !== 1440 || height !== 900) await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await sleep(260);
  const r = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  const f = path.join(shotsDir, name + '.png');
  fs.writeFileSync(f, Buffer.from(r.data, 'base64'));
  shots.push(f);
  if (width !== 1440 || height !== 900) {
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await sleep(80);
  }
  return f;
}

async function layoutCheck(label) {
  const info = await evaluate(`({ w: window.innerWidth, h: window.innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, screen: window.Ember && window.Ember.App && window.Ember.App.state.screen })`);
  if (info.sw > info.w + 2) fail('horizontal overflow on ' + label + ': ' + JSON.stringify(info));
  else ok('layout ' + label + ': ' + info.w + '×' + info.h + ', no horizontal overflow');
}

async function main() {
  child = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--disable-background-networking', '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars',
    `--remote-debugging-port=${PORT}`, `--user-data-dir=${profileDir}`, '--window-size=1440,900', 'about:blank'
  ], { stdio: 'ignore', windowsHide: true });
  await connect();
  await send('Page.navigate', { url });
  await waitFor("window.Ember && window.Ember.App && document.querySelector('.title-screen')");

  console.log('\n[1] 标题 / 选角 / 教学');
  await evaluate("localStorage.removeItem('emberbound_save_v1'); location.reload(); 'reload'");
  await sleep(500);
  await waitFor("window.Ember && window.Ember.App && document.querySelector('.title-screen')");
  const storageOk = await evaluate("(() => { try { localStorage.setItem('__ember_probe','1'); return localStorage.getItem('__ember_probe') === '1'; } catch (e) { return 'ERR: ' + e.message; } })()");
  if (storageOk === true) ok('localStorage works (' + (process.env.GAME_URL || 'file://') + ')'); else fail('localStorage failed: ' + storageOk);
  if (storageOk === true) await evaluate("localStorage.removeItem('__ember_probe')");
  await shot('01-title');
  await layoutCheck('title');
  await realClick('.title-menu [data-action="goto-select"]');
  await waitFor("document.querySelector('.select-screen')");
  check((await evaluate("document.querySelectorAll('.char-panel').length")) === 3, '3 位行者可选');
  await shot('02-select');
  await click('.char-panel[data-char="frost"]'); await sleep(80);
  check((await evaluate("Ember.App.state.select.charId")) === 'frost', '点击切换行者到 frost');
  await shot('03-select-frost');
  await click('.char-panel[data-char="ember"]'); await sleep(80);
  await click('[data-action="open-starter-deck"]');
  await waitFor("document.querySelector('#overlay .modal-panel')");
  await shot('04-starter-deck');
  await click('#overlay .modal-close');
  await realClick('.start-btn');
  await waitFor("document.querySelector('#overlay .modal-panel') && document.querySelector('.map-screen')");
  check((await evaluate("Ember.App.state.modal.type")) === 'tutorial', '首次远征弹出教学');
  await shot('05-tutorial');
  await click('#overlay .modal-actions [data-action="close-modal"]');
  await waitFor("document.querySelector('.map-screen') && !document.querySelector('#overlay.is-open')");

  console.log('\n[2] 地图与战斗');
  await shot('06-map');
  await layoutCheck('map');
  const mapInfo = await evaluate("({ nodes: document.querySelectorAll('.map-node').length, avail: document.querySelectorAll('.map-node.is-available').length, rows: Ember.App.state.run.map.rows.length })");
  check(mapInfo.nodes === 53 && mapInfo.avail === 4 && mapInfo.rows === 14, '地图节点与可用数正确 ' + JSON.stringify(mapInfo));
  await realClick('.map-node.is-available');
  await waitFor("document.querySelector('.combat-screen')");
  await sleep(250);
  await shot('07-combat-start');
  await layoutCheck('combat');
  const cinfo = await evaluate("(() => { const S=Ember.App.state; const c=S.run.combat; return { turn:c.turn, hp:c.player.hp, maxHp:c.player.maxHp, hand:c.hand.map(i=>Ember.Cards.fromInst(i).name), enemies:c.enemies.map(e=>e.name+':'+e.hp), energy:c.player.energy, kind:c.kind, phase:c.phase }; })()");
  ok('进入战斗：' + JSON.stringify(cinfo));
  // 真实刷新页面：自动存档应恢复到同一场战斗、同一手牌与同一敌人生命
  await send('Page.reload', { ignoreCache: true });
  await sleep(600);
  await waitFor("window.Ember && window.Ember.App && document.querySelector('.combat-screen')");
  const reloadInfo = await evaluate("(() => { const c=Ember.App.state.run.combat; return { turn:c.turn, hp:c.player.hp, maxHp:c.player.maxHp, hand:c.hand.map(i=>Ember.Cards.fromInst(i).name), enemies:c.enemies.map(e=>e.name+':'+e.hp), energy:c.player.energy, kind:c.kind, phase:c.phase }; })()");
  check(JSON.stringify(reloadInfo) === JSON.stringify(cinfo), '刷新页面后恢复到同一场战斗的完整状态');
  // 键盘：数字键 1 选中/打出手牌，若进入选敌状态则 Esc 取消
  await pressKey('1', 'Digit1', 49);
  const keyTargeting = await evaluate("!!Ember.App.state.targeting");
  if (keyTargeting) {
    check(await evaluate("!!document.querySelector('.enemy.is-targetable')"), '数字键 1 进入选敌状态（敌人发光）');
    await pressKey('Escape', 'Escape', 27);
    check((await evaluate("!Ember.App.state.targeting")) === true, 'Esc 取消选敌状态');
  } else {
    ok('数字键 1 直接打出了不需要目标的牌');
  }
  // 找一张当前可打的牌并以真实点击出牌
  const pick = await evaluate("(() => { const c=Ember.App.state.run.combat, C=Ember.Combat; for (let i=0;i<c.hand.length;i++){ const inst=c.hand[i], d=C.getDef(inst); const b=C.basePlayable(c,inst); if(!b.ok) continue; if(d.target==='enemy'){ const es=C.aliveEnemies(c); for(const e of es){ if(C.canPlay(c,inst,e.uid).ok) return { i, enemy:true, name:d.name }; } } else return { i, enemy:false, name:d.name }; } return null; })()");
  if (!pick) fail('起手没有可打出的牌'); else {
    await realClick(`.hand .card:nth-child(${pick.i + 1})`);
    if (pick.enemy) {
      await waitFor("document.querySelector('.enemy.is-targetable')");
      await shot('08-combat-targeting');
      await realClick('.enemy.is-targetable');
    }
    await sleep(300);
    ok('通过界面点击打出「' + pick.name + '」');
    await shot('09-combat-after-card');
  }
  // 结束回合，验证敌方行动与新手牌
  await pressKey('e', 'KeyE', 69);
  await sleep(1000);
  const afterTurn = await evaluate("(() => { const S=Ember.App.state, c=S.run.combat; return { screen:S.screen, turn:c?c.turn:null, phase:c?c.phase:null, hp:c?c.player.hp:null, hand:c?c.hand.length:null }; })()");
  check(afterTurn.screen !== 'combat' || afterTurn.turn === 2, '结束回合后进入第 2 回合（或战斗结束） ' + JSON.stringify(afterTurn));
  if (afterTurn.screen === 'combat') await shot('10-combat-turn2');
  // 快进：把当前敌人生命压到 1，加入一张烬天流星并用真实点击打完
  if (afterTurn.screen === 'combat') {
    let reachedReward = false;
    for (let round = 0; round < 4; round++) {
      if (await evaluate("!!document.querySelector('.reward-screen')")) { reachedReward = true; break; }
      const ready = await evaluate("(() => { const S=Ember.App.state, c=S.run.combat; const C=Ember.Combat; if(!c || c.phase!=='player') return 'not-player'; C.aliveEnemies(c).forEach(e=>{e.hp=1;e.block=0;}); c.player.energy=99; C.addCardToHand(c,'cinder_meteor'); Ember.App.render(); return c.hand.length-1; })()");
      if (ready === 'not-player') { fail('快进时不是玩家回合'); break; }
      await realClick(`.hand .card:nth-child(${ready + 1})`);
      await sleep(420);
      if (await evaluate("!!document.querySelector('.reward-screen')")) { reachedReward = true; break; }
    }
    if (reachedReward) {
      await waitFor("document.querySelector('.reward-screen')");
      await shot('11-reward');
      const rw = await evaluate("(() => { const r=Ember.App.state.run.reward; return { kind:r.kind, cards:r.cards.length, cardDone:r.cardDone, gold:r.gold, complete:Ember.Reward.isComplete(r) }; })()");
      ok('奖励界面：' + JSON.stringify(rw));
      check(await evaluate("document.querySelector('[data-action=\"reward-continue\"]').disabled"), '未选牌时继续按钮被禁用');
      await click('.reward-cards .card[data-action="reward-card"]');
      await sleep(120);
      const deckLen = await evaluate("Ember.App.state.run.deck.length");
      check(deckLen === 11, '领取奖励后牌组从 10 张变为 11 张');
      await shot('12-reward-chosen');
      await click('[data-action="reward-continue"]');
      await waitFor("document.querySelector('.map-screen')");
      ok('领取奖励后回到地图');
      // 暂停 → 返回大厅 → 继续远征：验证自动存档与恢复
      const savedInfo = await evaluate("({ floor: Ember.App.state.run.floor, deck: Ember.App.state.run.deck.length, hp: Ember.App.state.run.hp, gold: Ember.App.state.run.gold, seed: Ember.App.state.run.seed })");
      await click('[data-action="open-menu"]');
      await waitFor("document.querySelector('#overlay .pause-actions')");
      await click('#overlay [data-action="return-title"]');
      await waitFor("document.querySelector('.title-screen')");
      check(await evaluate("!!document.querySelector('.title-continue')"), '返回大厅后标题显示「继续远征」');
      await realClick('.title-continue');
      await waitFor("document.querySelector('.map-screen')");
      const loadedInfo = await evaluate("({ floor: Ember.App.state.run.floor, deck: Ember.App.state.run.deck.length, hp: Ember.App.state.run.hp, gold: Ember.App.state.run.gold, seed: Ember.App.state.run.seed, phase: Ember.App.state.run.phase })");
      check(JSON.stringify(loadedInfo) === JSON.stringify(Object.assign({}, savedInfo, { phase: 'map' })), '继续远征恢复了相同的地图进度与资源 ' + JSON.stringify(loadedInfo));
    } else fail('快进清场后没有抵达奖励界面');
  }

  console.log('\n[3] 营火 / 商店 / 奇遇');
  // 营火：测试升级选择弹窗
  await evaluate("(() => { const S=Ember.App.state, r=S.run; S.modal=null; r.phase='rest'; r.rest={}; S.screen='rest'; Ember.App.render(); })()");
  await waitFor("document.querySelector('.rest-screen')");
  await shot('13-rest');
  await click('[data-action="rest-upgrade"]');
  await waitFor("document.querySelector('#overlay .modal-card-grid.is-choosing')");
  await shot('14-rest-upgrade-modal');
  const beforeUp = await evaluate("(() => { const S=Ember.App.state; const c=S.run.deck.filter(i=>!i.up&&Ember.Cards.isUpgradeable(i.id)); return c.length; })()");
  await click('#overlay .modal-card-grid .card');
  await click('#overlay [data-action="modal-confirm"]');
  await waitFor("document.querySelector('.map-screen') && !document.querySelector('#overlay.is-open')");
  const afterUp = await evaluate("Ember.App.state.run.deck.filter(i=>i.up).length");
  check(afterUp === 1, '营火锻造：一张牌被升级');
  // 营火治疗
  await evaluate("(() => { const S=Ember.App.state, r=S.run; S.modal=null; r.phase='rest'; r.rest={}; r.hp=20; S.screen='rest'; Ember.App.render(); })()");
  await waitFor("document.querySelector('.rest-screen')");
  const maxHpRest = await evaluate("Ember.App.state.run.maxHp");
  await click('[data-action="rest-heal"]');
  await waitFor("document.querySelector('.map-screen')");
  const healedHp = await evaluate("Ember.App.state.run.hp");
  check(healedHp === 20 + Math.floor(maxHpRest * 0.30), '营火休息回复了 ' + Math.floor(maxHpRest * 0.30) + ' 点生命');
  // 商店
  await evaluate("(() => { const S=Ember.App.state, r=S.run; r.phase='shop'; r.shop=Ember.Reward.makeShop(r); r.gold=800; S.screen='shop'; Ember.App.render(); })()");
  await waitFor("document.querySelector('.shop-screen')");
  await shot('15-shop');
  await layoutCheck('shop');
  const goldBefore = await evaluate("Ember.App.state.run.gold");
  const deckBefore = await evaluate("Ember.App.state.run.deck.length");
  await click('[data-action="buy-card"]:not([disabled])');
  await sleep(200);
  const afterBuy = await evaluate("({ gold: Ember.App.state.run.gold, deck: Ember.App.state.run.deck.length, sold: Ember.App.state.run.shop.cards.filter(c=>c.sold).length })");
  check(afterBuy.gold < goldBefore && afterBuy.deck === deckBefore + 1 && afterBuy.sold === 1, '商店购买卡牌扣费并加入牌组 ' + JSON.stringify(afterBuy));
  const relicsBefore = await evaluate("Ember.App.state.run.relics.length");
  await click('[data-action="buy-relic"]:not([disabled])');
  await sleep(160);
  check((await evaluate("Ember.App.state.run.relics.length")) === relicsBefore + 1, '商店购买遗物');
  const potionsBefore = await evaluate("Ember.App.state.run.potions.filter(Boolean).length");
  await click('[data-action="buy-potion"]:not([disabled])');
  await sleep(160);
  check((await evaluate("Ember.App.state.run.potions.filter(Boolean).length")) === potionsBefore + 1, '商店购买药剂');
  await click('[data-action="shop-remove"]');
  await waitFor("document.querySelector('#overlay .modal-card-grid.is-choosing')");
  await click('#overlay .modal-card-grid .card');
  await click('#overlay [data-action="modal-confirm"]');
  await sleep(260);
  check((await evaluate("Ember.App.state.run.shop.removeUsed")) === true, '商店移除服务已使用一次');
  await shot('16-shop-after');
  await click('[data-action="leave-shop"]');
  await waitFor("document.querySelector('.map-screen')");
  // 奇遇
  await evaluate("(() => { const S=Ember.App.state, r=S.run; r.phase='event'; r.event={id:'ash_shrine',resolved:false,result:null,choice:null}; r.gold=600; S.screen='event'; Ember.App.render(); })()");
  await waitFor("document.querySelector('.event-screen')");
  await shot('17-event');
  await click('[data-action="event-option"]:not([disabled])');
  await sleep(150);
  check(await evaluate("Ember.App.state.run.event.resolved === true"), '奇遇选项已结算');
  await shot('18-event-result');
  await click('[data-action="event-continue"]');
  await waitFor("document.querySelector('.map-screen')");

  console.log('\n[4] 首领奖励 / 下一幕 / 结算');
  await evaluate("(() => { const S=Ember.App.state, r=S.run; r.phase='reward'; r.reward=Ember.Reward.makeNodeReward(r,{id:'test_boss',type:'boss'},{id:'a1_boss_1'}); S.screen='reward'; Ember.App.render(); })()");
  await waitFor("document.querySelector('.reward-screen')");
  await shot('19-boss-reward');
  check(await evaluate("document.querySelector('[data-action=\"reward-continue\"]').disabled"), '首领奖励未选遗物时不能继续');
  await click('.boss-relic-choice');
  await sleep(120);
  await click('.reward-cards .card[data-action="reward-card"]');
  await sleep(120);
  await click('[data-action="reward-continue"]');
  await waitFor("document.querySelector('.map-screen')");
  const actInfo = await evaluate("({ act: Ember.App.state.run.act, mapAct: Ember.App.state.run.map.act, current: Ember.App.state.run.current, phase: Ember.App.state.run.phase, title: document.querySelector('.act-title') && document.querySelector('.act-title').textContent })");
  check(actInfo.act === 1 && actInfo.mapAct === 2 && actInfo.current === null && actInfo.title === '永夜回廊', '首领奖励后进入第二幕：永夜回廊 ' + JSON.stringify(actInfo));
  await shot('20-act2-map');
  // 通过界面继续地图（第二幕第一场战斗）快速验证场景换色
  await click('.map-node.is-available');
  await waitFor("document.querySelector('.combat-screen')");
  await sleep(250);
  await shot('21-act2-combat');
  // 结算：直接以胜利结束（引擎层 finish）并走正常结算界面
  await evaluate("(() => { const S=Ember.App.state, r=S.run; Ember.Combat.aliveEnemies(r.combat).forEach(e=>{e.hp=1;e.block=0;}); const C=Ember.Combat; C.dealDamage(r.combat, C.aliveEnemies(r.combat)[0], 9999, {sourceUnit:C.player}); r.combat.player.hp=Math.max(1,r.combat.player.hp); })()");
  await evaluate("(() => { const S=Ember.App.state, r=S.run; if (r.phase==='combat' && r.combat) { r.combat=null; r.phase='map'; } Ember.Run.finish(r,'victory'); Ember.App.finalizeRun(); Ember.App.render(); return S.screen; })()");
  await waitFor("document.querySelector('.summary-screen')");
  await shot('22-summary');
  await layoutCheck('summary');
  const prof = await evaluate("({ screen: Ember.App.state.screen, embers: Ember.App.state.profile.embers, runs: Ember.App.state.profile.stats.runs, wins: Ember.App.state.profile.stats.wins, cur: !!Ember.App.state.profile.currentRun, ach: Ember.App.state.profile.achievements.length })");
  check(prof.screen === 'summary' && prof.runs === 1 && prof.wins === 1 && prof.cur === false && prof.embers > 0, '远征结算已应用且未重复计入 ' + JSON.stringify(prof));
  await click('[data-action="summary-deck"]');
  await waitFor("document.querySelector('#overlay .modal-card-grid')");
  await shot('23-summary-deck');
  await click('#overlay .modal-close');
  await click('[data-action="summary-title"]');
  await waitFor("document.querySelector('.title-screen')");
  await shot('24-title-after');
  check((await evaluate("document.querySelector('.title-continue') === null")) === true, '结算后标题不再显示继续远征');

  console.log('\n[5] 祭坛 / 典藏阁 / 设置 / 帮助');
  await click('[data-action="goto-altar"]');
  await waitFor("document.querySelector('.altar-screen')");
  await shot('25-altar');
  await layoutCheck('altar');
  await click('[data-action="goto-title"]'); await waitFor("document.querySelector('.title-screen')");
  await click('[data-action="goto-compendium"]');
  await waitFor("document.querySelector('.compendium-screen')");
  await shot('26-compendium-cards');
  await click('[data-action="comp-tab"][data-tab="relics"]'); await sleep(150);
  await shot('27-compendium-relics');
  await click('[data-action="comp-tab"][data-tab="enemies"]'); await sleep(150);
  await shot('28-compendium-enemies');
  await click('[data-action="comp-tab"][data-tab="achievements"]'); await sleep(150);
  await shot('29-compendium-achievements');
  await click('[data-action="goto-title"]'); await waitFor("document.querySelector('.title-screen')");
  await click('[data-action="open-settings"]');
  await waitFor("document.querySelector('#overlay .modal-panel')");
  await shot('30-settings');
  await click('#overlay [data-action="toggle-setting"][data-key="sfx"]');
  check((await evaluate("Ember.App.state.profile.settings.sfx")) === false, '设置中可切换音效开关');
  await click('#overlay [data-action="toggle-setting"][data-key="sfx"]');
  await click('#overlay [data-action="close-modal"]');
  await click('[data-action="open-help"]');
  await waitFor("document.querySelector('#overlay .help-grid')");
  await shot('31-help');
  await click('#overlay [data-action="close-modal"]');
  // 1366×768 响应式抽查
  await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await sleep(200);
  await shot('32-title-1366', 1366, 768);
  await evaluate("(() => { Ember.App.state.screen='select'; Ember.App.render(); })()");
  await shot('33-select-1366', 1366, 768);
  await evaluate("(() => { Ember.App.state.modal=null; const S=Ember.App.state; Ember.App.beginRun('frost', 0); })()");
  await waitFor("document.querySelector('.map-screen')");
  await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await sleep(200);
  await shot('34-map-1366', 1366, 768);
  await click('.map-node.is-available');
  await waitFor("document.querySelector('.combat-screen')");
  await sleep(300);
  await shot('35-combat-1366', 1366, 768);
  const overflow1366 = await evaluate("({ w: innerWidth, sw: document.documentElement.scrollWidth })");
  check(overflow1366.sw <= overflow1366.w + 2, '1366×768 战斗场景无横向溢出');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

  console.log('\n==================================================');
  console.log('检查通过 ' + notes.length + ' 项，问题 ' + errors.length + ' 项');
  console.log('截图目录: ' + shotsDir + ' (' + shots.length + ' 张)');
  if (errors.length) {
    console.log('\n问题列表:');
    for (const e of errors.slice(0, 30)) console.log(' - ' + e);
    process.exitCode = 1;
  }
}

try {
  await main();
} catch (e) {
  errors.push('FATAL: ' + (e && e.stack || e));
  console.log('\nFATAL: ' + (e && e.stack || e));
  if (errors.length > 1) console.log('\n本次收集到的页面错误：\n' + errors.slice(0, -1).join('\n'));
  try {
    const hint = await evaluate("({ toast: document.getElementById('toasts') && document.getElementById('toasts').innerText, overlay: document.getElementById('overlay') && document.getElementById('overlay').innerHTML.slice(0, 300), screen: window.Ember && Ember.App && Ember.App.state.screen, modal: window.Ember && Ember.App && Ember.App.state.modal })");
    console.log('页面提示: ' + JSON.stringify(hint));
  } catch (err) {}
  process.exitCode = 1;
} finally {
  try { if (ws && ws.readyState === 1) { await send('Browser.close').catch(() => {}); ws.close(); } } catch (e) {}
  try { if (child) child.kill(); } catch (e) {}
  try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (e) {}
  if (errors.length) process.exitCode = 1;
}
