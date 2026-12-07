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


/* ===== v20：幫人畀／公司代付 → 要收返（應收） =====
   支出記錄 r.owe = [{k, who, amt, got}]：呢筆入面邊啲係幫人畀、要收返
   收入記錄（朋友還款／BB 回款／公司報銷）r.settle = [k…]：呢筆還咗邊幾項
   預算只計自己嗰份（支出 − 幫人畀嘅部分） */
var OWE_INC = ['朋友還款', 'BB 回款', '公司報銷'];
function oweKey() { return 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function oweSum(r) { return r2((r.owe || []).reduce(function (s, e) { return s + (+e.amt || 0); }, 0)); }
function openOwes(filter) {
  var out = [];
  S.records.forEach(function (r) { if (r.type !== 'exp' || !r.owe) return; r.owe.forEach(function (e) { if (!e.got && (!filter || filter(e))) out.push({ r: r, e: e }); }); });
  return out.sort(function (a, b) { return a.e.who < b.e.who ? -1 : a.e.who > b.e.who ? 1 : a.r.date < b.r.date ? -1 : 1; });
}
function oweFilterFor(cat) {
  if (cat === '公司報銷') return function (e) { return e.who === '公司'; };
  if (cat === 'BB 回款') return function (e) { return e.who === 'BB'; };
  return function (e) { return e.who !== '公司' && e.who !== 'BB'; };
}
function oweTotal() { return r2(openOwes().reduce(function (s, x) { return s + (+x.e.amt || 0); }, 0)); }

// 預算：只計自己份；已經用嚟「還某幾項」嘅 BB 回款唔再扣共同生活
actual = function (mk, cat, recs) {
  recs = recs || monthRecs(mk); var a = 0;
  recs.forEach(function (r) { if (r.type === 'exp' && r.cat === cat) a += r.amt - oweSum(r); });
  if (cat === '共同生活 Shared') { recs.forEach(function (r) { if (r.type === 'inc' && r.cat === 'BB 回款' && !(r.settle && r.settle.length)) a -= r.amt; }); }
  return r2(Math.max(0, a));
};

// 記一筆：支出加「幫人畀」，收入加「還邊幾項」
var _viewAdd2 = viewAdd;
viewAdd = function () {
  var f = U.f; if (!f) return _viewAdd2();
  if (f.type === 'exp' && !f.id && !f.oweTouched) {
    var auto = f.cat === '公司代付 Company' ? '公司' : (f.cat === '共同生活 Shared' && f.sub === '代BB付' ? 'BB' : '');
    if (auto) { f.oweOn = true; f.owe = [{ k: oweKey(), who: auto, amt: '' }]; f.oweTouched = true; }
  }
  var h = _viewAdd2(), extra = '';
  if (f.type === 'exp') {
    var tot = evalAmt(f.amt), list = f.owe || [], blanks = list.filter(function (e) { return !String(e.amt || '').trim(); }).length;
    var typed = list.reduce(function (s, e) { return s + evalAmt(e.amt); }, 0), mine = list.length === 1 && blanks ? 0 : r2(tot - typed);
    extra += '<section class="card"><button type="button" class="chk ' + (f.oweOn ? 'on' : '') + '" role="checkbox" aria-checked="' + !!f.oweOn + '" data-a="oweOn"><i>' + (f.oweOn ? '✓' : '') + '</i>幫人畀／公司代付：要收返錢</button>';
    if (f.oweOn) {
      var names = ['公司', 'BB'].concat(whoList()).filter(function (n, i, a) { return a.indexOf(n) === i; }).slice(0, 12);
      list.forEach(function (e, i) {
        extra += '<div class="two"><input class="in" type="text" value="' + esc(e.who) + '" data-f="f.owe.' + i + '.who" placeholder="邊個要還" aria-label="人名"><input class="in" type="number" inputmode="decimal" value="' + esc(e.amt) + '" data-f="f.owe.' + i + '.amt" placeholder="' + (list.length === 1 ? '全數' : '金額') + '" aria-label="金額"><button type="button" class="btn ghost pillb" data-a="oweDel" data-x="' + i + '">✕</button></div>' + (e.got ? '<span class="t3 pos">✓ 已收</span>' : '');
      });
      extra += '<span class="t3">撳名加一個人：</span><div class="chips">' + names.map(function (n) { return '<button type="button" class="chip" data-a="oweAdd" data-x="' + esc(n) + '">＋ ' + esc(n) + '</button>'; }).join('') + '<button type="button" class="chip" data-a="oweAdd" data-x="">＋ 其他人</button></div>' +
        '<p class="t3">只得一個人而金額留空 = 成筆都要收返。預算只計你自己份' + (tot ? '：<b>' + fmt(Math.max(0, mine)) + '</b>' : '') + (mine < 0 ? ' <b class="warn">（幫人畀多過成筆金額）</b>' : '') + '</p>';
    }
    extra += '</section>';
  }
  if (f.type === 'inc' && OWE_INC.indexOf(f.cat) >= 0) {
    var cand = openOwes(oweFilterFor(f.cat)), sel = f.settle || [];
    (f.settleOld || []).forEach(function (k) { S.records.forEach(function (r) { (r.owe || []).forEach(function (e) { if (e.k === k && cand.every(function (c) { return c.e.k !== k; })) cand.push({ r: r, e: e }); }); }); });
    extra += '<section class="card"><span class="t3">呢筆還咗邊幾項？（揀咗會自動計金額）</span>' + (cand.length ? cand.map(function (c) { var on = sel.indexOf(c.e.k) >= 0;
      return '<button type="button" class="chk ' + (on ? 'on' : '') + '" role="checkbox" aria-checked="' + on + '" data-a="oweTick" data-x="' + c.e.k + '"><i>' + (on ? '✓' : '') + '</i>' + esc(c.e.who) + ' ' + fmt(+c.e.amt) + ' · ' + md(c.r.date) + ' ' + esc(String(c.r.note || c.r.sub || '').slice(0, 22)) + '</button>'; }).join('') : '<p class="t3">冇未收返嘅項目</p>') + '</section>';
  }
  if (!extra) return h;
  var at = h.indexOf('<section class="card"><label class="t2 dline">日期');
  return at < 0 ? h + extra : h.slice(0, at) + extra + h.slice(at);
};
A.oweOn = function () { var f = U.f; f.oweOn = !f.oweOn; f.oweTouched = true; if (f.oweOn && !(f.owe && f.owe.length)) f.owe = []; render(); };
A.oweAdd = function (n) { var f = U.f; f.owe = f.owe || []; if (n && f.owe.some(function (e) { return e.who === n; })) return toast(n + ' 已經喺度'); f.owe.push({ k: oweKey(), who: n || '', amt: '' }); f.oweTouched = true; render(); };
A.oweDel = function (i) { var f = U.f; f.owe.splice(+i, 1); f.oweTouched = true; render(); };
A.oweTick = function (k) {
  var f = U.f; f.settle = f.settle || []; var i = f.settle.indexOf(k); if (i >= 0) f.settle.splice(i, 1); else f.settle.push(k);
  var s = 0; S.records.forEach(function (r) { (r.owe || []).forEach(function (e) { if (f.settle.indexOf(e.k) >= 0) s += +e.amt || 0; }); });
  if (f.settle.length) f.amt = String(r2(s)); render();
};

var _formFromRec2 = formFromRec;
formFromRec = function (r) {
  var f = _formFromRec2(r);
  if (r.owe && r.owe.length) { f.oweOn = true; f.oweTouched = true; f.owe = r.owe.map(function (e) { return { k: e.k, who: e.who, amt: String(e.amt), got: !!e.got, chk: !!e.chk }; }); }
  if (r.settle) { f.settle = r.settle.slice(); f.settleOld = r.settle.slice(); }
  return f;
};
function setGot(keys, val) { S.records.forEach(function (r) { (r.owe || []).forEach(function (e) { if (keys.indexOf(e.k) >= 0) e.got = val; }); }); }

var _saveForm2 = saveForm;
saveForm = function () {
  var f = U.f; if (!f) return _saveForm2();
  var id = f.id || S.nextId, owe = null, settle = null, old = f.settleOld || [];
  if (f.type === 'exp' && f.oweOn) {
    var tot = f.fx ? (evalAmt(f.hkd) || 0) : evalAmt(f.amt);
    var list = (f.owe || []).filter(function (e) { return String(e.who || '').trim(); });
    owe = list.map(function (e) { var a = evalAmt(e.amt); if (!a && list.length === 1) a = tot; return { k: e.k || oweKey(), who: String(e.who).trim(), amt: r2(a), got: !!e.got, chk: !!e.chk }; }).filter(function (e) { return e.amt > 0; });
    if (tot && oweSum({ owe: owe }) > tot + 0.005) return toast('幫人畀嘅金額多過成筆支出');
  }
  if (f.type === 'inc' && OWE_INC.indexOf(f.cat) >= 0 && f.settle && f.settle.length) settle = f.settle.slice();
  _saveForm2();
  var r = S.records.filter(function (x) { return x.id === id; })[0];
  if (!r || U.f) return;
  if (owe && owe.length) { r.owe = owe; owe.forEach(function (e) { if (e.who !== '公司' && S.people.indexOf(e.who) < 0) S.people.push(e.who); }); } else delete r.owe;
  if (old.length) setGot(old, false);
  if (settle) { r.settle = settle; setGot(settle, true); } else delete r.settle;
  save(); render();
};
var _delRec = A.delRec;
A.delRec = function (x) { var r = S.records.filter(function (y) { return y.id === +x; })[0], ks = r && r.settle ? r.settle.slice() : null; _delRec(x); if (ks && !S.records.some(function (y) { return y.id === +x; })) { setGot(ks, false); save(); render(); } };

// 記錄列：顯示要收返幾多
var _recRow2 = recRow;
recRow = function (r, showDate) {
  var h = _recRow2(r, showDate);
  if (r.type === 'exp' && r.owe && r.owe.length) {
    var open = r2(r.owe.reduce(function (s, e) { return s + (e.got ? 0 : +e.amt || 0); }, 0));
    h = h.replace('<span class="rr">', '<span class="rr">' + (open > 0 ? '<span class="tagp neg">未收 ' + fmt(open) + '</span>' : '<span class="tagp pos">已收齊</span>'));
  }
  return h;
};

// 首頁「今日要做」：未收返
var _todos = todos;
todos = function () {
  var t = _todos(), o = openOwes(); if (!o.length) return t;
  var by = {}; o.forEach(function (x) { by[x.e.who] = (by[x.e.who] || 0) + (+x.e.amt || 0); });
  var names = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; });
  t.unshift(['未收返 ' + fmt(oweTotal()), names.slice(0, 3).map(function (n) { return n + ' ' + fmt(by[n]); }).join('、') + (names.length > 3 ? ' 等 ' + names.length + ' 個' : ''), '睇', 'owe', false]);
  return t;
};
var _todoA = A.todo;
A.todo = function (x) { if (x === 'owe') return openSheet('owe', {}); return _todoA(x); };
SHEETS.owe = function () {
  var o = openOwes(), by = {}, order = [];
  o.forEach(function (x) { if (!by[x.e.who]) { by[x.e.who] = []; order.push(x.e.who); } by[x.e.who].push(x); });
  var h = '<p class="t2">收到錢嗰陣：撳 ＋ 記「收入」，揀朋友還款／BB 回款／公司報銷，再剔返還咗邊幾項。如果收咗但唔使記收入（例如當面抵銷），撳「已收」。</p>';
  if (!o.length) return ['未收返', h + '<p class="okline">全部收齊 ✓</p>'];
  order.sort(function (a, b) { return by[b].reduce(function (s, x) { return s + (+x.e.amt || 0); }, 0) - by[a].reduce(function (s, x) { return s + (+x.e.amt || 0); }, 0); });
  order.forEach(function (n) {
    var sum = by[n].reduce(function (s, x) { return s + (+x.e.amt || 0); }, 0);
    h += '<section class="card"><div class="hd"><h3>' + esc(n) + '</h3><b class="neg">' + fmt(sum) + '</b></div>' + by[n].map(function (x) {
      return '<div class="kv"><span>' + md(x.r.date) + ' ' + esc(String(x.r.note || x.r.sub || '').replace('【待對數】', '').slice(0, 26)) + (x.e.chk ? ' <i class="est">待對數</i>' : '') + '</span><span class="btns"><b>' + fmt(+x.e.amt) + '</b><button type="button" class="btn ghost pillb" data-a="oweGot" data-x="' + x.e.k + '">已收</button></span></div>'; }).join('') + '</section>';
  });
  return ['未收返 ' + fmt(oweTotal()), h];
};
A.oweGot = function (k) { if (!confirm('標示呢項已收（唔會記收入）？')) return; setGot([k], true); save(); render(); };

