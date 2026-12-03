'use strict';
import * as N from './north.js';
const $ = i => document.getElementById(i);
const el = (t, a = {}, ...k) => { const e = Object.assign(document.createElement(t), a); e.append(...k); return e; };
const say = (t, err = false) => { $('status').textContent = t; $('status').classList.toggle('err', err); };
const fail = e => { console.error('[north forth]', e instanceof Error ? e.name + ': ' + e.message : e); say(msg(e), true); };
const msg = e => e instanceof TypeError ? 'API に接続できません（ネットワークまたはCORSの制限）' : e.message;

function rng(s) { return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function demoPosts(n) {
  const r = rng(7), t0 = Date.now() - n * 864e5 * 2, w = ['静かな夜', '観測', '星屑', '朝焼け', '散歩', '電波', '月'];
  return Array.from({ length: n }, (_, i) => ({ id: null, createdAt: t0 + i * 864e5 * 2, text: `${w[(r() * w.length) | 0]}についてのサンプル投稿 #${i + 1}`,
    likes: Math.floor(r() ** 3 * 60), reposts: Math.floor(r() ** 4 * 20) }));
}
const toPost = (p, handle) => ({ id: p.id, text: p.text, createdAt: Date.parse(p.createdAt), likes: p.likeCount | 0, reposts: p.retweetCount | 0,
  liked: !!p.liked, retweeted: !!p.retweeted, handle: p.author?.handle || handle });

let me = null, posts = [], stars = [], dust = [], cam = { x: 0, y: 0, k: 1 }, W = 0, H = 0, dpr = 1;
let fly = null, pulse = null; // 描画ループ(下)より前に宣言すること
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const cv = $('sky'), ctx = cv.getContext('2d');

function layout() { // 古い投稿ほど中心、新しいほど外側へ
  stars = posts.slice().sort((a, b) => a.createdAt - b.createdAt).map((p, i) => {
    const a = i * 2.39996, d = 38 * Math.sqrt(i + 1), j = rng(i * 977 + 13);
    return { p, x: Math.cos(a) * d + (j() - .5) * 18, y: Math.sin(a) * d + (j() - .5) * 18 };
  });
}
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const color = h => h < .5 ? mix([110, 168, 255], [236, 242, 255], h * 2) : mix([236, 242, 255], [185, 164, 255], (h - .5) * 2);
function resize() {
  dpr = devicePixelRatio || 1; W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr;
  const r = rng(99); dust = Array.from({ length: 160 }, () => ({ x: r(), y: r(), s: r() * 1.1 + .2, a: r() * .5 + .1 }));
}
const look = p => { const rep = Math.min(1, Math.log2(1 + p.reposts) / 4.4); return { size: 2 + 2.4 * Math.sqrt(p.likes), glow: .35 + .65 * rep, hue: rep }; };
function draw() {
  const now = performance.now();
  if (fly) { const t = Math.min(1, (now - fly.t0) / 1400), e = 1 - (1 - t) ** 3; cam.x = fly.fx + (fly.tx - fly.fx) * e; cam.y = fly.fy + (fly.ty - fly.fy) * e; if (t === 1) fly = null; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  for (const d of dust) { ctx.fillStyle = `rgba(200,215,255,${d.a})`; ctx.fillRect(d.x * W, d.y * H, d.s, d.s); }
  for (const s of stars) {
    const x = W / 2 + (s.x - cam.x) * cam.k, y = H / 2 + (s.y - cam.y) * cam.k;
    if (x < -60 || y < -60 || x > W + 60 || y > H + 60) continue;
    const L = look(s.p), r = L.size * Math.sqrt(cam.k), [R, G, B] = color(L.hue), g = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
    g.addColorStop(0, `rgba(${R},${G},${B},${L.glow})`); g.addColorStop(.25, `rgba(${R},${G},${B},${L.glow * .35})`); g.addColorStop(1, `rgba(${R},${G},${B},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, 7); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${.5 + L.glow * .5})`; ctx.beginPath(); ctx.arc(x, y, Math.max(.8, r * .35), 0, 7); ctx.fill();
  }
}
function ring() {
  if (!pulse) return; const t = (performance.now() - pulse.t0) / 3000; if (t >= 1) { pulse = null; return; }
  const x = W / 2 + (pulse.s.x - cam.x) * cam.k, y = H / 2 + (pulse.s.y - cam.y) * cam.k;
  ctx.strokeStyle = `rgba(185,164,255,${.7 * (1 - t)})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 10 + 70 * t, 0, 7); ctx.stroke();
}
(function loop() { draw(); ring(); requestAnimationFrame(loop); })();

function focusStar(id) {
  const s = stars.find(s => s.p.id === id); if (!s) return;
  if (still) { cam.x = s.x; cam.y = s.y; return; }
  fly = { fx: cam.x, fy: cam.y, tx: s.x, ty: s.y, t0: performance.now() }; pulse = { s, t0: performance.now() };
}
let drag = null;
cv.addEventListener('pointerdown', e => { fly = null; cv.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false }; cv.classList.add('drag'); });
cv.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (Math.hypot(dx, dy) > 4) drag.moved = true; cam.x = drag.cx - dx / cam.k; cam.y = drag.cy - dy / cam.k; });
cv.addEventListener('pointerup', e => { cv.classList.remove('drag'); if (drag && !drag.moved) pick(e.clientX, e.clientY); drag = null; });
cv.addEventListener('wheel', e => { e.preventDefault(); const k = Math.min(8, Math.max(.15, cam.k * Math.exp(-e.deltaY * .0015)));
  const wx = cam.x + (e.clientX - W / 2) / cam.k, wy = cam.y + (e.clientY - H / 2) / cam.k; cam.k = k; cam.x = wx - (e.clientX - W / 2) / k; cam.y = wy - (e.clientY - H / 2) / k; }, { passive: false });

function reactBtns(p) { // いいね / リポスト（状態はAPI応答で更新）
  const mk = (label, kind, flag, cnt, rf, rc) => { const b = el('button', { type: 'button' });
    const set = () => { b.textContent = `${label} ${p[cnt]}`; b.setAttribute('aria-pressed', String(p[flag])); }; set();
    b.onclick = async () => { b.disabled = true; try { const d = await N.react(p.id, kind, p[flag]); p[flag] = d[rf]; p[cnt] = d[rc]; set(); } catch (e) { fail(e); } b.disabled = false; };
    return b; };
  return el('div', { className: 'acts' }, mk('いいね', 'like', 'liked', 'likes', 'liked', 'likeCount'), mk('リポスト', 'retweet', 'retweeted', 'reposts', 'retweeted', 'retweetCount'));
}
function pick(px, py) {
  let best = null, bd = 1e9;
  for (const s of stars) { const L = look(s.p), x = W / 2 + (s.x - cam.x) * cam.k, y = H / 2 + (s.y - cam.y) * cam.k, d = Math.hypot(px - x, py - y);
    if (d < Math.max(12, L.size * Math.sqrt(cam.k) * 2.2) && d < bd) { bd = d; best = s; } }
  if (!best) { $('panel').hidden = true; return; }
  const p = best.p; // 外部由来の文字列は textContent のみで表示
  $('p-meta').textContent = new Date(p.createdAt).toLocaleString('ja-JP') + (p.id ? '' : '（サンプル）');
  $('p-text').textContent = p.text;
  $('p-acts').replaceChildren(p.id ? reactBtns(p) : el('span', { textContent: `いいね ${p.likes} · リポスト ${p.reposts}` }));
  const ok = p.id && /^\d+$/.test(p.id) && /^[A-Za-z0-9_]+$/.test(p.handle || '');
  $('p-link').hidden = !ok; if (ok) $('p-link').href = `https://north.rip/${p.handle}/status/${p.id}`;
  $('panel').hidden = false;
}
$('p-close').onclick = () => { $('panel').hidden = true; };
$('reset').onclick = () => { cam = { x: 0, y: 0, k: 1 }; };
addEventListener('resize', resize);

let tlCursor = null;
async function loadTl(more) {
  try {
    const d = await N.timeline(more ? tlCursor : null); tlCursor = d.nextCursor || null;
    for (const p of d.items) {
      if (p.deleted || p.unavailable) continue;
      const isRt = p.retweetOf && p.retweetOf.id, q = toPost(p);
      $('tl-list').append(el('article', {}, el('p', { className: 'meta', textContent: `${p.author?.name ?? ''} @${p.author?.handle ?? ''}` }),
        el('p', { className: 'txt', textContent: isRt ? '（リポスト）' : p.text }), isRt ? '' : reactBtns(q)));
    }
    $('tl-more').hidden = !tlCursor;
  } catch (e) { fail(e); }
}
$('tl-open').onclick = () => { $('tl').hidden = false; if (!$('tl-list').childElementCount) loadTl(false); };
$('tl-close').onclick = () => { $('tl').hidden = true; };
$('tl-more').onclick = () => loadTl(true);
$('compose-open').onclick = () => { $('compose').hidden = false; $('c-text').focus(); };
$('c-close').onclick = () => { $('compose').hidden = true; };
$('c-send').onclick = async () => {
  const t = $('c-text').value.trim(); if (!t) return; $('c-send').disabled = true;
  try { const d = await N.post(t); $('c-text').value = ''; $('compose').hidden = true;
    posts.push({ id: d.id, text: d.text, createdAt: Date.now(), likes: 0, reposts: 0, liked: false, retweeted: false, handle: me.handle }); layout(); focusStar(d.id); say(`星が生まれました · ${posts.length}個の星`); }
  catch (e) { fail(e); }
  $('c-send').disabled = false;
};
$('c-text').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('c-send').click(); });
addEventListener('keydown', e => { if (e.key === 'Escape') for (const i of ['panel', 'compose', 'tl']) $(i).hidden = true; });
$('login').onclick = () => N.login().catch(e => fail(e));
$('logout').onclick = async () => { await N.logout(); location.reload(); };

function nav() { const on = N.isLoggedIn(); for (const i of ['logout', 'compose-open', 'tl-open']) $(i).hidden = !on; $('login').hidden = on; }
async function enter() {
  try {
    say('読み込み中…'); me = await N.me();
    const r = await N.ownPosts(me.handle, n => say(`観測中… ${n}件`));
    posts = r.items.map(p => toPost(p, me.handle)); layout();
    say(posts.length ? `@${me.handle} · ${posts.length}個の星` + (r.truncated ? '（新しい順に一部のみ表示）' : '') : '最初の投稿が、最初の星になります');
  } catch (e) { fail(e); }
}
(async () => {
  resize();
  try { await N.handleCallback(); } catch (e) { fail(e); }
  nav();
  if (N.isLoggedIn()) await enter(); else { posts = demoPosts(90); layout(); say('サンプルの星空 · ログインすると、あなたの投稿が星になります'); }
  nav();
})();
