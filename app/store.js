// Lưu trên máy bằng IndexedDB. Mỗi thuốc và mỗi lần ghi liều là một bản ghi riêng,
// có thời điểm sửa (u) và cờ chờ đồng bộ (dirty) để giai đoạn 4 đẩy lên máy chủ.
const KV = ['set', 'times', 'snooze', 'asked', 'sample'];
function toRecs(S) {
  const r = new Map();
  for (const m of S.meds) r.set('med:' + m.id, m);
  for (const k in S.logs) r.set('log:' + k, S.logs[k]);
  for (const k of KV) if (S[k] !== undefined) r.set('kv:' + k, S[k]);
  return r;
}
function fromRecs(list) {
  const S = { meds: [], logs: {} };
  for (const { k, v, del } of list) {
    if (del) continue;
    const i = k.indexOf(':'), id = k.slice(i + 1), type = k.slice(0, i);
    if (type === 'med') S.meds.push(v); else if (type === 'log') S.logs[id] = v; else S[id] = v;
  }
  return S;
}
// So với lần lưu trước, chỉ trả về bản ghi thật sự đổi.
function changes(prev, S, now) {
  const out = [], next = new Map();
  for (const [k, v] of toRecs(S)) { const j = JSON.stringify(v); next.set(k, j); if (prev.get(k) !== j) out.push({ k, v: JSON.parse(j), u: now, dirty: 1 }); }
  for (const k of prev.keys()) if (!next.has(k)) out.push({ k, del: 1, u: now, dirty: 1 });
  return { out, next };
}

const OLD_KEY = 'dosea.v1';
const store = {
  db: null, prev: new Map(), queue: Promise.resolve(), local: false, gen: 0,
  open() {
    return new Promise((ok, no) => {
      const q = indexedDB.open('dosea', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('rec', { keyPath: 'k' });
      q.onsuccess = () => { q.result.onversionchange = () => q.result.close(); ok(q.result); };
      q.onerror = () => no(q.error);
    });
  },
  async load() {
    try {
      this.db ||= await this.open();
      const list = await new Promise((ok, no) => { const q = this.db.transaction('rec').objectStore('rec').getAll(); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
      if (list.length) { const S = fromRecs(list); this.prev = new Map([...toRecs(S)].map(([k, v]) => [k, JSON.stringify(v)])); return S; }
    } catch (e) { console.warn('IndexedDB không dùng được, tạm lưu bằng localStorage', e); this.local = true; }
    try { return JSON.parse(localStorage.getItem(OLD_KEY)); } catch { return null; }
  },
  // Đọc lại sau khi mọi lần ghi đã xong. Trả null nếu người dùng vừa thao tác trong lúc đọc.
  async reload() {
    const g = this.gen, job = this.queue.then(() => this.load());
    this.queue = job.catch(() => { });
    const d = await job;
    return g === this.gen ? d : null;
  },
  save(S) {
    this.gen++;
    if (this.local) { try { localStorage.setItem(OLD_KEY, JSON.stringify(S)); return Promise.resolve(); } catch (e) { return Promise.reject(e); } }
    const snap = JSON.parse(JSON.stringify(S));
    const job = this.queue.then(() => new Promise((ok, no) => {
      const { out, next } = changes(this.prev, snap, Date.now());
      if (!out.length) return ok();
      const tx = this.db.transaction('rec', 'readwrite'), o = tx.objectStore('rec');
      out.forEach(x => o.put(x));
      tx.oncomplete = () => { this.prev = next; ok(); };
      tx.onabort = tx.onerror = () => no(tx.error);
    }));
    this.queue = job.catch(() => { });
    return job;
  }
};

// Kiểm tra file sao lưu trước khi nhận, vì nội dung file sẽ được đưa lên màn hình.
function checkBackup(o) {
  const day = /^\d{4}-\d\d-\d\d$/, time = /^([01]\d|2[0-3]):[0-5]\d$/, id = /^[\w-]{1,40}$/, int = n => Number.isInteger(n) && n >= 1 && n <= 999;
  const stop = s => s && ({ course: () => int(s.days), better: () => int(s.max), cycle: () => int(s.on) && int(s.off), long: () => !s.review || day.test(s.review) }[s.type] || (() => false))();
  const plan = p => Array.isArray(p.times) && p.times.length && p.times.every(t => time.test(t)) && Array.isArray(p.days) && p.days.every(d => d >= 0 && d <= 6) && stop(p.stop);
  const okMed = m => m && id.test(m.id) && typeof m.name === 'string' && typeof m.amount === 'string' && ['med', 'sup'].includes(m.kind) && ['pill', 'capsule', 'liquid', 'sachet'].includes(m.form)
    && ['before', 'after', 'any'].includes(m.food) && /^#[0-9A-Fa-f]{6}$/.test(m.color) && day.test(m.start) && plan(m) && (m.hist || []).every(h => day.test(h.until) && plan(h))
    && (!m.stoppedOn || day.test(m.stoppedOn)) && (m.pauses || []).every(p => day.test(p.from) && (!p.to || day.test(p.to)));
  if (!o || o.app !== 'dosea' || !o.data || !Array.isArray(o.data.meds) || typeof o.data.logs !== 'object' || !o.data.logs) return null;
  const { meds, logs, times, set } = o.data;
  if (!meds.every(okMed) || !Object.entries(logs).every(([k, v]) => /^[\w-]+\|\d{4}-\d\d-\d\d\|\d\d:\d\d$/.test(k) && v && ['taken', 'skipped'].includes(v.s) && (!v.at || time.test(v.at)))) return null;
  if (!Array.isArray(times) || times.length !== 4 || !times.every(t => time.test(t))) return null;
  return { meds, logs, times, set: { notify: !!set?.notify, again: [5, 10, 15, 30].includes(set?.again) ? set.again : 10, quiet: !!set?.quiet, motion: set?.motion !== false }, snooze: {}, asked: {}, sample: !!o.data.sample };
}
if (typeof module !== 'undefined') module.exports = { toRecs, fromRecs, changes, checkBackup };
