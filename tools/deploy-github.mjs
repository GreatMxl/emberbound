/* 把整个游戏以一次 commit 发布到 GitHub，并尝试开启 GitHub Pages。
   依赖：Node 18+，环境变量 GH_TOKEN（需 repo 权限）。不会把 token 写进仓库。
   用法：GH_TOKEN=... node tools/deploy-github.mjs [owner] [repo]
   可选环境变量：GITHUB_BRANCH（默认 main）、SKIP_PAGES=1（只上传不启用 Pages）。 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const API = 'https://api.github.com';
const token = process.env.GH_TOKEN;
if (!token) { console.error('缺少 GH_TOKEN 环境变量'); process.exit(2); }
const headers = {
  Authorization: 'Bearer ' + token,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'Emberbound-Deploy',
  'Content-Type': 'application/json'
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(method, route, body, opts = {}) {
  const url = route.startsWith('http') ? route : API + route;
  for (let attempt = 1; attempt <= 4; attempt++) {
    let res;
    try {
      res = await fetch(url, { method, headers: opts.raw ? {} : headers, body: body === undefined || body === null ? undefined : JSON.stringify(body) });
    } catch (e) {
      if (attempt === 4) throw new Error(method + ' ' + route + ' 网络错误：' + e.message);
      await sleep(1200 * attempt); continue;
    }
    if (opts.allow404 && res.status === 404) return null;
    if (opts.allow409 && res.status === 409) return null;
    if (res.ok) {
      if (res.status === 204) return null;
      const text = await res.text();
      if (!text) return null;
      try { return JSON.parse(text); } catch (e) { return text; }
    }
    let message = '';
    try { message = (await res.json()).message || ''; } catch (e) {}
    if ((res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504) && attempt < 4) {
      await sleep(1500 * attempt); continue;
    }
    const err = new Error(method + ' ' + route + ' → HTTP ' + res.status + (message ? '：' + message : ''));
    err.status = res.status;
    throw err;
  }
}

const SKIP = new Set(['.git', 'node_modules', '.svn', '.hg', '__pycache__', '.edge-profile', '.edge-headless-cli']);
async function collect(dir, rel = '') {
  const out = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    if (entry.name === '.DS_Store' || entry.name === 'Thumbs.db') continue;
    const full = path.join(dir, entry.name);
    const r = rel ? rel + '/' + entry.name : entry.name;
    if (entry.isDirectory()) out.push(...await collect(full, r));
    else if (entry.isFile()) out.push({ full, rel: r });
  }
  return out;
}
async function pool(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

async function main() {
  const user = await api('GET', '/user');
  const owner = process.argv[2] || user.login;
  const repo = process.argv[3] || 'emberbound';
  const branch = process.env.GITHUB_BRANCH || 'main';
  if (!/^[A-Za-z0-9_.-]+$/.test(repo)) throw new Error('仓库名不合法：' + repo);
  console.log('账号：' + user.login + '；目标仓库：' + owner + '/' + repo);

  let info = await api('GET', `/repos/${owner}/${repo}`, null, { allow404: true });
  let createdRepo = false;
  if (!info) {
    if (owner !== user.login) throw new Error('仓库不存在，且当前账号无法直接创建到其它 owner 名下');
    info = await api('POST', '/user/repos', {
      name: repo, description: '余烬牌局 Emberbound — 暗黑奇幻策略卡牌 Roguelike（纯 HTML/CSS/JS，无依赖）',
      private: false, has_issues: true, has_wiki: false, has_projects: false, auto_init: false
    });
    createdRepo = true;
    console.log('已创建公开仓库：' + info.html_url);
    await sleep(800);
  } else {
    console.log('仓库已存在，将作为一次新提交更新：' + info.html_url);
  }

  // 全新的空仓库不能直接创建 blob：先用 Contents API 写入一个占位文件来初始化 main 分支。
  // 全新的空仓库查询分支会得到 409 “Git Repository is empty”，与 404 一样视为尚无分支。
  let existingRef = await api('GET', `/repos/${owner}/${repo}/git/ref/heads/${branch}`, null, { allow404: true, allow409: true });
  if (!existingRef) {
    await api('PUT', `/repos/${owner}/${repo}/contents/.nojekyll`, {
      message: 'Initialize repository', content: Buffer.from('\n').toString('base64'), branch
    });
    console.log('已初始化空仓库的分支：' + branch);
    await sleep(1500);
    existingRef = await api('GET', `/repos/${owner}/${repo}/git/ref/heads/${branch}`, null, { allow404: true, allow409: true });
    if (!existingRef) throw new Error('仓库初始化后仍找不到分支 ' + branch);
  }

  const files = await collect(ROOT);
  // 确保 GitHub Pages 不经过 Jekyll 处理（仓库内也可手动放置 .nojekyll）
  if (!files.some((f) => f.rel === '.nojekyll')) files.push({ rel: '.nojekyll', buffer: Buffer.from('') });
  console.log('待上传文件：' + files.length + ' 个');
  const blobs = await pool(files, 5, async (file) => {
    const buffer = file.buffer || await fs.readFile(file.full);
    const res = await api('POST', `/repos/${owner}/${repo}/git/blobs`, { content: buffer.toString('base64'), encoding: 'base64' });
    process.stdout.write('.');
    return { path: file.rel, mode: '100644', type: 'blob', sha: res.sha };
  });
  console.log('  blob 上传完成');

  const tree = await api('POST', `/repos/${owner}/${repo}/git/trees`, { tree: blobs });
  const parent = existingRef ? existingRef.object.sha : null;
  const email = `${user.id}+${user.login}@users.noreply.github.com`;
  const author = { name: user.name || user.login, email };
  const commit = await api('POST', `/repos/${owner}/${repo}/git/commits`, {
    message: 'Release v1.0.0 · 余烬牌局 Emberbound\n\n三行者、三幕远征、83 张牌与 78 个升级版本；完整引擎、界面、测试与文档。',
    tree: tree.sha, parents: parent ? [parent] : [], author, committer: author
  });
  if (parent) {
    await api('PATCH', `/repos/${owner}/${repo}/git/refs/heads/${branch}`, { sha: commit.sha, force: false });
  } else {
    await api('POST', `/repos/${owner}/${repo}/git/refs`, { ref: `refs/heads/${branch}`, sha: commit.sha });
  }
  console.log('提交完成：' + commit.sha + '（' + branch + '）');
  if (createdRepo) {
    try { await api('PATCH', `/repos/${owner}/${repo}`, { default_branch: branch }); } catch (e) {}
  }
  const repoUrl = info.html_url;
  let pages = null;
  let pagesUrl = null;
  if (process.env.SKIP_PAGES === '1') { console.log('已跳过 Pages（SKIP_PAGES=1）'); console.log(JSON.stringify({ repoUrl, commit: commit.sha })); return; }

  try {
    pages = await api('GET', `/repos/${owner}/${repo}/pages`, null, { allow404: true });
    if (!pages) {
      pages = await api('POST', `/repos/${owner}/${repo}/pages`, { source: { branch, path: '/' } });
      console.log('已请求启用 GitHub Pages');
    } else console.log('GitHub Pages 已存在，等待重新构建');
    pagesUrl = pages.html_url || (`https://${owner.toLowerCase()}.github.io/${repo}/`);
    let built = false;
    for (let i = 0; i < 36; i++) {
      await sleep(5000);
      let cur = null;
      try { cur = await api('GET', `/repos/${owner}/${repo}/pages`, null, { allow404: true }); } catch (e) {}
      if (cur) {
        if (cur.html_url) pagesUrl = cur.html_url;
        if (cur.status === 'built' || cur.status === 'errored') { built = cur.status === 'built'; if (!built) console.log('Pages 构建报告：errored'); break; }
      }
      try {
        const r = await fetch(pagesUrl + '?deploy=' + Date.now(), { headers: { 'User-Agent': 'Emberbound-Deploy' } });
        if (r.ok) {
          const html = await r.text();
          if (html.includes('余烬牌局') && html.includes('js/ui/app.js')) { built = true; break; }
        }
      } catch (e) {}
      process.stdout.write('·');
    }
    console.log('');
    console.log((built ? 'GitHub Pages 已上线：' : 'GitHub Pages 可能仍在构建，请稍后打开：') + pagesUrl);
  } catch (e) {
    console.log('启用 Pages 失败（仓库已上传，可稍后在仓库 Settings → Pages 中手动启用）：' + e.message);
    pagesUrl = pagesUrl || (`https://${owner.toLowerCase()}.github.io/${repo}/`);
  }
  if (pagesUrl) {
    try { await api('PATCH', `/repos/${owner}/${repo}`, { homepage: pagesUrl, description: '余烬牌局 Emberbound — 暗黑奇幻策略卡牌 Roguelike（在线即玩，纯 HTML/CSS/JS，无依赖）' }); } catch (e) {}
    try { await api('PUT', `/repos/${owner}/${repo}/topics`, { names: ['roguelike', 'deckbuilder', 'card-game', 'html5-game', 'javascript'] }); } catch (e) {}
  }
  console.log('SUMMARY ' + JSON.stringify({ repoUrl, pagesUrl, commit: commit.sha, files: files.length, createdRepo }));
}

main().catch((e) => { console.error('部署失败：' + (e && e.message || e)); process.exit(1); });
