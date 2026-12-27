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

if (typeof module !== 'undefined') module.exports = { iso, parse, addDays, diff, endDate, cyclePos, isDue, status, dosesOn, session, doseKey, planOn, revise, samePlan };
