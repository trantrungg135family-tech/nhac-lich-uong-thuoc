const test = require('node:test'), eq = require('node:assert').strictEqual;
const L = require('../app/logic.js');
const med = o => ({ id: 'a', name: 'A', times: ['08:00'], days: [], start: '2026-12-28', stop: { type: 'long' }, ...o });

test('đủ liệu trình: 7 ngày, qua năm mới', () => {
  const m = med({ stop: { type: 'course', days: 7 } });
  eq(L.endDate(m), '2027-01-03');
  eq(L.isDue(m, '2027-01-03'), true);
  eq(L.isDue(m, '2027-01-04'), false);
  eq(L.status(m, '2027-01-04'), 'stopped');
});
test('chưa tới ngày bắt đầu', () => { eq(L.isDue(med(), '2026-12-27'), false); eq(L.status(med(), '2026-12-27'), 'soon'); });
test('đỡ thì dừng: dừng tay hoặc hết số ngày tối đa', () => {
  eq(L.isDue(med({ stop: { type: 'better', max: 3 } }), '2026-12-31'), false);
  const m = med({ stop: { type: 'better', max: 5 }, stoppedOn: '2026-12-29' });
  eq(L.isDue(m, '2026-12-28'), true); eq(L.isDue(m, '2026-12-29'), false);
});
test('theo đợt: uống 2 nghỉ 1', () => {
  const m = med({ stop: { type: 'cycle', on: 2, off: 1 } });
  eq(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31'].map(d => +L.isDue(m, d)).join(''), '1101');
  eq(L.status(m, '2026-12-30'), 'rest');
});
test('tạm nghỉ rồi uống lại', () => {
  const m = med({ pauses: [{ from: '2026-12-29', to: '2026-12-31' }] });
  eq(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31'].map(d => +L.isDue(m, d)).join(''), '1001');
});
test('chỉ uống thứ Hai', () => { const m = med({ days: [1] }); eq(L.isDue(m, '2026-12-28'), true); eq(L.isDue(m, '2026-12-29'), false); });
test('liều đã ghi vẫn còn sau khi dừng', () => {
  const m = med({ stoppedOn: '2026-12-28' });
  eq(L.dosesOn([m], { 'a|2026-12-28|08:00': { s: 'taken' } }, '2026-12-28').length, 1);
});
test('sửa giờ uống không đổi các ngày cũ', () => {
  const old = med({ times: ['08:00', '20:00'] }), m = L.revise(old, { ...old, times: ['09:00'] }, '2026-12-30');
  const at = d => L.dosesOn([m], { 'a|2026-12-29|08:00': { s: 'taken' } }, d).map(x => x.time).join();
  eq(at('2026-12-29'), '08:00,20:00'); eq(at('2026-12-30'), '09:00');
});
test('sửa hai lần trong một ngày chỉ giữ một bản cũ', () => {
  const a = med(), b = L.revise(a, { ...a, times: ['09:00'] }, '2026-12-31'), c = L.revise(b, { ...b, times: ['10:00'] }, '2026-12-30');
  eq(c.hist.length, 1); eq(L.dosesOn([c], {}, '2026-12-29')[0].time, '08:00'); eq(L.dosesOn([c], {}, '2026-12-30')[0].time, '10:00');
});
test('rút ngắn liệu trình không xóa ngày đã qua', () => {
  const a = med({ stop: { type: 'course', days: 10 } }), b = L.revise(a, { ...a, stop: { type: 'course', days: 2 } }, '2027-01-02');
  eq(L.isDue(b, '2027-01-01'), true); eq(L.isDue(b, '2027-01-02'), false);
});
test('thêm thuốc buổi tối không báo trễ liều buổi sáng', () => {
  const m = med({ times: ['08:00', '21:00'], since: { date: '2026-12-28', time: '20:15' } });
  eq(L.dosesOn([m], {}, '2026-12-28').map(x => x.time).join(), '21:00'); eq(L.dosesOn([m], {}, '2026-12-29').length, 2);
});

const S0 = (m, o) => ({ meds: [m], logs: {}, snooze: {}, set: { again: 10, quiet: false }, ...o });
const ts = (d, h, mi = 0) => { const [y, m, x] = d.split('-').map(Number); return +new Date(y, m - 1, x, h, mi); };
test('mốc nhắc: đúng giờ, nhắc lại 2 lần, bỏ liều đã ghi, dừng khi hết liệu trình', () => {
  const m = med({ stop: { type: 'course', days: 2 } }), now = ts('2026-12-28', 7);
  assertTimes(L.reminderTimes(S0(m), now).slice(0, -1), [ts('2026-12-28', 8), ts('2026-12-28', 8, 10), ts('2026-12-28', 8, 20), ts('2026-12-29', 8), ts('2026-12-29', 8, 10), ts('2026-12-29', 8, 20)]);
  eq(L.reminderTimes(S0(m, { logs: { 'a|2026-12-28|08:00': { s: 'taken' } } }), now)[0], ts('2026-12-29', 8));
  eq(L.reminderTimes(S0(m), ts('2027-01-05', 7)).length, 0);
});
test('mốc nhắc: theo giờ hoãn; ban đêm chỉ nhắc một lần; bỏ qua dữ liệu mẫu', () => {
  const now = ts('2026-12-28', 8, 5), sn = ts('2026-12-28', 8, 35);
  eq(L.reminderTimes(S0(med(), { snooze: { 'a|2026-12-28|08:00': sn } }), now)[0], sn);
  const night = med({ times: ['23:00'], stop: { type: 'course', days: 1 } });
  eq(L.reminderTimes(S0(night, { set: { again: 10, quiet: true } }), now).length, 2);
  eq(L.reminderTimes(S0(med({ id: 'm1' })), now).length, 0);
});
test('nội dung thông báo', () => {
  const m = med({ name: 'Thuốc A', amount: '1 viên', food: 'after', stop: { type: 'course', days: 1 } });
  eq(L.noticeAt(S0(m), ts('2026-12-28', 8)).title, 'Đến giờ uống Thuốc A');
  eq(L.noticeAt(S0(m), ts('2026-12-28', 8)).body, '1 viên, sau ăn. Hôm nay là ngày cuối.');
  eq(L.noticeAt(S0(m), ts('2026-12-28', 8, 10)).title, 'Bạn chưa ghi Thuốc A');
  eq(L.noticeAt(S0(m, { logs: { 'a|2026-12-28|08:00': { s: 'taken' } } }), ts('2026-12-28', 8, 10)).count, 0);
});
function assertTimes(a, b) { require('node:assert').deepStrictEqual(a, b); }
