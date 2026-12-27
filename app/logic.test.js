const test = require('node:test'), eq = require('node:assert').strictEqual;
const L = require('./logic.js');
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
