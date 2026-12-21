const { chromium } = require('playwright');
const hm = v => `${String(Math.floor(v / 60) % 24).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
const AR = s => s.replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const day = d => [390 + d, 545 + Math.round(d / 2), 745 + Math.round(d / 4), 810 + Math.round(d / 5), 915 + Math.round(d / 3), 1040 + Math.round(d / 3)];
function table(rtl, arDigits){
  const rows = [];
  for (let d = 1; d <= 31; d++) { let cells = [String(d).padStart(2, '0') + '.12', ...day(d).map(hm)]; if (arDigits) cells = cells.map(AR); if (rtl) cells.reverse(); rows.push('<tr>' + cells.map(c => `<td>${c}</td>`).join('') + '</tr>'); }
  let head = rtl ? ['العشاء','المغرب','العصر','الظهر','الشروق','الفجر','اليوم'] : ['Dato','Fajr','Soloppgang','Dhuhr','Asr','Maghrib','Isha'];
  return `<html><body style="font:15px Arial;margin:30px;background:#fff"><h2>${rtl ? 'مواقيت الصلاة كانون الأول ٢٠٢٦' : 'Bønnetider desember 2026'}</h2>
  <table style="border-collapse:collapse" border="1" cellpadding="4"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.join('')}</table></body></html>`;
}
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 700, height: 1300 }, deviceScaleFactor: 1 });
  await p.setContent(table(false)); await p.screenshot({ path: 'clean.png', fullPage: true }); await p.pdf({ path: 'table.pdf', format: 'A4' });
  // a phone photo: slight rotation, perspective, blur, grey paper, noise
  await p.setContent(table(false).replace('<body style="', '<body style="transform:rotate(1.6deg) skewX(-1deg);filter:blur(0.6px) contrast(0.85);background:#e9e4da;'));
  await p.screenshot({ path: 'photo.png', fullPage: true });
  await p.setContent(table(true, true)); await p.screenshot({ path: 'arabic.png', fullPage: true });
  await b.close();
})();
