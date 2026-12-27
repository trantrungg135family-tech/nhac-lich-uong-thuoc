{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const COLORS = [['#8FD0E4', 'Xanh biển'], ['#F7A897', 'San hô'], ['#F6D27A', 'Vàng'], ['#A9C1F5', 'Xanh lam'], ['#A8DCC6', 'Bạc hà'], ['#CDBDF0', 'Tím nhạt']];
const SES = ['Sáng', 'Trưa', 'Chiều', 'Tối'], WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const FORMS = { pill: 'Viên nén', capsule: 'Viên nang', liquid: 'Dạng nước', sachet: 'Gói bột' };
const FOOD = { before: 'Trước ăn', after: 'Sau ăn', any: 'Lúc nào cũng được' };
const STOPS = {
  course: ['Đủ liệu trình', 'Uống hết số ngày đã định, kể cả khi đã đỡ.'],
  better: ['Đỡ thì dừng', 'Mỗi ngày hỏi bạn đỡ chưa, có số ngày tối đa.'],
  cycle: ['Theo đợt', 'Uống một thời gian rồi nghỉ, sau đó lặp lại.'],
  long: ['Dài hạn', 'Không tự dừng. Có thể đặt ngày tái khám.']
};
const P = {
  home: '<path d="M3 13c3-3 6-3 9 0s6 3 9 0M3 19c3-3 6-3 9 0s6 3 9 0"/><circle cx="12" cy="5" r="2.5"/>',
  cab: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M12 3v18M9.500 10v4M14.500 10v4"/>',
  hist: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M8.500 15.500l2.500 2.500 4.500-4.500"/>',
  set: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  l: '<path d="M15 5l-7 7 7 7"/>', r: '<path d="M9 5l7 7-7 7"/>'
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
const today = () => iso(new Date());
const dm = s => { const d = parse(s); return `${WD[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`; };

/* ---------- Dữ liệu ---------- */
const blank = () => ({ sample: false, meds: [], logs: {}, snooze: {}, asked: {}, times: ['08:00', '12:30', '16:00', '20:00'], set: { notify: true, again: 10, quiet: false, motion: true } });
function sample() {
  const t = today(), now = new Date(), nowM = now.getHours() * 60 + now.getMinutes();
  const M = (id, name, kind, form, color, amount, food, times, ago, stop, more) => ({ id, name, kind, form, color, amount, food, times, days: [], start: addDays(t, -ago), stop, pauses: [], ...more });
  const meds = [
    M('m1', 'Amoxicillin 500 mg', 'med', 'capsule', '#F7A897', '1 viên', 'after', ['08:00', '20:00'], 5, { type: 'course', days: 7 }),
    M('m2', 'Siro ho', 'med', 'liquid', '#F6D27A', '10 ml', 'after', ['12:00', '21:00'], 2, { type: 'better', max: 5 }),
    M('m3', 'Loratadin 10 mg', 'med', 'pill', '#A9C1F5', '1 viên', 'any', ['21:00'], 20, { type: 'long' }, { pauses: [{ from: addDays(t, -6) }] }),
    M('s1', 'Vitamin D3', 'sup', 'capsule', '#F6D27A', '1 viên', 'after', ['08:00'], 40, { type: 'cycle', on: 60, off: 30 }),
    M('s2', 'Omega-3', 'sup', 'capsule', '#8FD0E4', '1 viên', 'after', ['12:30'], 45, { type: 'long' }),
    M('s3', 'Magie', 'sup', 'pill', '#CDBDF0', '1 viên', 'any', ['21:30'], 30, { type: 'cycle', on: 60, off: 30 }),
    M('s4', 'Men vi sinh', 'sup', 'sachet', '#A8DCC6', '1 gói', 'before', ['07:30'], 25, { type: 'course', days: 14 })
  ];
  const logs = {};
  for (let i = 45, n = 0; i >= 0; i--) {
    const d = addDays(t, -i);
    for (const x of dosesOn(meds, {}, d)) {
      n++;
      if (i === 0 && mins(x.time) > nowM - 100) continue;
      if (i && (n * 7) % 17 === 3) continue;
      logs[x.key] = i && (n * 5) % 41 === 7 ? { s: 'skipped' } : { s: 'taken', at: x.time };
    }
  }
  return { sample: true, meds, logs, snooze: {}, asked: {}, times: ['08:00', '12:30', '16:00', '20:00'], set: { notify: true, again: 10, quiet: false } };
}
let S = blank(), saveBad = false;
const save = () => { push.sync(() => S); return store.save(S).then(() => { saveBad = false; }, () => { saveBad = true; toast('Chưa lưu được vào máy. Kiểm tra dung lượng trống rồi thử lại.'); }); };

let tab = 'home', openKey = null, snoozeKey = null, cabOpen = false, cabSeen = false, month = today().slice(0, 7), day = today(), draft = null, step = 0, err = '', toastT, undo = null;

/* ---------- Hình lọ thuốc ---------- */
function level(m) {
  const t = today(), e = endDate(m);
  if (status(m, t) === 'stopped') return 0.06;
  if (e) return t < m.start ? 1 : Math.max(.12, (diff(t, e) + 1) / (diff(m.start, e) + 1));
  if (m.stop.type === 'cycle') { const c = cyclePos(m, t < m.start ? m.start : t); return c.on ? Math.max(.12, (c.left + 1) / m.stop.on) : .06; }
  return .8;
}
function bottle(m, mini) {
  const id = m.form === 'liquid' ? 'clip-liq' : 'clip-jar', l = level(m), c = m.color, ini = esc((m.name.trim() || '?').slice(0, 2));
  if (m.form === 'sachet') return `<svg viewBox="0 0 80 109" aria-hidden="true"><g class="cap"><path d="M12 14l5-5 5 5 5-5 5 5 5-5 5 5 5-5 5 5 5-5 5 5 6-5v13H12z" fill="#1F6F8B"/></g><path d="M12 21h56v82a5 5 0 0 1-5 5H17a5 5 0 0 1-5-5z" fill="${c}"/><path d="M56 21h12v82a5 5 0 0 1-5 5h-7z" fill="#12384A" opacity=".12"/><rect x="18" y="48" width="38" height="34" rx="6" fill="#fff"/><text x="37" y="71" text-anchor="middle" font-size="17" font-weight="700" fill="#12384A">${ini}</text></svg>`;
  const liq = m.form === 'liquid';
  const body = liq ? 'M30 24h20v10c0 6 16 8 16 20v44a10 10 0 0 1-10 10H24a10 10 0 0 1-10-10V54c0-12 16-14 16-20z' : 'M20 24h40a10 10 0 0 1 10 10v64a10 10 0 0 1-10 10H20a10 10 0 0 1-10-10V34a10 10 0 0 1 10-10z';
  const y = 108 - (liq ? 66 : 78) * l;
  let fill = '';
  if (mini && !liq) fill = `<rect y="${y}" width="80" height="90" fill="${c}"/>`;
  else if (liq) fill = `<path d="M0 ${y}q20 -6 40 0t40 0V110H0z" fill="${c}"/>`;
  else for (let r = 0, yy = 103; yy > y - 2; r++, yy -= 11) for (let k = 0; k < 5; k++) {
    const x = 8 + k * 16 + (r % 2 ? 7 : 0), a = (r * 47 + k * 71) % 60 - 30;
    fill += m.form === 'capsule' ? `<g transform="translate(${x} ${yy}) rotate(${a})"><rect x="-9" y="-5" width="18" height="10" rx="5" fill="#fff"/><path d="M0-5h4a5 5 0 0 1 0 10H0z" fill="${c}"/><rect x="-9" y="-5" width="18" height="10" rx="5" fill="none" stroke="#12384A" stroke-opacity=".16"/></g>` : `<g transform="translate(${x} ${yy})"><circle r="7" fill="${c}"/><path d="M-4 0h8" stroke="#fff" stroke-width="1.500"/><circle r="7" fill="none" stroke="#12384A" stroke-opacity=".16"/></g>`;
  }
  return `<svg viewBox="0 0 80 109" aria-hidden="true"><path d="${body}" fill="#F6FCFE"/><g clip-path="url(#${id})">${fill}<rect x="${liq ? 54 : 58}" y="20" width="16" height="90" fill="#12384A" opacity=".09"/><rect x="0" y="58" width="80" height="30" fill="#fff"/><rect x="0" y="58" width="80" height="4" fill="${c}"/></g><text x="40" y="80" text-anchor="middle" font-size="16" font-weight="700" fill="#12384A">${ini}</text><path d="${body}" fill="none" stroke="#6FAFC5" stroke-width="2"/><path d="M18 ${liq ? 92 : 38}v${liq ? 8 : 14}" stroke="#fff" stroke-width="4" stroke-linecap="round"/><g class="cap"><rect x="${liq ? 26 : 15}" y="7" width="${liq ? 28 : 50}" height="18" rx="5" fill="#1F6F8B"/><path d="M${liq ? '32 11v10M38 11v10M44 11v10M50 11v10' : '23 11v10M31 11v10M39 11v10M47 11v10M55 11v10'}" stroke="#fff" stroke-opacity=".35" stroke-width="2"/></g></svg>`;
}

/* ---------- Câu chữ ---------- */
function stopText(m) {
  const e = endDate(m), s = m.stop;
  if (m.stoppedOn) return `Đã dừng từ ${dm(m.stoppedOn)}`;
  if (s.type === 'course') return `Uống đến hết ${dm(e)}, đủ ${s.days} ngày`;
  if (s.type === 'better') return `Đỡ thì dừng, tối đa đến hết ${dm(e)}`;
  if (s.type === 'cycle') return `Uống ${s.on} ngày, nghỉ ${s.off} ngày`;
  return s.review ? `Dài hạn, tái khám ${dm(s.review)}` : 'Dài hạn, không tự dừng';
}
function badge(m) {
  const t = today(), st = status(m, t), e = endDate(m);
  if (st === 'stopped') return ['Đã dừng', 1]; if (st === 'paused') return ['Tạm nghỉ', 1]; if (st === 'soon') return ['Sắp uống', 1]; if (st === 'rest') return ['Nghỉ đợt', 1];
  if (e) { const n = diff(t, e); if (!n) return ['Ngày cuối']; if (n <= 3) return [`Còn ${n + 1} ngày`]; }
  return null;
}

/* ---------- Màn hình ---------- */
function doseRow(x, past) {
  const now = Date.now(), s = x.log && x.log.s, sn = S.snooze[x.key];
  const at = sn || +parse(x.date) + mins(x.time) * 6e4, late = !s && now - at > 18e5, due = !past && !s && now >= at - 18e5;
  const open = openKey === x.key || (due && !past && openKey === null && x.first);
  const line = s === 'taken' ? `Đã uống${x.log.at ? ' lúc ' + x.log.at : ''}` : s === 'skipped' ? 'Đã bỏ qua' : late ? `<span class="late">${past ? 'Chưa ghi nhận' : 'Trễ giờ'}</span>` : sn ? `Hoãn đến ${hm(new Date(at))}` : `${esc(x.m.amount)}, ${FOOD[x.m.food].toLowerCase()}`;
  const acts = snoozeKey === x.key
    ? [10, 30, 60].map(v => `<button class="btn" data-a="snooze" data-k="${x.key}" data-v="${v}">${v === 60 ? '1 giờ' : v + ' phút'}</button>`).join('')
    : (s ? `<button class="btn" data-a="clear" data-k="${x.key}">Xóa ghi nhận</button>` : `<button class="btn main" data-a="take" data-k="${x.key}">${ic('check')}Đã uống</button>${past ? '' : `<button class="btn" data-a="snz" data-k="${x.key}">Hoãn</button>`}<button class="btn" data-a="skip" data-k="${x.key}">Bỏ qua</button>`);
  return `<div data-key="${past === undefined ? 'h' : 'l'}${x.key}" class="dose ${open ? 'exp' : ''} ${s ? 'done' : ''} ${due ? 'due' : ''}"><div class="head"><button class="open" data-a="exp" data-k="${x.key}" aria-expanded="${!!open}">${bottle(x.m, true)}<span><b>${esc(x.m.name)}</b><small><span class="time">${x.time}</span> · ${line}</small></span></button><button class="tick ${s === 'taken' ? 'on' : s === 'skipped' ? 'skip' : ''}" data-a="${s ? 'clear' : 'take'}" data-k="${x.key}" aria-label="${s ? 'Xóa ghi nhận' : 'Đánh dấu đã uống'}: ${esc(x.m.name)} ${x.time}">${ic(s === 'skipped' ? 'x' : 'check')}</button></div><div class="fold" ${open ? '' : 'inert'}><div><div class="acts" data-key="${snoozeKey === x.key ? 'z' : s ? 'd' : 'n'}">${acts}</div></div></div></div>`;
}
const wave = c => `<svg viewBox="0 0 800 300" preserveAspectRatio="none"><path d="M0 14Q50 0 100 14T200 14T300 14T400 14T500 14T600 14T700 14T800 14V300H0z" fill="${c}"/></svg>`;
// Trước 4 giờ sáng, liều tối qua chưa ghi (hoặc hoãn qua nửa đêm) vẫn hiện ở Hôm nay.
function nightLeft() {
  const y = addDays(today(), -1);
  return new Date().getHours() >= 4 ? [] : dosesOn(S.meds, S.logs, y).filter(x => !x.log && (S.snooze[x.key] || mins(x.time) >= 1200));
}
const ios = /iPhone|iPad/.test(navigator.userAgent), installed = navigator.standalone || matchMedia('(display-mode:standalone)').matches;
let hideTip = false;
function vHome() {
  const t = today(), all = dosesOn(S.meds, S.logs, t), lastNight = nightLeft(), ok = all.filter(x => x.log && x.log.s === 'taken').length, left = all.filter(x => !x.log);
  const lead = lastNight[0] || left[0]; if (lead) lead.first = true;
  const d = new Date(), r = all.length ? ok / all.length : 0;
  let notes = '';
  for (const m of S.meds) if (status(m, t) === 'active') {
    if (m.stop.type === 'better' && S.asked[m.id] !== t) notes += `<div class="note" data-key="n${m.id}"><div><h3>Hôm nay bạn đỡ chưa?</h3><small>${esc(m.name)}: ${stopText(m).replace(/^./, c => c.toLowerCase())}</small></div><div class="row"><button class="btn white" data-a="notyet" data-id="${m.id}">Chưa đỡ</button><button class="btn main" data-a="better" data-id="${m.id}">Đỡ rồi, dừng</button></div></div>`;
    else if (endDate(m) === t) notes += `<div class="note warn" data-key="w${m.id}"><div><h3>Hôm nay là ngày cuối</h3><small>${esc(m.name)} hết đợt sau liều cuối hôm nay.</small></div></div>`;
  }
  if (ios && !installed && !hideTip) notes = `<div class="note" data-key="tip"><div><h3>Cài Dosea lên màn hình chính</h3><small>Trong Safari, bấm Chia sẻ rồi chọn Thêm vào MH chính. Nên cài trước khi nhập thuốc, vì app đã cài lưu dữ liệu riêng với Safari.</small></div><div class="row"><button class="btn white" data-a="hidetip">Để sau</button></div></div>` + notes;
  if (push.ready && push.state === 'off' && S.meds.length && !S.sample) notes = `<div class="note" data-key="bell"><div><h3>Bật nhắc giờ uống</h3><small>Điện thoại sẽ rung khi đến giờ, kể cả khi bạn không mở app.</small></div><div class="row"><button class="btn main" data-a="pushon">Bật thông báo</button></div></div>` + notes;
  if (S.sample) notes = `<div class="note" data-key="smp"><div><h3>Đang xem dữ liệu mẫu</h3><small>Đây không phải chỉ dẫn dùng thuốc. Thuốc bạn tự thêm sẽ được giữ lại.</small></div><div class="row"><button class="btn main" data-a="real">Xóa mẫu, dùng thật</button></div></div>` + notes;
  const list = (lastNight.length ? `<div class="ses" data-key="sy"><h2>Tối qua</h2><small>chưa ghi</small></div>${lastNight.map(x => doseRow(x)).join('')}` : '') + SES.map((n, i) => { const g = all.filter(x => session(x.time) === i); return g.length ? `<div class="ses" data-key="s${i}"><h2>${n}</h2><small>${g.filter(x => x.log && x.log.s === 'taken').length}/${g.length} đã uống</small></div>${g.map(x => doseRow(x)).join('')}` : ''; }).join('');
  return `<section class="hero"><div class="txt"><h1>${['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'][d.getDay()]}, ${d.getDate()} tháng ${d.getMonth() + 1}</h1><p class="big">${ok}/${all.length}<span>liều đã uống</span></p></div><p class="next">${left[0] ? `Tiếp theo: ${esc(left[0].m.name)}, ${S.snooze[left[0].key] ? hm(new Date(S.snooze[left[0].key])) : left[0].time}` : all.length ? 'Hôm nay bạn đã ghi đủ' : ''}</p>
  <div class="sea" style="transform:translateY(-${50 + r * 95}px)"><svg class="buoy" style="width:76px;height:100px;left:auto" viewBox="0 0 76 100"><g transform="rotate(24 38 50)"><rect x="20" y="8" width="36" height="82" rx="18" fill="#fff"/><path d="M20 49h36v23a18 18 0 0 1-36 0z" fill="#F2705A"/><rect x="27" y="20" width="6" height="22" rx="3" fill="#D5ECF4"/></g></svg><div class="w1" style="position:absolute;width:200%">${wave('#A9D8E8').replace('<svg', '<svg style="width:100%"')}</div><div class="w2" style="position:absolute;width:200%">${wave('#8CCDE1').replace('<svg', '<svg style="width:100%"')}</div></div></section>
  <div class="pad">${notes}${list || `<div class="empty"><h2>${S.meds.length ? 'Hôm nay không có liều nào' : 'Tủ thuốc đang trống'}</h2><p>${S.meds.length ? 'Bạn có thể thêm thuốc khác bất cứ lúc nào.' : 'Thêm thuốc đầu tiên để Dosea xếp lịch cho bạn.'}</p><button class="btn main" data-a="add">${ic('plus')}Thêm thuốc</button>${S.meds.length ? '' : '<button class="btn" data-a="reset">Xem thử với dữ liệu mẫu</button>'}</div>`}</div>`;
}
function vCab() {
  const t = today(), off = m => ['stopped', 'paused'].includes(status(m, t));
  let jn = 0;
  const shelf = (id, name, ms, hint) => {
    const rows = []; for (let i = 0; i < Math.max(1, ms.length); i += 3) rows.push(ms.slice(i, i + 3));
    return `<section class="shelf" data-shelf="${id}"><h2>${name}<span>${ms.length}</span></h2>${rows.map(r => `<div class="rowj">${r.map(m => { const b = badge(m); return `<button data-key="j${m.id}" class="jar ${off(m) ? 'off' : ''}" data-a="jar" data-id="${m.id}" style="--i:${jn++}" aria-label="${esc(m.name)}${b ? ', ' + b[0] : ''}">${b ? `<span class="tag ${b[1] ? 'calm' : ''}">${b[0]}</span>` : ''}${bottle(m)}<span class="nm">${esc(m.name)}</span></button>`; }).join('') || `<p class="hintsh">${hint}</p>`}</div>`).join('')}</section>`;
  };
  const on = S.meds.filter(m => !off(m));
  return `<header class="top"><h1>Tủ thuốc</h1><button class="btn" data-a="door">${cabOpen ? 'Đóng tủ' : 'Mở tủ'}</button></header>
  <div class="cab ${cabOpen ? 'open' : ''}"><div class="in" ${cabOpen ? '' : 'inert'}>${shelf('med', 'Thuốc', on.filter(m => m.kind === 'med'), 'Chưa có thuốc nào đang dùng')}${shelf('sup', 'Thực phẩm chức năng', on.filter(m => m.kind === 'sup'), 'Chưa có thực phẩm chức năng')}${shelf('rest', 'Tạm nghỉ và đã dừng', S.meds.filter(off), 'Giữ một lọ rồi kéo xuống đây để tạm nghỉ')}</div><div class="door l" data-a="door"></div><div class="door r" data-a="door"></div></div>
  <p style="text-align:center;padding:0 24px"><small>Chạm vào lọ để xem. Giữ rồi kéo xuống ngăn cuối để tạm nghỉ, kéo lên để uống lại.</small></p>`;
}
function vHist() {
  const [y, mo] = month.split('-').map(Number), t = today(), n = new Date(y, mo, 0).getDate(), lead = (new Date(y, mo - 1, 1).getDay() + 6) % 7;
  let cells = '', a = 0, b = 0;
  for (let i = 1; i <= n; i++) {
    const d = `${month}-${pad(i)}`, xs = d <= t ? dosesOn(S.meds, S.logs, d) : [], ok = xs.filter(x => x.log && x.log.s === 'taken').length;
    if (d < t) { a += ok; b += xs.length; }
    cells += `<button data-a="day" data-d="${d}" ${d > t ? 'disabled' : ''} class="${d === t ? 'today' : ''}" aria-pressed="${d === day}" aria-label="Ngày ${i}, uống ${ok}/${xs.length} liều" style="--f:${xs.length ? (ok / xs.length).toFixed(3) : 0}"><span>${i}</span></button>`;
  }
  const xs = dosesOn(S.meds, S.logs, day), past = day < t;
  return `<header class="top"><h1>Lịch sử</h1></header><div class="pad" style="padding-top:0"><div class="mon"><button class="sq" data-a="mon" data-v="-1" aria-label="Tháng trước">${ic('l')}</button><h2>Tháng ${mo}/${y}</h2><button class="sq" data-a="mon" data-v="1" aria-label="Tháng sau" ${month >= t.slice(0, 7) ? 'disabled' : ''}>${ic('r')}</button></div>
  <div class="cal" data-key="${month}">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(x => `<i>${x}</i>`).join('')}${'<i></i>'.repeat(lead)}${cells}</div>
  <p style="margin:12px 4px 0"><small>${b ? `Tính đến hôm qua, bạn đã uống ${a}/${b} liều trong tháng. ` : ''}Nước càng đầy là ngày đó uống càng đủ.</small></p>
  <div class="ses"><h2>${day === t ? 'Hôm nay' : dm(day)}</h2><small>${xs.filter(x => x.log && x.log.s === 'taken').length}/${xs.length} đã uống</small></div>${xs.map(x => doseRow(x, past)).join('') || '<p class="empty">Không có liều nào trong ngày này.</p>'}</div>`;
}
function pushRow() {
  const row = (t, s, btn = '') => `<div data-key="push"><span class="g">${t}<small>${s}</small></span>${btn}</div>`;
  const b = (a, n) => `<button class="btn fix" data-a="${a}">${n}</button>`;
  return {
    none: () => row('Nhắc khi đến giờ', 'Chưa bật được: máy chủ nhắc giờ chưa được đưa lên mạng.'),
    install: () => row('Nhắc khi đến giờ', 'Cần cài Dosea lên màn hình chính rồi mở từ icon đó.'),
    unsupported: () => row('Nhắc khi đến giờ', 'Máy này không hỗ trợ. iPhone cần iOS 16.4 trở lên.'),
    denied: () => row('Thông báo đang bị chặn', 'Mở Cài đặt của iPhone, chọn Thông báo, Dosea, rồi bật Cho phép.'),
    off: () => row('Nhắc khi đến giờ', 'Đang tắt', b('pushon', 'Bật')),
    on: () => row('Đang nhắc khi đến giờ', push.pending ? 'Lịch mới chưa gửi, sẽ gửi khi có mạng.' : push.sentAt ? `Đã cập nhật lịch nhắc lúc ${hm(new Date(push.sentAt))}` : 'Lịch nhắc đã sẵn sàng', b('pushoff', 'Tắt')) + `<button data-a="pushtest"><span class="g">Gửi thử một thông báo thật<small>Có thể khóa màn hình ngay sau khi bấm để xem</small></span>${ic('r')}</button>`
  }[push.state]();
}
function vSet() {
  const q = S.set;
  return `<header class="top"><h1>Cài đặt</h1></header><div class="pad">
  <h2>Thông báo</h2><div class="set">${pushRow()}
  <label><span class="g">Nhắc lại nếu chưa ghi</span><select id="again">${[5, 10, 15, 30].map(v => `<option value="${v}" ${v === q.again ? 'selected' : ''}>Sau ${v} phút</option>`).join('')}</select></label>
  <label><span class="g">Không nhắc lại ban đêm<small>22:30 đến 6:30. Lần nhắc đúng giờ vẫn có.</small></span><input class="sw" type="checkbox" id="quiet" ${q.quiet ? 'checked' : ''}></label>
  <button data-a="push"><span class="g">Xem mẫu thông báo</span>${ic('r')}</button></div>
  <h2>Giờ mặc định</h2><div class="set">${SES.map((n, i) => `<label><span class="g">${n}</span><input type="time" id="dt${i}" data-dt="${i}" value="${S.times[i]}"></label>`).join('')}</div>
  <h2>Giao diện</h2><div class="set"><label><span class="g">Hiệu ứng chuyển động<small>Tắt nếu bạn thấy chóng mặt hoặc máy chậm</small></span><input class="sw" type="checkbox" id="motion" ${q.motion !== false ? 'checked' : ''}></label></div>
  <h2>Dữ liệu</h2><div class="set"><div><span class="g">${saveBad ? '<span class="late">Chưa lưu được vào máy</span>' : 'Đã lưu trên máy này'}<small>${navigator.onLine ? 'Mất mạng vẫn ghi được. Chưa đồng bộ lên mạng.' : 'Đang mất mạng, bạn vẫn ghi bình thường.'}</small></span></div>
  <button data-a="backup"><span class="g">Lưu file sao lưu<small>Giữ một bản phòng khi mất máy</small></span>${ic('r')}</button>
  <button data-a="restore"><span class="g">Khôi phục từ file</span>${ic('r')}</button>
  ${S.sample ? '<button data-a="real"><span class="g">Xóa mẫu, dùng thật</span>' + ic('r') + '</button>' : S.meds.length ? '' : '<button data-a="reset"><span class="g">Xem thử với dữ liệu mẫu</span>' + ic('r') + '</button>'}<button data-a="wipe"><span class="g" style="color:var(--coralink)">Xóa hết, bắt đầu với tủ trống</span>${ic('r')}</button></div>
  <p class="empty"><small>Dosea chỉ nhắc theo lịch bạn nhập từ đơn hoặc nhãn thuốc. App không thay lời dặn của bác sĩ.</small></p></div>`;
}
const TABS = ['home', 'cab', 'hist', 'set'], VIEW = { home: vHome, cab: vCab, hist: vHist, set: vSet };
const pager = $('#pager'), pages = TABS.map(t => $('#p-' + t)), inner = pages.map(p => p.firstElementChild);
// Công tắc trong app quyết định, vì người dùng có thể tắt hiệu ứng của máy mà vẫn muốn hiệu ứng ở đây.
const calm = { get matches() { return S.set.motion === false; } };
const applyMotion = () => document.documentElement.classList.toggle('calm', calm.matches);
const cache = {};
function paint(t) { const h = VIEW[t](); if (cache[t] === h) return; cache[t] = h; morph(inner[TABS.indexOf(t)], h); }
let restT;
// Màn đang xem vẽ ngay, các màn còn lại vẽ sau khi hiệu ứng chạy xong.
function render() {
  if (navigator.setAppBadge) { const n = noticeAt(S, Date.now()).count; (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => { }); }
  applyMotion();
  paint(tab); clearTimeout(restT);
  restT = setTimeout(() => TABS.forEach(t => t !== tab && paint(t)), 420);
}
$('#tabs').innerHTML = [['home', 'Hôm nay'], ['cab', 'Tủ thuốc'], 0, ['hist', 'Lịch sử'], ['set', 'Cài đặt']].map(x => x ? `<button data-a="tab" data-t="${x[0]}">${ic(x[0])}${x[1]}</button>` : `<button class="add" data-a="add" aria-label="Thêm thuốc">${ic('plus')}</button>`).join('') + '<i id="pill"></i>';
function setTab(t) {
  tab = t; $('#app').dataset.tab = t;
  document.querySelectorAll('#tabs [data-t]').forEach(b => b.dataset.t === t ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  pages.forEach((p, i) => { p.inert = TABS[i] !== t; });
}
/* Vuốt trái phải: trình duyệt tự cuộn theo ngón tay, mã chỉ đọc vị trí để tạo chiều sâu. */
let target = null, frame = 0, settleT, glide = 0;
function follow() {
  frame = 0;
  const p = pager.scrollLeft / (pager.clientWidth || 1), i = Math.max(0, Math.min(3, Math.round(p)));
  if (!calm.matches) inner.forEach((el, k) => {
    const d = Math.max(-1, Math.min(1, k - p)), a = Math.abs(d);
    el.style.transform = a < .002 ? '' : `translate3d(${-d * 14}%,0,0) scale(${1 - a * .08})`;
    el.style.opacity = a < .002 ? '' : 1 - a * .55;
  });
  $('#pill').style.transform = `translate3d(${(p <= 1 ? p : p <= 2 ? 1 + (p - 1) * 2 : p + 1) * 100}%,0,0)`;
  if (target === null && TABS[i] !== tab) setTab(TABS[i]);
}
function settle() {
  target = null; follow();
  if (tab === 'cab' && !cabSeen) { cabSeen = true; if (!cabOpen) A.door(); }
}
// Tự trượt thay cho behavior:'smooth', vì trình duyệt bỏ qua 'smooth' khi máy tắt hiệu ứng.
function slide(to) {
  stopSlide();
  const from = pager.scrollLeft, dist = to - from, ms = 380 + 60 * Math.abs(dist) / (pager.clientWidth || 1);
  let t0 = 0; pager.style.scrollSnapType = 'none';
  const tick = now => {
    t0 ||= now; const k = Math.min(1, (now - t0) / ms);
    pager.scrollLeft = from + dist * (1 - (1 - k) ** 4);
    if (k < 1) glide = requestAnimationFrame(tick); else { stopSlide(); settle(); }
  };
  glide = requestAnimationFrame(tick);
}
function stopSlide() { cancelAnimationFrame(glide); glide = 0; pager.style.scrollSnapType = ''; }
pager.addEventListener('pointerdown', () => { if (glide) { stopSlide(); target = null; } });
pager.addEventListener('scroll', () => { frame ||= requestAnimationFrame(follow); clearTimeout(settleT); if (!glide) settleT = setTimeout(settle, 110); }, { passive: true });
new ResizeObserver(() => { pager.scrollTo({ left: TABS.indexOf(tab) * pager.clientWidth, behavior: 'instant' }); follow(); }).observe(pager);
function go(t) {
  const i = TABS.indexOf(t);
  if (t === tab && target === null) return pages[i].scrollTo({ top: 0, behavior: calm.matches ? 'instant' : 'smooth' });
  paint(t); target = i; setTab(t);
  clearTimeout(settleT);
  if (calm.matches) { pager.scrollLeft = i * pager.clientWidth; settle(); } else slide(i * pager.clientWidth);
}
// Lọ đổi ngăn thì trượt từ chỗ cũ (hoặc từ ngón tay) sang chỗ mới.
let dropAt = null;
function moveJars(fn) {
  const at = () => new Map([...document.querySelectorAll('#p-cab .jar')].map(j => [j.dataset.id, j.getBoundingClientRect()]));
  if (tab !== 'cab' || calm.matches) return fn();
  const old = at(); if (dropAt) old.set(dropAt.id, dropAt.r); dropAt = null;
  fn();
  for (const j of document.querySelectorAll('#p-cab .jar')) {
    const o = old.get(j.dataset.id), n = j.getBoundingClientRect();
    if (!o) j.animate([{ transform: 'translateY(-60px) scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.3,1.35,.5,1)' });
    else if (Math.abs(o.left - n.left) + Math.abs(o.top - n.top) > 2) j.animate([{ transform: `translate(${o.left - n.left}px,${o.top - n.top}px)`, zIndex: 9 }, { transform: 'none', zIndex: 9 }], { duration: 460, easing: 'cubic-bezier(.25,1.15,.4,1)' });
  }
}
function toast(msg, back) {
  undo = back || null; clearTimeout(toastT);
  $('#toast').innerHTML = `<span>${esc(msg)}</span>${back ? '<button data-a="undo">Hoàn tác</button>' : ''}`;
  $('#toast').classList.add('on'); toastT = setTimeout(() => $('#toast').classList.remove('on'), 5000);
}
// Mọi thay đổi đi qua đây để hoàn tác được.
function change(msg, fn) { const old = JSON.stringify(S); fn(); save(); moveJars(render); toast(msg, () => { S = JSON.parse(old); save(); moveJars(render); }); }

/* ---------- Tấm trượt ---------- */
const sheet = $('#sheet');
let closeT;
// key đổi (bước khác, màn khác) thì nội dung trượt vào; key giữ nguyên thì chỉ vá chỗ thay đổi.
function show(html, key, dir = '') {
  clearTimeout(closeT); sheet.classList.remove('bye'); sheet.style.transform = '';
  const same = sheet.open && sheet.firstElementChild?.dataset.key === key;
  morph(sheet, `<div class="sh ${same ? sheet.firstElementChild.className.replace(/^sh ?/, '') : sheet.open ? dir || 'fwd' : ''}" data-key="${key}">${html}</div>`);
  if (!sheet.open) sheet.showModal();
  if (!same) sheet.scrollTop = 0;
}
function close() {
  if (!sheet.open || sheet.classList.contains('bye')) return;
  sheet.classList.add('bye');
  closeT = setTimeout(() => { sheet.close(); sheet.classList.remove('bye'); sheet.style.transform = ''; }, calm.matches ? 0 : 260);
}
sheet.addEventListener('cancel', e => { e.preventDefault(); close(); });
const head = t => `<div class="grab"></div><div class="shh"><h1 style="font-size:23px">${t}</h1><button class="sq fix" style="flex:none" data-a="close" aria-label="Đóng">${ic('x')}</button></div>`;
function detail(id, ask) {
  const m = S.meds.find(x => x.id === id), t = today(), st = status(m, t), e = endDate(m), b = badge(m);
  let bar = '';
  const tot = e ? diff(m.start, e) + 1 : m.stop.type === 'cycle' ? m.stop.on : 0;
  if (tot && st === 'active') { const n = e ? diff(m.start, t) + 1 : cyclePos(m, t).day; bar = `<div class="bar"><div style="width:${n / tot * 100}%"></div></div><small>Ngày ${n}/${tot}</small>`; }
  const btns = ask ? `<div class="note warn"><h3>Xóa ${esc(m.name)}?</h3><small>Lịch sử uống của thuốc này cũng bị xóa.</small><div class="row"><button class="btn white" data-a="jarback" data-id="${id}">Giữ lại</button><button class="btn danger white" data-a="del" data-id="${id}">Xóa</button></div></div>`
    : `<div class="grid2">${st === 'stopped' ? `<button class="btn main" data-a="again" data-id="${id}">Bắt đầu đợt mới</button>` : `<button class="btn main" data-a="edit" data-id="${id}">Sửa</button><button class="btn" data-a="${st === 'paused' ? 'resume' : 'pause'}" data-id="${id}">${st === 'paused' ? 'Uống lại' : 'Tạm nghỉ'}</button><button class="btn" data-a="stop" data-id="${id}">Dừng hẳn</button>`}<button class="btn danger" data-a="askdel" data-id="${id}">Xóa</button></div>`;
  show(`${head(esc(m.name))}<div class="det">${bottle(m)}<div style="flex:1"><h3>${m.kind === 'sup' ? 'Thực phẩm chức năng' : 'Thuốc'}${b ? ' · ' + b[0] : ''}</h3><small>${stopText(m)}</small>${bar}</div></div>
  <dl><div><dt>Mỗi lần</dt><dd>${esc(m.amount)}</dd></div><div><dt>Giờ uống</dt><dd>${m.times.join(', ')}</dd></div><div><dt>Ngày uống</dt><dd>${m.days.length ? [1, 2, 3, 4, 5, 6, 0].filter(d => m.days.includes(d)).map(d => WD[d]).join(', ') : 'Hằng ngày'}</dd></div><div><dt>Bữa ăn</dt><dd>${FOOD[m.food]}</dd></div><div><dt>Bắt đầu</dt><dd>${dm(m.start)}</dd></div></dl>${btns}`, 'det' + id);
}
function newDraft() { return { name: '', kind: 'med', form: 'pill', color: COLORS[0][0], amount: '1 viên', food: 'after', times: [S.times[0]], days: [], start: today(), stop: { type: 'course', days: 7 }, pauses: [] }; }
const chip = (f, v, n, on, c = 'chip') => `<button type="button" class="${c}" data-a="pick" data-f="${f}" data-v="${v}" aria-pressed="${on}">${n}</button>`;
function wizard(dir) {
  const d = draft, s = d.stop, num = (id, v) => `<input type="number" inputmode="numeric" min="1" max="999" id="${id}" value="${v}">`;
  const pages = [
    () => `<div class="det">${bottle(d)}<div style="flex:1"><label class="l" for="fname">Tên thuốc</label><input type="text" id="fname" value="${esc(d.name)}" placeholder="Ghi như trên nhãn" autocomplete="off" maxlength="60"></div></div>
    <fieldset><legend>Loại</legend><div class="chips">${chip('kind', 'med', 'Thuốc', d.kind === 'med')}${chip('kind', 'sup', 'Thực phẩm chức năng', d.kind === 'sup')}</div></fieldset>
    <fieldset><legend>Dạng</legend><div class="chips">${Object.entries(FORMS).map(([k, n]) => chip('form', k, n, d.form === k)).join('')}</div></fieldset>
    <fieldset><label class="l" for="famount">Lượng mỗi lần</label><input type="text" id="famount" value="${esc(d.amount)}" maxlength="30"></fieldset>
    <fieldset><legend>Bữa ăn</legend><div class="chips">${Object.entries(FOOD).map(([k, n]) => chip('food', k, n, d.food === k)).join('')}</div></fieldset>
    <fieldset><legend>Màu lọ</legend><div class="chips">${COLORS.map(([c, n]) => `<button type="button" class="dot" style="background:${c}" data-a="pick" data-f="color" data-v="${c}" aria-label="${n}" aria-pressed="${d.color === c}"></button>`).join('')}</div></fieldset>`,
    () => `<fieldset><legend>Uống vào buổi nào?</legend><div class="chips">${SES.map((n, i) => chip('ses', i, `${n} ${S.times[i]}`, d.times.includes(S.times[i]))).join('')}</div></fieldset>
    <fieldset><legend>Giờ uống</legend>${d.times.map((t, i) => `<div class="inl"><input type="time" style="flex:1;width:auto" id="ft${i}" data-ti="${i}" value="${t}" aria-label="Giờ uống ${i + 1}"><button type="button" class="sq" data-a="rmtime" data-v="${i}" aria-label="Bỏ giờ ${t}">${ic('x')}</button></div>`).join('')}<button type="button" class="btn" data-a="addtime">${ic('plus')}Thêm giờ khác</button></fieldset>
    <fieldset><legend>Ngày uống</legend><div class="chips" style="margin-bottom:8px">${chip('daily', 1, 'Hằng ngày', !d.days.length)}</div><div class="chips" style="flex-wrap:nowrap;gap:5px">${[1, 2, 3, 4, 5, 6, 0].map(x => chip('wd', x, WD[x], d.days.includes(x), 'chip day')).join('')}</div></fieldset>`,
    () => `<fieldset><label class="l" for="fstart">Ngày bắt đầu</label><input type="date" id="fstart" value="${d.start}"></fieldset>
    <fieldset><legend>Khi nào dừng?</legend>${Object.entries(STOPS).map(([k, [n, h]]) => `<button type="button" class="opt" data-a="pick" data-f="stop" data-v="${k}" aria-pressed="${s.type === k}"><b>${n}</b><small>${h}</small></button>${s.type !== k ? '' : k === 'course' ? `<label class="inl">Uống ${num('n-days', s.days)} ngày</label>` : k === 'better' ? `<label class="inl">Tối đa ${num('n-max', s.max)} ngày</label>` : k === 'cycle' ? `<div class="inl"><label class="inl" style="margin:0">Uống ${num('n-on', s.on)}</label><label class="inl" style="margin:0">nghỉ ${num('n-off', s.off)} ngày</label></div>` : `<label class="inl" style="flex-wrap:wrap">Ngày tái khám (nếu có)<input type="date" id="freview" style="width:100%" value="${s.review || ''}"></label>`}`).join('')}</fieldset>
    <div class="note"><h3 id="sum">${stopText(d)}</h3><small>Nhập theo đơn hoặc nhãn. Nếu chưa rõ khi nào được dừng, hãy hỏi bác sĩ hoặc dược sĩ.</small></div>
    ${askFrom(d) ? `<fieldset style="margin-top:18px"><legend>Hôm nay đã ghi liều. Lịch mới áp dụng từ</legend><div class="chips">${chip('from', 'tomorrow', 'Ngày mai', d.from !== 'today')}${chip('from', 'today', 'Hôm nay', d.from === 'today')}</div></fieldset>` : ''}`
  ];
  show(`${head(d.id ? 'Sửa thuốc' : ['Thêm thuốc', 'Lịch uống', 'Ngày dừng'][step])}<div class="steps" role="img" aria-label="Bước ${step + 1} trên 3">${[0, 1, 2].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>${pages[step]()}<div class="foot">${err ? `<p class="err" role="alert">${err}</p>` : ''}<div class="row">${step ? '<button class="btn" data-a="back">Quay lại</button>' : ''}<button class="btn main" data-a="next">${step < 2 ? 'Tiếp tục' : d.id ? 'Lưu thay đổi' : 'Cất vào tủ'}</button></div></div>`, 'step' + step, dir);
}
// Đã ghi liều hôm nay mà đổi lịch ngay thì dễ bị nhắc uống thêm, nên phải hỏi.
const askFrom = d => d.id && !samePlan(med(d.id), d) && dosesOn([med(d.id)], S.logs, today()).some(x => x.log);
function check() {
  const d = draft, s = d.stop, bad = n => !(Number.isInteger(n) && n >= 1 && n <= 999);
  if (step === 0) return !d.name.trim() ? 'Nhập tên thuốc để tiếp tục.' : !d.amount.trim() ? 'Nhập lượng mỗi lần uống.' : '';
  if (step === 1) return !d.times.length ? 'Chọn ít nhất một giờ uống.' : d.times.some(t => !t) ? 'Có giờ uống còn trống.' : new Set(d.times).size < d.times.length ? 'Có hai giờ uống trùng nhau.' : '';
  if (!d.start) return 'Chọn ngày bắt đầu.';
  return [s.days, s.max, s.on, s.off].some(n => n !== undefined && bad(n)) ? 'Số ngày phải từ 1 đến 999.' : '';
}

/* ---------- Thao tác ---------- */
const med = id => S.meds.find(m => m.id === id);
const pause = id => change(`Tạm nghỉ ${med(id).name}`, () => (med(id).pauses ||= []).push({ from: today() }));
const resume = id => change(`Uống lại ${med(id).name}`, () => { const p = med(id).pauses.at(-1); p.to = today(); });
const nameOf = k => med(k.split('|')[0]).name;
const A = {
  tab(e) { go(e.t); },
  door() { cabOpen = !cabOpen; cabSeen = true; const c = $('.cab'); c.classList.toggle('open', cabOpen); $('.cab .in').inert = !cabOpen; $('#p-cab .top .btn').textContent = cabOpen ? 'Đóng tủ' : 'Mở tủ'; },
  exp(e) { openKey = openKey === e.k ? '' : e.k; snoozeKey = null; render(); },
  take(e) { const n = nameOf(e.k), dk = e.k.split('|')[1], past = dk < today() && !(new Date().getHours() < 4 && dk === addDays(today(), -1)); openKey = snoozeKey = null; change(`Đã ghi: uống ${n}`, () => { S.logs[e.k] = past ? { s: 'taken' } : { s: 'taken', at: hm(new Date()) }; delete S.snooze[e.k]; }); },
  skip(e) { openKey = snoozeKey = null; change(`Bỏ qua ${nameOf(e.k)}`, () => { S.logs[e.k] = { s: 'skipped' }; }); },
  clear(e) { change('Đã xóa ghi nhận', () => { delete S.logs[e.k]; }); },
  snz(e) { openKey = snoozeKey = e.k; render(); },
  snooze(e) { const at = Date.now() + e.v * 6e4; openKey = snoozeKey = null; change(`Hoãn đến ${hm(new Date(at))}`, () => { S.snooze[e.k] = at; }); },
  notyet(e) { change('Uống tiếp, mai hỏi lại', () => { S.asked[e.id] = today(); }); },
  better(e) { change(`Đã dừng ${med(e.id).name}`, () => { med(e.id).stoppedOn = today(); }); },
  undo() { const f = undo; $('#toast').classList.remove('on'); f && f(); },
  jar(e, el) { el.classList.add('hop'); setTimeout(() => detail(e.id), 130); setTimeout(() => el.classList.remove('hop'), 460); },
  jarback(e) { detail(e.id); }, askdel(e) { detail(e.id, true); }, close,
  pause(e) { close(); pause(e.id); }, resume(e) { close(); resume(e.id); },
  stop(e) { close(); change(`Đã dừng ${med(e.id).name}`, () => { med(e.id).stoppedOn = today(); }); },
  del(e) { close(); change(`Đã xóa ${med(e.id).name}`, () => { S.meds = S.meds.filter(m => m.id !== e.id); for (const k in S.logs) if (k.startsWith(e.id + '|')) delete S.logs[k]; }); },
  add() { draft = newDraft(); step = 0; err = ''; wizard(); },
  edit(e) { draft = structuredClone(med(e.id)); step = 0; err = ''; wizard(); },
  again(e) { draft = { ...structuredClone(med(e.id)), id: undefined, start: today(), pauses: [], hist: undefined, stoppedOn: undefined }; step = 0; err = ''; wizard(); },
  pick(e) {
    const d = draft, v = e.v; err = '';
    if (e.f === 'ses') { const t = S.times[v]; d.times = d.times.includes(t) ? d.times.filter(x => x !== t) : [...d.times, t].sort(); }
    else if (e.f === 'daily') d.days = [];
    else if (e.f === 'wd') { d.days = d.days.includes(+v) ? d.days.filter(x => x !== +v) : [...d.days, +v]; if (d.days.length === 7) d.days = []; }
    else if (e.f === 'stop') d.stop = { course: { type: v, days: 7 }, better: { type: v, max: 5 }, cycle: { type: v, on: 60, off: 30 }, long: { type: v } }[v];
    else {
      d[e.f] = v;
      if (e.f === 'form' && /^1 (viên|gói)$|^10 ml$/.test(d.amount)) d.amount = { liquid: '10 ml', sachet: '1 gói' }[v] || '1 viên';
      if (e.f === 'kind' && !d.id) d.stop = v === 'sup' ? { type: 'cycle', on: 60, off: 30 } : { type: 'course', days: 7 };
    }
    wizard();
  },
  addtime() { draft.times.push(['08:00', '12:30', '16:00', '20:00', '22:00', '06:00'].find(t => !draft.times.includes(t)) || '10:00'); wizard(); },
  rmtime(e) { draft.times.splice(e.v, 1); wizard(); },
  back() { step--; err = ''; wizard('rev'); },
  next() {
    err = check(); if (err) return wizard();
    if (step < 2) { step++; wizard(); return; }
    const d = draft; d.name = d.name.trim(); d.times.sort(); close();
    if (d.id) change(`Đã lưu ${d.name}`, () => { const i = S.meds.findIndex(m => m.id === d.id), from = askFrom(d) && d.from !== 'today' ? addDays(today(), 1) : today(); delete d.from; S.meds[i] = revise(S.meds[i], d, from); });
    else { d.id = 'x' + Date.now().toString(36); d.since = { date: today(), time: hm(new Date()) }; if (tab !== 'cab') go('cab'); if (!cabOpen) A.door(); setTimeout(() => change(`Đã cất ${d.name} vào tủ`, () => S.meds.push(d)), 480); }
  },
  day(e) { day = e.d; openKey = null; render(); },
  mon(e) { const [y, m] = month.split('-').map(Number); month = iso(new Date(y, m - 1 + +e.v, 1)).slice(0, 7); day = month === today().slice(0, 7) ? today() : month + '-01'; render(); },
  push() {
    const x = dosesOn(S.meds, S.logs, today()).find(x => !x.log), p = $('#push');
    p.innerHTML = `<button data-a="pushgo"><img src="icons/icon-192.png" alt=""><span><b>${x ? `Đến giờ uống ${esc(x.m.name)}` : 'Hôm nay bạn đã uống đủ'}</b><small>${x ? `${esc(x.m.amount)}, ${FOOD[x.m.food].toLowerCase()}. Chạm để ghi.` : 'Hẹn gặp lại ngày mai.'}</small></span></button>`;
    p.classList.add('on'); setTimeout(() => p.classList.remove('on'), 5000);
  },
  pushgo() { $('#push').classList.remove('on'); go('home'); },
  async pushon() { try { await push.enable(S); toast('Đã bật. Dosea sẽ nhắc khi đến giờ uống.'); } catch (e) { toast(e.message || 'Chưa bật được thông báo.'); } render(); },
  async pushoff() { await push.disable(); toast('Đã tắt nhắc giờ'); },
  async pushtest() {
    try { const s = await push.test(); toast(s >= 200 && s < 300 ? 'Đã gửi, thông báo sẽ đến sau vài giây.' : s === 429 ? 'Vừa gửi xong, đợi vài giây rồi thử lại.' : `Chưa gửi được (mã ${s}). Thử tắt rồi bật lại nhắc giờ.`); }
    catch { toast('Không kết nối được máy chủ nhắc giờ. Kiểm tra mạng.'); }
  },
  hidetip() { hideTip = true; render(); },
  real() { change('Đã xóa dữ liệu mẫu', () => { S.meds = S.meds.filter(m => !SAMPLE.includes(m.id)); for (const k in S.logs) if (SAMPLE.includes(k.split('|')[0])) delete S.logs[k]; S.sample = false; }); },
  async backup() {
    const { meds, logs, times, set, sample } = S, name = `dosea-${today()}.json`;
    const f = new File([JSON.stringify({ app: 'dosea', v: 1, saved: new Date().toISOString(), data: { meds, logs, times, set, sample } })], name, { type: 'application/json' });
    if (ios && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch { } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
    toast(`Đã tạo file ${name}`);
  },
  restore() {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = async () => {
      let d = null; try { d = checkBackup(JSON.parse(await i.files[0].text())); } catch { }
      if (!d) return toast('File này không phải bản sao lưu Dosea hợp lệ.');
      change(`Đã khôi phục ${d.meds.length} loại thuốc`, () => { S = d; });
    };
    i.click();
  },
  update() { newSW?.postMessage('update'); },
  reset() { change('Đã nạp dữ liệu mẫu', () => { S = sample(); }); },
  wipe() { change('Tủ thuốc đã trống', () => { S = { ...S, sample: false, meds: [], logs: {}, snooze: {}, asked: {} }; }); }
};
let dragged = false;
document.addEventListener('click', e => {
  if (e.target === sheet) return close();
  const el = e.target.closest('[data-a]'); if (!el) return;
  if (dragged) { dragged = false; return; }
  A[el.dataset.a](el.dataset, el);
});
document.addEventListener('input', e => {
  const { id, value: v, dataset: ds } = e.target, d = draft;
  if (!sheet.contains(e.target)) cache.set = '';
  if (ds.dt) { if (v) { S.times[ds.dt] = v; save(); } return; }
  if (['quiet', 'motion'].includes(id)) { S.set[id] = e.target.checked; applyMotion(); return save(); }
  if (id === 'again') { S.set.again = +v; return save(); }
  if (!d) return;
  if (id === 'fname') { d.name = v; const t = sheet.querySelector('.det text'); if (t) t.textContent = v.trim().slice(0, 2) || '?'; }
  if (id === 'famount') d.amount = v;
  if (ds.ti) d.times[ds.ti] = v;
  if (id === 'fstart') d.start = v;
  if (id === 'freview') d.stop.review = v || undefined;
  if (id.startsWith('n-')) d.stop[id.slice(2)] = +v;
  if ($('#sum') && !check()) $('#sum').textContent = stopText(d);
});

/* ---------- Giữ và kéo lọ thuốc ---------- */
let hold = null, drag = null;
const shelfAt = (x, y) => document.elementFromPoint(x, y)?.closest('[data-shelf]');
const endDrag = () => { clearTimeout(hold?.t); hold = null; drag?.g.remove(); drag?.el.classList.remove('lift'); document.querySelectorAll('.over').forEach(s => s.classList.remove('over')); drag = null; };
document.addEventListener('pointerdown', e => {
  dragged = false;
  const el = e.target.closest('.jar'); if (!el || e.button) return;
  hold = { el, x: e.clientX, y: e.clientY, t: setTimeout(() => {
    const g = document.createElement('div'); g.className = 'ghost'; g.innerHTML = `<div>${bottle(med(el.dataset.id))}</div>`;
    g.style.transform = `translate3d(${hold.x}px,${hold.y}px,0)`; document.body.append(g);
    drag = { el, g }; dragged = true; el.classList.add('lift'); navigator.vibrate?.(15);
  }, 260) };
});
document.addEventListener('pointermove', e => {
  if (drag) {
    drag.x = e.clientX; drag.y = e.clientY;
    drag.f ||= requestAnimationFrame(() => {
      if (!drag) return; drag.f = 0;
      drag.g.style.transform = `translate3d(${drag.x}px,${drag.y}px,0)`;
      const s = shelfAt(drag.x, drag.y); if (s !== drag.s) { drag.s?.classList.remove('over'); s?.classList.add('over'); drag.s = s; }
      const v = $('#p-cab'), r = v.getBoundingClientRect(); if (drag.y > r.bottom - 70) v.scrollTop += 9; else if (drag.y < r.top + 70) v.scrollTop -= 9;
    });
  } else if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 9) endDrag();
});
document.addEventListener('pointerup', e => {
  if (!drag) return endDrag();
  const id = drag.el.dataset.id, to = shelfAt(e.clientX, e.clientY)?.dataset.shelf, st = status(med(id), today());
  const gr = drag.g.firstElementChild.firstElementChild.getBoundingClientRect();
  endDrag(); setTimeout(() => { dragged = false; }, 50);
  if (!to) return;
  dropAt = { id, r: gr };
  if (to === 'rest') { if (st !== 'paused' && st !== 'stopped') pause(id); }
  else if (st === 'paused') resume(id);
  if (to !== 'rest' && st === 'stopped') toast('Thuốc đã dừng. Chạm vào lọ để bắt đầu đợt mới.');
  dropAt = null;
});
document.addEventListener('pointercancel', endDrag);
document.addEventListener('touchmove', e => { if (drag) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => { if (e.target.closest('.jar')) e.preventDefault(); });
sheet.addEventListener('close', () => { draft = null; });

/* ---------- Kéo tấm trượt xuống để đóng ---------- */
let pull = null;
sheet.addEventListener('pointerdown', e => { if (e.target.closest('.grab,.shh') && !e.target.closest('button')) { pull = { y: e.clientY, d: 0, t: e.timeStamp }; sheet.setPointerCapture(e.pointerId); sheet.classList.add('pull'); } });
sheet.addEventListener('pointermove', e => { if (pull) { pull.d = Math.max(0, e.clientY - pull.y); sheet.style.transform = `translate3d(0,${pull.d}px,0)`; } });
for (const n of ['pointerup', 'pointercancel']) sheet.addEventListener(n, e => {
  if (!pull) return;
  const fast = pull.d / Math.max(1, e.timeStamp - pull.t) > .5; sheet.classList.remove('pull');
  if (n === 'pointerup' && (pull.d > 120 || (fast && pull.d > 30))) close(); else sheet.style.transform = '';
  pull = null;
});
document.addEventListener('keydown', e => {
  if (sheet.open || /INPUT|SELECT/.test(e.target.nodeName) || !/^Arrow(Left|Right)$/.test(e.key)) return;
  const t = TABS[TABS.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : -1)]; if (t) { e.preventDefault(); go(t); }
});

// Qua phút mới thì cập nhật trạng thái trễ giờ, trừ khi đang thao tác.
setInterval(() => { if (tab === 'home' && !sheet.open && !snoozeKey) render(); }, 60000);

/* ---------- Khởi động ---------- */
let newSW = null;
function offerUpdate(w) {
  newSW = w; clearTimeout(toastT); undo = null;
  $('#toast').innerHTML = '<span>Có bản Dosea mới</span><button data-a="update">Cập nhật</button>'; $('#toast').classList.add('on');
}
async function startSW() {
  if (!('serviceWorker' in navigator)) return;
  const had = !!navigator.serviceWorker.controller; let once = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !once) { once = true; store.queue.then(() => location.reload()); } });
  try {
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    if (reg.waiting && had) offerUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(w); }); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && navigator.onLine) reg.update().catch(() => { }); });
  } catch (e) { console.warn('Chưa bật được chế độ mất mạng', e); }
}
function adopt(d) {
  S = { ...blank(), ...d };
  for (const k in S.snooze) if (typeof S.snooze[k] !== 'number' || S.snooze[k] < Date.now() - 2 * DAY) delete S.snooze[k];
}
// Mở lại app (hoặc sang ngày mới, hoặc đã ghi ở cửa sổ khác) thì đọc lại từ máy.
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || sheet.open || store.local) return;
  const d = await store.reload(); if (d && !sheet.open) { adopt(d); render(); push.sync(() => S); }
});
for (const n of ['online', 'offline']) addEventListener(n, () => { push.sync(() => S); render(); });
navigator.serviceWorker?.addEventListener('message', e => { if (e.data === 'home' && !sheet.open) go('home'); });
(async () => {
  const d = await store.load(); if (d?.meds) adopt(d);
  await save(); applyMotion(); setTab('home'); TABS.forEach(paint); follow();
  navigator.storage?.persist?.().catch(() => { });
  push.onchange = () => render();
  startSW().then(() => push.init()).then(() => push.sync(() => S)).catch(e => console.warn('Chưa sẵn sàng nhắc giờ', e));
})();
}
