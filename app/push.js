// Nhắc giờ: gửi cho máy chủ các mốc giờ cần rung (không có tên thuốc).
const PUSH_URL = 'https://dosea-push.dosea-nhac-gio.workers.dev';
const push = {
  url: PUSH_URL, sub: null, key: null, ready: false, sentAt: 0, pending: false, onchange() { }, t: 0, sig: '',
  get state() {
    if (!this.url) return 'none';
    if (/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone) return 'install';
    if (!('PushManager' in window) || !('Notification' in window) || !navigator.serviceWorker) return 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    return this.sub ? 'on' : 'off';
  },
  async api(path, method = 'GET', body) {
    const r = await fetch(this.url + path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) });
    if (!r.ok) throw Error('Máy chủ nhắc giờ trả lỗi ' + r.status);
    return r.json();
  },
  async id() {
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(this.sub.endpoint));
    return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join('');
  },
  // Lấy khóa sẵn, vì iPhone chỉ cho xin quyền ngay lúc bấm nút.
  async init() {
    if (['none', 'install', 'unsupported'].includes(this.state)) { this.ready = true; return; }
    const reg = await navigator.serviceWorker.ready;
    this.sub = await reg.pushManager.getSubscription(); this.ready = true; this.onchange();
    if (!this.sub) this.key = (await this.api('/key').catch(() => ({}))).key || null;
  },
  async enable(S) {
    if (await Notification.requestPermission() !== 'granted') { this.onchange(); throw Error('Bạn chưa cho phép thông báo.'); }
    this.key ||= (await this.api('/key')).key;
    const reg = await navigator.serviceWorker.ready, raw = Uint8Array.from(atob(this.key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    this.sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
    this.sig = ''; await this.send(S);
    if (this.pending) throw Error('Chưa gửi được lịch nhắc. App sẽ tự thử lại khi có mạng.');
  },
  async disable() {
    const id = await this.id();
    await this.sub.unsubscribe(); this.sub = null; this.onchange();
    await this.api('/d/' + id, 'DELETE').catch(() => { });
  },
  async test() { return (await this.api(`/d/${await this.id()}/test`, 'POST')).status; },
  // Gọi sau mỗi lần lưu; gom các thay đổi liền nhau thành một lần gửi.
  sync(S) { if (this.state !== 'on') return; this.pending = true; clearTimeout(this.t); this.t = setTimeout(() => this.send(S()), 1200); },
  async send(S) {
    const times = reminderTimes(S, Date.now()), sig = JSON.stringify([this.sub.endpoint, times]);
    if (sig === this.sig) { this.pending = false; return; }
    try { await this.api('/d/' + await this.id(), 'PUT', { endpoint: this.sub.endpoint, times }); this.sig = sig; this.pending = false; this.sentAt = Date.now(); }
    catch { this.pending = true; }
    this.onchange();
  }
};