// 第一次載入：幫你標好已知要收返嘅數（只做一次）
(function () {
  if (S.oweSeed) return; var by = {}; S.records.forEach(function (r) { by[r.id] = r; });
  function put(id, list) { var r = by[id]; if (r && r.type === 'exp' && !r.owe) r.owe = list.map(function (e) { return { k: oweKey(), who: e[0], amt: e[1], got: !!e[2] }; }); }
  // Isaac farewell lunch 12-01：同事份（已收 $3,815）＋ Derek、Jerry 未收
  put(1014646, [['同事（已收）', 3815, true], ['Derek Chan', 327], ['Jerry Tam', 316]]);
  // 代 BB 畀：機票 ×2、American Eagle
  put(1014694, [['BB', 1034.3]]); put(1014755, [['BB', 1488.81]]); put(1014672, [['BB', 899]]);
  S.oweSeed = 1; save();
})();

// 公司代付：標「要收返」＋「待對數」（只做一次）
(function () {
  if (S.oweSeed2) return; var by = {}; S.records.forEach(function (r) { by[r.id] = r; });
  [1014144, 1014379, 1014386, 1014395, 1014406].forEach(function (id) {
    var r = by[id]; if (!r || r.type !== 'exp' || r.owe) return;
    r.owe = [{ k: oweKey(), who: '公司', amt: r.amt, got: false, chk: true }];
    if (String(r.note || '').indexOf('【待對數】') < 0) r.note = '【待對數】' + (r.note || '');
  });
  S.oweSeed2 = 1; save();
})();

render();
