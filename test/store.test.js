const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const { toRecs, fromRecs, changes, checkBackup } = require('../app/store.js'), st = require('../tools/stamp.js');
const m = { id: 'a', name: 'A', kind: 'med', form: 'pill', color: '#8FD0E4', amount: '1 viên', food: 'any', times: ['08:00'], days: [], start: '2026-12-28', stop: { type: 'course', days: 7 }, pauses: [] };
const S = { meds: [m], logs: { 'a|2026-12-28|08:00': { s: 'taken', at: '08:03' } }, times: ['08:00', '12:30', '16:00', '20:00'], set: { notify: true, again: 10, quiet: false }, snooze: {}, asked: {}, sample: false };

test('lưu rồi đọc lại giống hệt', () => assert.deepStrictEqual(fromRecs([...toRecs(S)].map(([k, v]) => ({ k, v }))), S));
test('chỉ ghi phần thay đổi, phần xóa để lại dấu', () => {
  const { next } = changes(new Map(), S, 1), T = structuredClone(S);
  assert.strictEqual(changes(next, T, 2).out.length, 0);
  T.logs = {}; T.meds[0].name = 'B';
  assert.deepStrictEqual(changes(next, T, 2).out.map(x => [x.k, !!x.del]), [['med:a', false], ['log:a|2026-12-28|08:00', true]]);
});
test('sao lưu: nhận file đúng, từ chối file sai hoặc chứa mã', () => {
  const f = d => checkBackup({ app: 'dosea', data: { ...S, ...d } });
  assert.deepStrictEqual(f({}).meds, [m]);
  assert.strictEqual(checkBackup({}), null);
  assert.strictEqual(f({ meds: [{ ...m, id: '"><img>' }] }), null);
  assert.strictEqual(f({ meds: [{ ...m, color: 'red" onload=' }] }), null);
  assert.strictEqual(f({ meds: [{ ...m, stop: { type: 'course', days: 0 } }] }), null);
});
test('sw.js: mọi file index.html cần đều được giữ, mã phiên bản đúng', () => {
  const html = fs.readFileSync(path.join(st.app, 'index.html'), 'utf8');
  for (const [, f] of html.matchAll(/(?:src|href)="(?!https?:)([^"]+)"/g)) assert.ok(st.files.includes(f), f);
  assert.strictEqual(st.current, st.stamp(), 'chạy: node tools/stamp.js');
});
