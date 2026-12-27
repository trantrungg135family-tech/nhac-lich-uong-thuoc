// Máy chủ nhắc giờ của Dosea (Cloudflare Workers + Durable Objects).
// Chỉ biết: địa chỉ nhận thông báo của máy và các mốc giờ cần rung. Không nhận tên thuốc hay lịch sử uống.
import { DurableObject } from 'cloudflare:workers';

const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const PUSH_HOSTS = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const okEndpoint = (s, env) => {
  try { const u = new URL(s); return s.length < 1000 && ((u.protocol === 'https:' && PUSH_HOSTS.test(u.hostname)) || (!!env.TEST_PUSH && u.origin === env.TEST_PUSH)); } catch { return false; }
};

// Khóa ký (VAPID) tự sinh một lần và nằm trong máy chủ, không ai phải chép tay.
export class Keys extends DurableObject {
  async pair() {
    return this.ctx.blockConcurrencyWhile(async () => {
      let k = await this.ctx.storage.get('k');
      if (!k) {
        const p = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
        k = { priv: await crypto.subtle.exportKey('jwk', p.privateKey), pub: b64u(await crypto.subtle.exportKey('raw', p.publicKey)) };
        await this.ctx.storage.put('k', k);
      }
      return k;
    });
  }
  async pub() { return (await this.pair()).pub; }
  // Apple yêu cầu không đổi token quá một lần mỗi giờ, nên giữ lại dùng trong 12 giờ.
  async auth(aud, sub) {
    this.cache ||= {};
    const now = Math.floor(Date.now() / 1000), c = this.cache[aud];
    if (c && c.exp > now + 3600) return c.h;
    const { priv, pub } = await this.pair(), exp = now + 13 * 3600, enc = o => b64u(new TextEncoder().encode(JSON.stringify(o)));
    const body = `${enc({ typ: 'JWT', alg: 'ES256' })}.${enc({ aud, exp, sub })}`;
    const key = await crypto.subtle.importKey('jwk', priv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(body));
    const h = `vapid t=${body}.${b64u(sig)}, k=${pub}`;
    this.cache[aud] = { exp, h };
    return h;
  }
}

export class Device extends DurableObject {
  async set(endpoint, times) {
    const s = this.ctx.storage;
    await s.put({ endpoint, times, tries: 0 });
    if (times.length) await s.setAlarm(Math.max(Date.now(), times[0])); else await s.deleteAlarm();
    return { next: times[0] || null };
  }
  async clear() { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
  async push() {
    const endpoint = await this.ctx.storage.get('endpoint');
    if (!endpoint) return 0;
    const auth = await this.env.KEYS.get(this.env.KEYS.idFromName('main')).auth(new URL(endpoint).origin, this.env.APP_URL);
    let status = 0;
    // Không kèm nội dung: điện thoại tự đọc lịch trong máy để hiện tên thuốc.
    try { status = (await fetch(endpoint, { method: 'POST', headers: { Authorization: auth, TTL: '14400', Urgency: 'high', Topic: 'dosea' } })).status; } catch { }
    if (status === 404 || status === 410) await this.clear(); else await this.ctx.storage.put('last', { at: Date.now(), status });
    return status;
  }
  async test() {
    const last = await this.ctx.storage.get('testAt') || 0;
    if (Date.now() - last < 5000) return 429;
    if (!await this.ctx.storage.get('endpoint')) return 404;
    await this.ctx.storage.put('testAt', Date.now());
    return this.push();
  }
  async alarm() {
    const s = this.ctx.storage, now = Date.now(), due = (await s.get('times') || []).some(t => t <= now + 500);
    if (due) {
      const st = await this.push();
      if (st === 404 || st === 410) return;
      const tries = await s.get('tries') || 0;
      // Dịch vụ thông báo đang lỗi tạm thời: thử lại sau 20, 40, 80 giây.
      if ((!st || st === 429 || st >= 500) && tries < 3) { await s.put('tries', tries + 1); await s.setAlarm(Date.now() + 2e4 * 2 ** tries); return; }
    }
    const rest = (await s.get('times') || []).filter(t => t > now + 500);
    await s.put({ times: rest, tries: 0 });
    if (rest.length) await s.setAlarm(rest[0]);
  }
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '', ok = origin === new URL(env.APP_URL).origin || (!!env.TEST_PUSH && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin));
    const head = { 'Access-Control-Allow-Origin': ok ? origin : new URL(env.APP_URL).origin, 'Access-Control-Allow-Methods': 'GET,PUT,POST,DELETE', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin', 'Cache-Control': 'no-store' };
    const json = (o, status = 200) => Response.json(o, { status, headers: head });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: head });
    if (!ok) return json({ error: 'origin' }, 403);
    const path = new URL(req.url).pathname;
    if (path === '/key' && req.method === 'GET') return json({ key: await env.KEYS.get(env.KEYS.idFromName('main')).pub() });
    const m = path.match(/^\/d\/([0-9a-f]{64})(\/test)?$/);
    if (!m) return json({ error: 'path' }, 404);
    const dev = env.DEVICE.get(env.DEVICE.idFromName(m[1]));
    if (m[2]) return req.method === 'POST' ? json({ status: await dev.test() }) : json({ error: 'method' }, 405);
    if (req.method === 'DELETE') { await dev.clear(); return json({ ok: 1 }); }
    if (req.method !== 'PUT') return json({ error: 'method' }, 405);
    if (+req.headers.get('Content-Length') > 60000) return json({ error: 'size' }, 413);
    let b; try { b = await req.json(); } catch { return json({ error: 'json' }, 400); }
    const max = Date.now() + 40 * 864e5;
    if (!b || !okEndpoint(b.endpoint, env) || !Array.isArray(b.times) || b.times.length > 3000 || !b.times.every(t => Number.isInteger(t) && t > 0 && t < max)) return json({ error: 'data' }, 400);
    // Mã máy phải khớp địa chỉ nhận, để không ai ghi đè lịch của máy khác.
    const id = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(b.endpoint)))].map(x => x.toString(16).padStart(2, '0')).join('');
    if (id !== m[1]) return json({ error: 'id' }, 400);
    return json(await dev.set(b.endpoint, [...new Set(b.times)].sort((x, y) => x - y)));
  }
};
