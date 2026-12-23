// Gắn mã phiên bản theo nội dung vào index.html để trình duyệt không dùng lẫn file cũ và mới.
// Số trong <meta name="ban"> tăng mỗi lần chạy: máy đang mở bản cũ thấy số lớn hơn thì tự tải lại.
// node test/phienban.js      → ghi mã mới;  node test/phienban.js kiem → chỉ kiểm tra
const fs = require('fs'), path = require('path'), at = f => path.join(__dirname, '..', f);
const html = fs.readFileSync(at('index.html'), 'utf8'), re = /(href|src)="((?:js\/\w+\.js|style\.css))(?:\?v=\w+)?"/g;
const out = html.replace(re, (_, a, f) => `${a}="${f}?v=${require('crypto').createHash('sha1').update(fs.readFileSync(at(f), 'utf8').replace(/\r/g, '')).digest('hex').slice(0, 8)}"`);
if (process.argv[2] === 'kiem') { if (out !== html) { console.log('Mã phiên bản cũ, chạy: node test/phienban.js'); process.exit(1); } console.log('ĐẠT'); }
else { fs.writeFileSync(at('index.html'), out.replace(/(name="ban" content=")\d+/, (_, a) => a + Math.floor(Date.now() / 1000))); console.log('đã ghi'); }
