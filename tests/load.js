/* 在 Node 中加载纯逻辑层（不含 UI），供测试与平衡模拟使用 */
const path = require('path');
const files = [
  'js/core.js',
  'js/data/statuses.js',
  'js/data/cards.js',
  'js/data/relics.js',
  'js/data/potions.js',
  'js/data/characters.js',
  'js/data/enemies.js',
  'js/data/events.js',
  'js/game/combat.js',
  'js/game/map.js',
  'js/game/reward.js',
  'js/game/run.js',
  'js/game/meta.js'
];
for (const f of files) require(path.join(__dirname, '..', f));
module.exports = globalThis.Ember;
