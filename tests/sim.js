/* 用机器人跑完整远征，观察平衡与崩溃 */
const E = require('./load.js');
const bot = require('./bot.js');
const args = process.argv.slice(2);
const runsPerChar = Number(args[0] || 10);
const startSeed = Number(args[1] || 1);
const asc = Number(args[2] || 0);
const talents = asc >= 6 ? { grit: 3, purse: 3, insight: 2, flask: 1 } : {};
const chars = ['ember', 'frost', 'shade'];
const results = [];
let errors = 0;
const t0 = Date.now();
for (const ch of chars) {
  for (let i = 0; i < runsPerChar; i++) {
    const seed = startSeed + i * 101 + chars.indexOf(ch) * 100003;
    const sim = bot.simulate(ch, seed, { asc, talents });
    if (!sim.ok) {
      errors++;
      console.log('ERROR', ch, seed, sim.error.split('\n').slice(0, 4).join(' | '));
      continue;
    }
    const r = sim.run, res = r.result, s = r.stats;
    results.push({ char: ch, seed, outcome: res.outcome, act: r.act + 1, floor: r.floor, hp: r.hp, maxHp: r.maxHp,
      deck: r.deck.length, battles: s.battlesWon, elites: s.elitesSlain, bosses: s.bossesSlain, turns: s.turns,
      gold: r.gold, relics: r.relics.length, dmgDealt: s.damageDealt, dmgTaken: s.damageTaken, score: res.score, embers: res.embersEarned,
      last: (function(){ const logs=r.combat?r.combat.log:[]; return ''; })() });
  }
}
for (const ch of chars) {
  const rs = results.filter((r) => r.char === ch);
  const wins = rs.filter((r) => r.outcome === 'victory').length;
  const avg = (f) => rs.length ? (rs.reduce((n, r) => n + f(r), 0) / rs.length).toFixed(1) : '-';
  const dist = {};
  for (const r of rs) { const k = r.outcome === 'victory' ? 'V' : 'A' + r.act + 'F' + r.floor; dist[k] = (dist[k] || 0) + 1; }
  console.log(ch.padEnd(6), 'runs', rs.length, 'wins', wins, 'avgAct', avg((r) => r.act), 'avgFloor', avg((r) => r.floor),
    'avgDeck', avg((r) => r.deck), 'avgBattles', avg((r) => r.battles), 'avgTurns', avg((r) => r.turns), 'avgTaken', avg((r) => r.dmgTaken),
    '|', JSON.stringify(dist));
}
const winsAll = results.filter((r) => r.outcome === 'victory');
console.log('TOTAL', results.length, 'runs,', winsAll.length, 'wins,', errors, 'errors,', ((Date.now() - t0) / 1000).toFixed(1) + 's');
if (args.includes('--verbose')) console.log(JSON.stringify(results, null, 1));
process.exit(errors ? 1 : 0);
