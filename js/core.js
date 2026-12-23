/* 余烬牌局 · 核心工具：命名空间、随机数、通用函数 */
(function () {
  'use strict';
  const E = (globalThis.Ember = globalThis.Ember || {});
  E.VERSION = '1.0.0';
  E.NAME = '余烬牌局';

  const U = (E.U = {});

  // 可序列化的随机数发生器（状态是普通对象 {s}，可直接存入存档）
  U.rng = {
    create(seed) {
      let s = (Number(seed) >>> 0);
      if (!s) s = 0x9e3779b9;
      return { s };
    },
    next(r) {
      r.s = (r.s + 0x6d2b79f5) >>> 0;
      let t = r.s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(r, min, max) {
      if (max === undefined) { max = min; min = 0; }
      return Math.floor(U.rng.next(r) * (max - min + 1)) + min;
    },
    chance(r, p) { return U.rng.next(r) < p; },
    pick(r, arr) { return arr[Math.floor(U.rng.next(r) * arr.length)]; },
    shuffle(r, arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(U.rng.next(r) * (i + 1));
        const t = a[i]; a[i] = a[j]; a[j] = t;
      }
      return a;
    },
    weighted(r, items, weights) {
      let total = 0;
      for (let i = 0; i < items.length; i++) total += (weights ? weights[i] : items[i].w || 1);
      if (total <= 0) return undefined;
      let roll = U.rng.next(r) * total;
      for (let i = 0; i < items.length; i++) {
        roll -= (weights ? weights[i] : items[i].w || 1);
        if (roll < 0) return items[i];
      }
      return items[items.length - 1];
    },
    sample(r, arr, n) {
      return U.rng.shuffle(r, arr).slice(0, n);
    }
  };

  U.clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  U.clone = (o) => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
  U.format = (tpl, vars) => String(tpl).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] !== undefined ? vars[k] : m));
  U.sum = (arr, fn) => arr.reduce((n, x) => n + (fn ? fn(x) : x), 0);
  U.uniq = (arr) => Array.from(new Set(arr));
  U.escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.pad = (n, len) => String(n).padStart(len || 2, '0');
  U.roman = (n) => ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][n] || String(n);
  U.capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
  U.timeText = (ms) => {
    const total = Math.floor((ms || 0) / 1000);
    const m = Math.floor(total / 60), s = total % 60;
    return (m > 0 ? m + ' 分 ' : '') + s + ' 秒';
  };

  // 基于种子的确定性哈希（用于颜色、图案位置等）
  U.hash = (str) => {
    let h = 2166136261;
    for (let i = 0; i < String(str).length; i++) {
      h ^= String(str).charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };

  // 简单的数据校验（只返回缺字段列表，方便开发期定位问题）
  U.missing = (obj, fields) => fields.filter((f) => obj[f] === undefined);
})();
