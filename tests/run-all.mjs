/* 一条命令跑完全部验收：数据校验 → 单元测试 → 整局模拟 → 无头浏览器冒烟 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const steps = [
  ['validate.js'],
  ['engine.test.js'],
  ['sim.js', '20', '7', '0'],
  ['ui-smoke.mjs']
];
let failed = 0;
for (const [file, ...args] of steps) {
  console.log('\n▶ tests/' + file + (args.length ? ' ' + args.join(' ') : ''));
  const r = spawnSync(process.execPath, [path.join(root, 'tests', file), ...args], { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) { failed++; console.log('✘ 失败：' + file + ' (exit ' + r.status + ')'); }
  else console.log('✔ 通过：' + file);
}
console.log('\n========================================');
console.log(failed ? ('共 ' + failed + ' 步失败') : '全部验收通过');
process.exit(failed ? 1 : 0);
