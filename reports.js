'use strict';
/* BAK Attendance – printable work cards (PDF, 9 per A4 page) and monthly Excel.
   Uses globals from app.js: W, G, V, sb, ok, ov, head, ic, esc, num, tr, gName, drawCard, shareFile, toast, DAY, TR, vk, va, vStatus. */

let pr = { mode: 'new', group: '', ids: [], done: false, vt: 'steel', vfrom: 1, vn: 9 };
let pdfBlob = null, pdfName = '';

function printSets() {
  const all = [...W.values()];
  const perm = all.filter(w => w.perm && w.card);
  return {
    new: perm.filter(w => !w.printed_at),
    due: all.filter(w => !w.perm && (w.days || 0) >= 2 && w.photo),
    all: perm
  };
}
function prList() {
  const s = printSets();
  const list = pr.mode === 'group' ? s.all.filter(w => w.group_id === pr.group) : (s[pr.mode] || []);
  return list.slice().sort((a, b) => String(a.card || '').localeCompare(String(b.card || ''), 'en', { numeric: true }));
}
function openPrint() { pr.done = false; pdfBlob = null; drawPrint(); }
function drawPrint(progress) {
  const s = printSets(), list = prList();
  const opt = (m, label, n, g = '') => {
    const on = pr.mode === m && (m !== 'group' || pr.group === g);
    return `<button class="trb${on ? ' on' : ''}" style="min-height:70px" data-a="pmode" data-m="${m}" data-g="${esc(g)}" aria-pressed="${on}"><b style="font-size:26px">${n}</b><span style="font-size:15px">${esc(label)}</span></button>`;
  };
  let h = head('طباعة كروت العمل') + `<div class="msg" style="text-align:start;font-size:17px">ملف PDF بحجم A4، في كل صفحة 9 كروت بالصورة والاسم والرقم الوظيفي والباركود، جاهزة للطباعة والقص.</div>
  <h2>أي الكروت؟</h2><div class="grid3">${opt('new', 'جديدة لم تُطبع', s.new.length)}${opt('due', 'زوار يستحقون كرتاً دائماً', s.due.length)}${opt('all', 'كل الكروت', s.all.length)}</div>`;
  if (G.size) h += `<h2>أو مجموعة</h2><div class="grid3">${[...G.values()].map(g => opt('group', g.name, s.all.filter(w => w.group_id === g.id).length, g.id)).join('')}</div>`;
  if (pr.mode === 'due' && list.length && !pr.done) h += `<div class="msg" style="font-size:16px;text-align:start">كل زائر يأخذ رقم كرت دائم جديد، وتعود بطاقة الزائر للرزمة.</div>`;
  h += `<h2 style="margin-top:10px">كروت زوار مؤقتة فارغة</h2><div class="msg" style="text-align:start;font-size:15px">كرت بلون المهنة ورقم مثل <b class="keep">HD-01</b>. امسحه لعامل جديد فيُسجَّل زائراً بمهنته مباشرة.</div>
  <div class="grid3">${TR.map(x => `<button class="trb${pr.vt === x.k ? ' on' : ''}" style="min-height:64px" data-a="vtrade" data-k="${x.k}">${ic(x.i, 24)}<span style="font-size:14px">${x.n}</span><b class="keep" style="font-size:15px;color:${vcol(x.k)[1]};background:${vcol(x.k)[0]};border-radius:8px;padding:1px 10px">${VC[x.k]}</b></button>`).join('')}</div>
  <div class="row2"><div><label for="vfrom">من رقم</label><input type="text" inputmode="numeric" id="vfrom" maxlength="3" value="${pr.vfrom}"></div><div><label for="vn">عدد الكروت</label><input type="text" inputmode="numeric" id="vn" maxlength="3" value="${pr.vn}"></div></div>
  <div class="msg" style="font-size:15px">الكروت من <b class="keep">${vcRange()[0]}</b> إلى <b class="keep">${vcRange()[1]}</b></div>
  <button class="mid" data-a="mkvis" style="min-height:64px;font-size:20px">${ic('share', 26)}PDF كروت الزوار</button>`;
  if (progress) h += `<div class="msg" role="status">${esc(progress)}</div>`;
  else if (pr.done) h += `<div class="msg" style="font-size:17px">جاهز: ${pr.ids.length} كرت في ${Math.ceil(pr.ids.length / 9)} صفحة</div>
    <button class="mid g" data-a="makepdf" style="min-height:72px;font-size:22px">${ic('share', 28)}مشاركة / حفظ ملف PDF</button>
    <button class="mid l" data-a="printed">${ic('check', 28)}تمت الطباعة – علّمها كمطبوعة</button>`;
  else h += `<button class="mid g" data-a="makepdf" style="min-height:72px;font-size:22px"${list.length ? '' : ' disabled'}>${ic('share', 28)}إنشاء ملف PDF (${list.length} كرت)</button>`;
  ov(h);
}
async function makePdf() {
  if (pr.done && pdfBlob) return shareFile(pdfBlob, pdfName, 'كروت عمل BAK');
  let list = prList();
  if (!list.length) return toast('لا توجد كروت في هذا الاختيار');
  if (!window.jspdf) return toast('مكتبة PDF غير متاحة');
  if (pr.mode === 'due') {
    for (let i = 0; i < list.length; i++) {
      const w = list[i];
      drawPrint(`جارٍ إصدار الأرقام الدائمة ${i + 1} / ${list.length}`);
      const card = ok(await sb.rpc('next_card'));
      ok(await sb.from('workers').update({ perm: true, card }).eq('id', w.id));
      w.perm = true; w.card = card;
    }
  }
  const doc = new jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  const cw = 54, ch = 84.375, gx = (210 - 3 * cw) / 4, gy = (297 - 3 * ch) / 4;
  for (let i = 0; i < list.length; i++) {
    drawPrint(`جارٍ تجهيز الكروت ${i + 1} / ${list.length}`);
    if (i && i % 9 === 0) doc.addPage();
    const k = i % 9, x = gx + (k % 3) * (cw + gx), y = gy + Math.floor(k / 3) * (ch + gy);
    const { canvas } = await drawCard(list[i]);
    doc.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', x, y, cw, ch);
    doc.setDrawColor(150); doc.setLineDashPattern([1, 1], 0); doc.rect(x, y, cw, ch);
  }
  pdfBlob = doc.output('blob'); pdfName = 'BAK-work-cards-' + DAY + '.pdf';
  pr.ids = list.map(w => w.id); pr.done = true;
  drawPrint();
  try { await shareFile(pdfBlob, pdfName, 'كروت عمل BAK'); } catch (e) { console.error(e); }
}
async function markPrinted() {
  const t = new Date().toISOString();
  for (let i = 0; i < pr.ids.length; i += 100) ok(await sb.from('workers').update({ printed_at: t }).in('id', pr.ids.slice(i, i + 100)));
  pr.ids.forEach(id => { const w = W.get(id); if (w) w.printed_at = t; });
  toast('تم تعليم ' + pr.ids.length + ' كرت كمطبوع');
  pr.done = false; pdfBlob = null; pr.ids = []; drawPrint();
}

