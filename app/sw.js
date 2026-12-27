// Giữ toàn bộ app trong máy để mở được khi mất mạng.
// V do tools/stamp.js ghi theo nội dung file. Sửa file trong app/ thì chạy lại lệnh đó.
const V = 'b5917a06e5';
const FILES = ['./', 'index.html', 'app.css', 'logic.js', 'store.js', 'push.js', 'morph.js', 'app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
const APP = 'dosea-app-' + V, FONT = 'dosea-font';
const CSS = 'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap';

importScripts('logic.js', 'store.js');

async function fonts() {
  const c = await caches.open(FONT);
  if (await c.match(CSS)) return;
  const r = await fetch(CSS), css = await r.clone().text();
  await Promise.all([...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(m => c.add(m[1])));
  await c.put(CSS, r);
}
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(APP);
  await c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
  await fonts().catch(() => { });
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('dosea-app-') && k !== APP) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.open(FONT).then(async c => await c.match(e.request.url) || fetch(e.request)));
  } else if (u.origin === location.origin) {
    e.respondWith(caches.open(APP).then(async c => await c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true }) || fetch(e.request)));
  }
});
// Máy chủ chỉ bảo "đến giờ"; tên thuốc đọc từ dữ liệu trong máy. iPhone bắt buộc lần nào cũng phải hiện thông báo.
self.addEventListener('push', e => e.waitUntil((async () => {
  let n = { count: 0, title: 'Dosea', body: 'Đến giờ xem lịch uống thuốc.' };
  try { const d = await store.load(); if (d?.meds) n = noticeAt({ snooze: {}, set: { again: 10 }, ...d }, Date.now()); } catch { }
  await self.registration.showNotification(n.title, { body: n.body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'dosea', renotify: true, lang: 'vi' });
  await self.navigator.setAppBadge?.(n.count).catch(() => { });
})()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const [w] = await self.clients.matchAll({ type: 'window' });
    if (w) { await w.focus(); w.postMessage('home'); } else await self.clients.openWindow('./');
  })());
});
