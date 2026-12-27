// Ghi mã phiên bản vào app/sw.js theo nội dung các file, để máy đã cài nhận ra bản mới.
const fs = require('node:fs'), path = require('node:path'), { createHash } = require('node:crypto');
const app = path.join(__dirname, '../app'), sw = path.join(app, 'sw.js');
const src = fs.readFileSync(sw, 'utf8').replace(/\r\n/g, '\n');
const files = JSON.parse(src.match(/FILES = (\[.*?\])/)[1].replace(/'/g, '"')).filter(f => f !== './');
function stamp() {
  const h = createHash('sha256').update(src.replace(/const V = '.*?'/, ''));
  for (const f of files) { const b = fs.readFileSync(path.join(app, f)); h.update(f).update(/\.png$/.test(f) ? b : b.toString().replace(/\r\n/g, '\n')); }
  return h.digest('hex').slice(0, 10);
}
const current = src.match(/const V = '(.*?)'/)[1];
if (require.main === module) { fs.writeFileSync(sw, src.replace(/const V = '.*?'/, `const V = '${stamp()}'`)); console.log('sw.js', stamp()); }
module.exports = { stamp, current, files, app };
