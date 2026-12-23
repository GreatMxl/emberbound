/* 三幕分支地图：生成、连通性、可达节点 */
(function () {
  'use strict';
  const E = globalThis.Ember;
  const U = E.U;
  const M = (E.Map = {});

  E.Acts = [
    { num: 1, name: '灰烬边境', en: 'ACT I · THE ASHEN MARCH', tone: 'ash',
      lore: '第一簇火在这里点燃。如今只剩灰、饿犬与拾荒的人。\n穿过边境，钟声在更深的夜里等着你。',
      color: '#ff9a4d' },
    { num: 2, name: '永夜回廊', en: 'ACT II · THE EVERNIGHT CLOISTER', tone: 'frost',
      lore: '星群坠入了钟楼的井底。回廊里的镜子会记住每一个走过的人，\n然后在最冷的时刻把他们原样还回来。',
      color: '#7fd1ff' },
    { num: 3, name: '烬海王座', en: 'ACT III · THE CINDER THRONE', tone: 'ember',
      lore: '熔岩之下埋着旧日王朝。火焰在这里不是灾难，而是语言。\n王座上的人等你很久了——从你第一次划亮火柴开始。',
      color: '#ff6b5e' }
  ];

  M.META = {
    battle:   { name: '战斗', sigil: '战', desc: '一场普通遭遇。胜利后获得金币与卡牌。' },
    elite:    { name: '精英', sigil: '精', desc: '强大的敌人。胜利后必得遗物，卡牌奖励更丰厚。' },
    event:    { name: '奇遇', sigil: '遇', desc: '好坏未知的遭遇。选择决定得失。' },
    rest:     { name: '营火', sigil: '火', desc: '休息回血、锻造升级，或献祭记忆移除一张牌。' },
    shop:     { name: '商店', sigil: '商', desc: '用金币购买卡牌、遗物、药剂，或移除一张牌。' },
    treasure: { name: '宝箱', sigil: '宝', desc: '一件遗物与一些金币。' },
    boss:     { name: '首领', sigil: '王', desc: '本幕的守关者。击败它才能深入下一幕。' }
  };

  M.nodeId = (actNum, row, col) => 'a' + actNum + 'r' + row + 'c' + col;
  M.currentAct = (run) => E.Acts[run.act];

  function pickType(rng, row, actNum) {
    if (row === 0) return 'battle';
    if (row === 8) return 'treasure';
    if (row === 12) return 'rest';
    let table;
    if (row === 1) table = [['battle', 68], ['event', 24], ['shop', 8]];
    else if (row === 2) table = [['battle', 56], ['event', 24], ['shop', 12], ['rest', 8]];
    else if (row >= 3 && row <= 7) table = [['battle', 36], ['event', 20], ['elite', 17], ['rest', 8], ['shop', 9], ['treasure', 4]];
    else if (row >= 9 && row <= 11) {
      if (row === 11) table = [['battle', 38], ['event', 16], ['elite', 26], ['shop', 12], ['rest', 8]];
      else table = [['battle', 34], ['event', 18], ['elite', 22], ['rest', 10], ['shop', 10], ['treasure', 6]];
    } else table = [['battle', 1]];
    // 早期幕略微减少精英权重
    if (actNum === 1 && row <= 4) table = table.map(([t, w]) => [t, t === 'elite' ? w * 0.65 : w]);
    let total = 0; for (const [, w] of table) total += w;
    let roll = U.rng.next(rng) * total;
    for (const [t, w] of table) { roll -= w; if (roll < 0) return t; }
    return 'battle';
  }

  M.generate = function (run) {
    const rng = run.rng;
    const actNum = run.act + 1;
    const rows = [];
    const nodes = {};
    const COLS = 4, LAST = 12, BOSS_ROW = 13;
    for (let r = 0; r <= LAST; r++) {
      const row = [];
      for (let c = 0; c < COLS; c++) {
        const id = M.nodeId(actNum, r, c);
        row.push(id);
        nodes[id] = { id, row: r, col: c, type: pickType(rng, r, actNum), next: [], visited: false, encounterId: null };
      }
      rows.push(row);
    }
    // 避免非战斗行全部同型；顺便保证每幕有商店和至少两处精英
    for (let r = 1; r <= LAST; r++) {
      const row = rows[r];
      const types = row.map((id) => nodes[id].type);
      if (r !== 8 && r !== 12 && types.every((t) => t === types[0])) {
        nodes[row[U.rng.int(rng, 0, COLS - 1)]].type = 'battle';
        nodes[row[U.rng.int(rng, 0, COLS - 1)]].type = 'event';
      }
    }
    // 保证一处商店
    if (!Object.values(nodes).some((n) => n.type === 'shop')) {
      const r = U.rng.int(rng, 3, 6), c = U.rng.int(rng, 0, COLS - 1);
      nodes[M.nodeId(actNum, r, c)].type = 'shop';
    }
    // 保证至少两处精英（后期行）
    let elites = Object.values(nodes).filter((n) => n.type === 'elite');
    if (elites.length < 2) {
      const need = 2 - elites.length;
      let placed = 0;
      for (const r of [5, 7, 10, 11]) {
        if (placed >= need) break;
        const c = U.rng.int(rng, 0, COLS - 1);
        const nd = nodes[M.nodeId(actNum, r, c)];
        if (nd.type !== 'elite') { nd.type = 'elite'; placed++; }
      }
    }

    // 连线：从第 0 行出发，每节点 1~2 条出边，并保证下一行每个节点都有入边
    for (let r = 0; r < LAST; r++) {
      const cur = rows[r].map((id) => nodes[id]);
      const nxt = rows[r + 1].map((id) => nodes[id]);
      for (const node of cur) {
        const cand = [node.col - 1, node.col, node.col + 1].filter((c) => c >= 0 && c < COLS);
        // 中间列直行概率更高
        const ordered = U.rng.shuffle(rng, cand);
        const first = ordered[0];
        addEdge(node, nxt[first]);
        // 每个节点至少保留两条去路（第 13 行的营火只通往首领），
        // 让行者总能在“危险但有回报”和“稳妥”之间作选择，而不是被迫撞上精英。
        const second = ordered.find((c) => c !== first);
        if (second !== undefined) addEdge(node, nxt[second]);
      }
      // 补齐入边
      for (const nn of nxt) {
        const hasIn = cur.some((nd) => nd.next.includes(nn.id));
        if (!hasIn) {
          const from = cur.slice().sort((a, b) => Math.abs(a.col - nn.col) - Math.abs(b.col - nn.col))[0];
          addEdge(from, nn);
        }
      }
    }
    // 首领
    const bosses = (E.Encounters || []).filter((e) => e.act === actNum && e.kind === 'boss');
    const chosenBoss = U.rng.pick(rng, bosses);
    const bossId = 'a' + actNum + '_boss';
    rows[BOSS_ROW] = [bossId];
    nodes[bossId] = { id: bossId, row: BOSS_ROW, col: 1.5, type: 'boss', next: [], visited: false, encounterId: chosenBoss.id };
    for (const id of rows[LAST]) nodes[id].next = [bossId];

    // 分配遭遇
    for (const node of Object.values(nodes)) {
      if (node.type === 'battle') {
        const kind = node.row <= 1 ? 'easy' : 'normal';
        let pool = E.Encounters.filter((e) => e.act === actNum && e.kind === kind);
        if (!pool.length) pool = E.Encounters.filter((e) => e.act === actNum && e.kind === 'normal');
        node.encounterId = U.rng.pick(rng, pool).id;
      } else if (node.type === 'elite') {
        const pool = E.Encounters.filter((e) => e.act === actNum && e.kind === 'elite');
        node.encounterId = U.rng.pick(rng, pool).id;
      }
    }

    const map = { act: actNum, rows, nodes, bossId, entrance: rows[0].slice(), cols: COLS };
    return map;
  };

  function addEdge(a, b) {
    if (b && !a.next.includes(b.id)) a.next.push(b.id);
    if (b) b.next.sort((x, y) => x.localeCompare(y));
  }

  M.available = function (run) {
    if (!run.map) return [];
    if (!run.current) return run.map.rows[0].slice();
    const node = run.map.nodes[run.current];
    if (!node) return [];
    return node.next.slice();
  };

  M.node = function (run, id) { return run.map.nodes[id]; };
  M.typeName = (type) => (M.META[type] ? M.META[type].name : type);
  M.isAvailable = function (run, id) { return M.available(run).includes(id); };
})();
