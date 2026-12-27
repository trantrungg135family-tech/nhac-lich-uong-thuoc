// Tính lịch uống. Không đụng tới giao diện, để kiểm thử riêng được.
const DAY = 864e5;
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const diff = (a, b) => Math.round((parse(b) - parse(a)) / DAY);
const hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

// Ngày cuối cùng còn uống; null nếu không có hạn.
function endDate(m) {
  if (m.stop.type === 'course') return addDays(m.start, m.stop.days - 1);
  if (m.stop.type === 'better') return addDays(m.start, m.stop.max - 1);
  return null;
}
// Vị trí trong đợt uống/nghỉ của thực phẩm chức năng.
function cyclePos(m, date) {
  const { on, off } = m.stop, i = diff(m.start, date) % (on + off);
  return i < on ? { on: true, day: i + 1, left: on - i - 1 } : { on: false, left: on + off - i };
}
const pausedOn = (m, date) => (m.pauses || []).some(p => date >= p.from && (!p.to || date < p.to));

// Lịch có hiệu lực vào ngày đó. Sửa lịch thì bản cũ nằm trong hist, dùng cho các ngày trước `until`.
function planOn(m, date) {
  const h = (m.hist || []).find(h => date < h.until);
  return h ? { ...m, times: h.times, days: h.days, stop: h.stop } : m;
}
const samePlan = (a, b) => ['times', 'days', 'stop'].every(k => JSON.stringify(a[k]) === JSON.stringify(b[k]));
// Trả về thuốc sau khi sửa; lịch mới chỉ áp dụng từ ngày `from`.
function revise(old, m, from) {
  if (samePlan(old, m) || from <= old.start) return m;
  const hist = structuredClone(old.hist || []), last = hist.at(-1);
  if (last && last.until >= from) last.until = from;
  else hist.push({ until: from, times: old.times, days: old.days, stop: old.stop });
  return { ...m, hist };
}
function isDue(med, date) {
  const m = planOn(med, date);
  if (date < m.start) return false;
  if (m.stoppedOn && date >= m.stoppedOn) return false;
  const e = endDate(m);
  if (e && date > e) return false;
  if (pausedOn(m, date)) return false;
  if (m.stop.type === 'cycle' && !cyclePos(m, date).on) return false;
  return !m.days.length || m.days.includes(parse(date).getDay());
}
function status(m, today) {
  const e = endDate(m);
  if (m.stoppedOn || (e && today > e)) return 'stopped';
  if (pausedOn(m, today)) return 'paused';
  if (today < m.start) return 'soon';
  if (m.stop.type === 'cycle' && !cyclePos(m, today).on) return 'rest';
  return 'active';
}
const doseKey = (m, date, time) => `${m.id}|${date}|${time}`;

function dosesOn(meds, logs, date) {
  const out = [];
  for (const m of meds) for (const time of new Set([...m.times, ...(m.hist || []).flatMap(h => h.times)])) {
    const key = doseKey(m, date, time);
    // Giờ đã qua từ trước khi thêm thuốc thì không tính là trễ.
    const before = m.since && m.since.date === date && time < m.since.time;
    if (logs[key] || (!before && planOn(m, date).times.includes(time) && isDue(m, date))) out.push({ key, m, date, time, log: logs[key] || null });
  }
  return out.sort((a, b) => a.time.localeCompare(b.time) || a.m.name.localeCompare(b.m.name, 'vi'));
}
const session = t => { const x = mins(t); return x < 660 ? 0 : x < 840 ? 1 : x < 1080 ? 2 : 3; };

const SAMPLE = ['m1', 'm2', 'm3', 's1', 's2', 's3', 's4'];
const doseAt = (S, x) => (S.snooze || {})[x.key] || +parse(x.date) + mins(x.time) * 6e4;
const isNight = ts => { const t = hm(new Date(ts)); return t >= '22:30' || t < '06:30'; };
const openDoses = (S, date) => dosesOn(S.meds.filter(m => !SAMPLE.includes(m.id)), S.logs, date).filter(x => !x.log);

// Các mốc cần rung trong 30 ngày tới: đúng giờ, rồi nhắc lại 2 lần nếu chưa ghi.
function reminderTimes(S, now) {
  const out = new Set(), t = iso(new Date(now)), again = S.set.again * 6e4;
  for (let i = -1; i <= 30; i++) for (const x of openDoses(S, addDays(t, i))) for (let n = 0; n < 3; n++) {
    const at = doseAt(S, x) + n * again;
    if (at > now && !(n && S.set.quiet && isNight(at))) out.add(at);
  }
  // Mốc cuối để nhắc mở app, vì quá 30 ngày thì máy chủ hết lịch.
  if (out.size) out.add(+parse(addDays(t, 31)) + 9 * 36e5);
  return [...out].sort((a, b) => a - b);
}
// Nội dung thông báo, tính từ dữ liệu trong máy vào đúng lúc máy rung.
function noticeAt(S, now) {
  const t = iso(new Date(now)), due = [addDays(t, -1), t].flatMap(d => openDoses(S, d)).filter(x => { const a = doseAt(S, x); return a <= now + 6e4 && a > now - 6 * 36e5; });
  if (!due.length) return { count: 0, title: 'Dosea', body: 'Không có liều nào cần ghi lúc này. Mở app để xem lịch.' };
  const food = { before: ', trước ăn', after: ', sau ăn', any: '' }, late = due.every(x => now - doseAt(S, x) > 4 * 6e4);
  const one = due.length === 1 ? due[0].m : null, last = due.filter(x => endDate(x.m) === x.date).map(x => x.m.name);
  return {
    count: due.length,
    title: one ? `${late ? 'Bạn chưa ghi' : 'Đến giờ uống'} ${one.name}` : `${late ? 'Còn' : 'Đến giờ uống'} ${due.length} liều${late ? ' chưa ghi' : ''}`,
    body: (one ? one.amount + food[one.food] : due.map(x => `${x.m.name} (${x.m.amount})`).join(', ')) + (last.length ? `. Hôm nay là ngày cuối${one ? '' : ' của ' + last.join(', ')}.` : '')
  };
}

if (typeof module !== 'undefined') module.exports = { iso, parse, addDays, diff, endDate, cyclePos, isDue, status, dosesOn, session, doseKey, planOn, revise, samePlan, reminderTimes, noticeAt };