/* ---------- monthly Excel ---------- */
function openXlsx() {
  const [y, m] = DAY.split('-').map(Number), cur = DAY.slice(0, 7);
  const prev = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
  ov(head('تصدير Excel') + `<div class="msg" style="text-align:start;font-size:17px">ملف فيه كل عامل بالرقم الوظيفي وأيام الشهر، وأمامه ✓ في أيام حضوره ومجموع أيامه. وورقة ثانية بعدد الحاضرين كل يوم حسب المهنة.</div>
  <button class="mid g" data-a="xmonth" data-m="${cur}" style="min-height:72px">${ic('chart', 28)}هذا الشهر (${cur})</button>
  <button class="mid l" data-a="xmonth" data-m="${prev}">${ic('chart', 28)}الشهر الماضي (${prev})</button>`);
}
async function makeXlsx(ym) {
  if (!window.XLSX) return toast('مكتبة Excel غير متاحة');
  const [y, m] = ym.split('-').map(Number), n = new Date(y, m, 0).getDate();
  const first = ym + '-01', last = ym + '-' + String(n).padStart(2, '0');
  toast('جارٍ تجهيز الملف…');
  const rows = [];
  for (let i = 0; ; i += 1000) {
    const r = ok(await sb.from('attendance').select('day,worker_id').gte('day', first).lte('day', last).order('day').range(i, i + 999));
    rows.push(...r); if (r.length < 1000) break;
  }
  const vrows = [];
  for (let i = 0; ; i += 1000) {
    const r = await sb.from('violations').select('*').gte('day', first).lte('day', last).order('t').range(i, i + 999);
    if (r.error) break; vrows.push(...r.data); if (r.data.length < 1000) break;
  }
  const vact = vrows.filter(v => v.status !== 'cancelled');
  const vCnt = w => vact.filter(v => v.worker_id === w.id).length;
  const vDays = w => vact.filter(v => v.worker_id === w.id && v.status === 'approved' && v.action === 'deduct').reduce((t, v) => t + Number(v.deduct_days || 0), 0);
  const att = new Map();
  rows.forEach(r => { if (!att.has(r.worker_id)) att.set(r.worker_id, new Set()); att.get(r.worker_id).add(+String(r.day).slice(8, 10)); });
  const days = Array.from({ length: n }, (_, i) => i + 1), none = new Set();
  const list = [...W.values()].filter(w => att.has(w.id) || w.perm || vCnt(w)).sort((a, b) => String(a.card || '').localeCompare(String(b.card || ''), 'en', { numeric: true }));
  const got = w => att.get(w.id) || none;
  const s1 = [['رقم الكرت', 'الرقم الوظيفي', 'الاسم', 'الجنسية', 'المهنة', 'المجموعة', ...days.map(String), 'مجموع الأيام', 'المخالفات', 'أيام الخصم']];
  list.forEach(w => s1.push([num(w.card), w.emp_no || '', w.name || '', w.nat || '', tr(w.trade).n, gName(w.group_id), ...days.map(d => got(w).has(d) ? '✓' : ''), got(w).size, vCnt(w) || '', vDays(w) || '']));
  s1.push(['', '', 'المجموع', '', '', '', ...days.map(d => list.filter(w => got(w).has(d)).length), list.reduce((t, w) => t + got(w).size, 0), vact.length, list.reduce((t, w) => t + vDays(w), 0)]);
  const s2 = [['التاريخ', 'الحاضرون', ...TR.map(t => t.n)]];
  days.forEach(d => { const p = list.filter(w => got(w).has(d)); s2.push([ym + '-' + String(d).padStart(2, '0'), p.length, ...TR.map(t => p.filter(w => tr(w.trade).k === t.k).length)]); });
  const wb = XLSX.utils.book_new();
  const w1 = XLSX.utils.aoa_to_sheet(s1); w1['!cols'] = [{ wch: 9 }, { wch: 12 }, { wch: 26 }, { wch: 11 }, { wch: 11 }, { wch: 16 }, ...days.map(() => ({ wch: 4 })), { wch: 12 }, { wch: 10 }, { wch: 10 }];
  const w2 = XLSX.utils.aoa_to_sheet(s2); w2['!cols'] = [{ wch: 12 }, { wch: 10 }, ...TR.map(() => ({ wch: 10 }))];
  const tm = t => { try { return new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Riyadh' }); } catch (e) { return ''; } };
  const s3 = [['التاريخ', 'الوقت', 'رقم الكرت', 'الرقم الوظيفي', 'الاسم', 'المجموعة', 'المخالفة', 'الإجراء', 'الحالة', 'أيام الخصم', 'الملاحظة', 'سجّلها', 'اعتمدها']];
  vrows.forEach(v => { const w = W.get(v.worker_id) || {}; s3.push([String(v.day), tm(v.t), num(w.card), w.emp_no || '', w.name || '', gName(w.group_id), vk(v.kind).n, va(v.action).n, vStatus(v, true).t, v.deduct_days != null ? Number(v.deduct_days) : '', v.note || '', v.by_email || '', v.decided_by || '']); });
  const w3 = XLSX.utils.aoa_to_sheet(s3); w3['!cols'] = [{ wch: 11 }, { wch: 7 }, { wch: 9 }, { wch: 12 }, { wch: 24 }, { wch: 16 }, { wch: 20 }, { wch: 20 }, { wch: 16 }, { wch: 10 }, { wch: 30 }, { wch: 22 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, w1, 'الحضور'); XLSX.utils.book_append_sheet(wb, w2, 'ملخص يومي'); XLSX.utils.book_append_sheet(wb, w3, 'المخالفات');
  wb.Workbook = { Views: [{ RTL: true }] };
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  await shareFile(blob, 'BAK-attendance-' + ym + '.xlsx', 'حضور عمال BAK ' + ym);
}

/* ---------- daily attendance report (A4 PDF for head office) ---------- */
function openDaily() {
  let proj = ''; try { proj = localStorage.getItem('bak_project') || ''; } catch (e) { }
  ov(head('تقرير الحضور اليومي') + `<div class="msg" style="text-align:start;font-size:17px">تقرير PDF بحجم A4 لتاريخ اليوم <b style="direction:ltr;display:inline-block">${esc(DAY)}</b>: ملخص الأعداد، وكل مجموعة، وأسماء الحاضرين بوقت التحضير، وأسماء الغائبين، وخانات التوقيع.</div>
  <div><label for="dproj">اسم المشروع</label><input type="text" id="dproj" maxlength="60" value="${esc(proj)}" placeholder="مثال: المدينة الطبية – الهاجرين"></div>
  <button class="mid g" data-a="mkdaily" style="min-height:76px;font-size:22px">${ic('share', 28)}إنشاء التقرير ومشاركته</button>`);
}
async function makeDaily() {
  if (!window.jspdf) return toast('مكتبة PDF غير متاحة');
  const proj = ($('#dproj')?.value || '').trim(); try { localStorage.setItem('bak_project', proj); } catch (e) { }
  toast('جارٍ إنشاء التقرير…');
  const att = ok(await sb.from('attendance').select('worker_id,t').eq('day', DAY).limit(5000));
  const tm = new Map(att.map(r => [r.worker_id, r.t]));
  const user = (await sb.auth.getUser())?.data?.user?.email || '';
  const all = [...W.values()];
  const byCardNo = (a, b) => String(a.card || '').localeCompare(String(b.card || ''), 'en', { numeric: true });
  const gOrder = w => (G.get(w.group_id)?.name || '\uffff');
  const present = all.filter(w => tm.has(w.id)).sort((a, b) => gOrder(a).localeCompare(gOrder(b), 'ar') || byCardNo(a, b));
  const absent = all.filter(w => !tm.has(w.id) && !isVis(w)).sort((a, b) => gOrder(a).localeCompare(gOrder(b), 'ar') || byCardNo(a, b));
  const visitors = present.filter(isVis).length;
  const hhmm = t => { try { return new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Riyadh' }); } catch (e) { return ''; } };
  const now = new Date().toLocaleString('en-GB', { timeZone: 'Asia/Riyadh', hour12: false }).replace(',', '');

  // A4 at 150 dpi, drawn on canvas so Arabic text is shaped correctly
  const PW = 1240, PH = 1754, M = 70, R = PW - M, pages = [];
  let c, x, y;
  const F = (s, wt = 400) => `${wt} ${s}px "IBM Plex Sans Arabic", system-ui, sans-serif`;
  try { await document.fonts.load('700 30px "IBM Plex Sans Arabic"'); } catch (e) { }
  const fit = (t, w) => { t = String(t ?? ''); if (x.measureText(t).width <= w) return t; while (t.length > 1 && x.measureText(t + '…').width > w) t = t.slice(0, -1); return t + '…'; };
  const newPage = () => {
    c = document.createElement('canvas'); c.width = PW; c.height = PH; x = c.getContext('2d'); pages.push(c);
    x.fillStyle = '#fff'; x.fillRect(0, 0, PW, PH);
    x.fillStyle = '#0B7A3B'; x.fillRect(0, 0, PW, 110);
    x.fillStyle = '#fff'; x.textBaseline = 'middle';
    x.direction = 'rtl'; x.textAlign = 'right'; x.font = F(38, 700); x.fillText('تقرير الحضور اليومي', R, 42); x.font = F(24, 600); x.fillText(proj || 'مشروع —', R, 84);
    x.direction = 'ltr'; x.textAlign = 'left'; x.font = F(30, 700); x.fillText('BAK United Contracting', M, 42); x.font = F(24, 600); x.fillText('Date: ' + DAY, M, 84);
    y = 150;
  };
  const ensure = h => { if (y + h > PH - 90) newPage(); };
  const title = t => { ensure(70); x.direction = 'rtl'; x.textAlign = 'right'; x.fillStyle = '#14181B'; x.font = F(30, 700); x.fillText(t, R, y + 18); x.fillStyle = '#0B7A3B'; x.fillRect(M, y + 42, PW - 2 * M, 4); y += 62; };
  const table = (cols, rows, opt = {}) => {
    const rh = opt.rh || 42, total = cols.reduce((s, k) => s + k.w, 0), sc = (PW - 2 * M) / total;
    const drawHead = () => {
      x.fillStyle = '#E8EDE9'; x.fillRect(M, y, PW - 2 * M, rh); x.fillStyle = '#14181B'; x.font = F(21, 700);
      let cx = R; cols.forEach(k => { const w = k.w * sc; x.direction = 'rtl'; x.textAlign = 'center'; x.fillText(fit(k.h, w - 12), cx - w / 2, y + rh / 2); cx -= w; }); y += rh;
    };
    ensure(rh * 2); drawHead();
    rows.forEach((r, i) => {
      if (y + rh > PH - 90) { newPage(); drawHead(); }
      if (i % 2) { x.fillStyle = '#F6F8F6'; x.fillRect(M, y, PW - 2 * M, rh); }
      x.fillStyle = r.__bold ? '#0B7A3B' : '#14181B'; x.font = F(r.__bold ? 22 : 20, r.__bold ? 700 : 400);
      let cx = R; cols.forEach((k, j) => {
        const w = k.w * sc, v = r[j];
        x.direction = k.ltr ? 'ltr' : 'rtl'; x.textAlign = k.align || 'center';
        const tx = x.textAlign === 'right' ? cx - 10 : x.textAlign === 'left' ? cx - w + 10 : cx - w / 2;
        x.fillText(fit(v, w - 16), tx, y + rh / 2); cx -= w;
      });
      x.strokeStyle = '#D5DBD6'; x.lineWidth = 1; x.beginPath(); x.moveTo(M, y + rh); x.lineTo(R, y + rh); x.stroke();
      y += rh;
    });
    y += 24;
  };

  newPage();
  // summary boxes
  const box = (i, n, label, col) => { const w = (PW - 2 * M - 40) / 3, bx = R - (i + 1) * w - i * 20; x.fillStyle = col; x.fillRect(bx, y, w, 120); x.fillStyle = '#fff'; x.textAlign = 'center'; x.direction = 'rtl'; x.font = F(54, 700); x.fillText(String(n), bx + w / 2, y + 48); x.font = F(24, 600); x.fillText(label, bx + w / 2, y + 96); };
  box(0, present.length, 'حاضر', '#0B7A3B'); box(1, absent.length, 'غائب', '#C62828'); box(2, visitors, 'زائر (يوم أول)', '#B88A00');
  y += 150;
  title('حسب المهنة');
  table(TR.map(t => ({ h: t.n, w: 1 })), [TR.map(t => present.filter(w => tr(w.trade).k === t.k).length)], { rh: 46 });
  const tIdx = g => TR.findIndex(t => t.k === tr(g.trade).k);
  const gs = [...G.values()].sort((a, b) => tIdx(a) - tIdx(b) || a.name.localeCompare(b.name, 'ar'));
  if (gs.length) {
    title('حسب المجموعة');
    const grows = gs.map(g => { const m = all.filter(w => w.group_id === g.id); return [g.name, tr(g.trade).n, g.zone || '—', m.filter(w => tm.has(w.id)).length, m.length]; });
    const loose = present.filter(w => !G.has(w.group_id)).length;
    if (loose) grows.push(['بدون مجموعة', '—', '—', loose, '—']);
    grows.push(Object.assign(['المجموع', '', '', present.length, ''], { __bold: true }));
    table([{ h: 'المجموعة', w: 3, align: 'right' }, { h: 'المهنة', w: 2 }, { h: 'مكان العمل', w: 2.5 }, { h: 'الحاضر', w: 1.2 }, { h: 'العدد الكلي', w: 1.4 }], grows);
  }
  title('الحاضرون (' + present.length + ')');
  table([{ h: 'م', w: 0.6 }, { h: 'الكرت', w: 1.1, ltr: true }, { h: 'الوظيفي', w: 1.4, ltr: true }, { h: 'الاسم', w: 3.4, align: 'right' }, { h: 'المهنة', w: 1.4 }, { h: 'الجنسية', w: 1.4 }, { h: 'المجموعة', w: 2.2 }, { h: 'الوقت', w: 1, ltr: true }],
    present.map((w, i) => [i + 1, num(w.card), w.emp_no || '—', w.name || '—', tr(w.trade).n, w.nat || '—', G.get(w.group_id)?.name || '—', hhmm(tm.get(w.id))]));
  if (absent.length) {
    title('الغائبون (' + absent.length + ')');
    table([{ h: 'م', w: 0.6 }, { h: 'الكرت', w: 1.1, ltr: true }, { h: 'الوظيفي', w: 1.4, ltr: true }, { h: 'الاسم', w: 3.6, align: 'right' }, { h: 'المهنة', w: 1.5 }, { h: 'المجموعة', w: 2.4 }],
      absent.map((w, i) => [i + 1, num(w.card), w.emp_no || '—', w.name || '—', tr(w.trade).n, G.get(w.group_id)?.name || '—']));
  }
  const vToday = [...V.values()].flat().filter(v => String(v.day) === DAY && v.status !== 'cancelled').sort((a, b) => String(a.t).localeCompare(String(b.t)));
  if (vToday.length) {
    title('المخالفات (' + vToday.length + ')');
    table([{ h: 'م', w: 0.6 }, { h: 'الكرت', w: 1.1, ltr: true }, { h: 'الاسم', w: 2.8, align: 'right' }, { h: 'المجموعة', w: 2 }, { h: 'المخالفة', w: 2.5 }, { h: 'الإجراء', w: 2.4 }, { h: 'الحالة', w: 2.1 }],
      vToday.map((v, i) => { const w = W.get(v.worker_id) || {}; return [i + 1, num(w.card), w.name || '—', G.get(w.group_id)?.name || '—', vk(v.kind).n, va(v.action).s, vStatus(v, true).t]; }));
  }
  // signatures
  ensure(150); y += 10;
  const sig = (i, label) => { const w = (PW - 2 * M - 60) / 2, sx = R - (i + 1) * w - i * 60; x.direction = 'rtl'; x.textAlign = 'right'; x.fillStyle = '#14181B'; x.font = F(24, 700); x.fillText(label, sx + w, y + 20); x.font = F(20, 400); x.fillText('الاسم:', sx + w, y + 70); x.fillText('التوقيع:', sx + w, y + 120); x.strokeStyle = '#999'; x.beginPath(); x.moveTo(sx, y + 82); x.lineTo(sx + w - 80, y + 82); x.moveTo(sx, y + 132); x.lineTo(sx + w - 90, y + 132); x.stroke(); };
  sig(0, 'المراقب العام'); sig(1, 'مدير المشروع');
  // footers
  pages.forEach((p, i) => { const g = p.getContext('2d'); g.fillStyle = '#4A5258'; g.font = F(18, 400); g.textBaseline = 'middle'; g.direction = 'ltr'; g.textAlign = 'left'; g.fillText(`Page ${i + 1} / ${pages.length}   ·   Generated ${now}${user ? '   ·   ' + user : ''}`, M, PH - 45); });

  const doc = new jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  pages.forEach((p, i) => { if (i) doc.addPage(); doc.addImage(p.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297); });
  const blob = doc.output('blob'), name = 'BAK-daily-attendance-' + DAY + '.pdf';
  window.__lastDaily = blob;
  await shareFile(blob, name, 'تقرير الحضور اليومي ' + DAY);
}

/* ---------- labour request PDF (طلب عمال) ---------- */
async function makeLaborPdf(d) {
  if (!window.jspdf) { toast('مكتبة PDF غير متاحة'); throw new Error('no pdf'); }
  toast('جارٍ إنشاء الملف…');
  let proj = ''; try { proj = localStorage.getItem('bak_project') || ''; } catch (e) { }
  const user = (await sb.auth.getUser())?.data?.user?.email || '';
  const now = new Date().toLocaleString('en-GB', { timeZone: 'Asia/Riyadh', hour12: false }).replace(',', '');
  const RED = '#C8102E', MAR = '#5E1224';
  const PW = 1240, PH = 1754, M = 70, R = PW - M, pages = [];
  let c, x, y;
  const F = (s, wt = 400) => `${wt} ${s}px "IBM Plex Sans Arabic", system-ui, sans-serif`;
  try { await document.fonts.load('700 30px "IBM Plex Sans Arabic"'); } catch (e) { }
  const fit = (t, w) => { t = String(t ?? ''); if (x.measureText(t).width <= w) return t; while (t.length > 1 && x.measureText(t + '…').width > w) t = t.slice(0, -1); return t + '…'; };
  const newPage = () => {
    c = document.createElement('canvas'); c.width = PW; c.height = PH; x = c.getContext('2d'); pages.push(c);
    x.fillStyle = '#fff'; x.fillRect(0, 0, PW, PH);
    x.fillStyle = MAR; x.fillRect(0, 0, PW, 110); x.fillStyle = RED; x.fillRect(0, 110, PW, 8);
    x.fillStyle = '#fff'; x.textBaseline = 'middle';
    x.direction = 'rtl'; x.textAlign = 'right'; x.font = F(38, 700); x.fillText('طلب عمالة ليوم ' + wd(d), R, 42); x.font = F(24, 600); x.fillText(proj || 'مشروع —', R, 84);
    x.direction = 'ltr'; x.textAlign = 'left'; x.font = F(30, 700); x.fillText('BAK United Contracting', M, 42); x.font = F(24, 600); x.fillText('Work date: ' + d, M, 84);
    y = 160;
  };
  const ensure = h => { if (y + h > PH - 90) newPage(); };
  const title = t => { ensure(70); x.direction = 'rtl'; x.textAlign = 'right'; x.fillStyle = MAR; x.font = F(30, 700); x.fillText(t, R, y + 18); x.fillStyle = RED; x.fillRect(M, y + 42, PW - 2 * M, 4); y += 62; };
  const table = (cols, rows, opt = {}) => {
    const rh = opt.rh || 42, total = cols.reduce((s, k) => s + k.w, 0), sc = (PW - 2 * M) / total;
    const drawHead = () => {
      x.fillStyle = '#F3E3E6'; x.fillRect(M, y, PW - 2 * M, rh); x.fillStyle = MAR; x.font = F(21, 700);
      let cx = R; cols.forEach(k => { const w = k.w * sc; x.direction = 'rtl'; x.textAlign = 'center'; x.fillText(fit(k.h, w - 12), cx - w / 2, y + rh / 2); cx -= w; }); y += rh;
    };
    ensure(rh * 2); drawHead();
    rows.forEach((r, i) => {
      if (y + rh > PH - 90) { newPage(); drawHead(); }
      if (r.__bold) { x.fillStyle = '#FAF0F2'; x.fillRect(M, y, PW - 2 * M, rh); } else if (i % 2) { x.fillStyle = '#FBF8F8'; x.fillRect(M, y, PW - 2 * M, rh); }
      x.fillStyle = r.__bold ? RED : '#1E1E1E'; x.font = F(r.__bold ? 22 : 20, r.__bold ? 700 : 400);
      let cx = R; cols.forEach((k, j) => {
        const w = k.w * sc, v = r[j];
        x.direction = k.ltr ? 'ltr' : 'rtl'; x.textAlign = k.align || 'center';
        const tx = x.textAlign === 'right' ? cx - 10 : x.textAlign === 'left' ? cx - w + 10 : cx - w / 2;
        x.fillText(fit(v, w - 16), tx, y + rh / 2); cx -= w;
      });
      x.strokeStyle = '#E6D9DB'; x.lineWidth = 1; x.beginPath(); x.moveTo(M, y + rh); x.lineTo(R, y + rh); x.stroke();
      y += rh;
    });
    y += 24;
  };
  const rows = LR.slice(), sumOf = rs => rs.reduce((s, r) => s + (r.lines || []).reduce((a, l) => a + (+l.n || 0), 0), 0);
  const tot = sumOf(rows), night = sumOf(rows.filter(r => r.shift === 'night'));
  newPage();
  const box = (i, n, label, col) => { const w = (PW - 2 * M - 40) / 3, bx = R - (i + 1) * w - i * 20; x.fillStyle = col; x.fillRect(bx, y, w, 120); x.fillStyle = '#fff'; x.textAlign = 'center'; x.direction = 'rtl'; x.font = F(54, 700); x.fillText(String(n), bx + w / 2, y + 48); x.font = F(24, 600); x.fillText(label, bx + w / 2, y + 96); };
  box(0, tot, 'إجمالي العمال المطلوبين', RED); box(1, tot - night, 'الدوام النهاري', MAR); box(2, night, 'الدوام الليلي', '#2B2B2B');
  y += 150;
  title('الإجمالي حسب المهنة');
  const used = TR.filter(t => rows.some(r => (r.lines || []).some(l => l.t === t.k)));
  const tn = (k, rs) => rs.reduce((s, r) => s + (r.lines || []).filter(l => l.t === k).reduce((a, l) => a + (+l.n || 0), 0), 0);
  table([{ h: 'المهنة', w: 3, align: 'right' }, { h: 'نهاراً', w: 1.5 }, { h: 'ليلاً', w: 1.5 }, { h: 'المجموع', w: 1.5 }],
    used.map(t => [t.n, tn(t.k, rows.filter(r => r.shift !== 'night')), tn(t.k, rows.filter(r => r.shift === 'night')), tn(t.k, rows)]).concat([Object.assign(['المجموع', tot - night, night, tot], { __bold: true })]), { rh: 46 });
  const zo = LL.zone.map(z => z.name), zones = [...new Set(rows.map(r => r.zone || ''))].sort((a, b) => (zo.indexOf(a) + 1 || 999) - (zo.indexOf(b) + 1 || 999) || a.localeCompare(b));
  zones.forEach(z => {
    const rs = rows.filter(r => (r.zone || '') === z), out = [];
    rs.forEach(r => (r.lines || []).forEach((l, i) => out.push([i ? '' : (r.floor || '—'), i ? '' : (r.activity || '—'), i ? '' : (r.shift === 'night' ? 'ليلاً' : 'نهاراً'), i ? '' : (r.lead || '—'), tr(l.t).n, +l.n || 0, i ? '' : (r.priority || '—'), i ? '' : (r.materials || '—')])));
    out.push(Object.assign(['', 'مجموع ' + (z || 'بدون منطقة'), '', '', '', sumOf(rs), '', ''], { __bold: true }));
    title((z || 'بدون منطقة') + ' (' + sumOf(rs) + ')');
    table([{ h: 'الدور', w: 1.3 }, { h: 'العمل / النشاط', w: 3.2, align: 'right' }, { h: 'الشيفت', w: 1.1 }, { h: 'المسؤول', w: 1.8 }, { h: 'المهنة', w: 1.6 }, { h: 'العدد', w: 0.9 }, { h: 'الأولوية', w: 1.1 }, { h: 'المواد', w: 1.4 }], out);
    const notes = rs.filter(r => r.note); if (notes.length) { ensure(40 * notes.length); x.direction = 'rtl'; x.textAlign = 'right'; x.fillStyle = '#4A4A4A'; x.font = F(19, 400); notes.forEach(r => { x.fillText(fit('ملاحظة – ' + (r.activity || '') + ': ' + r.note, PW - 2 * M), R, y + 10); y += 34; }); y += 10; }
  });
  ensure(150); y += 10;
  const sig = (i, label) => { const w = (PW - 2 * M - 60) / 2, sx = R - (i + 1) * w - i * 60; x.direction = 'rtl'; x.textAlign = 'right'; x.fillStyle = MAR; x.font = F(24, 700); x.fillText(label, sx + w, y + 20); x.fillStyle = '#1E1E1E'; x.font = F(20, 400); x.fillText('الاسم: ....................................', sx + w, y + 64); x.fillText('التوقيع: ..................................', sx + w, y + 104); };
  sig(0, 'المراقب العام'); sig(1, 'مسؤول توريد العمالة');
  pages.forEach((p, i) => { const g = p.getContext('2d'); g.fillStyle = '#6B5A5E'; g.font = F(18, 400); g.textBaseline = 'middle'; g.direction = 'ltr'; g.textAlign = 'left'; g.fillText(`Page ${i + 1} / ${pages.length}   ·   Generated ${now}${user ? '   ·   ' + user : ''}`, M, PH - 45); });
  const doc = new jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  pages.forEach((p, i) => { if (i) doc.addPage(); doc.addImage(p.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297); });
  const blob = doc.output('blob'); window.__lastLabor = blob; window.__laborPages = pages.map(p => p.toDataURL('image/jpeg', 0.8));
  return blob;
}

/* ---------- blank visitor cards per trade (HD-01, NG-01 …) ---------- */
function keepVis() { const f = parseInt($('#vfrom')?.value, 10), n = parseInt($('#vn')?.value, 10); if (f > 0) pr.vfrom = Math.min(f, 999); if (n > 0) pr.vn = Math.min(n, 99); }
const VCOL = { carp: ['#E67E22', '#fff'], steel: ['#1F6FB2', '#fff'], labor: ['#6B7B8C', '#fff'], scaf: ['#8E44AD', '#fff'], plumb: ['#0E9C8E', '#fff'], elec: ['#F5C400', '#14181B'], mason: ['#8B4A24', '#fff'], tea: ['#D6337F', '#fff'], safety: ['#2E9E4F', '#fff'], oper: ['#22313F', '#fff'], eng: ['#5E1224', '#fff'], surv: ['#3949AB', '#fff'], visit: ['#111111', '#fff'] };
const vcol = k => VCOL[k] || VCOL.labor;
function vcRange() { const c = VC[pr.vt] || 'AM', a = pr.vfrom, b = Math.min(999, pr.vfrom + pr.vn - 1); return [c + '-' + String(a).padStart(2, '0'), c + '-' + String(b).padStart(2, '0')]; }
async function drawVisitorCard(code, k) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 1000; const x = c.getContext('2d');
  try { await document.fonts.load('700 40px "IBM Plex Sans Arabic"'); } catch (e) { }
  const F = (s, wt = 700) => `${wt} ${s}px "IBM Plex Sans Arabic", system-ui, sans-serif`, t = tr(k);
  x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, 640, 1000); const [cc, ct] = vcol(k); x.fillStyle = cc; x.fillRect(0, 0, 640, 120);
  x.fillStyle = ct; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'ltr'; x.font = F(38); x.fillText('BAK United Contracting', 320, 46); x.font = F(26, 600); x.fillText('بطاقة زائر  ·  Visitor', 320, 92);
  x.fillStyle = cc; x.globalAlpha = .16; x.fillRect(40, 150, 560, 150); x.globalAlpha = 1; x.strokeStyle = cc; x.lineWidth = 6; x.strokeRect(40, 150, 560, 150); x.fillStyle = '#14181B'; x.direction = 'rtl'; x.font = F(64); x.fillText(t.n, 320, 210); x.font = F(28, 600); x.fillStyle = '#4A5258'; x.fillText('عامل مؤقت', 320, 270);
  x.direction = 'rtl'; x.textAlign = 'right'; x.fillStyle = '#4A5258'; x.font = F(26, 600); x.fillText('الاسم:', 590, 350); x.strokeStyle = '#9AA0A6'; x.lineWidth = 2; x.beginPath(); x.moveTo(50, 370); x.lineTo(500, 370); x.stroke();
  x.fillText('التاريخ:', 590, 420); x.beginPath(); x.moveTo(50, 440); x.lineTo(480, 440); x.stroke(); x.textAlign = 'center';
  if (self.QRious) { const q = new QRious({ value: code, size: 360, level: 'H', padding: 14 }); x.drawImage(q.canvas, 140, 470, 360, 360); }
  x.fillStyle = '#4A5258'; x.font = F(24, 600); x.direction = 'rtl'; x.fillText('رقم بطاقة الزائر', 320, 850);
  x.direction = 'ltr'; x.fillStyle = cc === '#F5C400' ? '#14181B' : cc; x.font = F(76); x.fillText(code, 320, 912);
  x.fillStyle = cc; x.fillRect(0, 960, 640, 40);
  return c;
}
async function makeVisitorPdf() {
  if (!window.jspdf) return toast('مكتبة PDF غير متاحة');
  const code = VC[pr.vt] || 'AM', list = [];
  for (let i = 0; i < pr.vn && pr.vfrom + i <= 999; i++) list.push(code + '-' + String(pr.vfrom + i).padStart(2, '0'));
  const used = list.filter(c => byCard(c));
  if (used.length) toast('ملاحظة: ' + used.join('، ') + ' مستخدمة الآن مع عامل');
  const doc = new jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  const cw = 54, ch = 84.375, gx = (210 - 3 * cw) / 4, gy = (297 - 3 * ch) / 4;
  for (let i = 0; i < list.length; i++) {
    drawPrint('جارٍ تجهيز كروت الزوار ' + (i + 1) + ' / ' + list.length);
    if (i && i % 9 === 0) doc.addPage();
    const k = i % 9, x = gx + (k % 3) * (cw + gx), y = gy + Math.floor(k / 3) * (ch + gy);
    const cv = await drawVisitorCard(list[i], pr.vt);
    doc.addImage(cv.toDataURL('image/jpeg', 0.9), 'JPEG', x, y, cw, ch);
    doc.setDrawColor(150); doc.setLineDashPattern([1, 1], 0); doc.rect(x, y, cw, ch);
  }
  const blob = doc.output('blob'), name = 'BAK-visitor-cards-' + list[0] + '-' + list[list.length - 1] + '.pdf';
  window.__lastVis = blob; window.__visPage = (await drawVisitorCard(list[0], pr.vt)).toDataURL('image/png');
  pr.vfrom = Math.min(999, pr.vfrom + list.length); drawPrint();
  try { await shareFile(blob, name, 'كروت زوار BAK'); } catch (e) { console.error(e); }
}
