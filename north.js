// north API クライアント（Authorization Code + PKCE S256 / Public Client）
// 仕様: https://api.north.rip/docs
import { CONFIG } from './config.js';
const API = 'https://api.north.rip';
const K = { ver: 'nf.verifier', st: 'nf.state', rt: 'nf.refresh' };
let access = null, exp = 0, refreshing = null; // アクセストークンはメモリのみ

export const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rand = n => b64u(crypto.getRandomValues(new Uint8Array(n)));
export const challenge = async v => b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
export const isLoggedIn = () => !!access || !!sessionStorage.getItem(K.rt);

// 登録済みURLと完全一致が必要。config.js で固定しない場合は現在の公開URLを使う
const redirectUri = () => {
  const r = CONFIG.REDIRECT_URI || location.origin + location.pathname;
  let u; try { u = new URL(r); } catch { u = null; }
  const ok = u && (u.protocol === 'https:' || (u.protocol === 'http:' && (u.hostname === '127.0.0.1' || u.hostname === '[::1]')));
  if (!ok) throw new Error('このURLではログインできません。GitHub Pages（https）または http://127.0.0.1 で開いてください');
  return r;
};

export async function login() {
  const cid = (CONFIG.CLIENT_ID || '').trim();
  if (!cid) throw new Error('config.js の CLIENT_ID が未設定です');
  const redirect = redirectUri();
  const v = rand(32), s = rand(16); // verifier は43文字
  const ch = await challenge(v);
  sessionStorage.setItem(K.ver, v); sessionStorage.setItem(K.st, s);
  const q = { client_id: cid, response_type: 'code', redirect_uri: redirect, scope: CONFIG.SCOPE, state: s, code_challenge: ch, code_challenge_method: 'S256' };
  location.assign(API + '/oauth/authorize?' + Object.entries(q).map(([k, x]) => k + '=' + encodeURIComponent(x)).join('&'));
}

export async function handleCallback() {
  const p = new URLSearchParams(location.search);
  if (!p.has('code') && !p.has('error')) return false;
  const st = sessionStorage.getItem(K.st), v = sessionStorage.getItem(K.ver);
  sessionStorage.removeItem(K.st); sessionStorage.removeItem(K.ver); // 1回限り
  history.replaceState(null, '', location.pathname); // URLからcode/stateを即座に消す
  if (p.get('error')) throw new Error('認可が完了しませんでした');
  if (!st || p.get('state') !== st || !v) throw new Error('state が一致しません。もう一度ログインしてください');
  await token({ grant_type: 'authorization_code', code: p.get('code'), code_verifier: v, redirect_uri: redirectUri() });
  return true;
}

async function token(body) {
  const r = await fetch(API + '/oauth/token', { method: 'POST', credentials: 'omit', cache: 'no-store',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CONFIG.CLIENT_ID.trim(), ...body }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) { const e = new Error('認証エラー: ' + (j.error || r.status)); e.code = j.error; throw e; }
  access = j.access_token; exp = Date.now() + Math.max(0, j.expires_in - 60) * 1000;
  if (j.refresh_token) sessionStorage.setItem(K.rt, j.refresh_token); // 更新のたびにローテーション
}

// 更新トークンは使い捨て。並行して2回使うと許可全体が停止されるため、同時実行は1本にまとめる
function refresh() {
  const rt = sessionStorage.getItem(K.rt);
  if (!rt) return Promise.reject(new Error('未ログイン'));
  return refreshing ??= token({ grant_type: 'refresh_token', refresh_token: rt })
    .catch(e => { if (e.code === 'invalid_grant') { access = null; sessionStorage.removeItem(K.rt); } throw e; })
    .finally(() => { refreshing = null; });
}

export async function logout() { // サーバー側の許可も取り消す
  const t = sessionStorage.getItem(K.rt) || access;
  access = null; sessionStorage.removeItem(K.rt);
  if (t) try { await fetch(API + '/oauth/revoke', { method: 'POST', credentials: 'omit',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CONFIG.CLIENT_ID, token: t }) }); } catch {}
}

async function api(path, { method = 'GET', body, query } = {}) {
  if (!access || Date.now() > exp) await refresh();
  const url = new URL(API + path);
  for (const [k, v] of Object.entries(query || {})) if (v) url.searchParams.set(k, v);
  const h = { Authorization: 'Bearer ' + access };
  if (body) h['Content-Type'] = 'application/json';
  if (method === 'POST') h['Idempotency-Key'] = rand(16);
  const r = await fetch(url, { method, headers: h, body: body && JSON.stringify(body), credentials: 'omit', cache: 'no-store' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.errors?.[0]?.message || 'HTTP ' + r.status); e.status = r.status; throw e; }
  return j.data;
}
const id = x => { if (!/^\d+$/.test(String(x))) throw new Error('不正なID'); return x; };

export const me = () => api('/2/users/me');
export const timeline = cursor => api('/2/timelines/home', { query: { cursor } });
export const post = text => api('/2/tweets', { method: 'POST', body: { text } }); // 投稿元名は登録したアプリ名になる
export const react = (pid, kind, on) => api(`/2/tweets/${id(pid)}/${kind}`, { method: on ? 'DELETE' : 'POST' }); // kind: like | retweet

// 自分のポスト（返信を除く・リポスト含む）を全ページ取得。リポストは星にしない
export async function ownPosts(handle, onProgress, maxPages = 30) {
  const items = []; let cursor = null, truncated = false;
  for (let i = 0; i < maxPages; i++) {
    let d;
    try { d = await api(`/2/users/${encodeURIComponent(handle)}/tweets`, { query: { cursor } }); }
    catch (e) { if (e.status === 429) { truncated = true; break; } throw e; }
    for (const p of d.items) if (!(p.retweetOf && p.retweetOf.id)) items.push(p);
    onProgress?.(items.length);
    if (!(cursor = d.nextCursor)) return { items, truncated };
  }
  return { items, truncated: true };
}
