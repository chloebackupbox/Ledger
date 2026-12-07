/* v19 加件：轉賬可以寫備註；「借錢／還借款」同「家人定期存款」可以揀人名
   喺 app.js 之後載入，覆寫幾個畫面函數。記錄多咗一個欄位 who（人名）。 */
'use strict';
var WHO_KINDS = ['借錢／還借款', '家人定期存款'];
if (!S.people) S.people = [];

// 揀人名：之前用過嘅名（最近用過排先）＋ S.people
function whoList() {
  var seen = {}, out = [];
  var used = S.records.filter(function (r) { return r.who; }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id; }).map(function (r) { return r.who; });
  used.concat(S.people).forEach(function (n) { n = String(n || '').trim(); if (n && !seen[n]) { seen[n] = 1; out.push(n); } });
  return out.slice(0, 12);
}
function whoTotals(name) {
  // 同呢個人嘅轉賬：入咗自己戶口（借入／收返）同出咗（借出／還返）
  var inn = 0, out = 0;
  S.records.forEach(function (r) { if (r.type !== 'trf' || r.who !== name) return; var a = acctBy(r.acct), t = acctBy(r.to);
    var mineFrom = a && a.name.indexOf('借款') < 0, mineTo = t && t.name.indexOf('借款') < 0; if (mineTo && !mineFrom) inn += r.amt; else if (mineFrom && !mineTo) out += r.amt; });
  return [r2(inn), r2(out)];
}

// 記一筆：轉賬加「對象」同「備註」
var _viewAdd = viewAdd;
viewAdd = function () {
  var h = _viewAdd(), f = U.f;
  if (!f || f.type !== 'trf') return h;
  var extra = '';
  if (WHO_KINDS.indexOf(f.kind) >= 0) {
    var names = whoList();
    extra += '<section class="card"><span class="t3">' + (f.kind === '家人定期存款' ? '邊位家人' : '同邊個借／還') + '</span>' +
      (names.length ? '<div class="chips">' + names.map(function (n) { return '<button type="button" class="chip ' + (n === f.who ? 'on' : '') + '" data-a="fset" data-x="who=' + esc(n) + '">' + esc(n) + '</button>'; }).join('') + '</div>' : '') +
      '<input class="in" type="text" value="' + esc(f.who || '') + '" data-f="f.who" placeholder="打新名，例如：BB、媽媽" aria-label="人名"></section>';
  }
  extra += '<section class="card"><label class="t2">備註<input class="in" type="text" value="' + esc(f.note || '') + '" data-f="f.note" placeholder="' + (WHO_KINDS.indexOf(f.kind) >= 0 ? '例如：借錢交租、現金還' : '例如：還 11 月卡數') + '"></label></section>';
  var mark = h.indexOf('轉賬類型（唔計支出）'), end = mark >= 0 ? h.indexOf('</section>', mark) : -1;
  if (end < 0) return h;
  end += '</section>'.length;
  return h.slice(0, end) + extra + h.slice(end);
};

// 改記錄時帶返人名
var _formFromRec = formFromRec;
formFromRec = function (r) { var f = _formFromRec(r); f.who = r.who || ''; return f; };

// 儲存時記低人名
var _saveForm = saveForm;
saveForm = function () {
  var f = U.f; if (!f) return _saveForm();
  var who = String(f.who || '').trim(), useWho = f.type === 'trf' && WHO_KINDS.indexOf(f.kind) >= 0, id = f.id || S.nextId;
  _saveForm();
  var r = S.records.filter(function (x) { return x.id === id; })[0];
  if (!r || U.f) return; // 未儲存到（例如漏填金額）
  if (useWho && who) { r.who = who; if (S.people.indexOf(who) < 0) S.people.push(who); } else delete r.who;
  save(); render();
};

// 記錄列：轉賬顯示人名同備註
var _recRow = recRow;
recRow = function (r, showDate) {
  var h = _recRow(r, showDate);
  if (r.type !== 'trf') return h;
  if (r.who) h = h.replace('<span class="t1">' + esc(r.kind || '轉賬') + '</span>', '<span class="t1">' + esc((r.kind || '轉賬') + ' · ' + r.who) + '</span>');
  if (r.note) { var n = String(r.note); if (n.length > 28) n = n.slice(0, 28) + '…'; var from = esc(r.acct) + ' → ' + esc(r.to); h = h.replace(from, from + ' · ' + esc(n)); }
  return h;
};

// 搜尋：都搵埋人名
viewSearch = function () {
  var h = header('搜尋記錄', 'more') + '<div class="pad"><input class="in" type="search" placeholder="商戶、備註、人名、分類、帳戶或者金額" value="' + esc(U.q) + '" data-f="q" data-live="1" aria-label="搜尋記錄">';
  var q = U.q.trim().toLowerCase();
  if (!q) return h + '<p class="t2 center">打字就會搵</p></div>';
  var list = sortRecs(S.records.filter(function (r) { return [r.note, r.who, zh(r.cat || ''), r.sub, r.acct, r.to, r.kind, String(r.amt), r.date].join(' ').toLowerCase().indexOf(q) >= 0; }));
  var tot = list.reduce(function (s, r) { return s + (r.type === 'exp' ? r.amt : 0); }, 0);
  var head = '';
  var exact = whoList().filter(function (n) { return n.toLowerCase() === q; })[0];
  if (exact) { var t = whoTotals(exact); head = '<div class="kv"><span>同 ' + esc(exact) + '：入咗你戶口</span><b>' + fmt(t[0]) + '</b></div><div class="kv"><span>由你戶口出</span><b>' + fmt(t[1]) + '</b></div>'; }
  return h + '<section class="card"><div class="hd"><h3>搵到 ' + list.length + ' 筆</h3><b>支出 ' + fmt(tot) + '</b></div>' + head + list.slice(0, 200).map(function (r) { return recRow(r, true); }).join('') + '</section></div>';
};

render();
