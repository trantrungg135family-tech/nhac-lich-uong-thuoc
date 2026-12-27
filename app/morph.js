// Vá phần khác nhau vào DOM đang có thay vì vẽ lại, để hiệu ứng không bị cắt ngang.
// Phần tử có data-key được giữ nguyên danh tính khi đổi chỗ; key mới thì chạy hiệu ứng xuất hiện.
function morph(el, html) {
  const t = el.cloneNode(false);
  t.innerHTML = html;
  morphKids(el, t);
}
function morphKids(a, b) {
  const key = n => n.dataset?.key || '', keyed = new Map(), used = new Set();
  for (const c of a.children) if (key(c)) keyed.set(key(c), c);
  let cur = a.firstChild;
  for (const n of [...b.childNodes]) {
    let m = cur;
    if (key(n)) m = keyed.get(key(n)); else while (m && key(m)) m = m.nextSibling;
    if (m && !used.has(m) && m.nodeName === n.nodeName) {
      if (m === cur) cur = m.nextSibling; else a.insertBefore(m, cur);
      if (m.nodeType === 3) { if (m.data !== n.data) m.data = n.data; } else { morphAttrs(m, n); morphKids(m, n); }
      used.add(m);
    } else { a.insertBefore(n, cur); used.add(n); }
  }
  for (const c of [...a.childNodes]) if (!used.has(c)) c.remove();
}
function morphAttrs(m, n) {
  for (const { name, value } of n.attributes) if (m.getAttribute(name) !== value) m.setAttribute(name, value);
  for (const { name } of [...m.attributes]) if (!n.hasAttribute(name)) m.removeAttribute(name);
  if (m.nodeName === 'INPUT') {
    if (m.type === 'checkbox') m.checked = n.hasAttribute('checked');
    else if (m !== document.activeElement && m.value !== n.value) m.value = n.value;
  }
}
