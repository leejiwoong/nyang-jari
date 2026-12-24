// 친구 순위표: Firebase 익명 로그인 + Firestore REST (라이브러리 없이)
// 방 코드(6자리)를 아는 친구끼리만 서로의 기록을 봐요. 내 기록 문서만 쓸 수 있어요(보안 규칙: firebase/firestore.rules).
import { FB } from './fb-config.js';

const FSB = `https://firestore.googleapis.com/v1/projects/${FB.projectId}/databases/(default)/documents`;
const AUTH_KEY = 'nyangjari.fbauth', ROOM_KEY = 'nyangjari.room';
export const ROOM_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function enc(v) {
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  return { nullValue: null };
}
function dec(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return Date.parse(v.timestampValue);
  return null;
}
const docName = p => `projects/${FB.projectId}/databases/(default)/documents${p}`;

export const Social = {
  auth: null, _p: null,
  get room() { return (localStorage.getItem(ROOM_KEY) || '').toUpperCase(); },
  set room(v) { if (v) localStorage.setItem(ROOM_KEY, v); else localStorage.removeItem(ROOM_KEY); },
  me() { return this.auth && this.auth.uid; },
  newCode() { let s = ''; const a = new Uint32Array(6); crypto.getRandomValues(a); for (const x of a) s += ROOM_ABC[x % ROOM_ABC.length]; return s; },
  validCode(c) { return /^[A-Z0-9]{6}$/.test(c); },
  async token() {
    if (this.auth && this.auth.exp > Date.now() + 60000) return this.auth;
    if (this._p) return this._p;
    this._p = (async () => {
      let a = null; try { a = JSON.parse(localStorage.getItem(AUTH_KEY)); } catch { }
      if (a && a.exp > Date.now() + 60000) { this.auth = a; return a; }
      if (a && a.refresh) {
        const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${FB.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(a.refresh) });
        if (r.ok) { const j = await r.json(); a = { uid: j.user_id, id: j.id_token, refresh: j.refresh_token, exp: Date.now() + Number(j.expires_in) * 1000 }; localStorage.setItem(AUTH_KEY, JSON.stringify(a)); this.auth = a; return a; }
      }
      const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FB.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }) });
      if (!r.ok) throw new Error('signin ' + r.status);
      const j = await r.json();
      a = { uid: j.localId, id: j.idToken, refresh: j.refreshToken, exp: Date.now() + Number(j.expiresIn) * 1000 };
      localStorage.setItem(AUTH_KEY, JSON.stringify(a)); this.auth = a; return a;
    })();
    try { return await this._p; } finally { this._p = null; }
  },
  async call(p, opt = {}) {
    const a = await this.token();
    const r = await fetch(FSB + p, { ...opt, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + a.id } });
    if (!r.ok) throw new Error('fs ' + r.status);
    const t = await r.text(); return t ? JSON.parse(t) : null;
  },
  // 방 친구들 기록 (최대 50명)
  async players(room = this.room) {
    const j = await this.call(`/nj_rooms/${room}/players?pageSize=50`);
    return ((j && j.documents) || []).map(d => {
      const f = {}; for (const k in d.fields || {}) f[k] = dec(d.fields[k]);
      return { uid: d.name.split('/').pop(), ...f };
    });
  },
  // 내 기록 올리기
  async sync(rec, room = this.room) {
    if (!room) return false;
    const a = await this.token();
    const fields = {}; for (const k in rec) fields[k] = enc(rec[k]);
    await this.call(':commit', { method: 'POST', body: JSON.stringify({ writes: [{ update: { name: docName(`/nj_rooms/${room}/players/${a.uid}`), fields }, updateTransforms: [{ fieldPath: 'updated', setToServerValue: 'REQUEST_TIME' }] }] }) });
    return true;
  },
  async leave(room = this.room) {
    if (!room) return;
    try { const a = await this.token(); await this.call(`/nj_rooms/${room}/players/${a.uid}`, { method: 'DELETE' }); } catch { }
    this.room = '';
  },
};
