/* 我的記賬：加件（v23）— 喺 app.js 之後載入。包括：轉賬人名同備註、要收返錢、第二期（存款同債務、每月固定同預留、月尾總結、月結單對數、行車記錄）、簡化版面、自動備份 */
/* ===== 第 1 部分：人名、應收（原 who.js）===== */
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
  var list = sortRecs(S.records.filter(function (r) { return [r.note, r.mer, r.who, zh(r.cat || ''), r.sub, r.acct, r.to, r.kind, String(r.amt), r.date].join(' ').toLowerCase().indexOf(q) >= 0; }));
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
    extra += '<section class="card" data-opt="' + (f.oweOn ? 'on' : 'off') + '"><button type="button" class="chk ' + (f.oweOn ? 'on' : '') + '" role="checkbox" aria-checked="' + !!f.oweOn + '" data-a="oweOn"><i>' + (f.oweOn ? '✓' : '') + '</i>幫人畀／公司代付：要收返錢</button>';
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

/* ===== 第 2 部分：第二期（原 p2.js）===== */
/* 第二期（v21）：存款同債務、每月固定同預留（出糧日清單）、月尾總結、月結單對數、行車記錄
   喺 app.js、who.js 之後載入。資料：S.deps、S.debts、S.fixed、S.fixedDone、S.funds、S.payday、S.payChk、S.ticks */
'use strict';
['deps', 'debts', 'fixed', 'funds'].forEach(function (k) { if (!Array.isArray(S[k])) S[k] = []; });
['fixedDone', 'payChk', 'ticks'].forEach(function (k) { if (!S[k] || typeof S[k] !== 'object') S[k] = {}; });
var CURS2 = ['HKD', 'USD', 'CNY', 'JPY', 'EUR', 'GBP', 'AUD'];
function p2id() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
function fxOf(cur, rate) { if (!cur || cur === 'HKD') return 1; if (+rate > 0) return +rate; if (cur === 'USD') return +S.usdRate || 7.8; return +(S.fxRate || {})[cur] || 0; }
function curFmt(cur, n) { return (cur && cur !== 'HKD' ? cur + ' ' : '$') + r2(n).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
function monthsBetween(a, b) { return (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7)); }
function firstBank() { var b = S.accounts.filter(function (a) { return a.type === 'bank'; })[0]; return b ? b.name : ''; }
function acctChips(key, cur, types) {
  return '<div class="chips">' + S.accounts.filter(function (a) { return !types || types.indexOf(a.type) >= 0; }).map(function (a) {
    return '<button type="button" class="chip ' + (a.name === cur ? 'on' : '') + '" data-a="p2set" data-x="' + key + '=' + esc(a.name) + '">' + esc(a.name) + '</button>'; }).join('') + '</div>';
}
function expOptions(cur) {
  var h = '<option value="">揀分類</option>';
  EXP.forEach(function (g) { g.cats.forEach(function (c) { c[2].forEach(function (s) { var v = c[0] + '|' + s[0]; h += '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(zh(c[0]) + ' › ' + s[0]) + '</option>'; }); }); });
  return h;
}
// ---------- 通用表格 ----------
var P2F = {
  dep: { title: '定期存款', coll: 'deps', fields: [['name', '名稱', 'text', '例如：Mox 港元定期'], ['owner', '屬於', 'owner'], ['cur', '貨幣', 'cur'], ['principal', '本金（定期貨幣）', 'number'], ['rate', '年利率 %', 'number'], ['start', '開始日', 'date'], ['end', '到期日', 'date'], ['fx', '匯率（1 外幣 = ? 港幣，港幣定期唔使填）', 'number'], ['acct', '放喺邊個帳戶（到期利息、攞返錢用）', 'acct'], ['note', '備註', 'text']] },
  debt: { title: '貸款／分期', coll: 'debts', fields: [['name', '名稱', 'text', '例如：渣打 90k 貸款'], ['monthly', '每月供款', 'number'], ['rate', '實際年利率 %（唔知留空）', 'number'], ['left', '尚欠本金（唔知留空）', 'number'], ['leftAt', '尚欠本金係幾時嘅數', 'date'], ['end', '最後一期（月份）', 'month'], ['payAcct', '由邊個帳戶扣', 'acct'], ['note', '備註', 'text']] },
  fixed: { title: '每月固定支出', coll: 'fixed', fields: [['name', '名稱', 'text', '例如：管理費'], ['amt', '每月金額', 'number'], ['day', '每月幾號扣', 'number'], ['acct', '由邊個帳戶扣', 'acct'], ['cs', '分類', 'cat'], ['until', '幾時停（月份，留空 = 一直扣）', 'month']] },
  fund: { title: '預留', coll: 'funds', fields: [['name', '名稱', 'text', '例如：整牙第 2 期'], ['target', '目標金額', 'number'], ['due', '幾時要用（月份）', 'month'], ['acct', '錢放喺邊個獨立帳戶', 'env'], ['deduct', '每月要留嘅錢喺「仲可以使」扣走？', 'yesno'], ['lump', '一筆過存（例如用花紅，到嗰個月先存）？', 'yesno2'], ['note', '備註', 'text']] }
};
function p2Form() {
  var s = U.sheet, sch = P2F[s.ek], o = s.o, h = '';
  sch.fields.forEach(function (f) {
    var k = f[0], v = o[k] == null ? '' : o[k];
    if (f[2] === 'owner') h += '<span class="t2">' + f[1] + '</span><div class="chips">' + ['自己', '媽媽'].map(function (n) { return '<button type="button" class="chip ' + (v === n ? 'on' : '') + '" data-a="p2set" data-x="owner=' + n + '">' + n + '</button>'; }).join('') + '</div>';
    else if (f[2] === 'cur') h += '<span class="t2">' + f[1] + '</span><div class="chips">' + CURS2.map(function (c) { return '<button type="button" class="chip ' + ((v || 'HKD') === c ? 'on' : '') + '" data-a="p2set" data-x="cur=' + c + '">' + c + '</button>'; }).join('') + '</div>';
    else if (f[2] === 'acct') h += '<span class="t2">' + f[1] + '</span>' + acctChips(k, v);
    else if (f[2] === 'env') h += '<span class="t2">' + f[1] + '</span>' + acctChips(k, v, ['env']);
    else if (f[2] === 'yesno') h += '<span class="t2">' + f[1] + '</span><div class="chips">' + [['true', '扣'], ['false', '唔扣']].map(function (x) { return '<button type="button" class="chip ' + (String(v === '' ? 'true' : v) === x[0] ? 'on' : '') + '" data-a="p2set" data-x="' + k + '=' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    else if (f[2] === 'yesno2') h += '<span class="t2">' + f[1] + '</span><div class="chips">' + [['false', '每月儲'], ['true', '一筆過']].map(function (x) { return '<button type="button" class="chip ' + (String(v === '' ? 'false' : v) === x[0] ? 'on' : '') + '" data-a="p2set" data-x="' + k + '=' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    else if (f[2] === 'cat') h += '<label class="t2">' + f[1] + '<select class="in" data-f="sheet.o.cs">' + expOptions(v) + '</select></label>';
    else h += '<label class="t2">' + f[1] + '<input class="in" type="' + f[2] + '"' + (f[2] === 'number' ? ' inputmode="decimal"' : '') + ' value="' + esc(v) + '" data-f="sheet.o.' + k + '"' + (f[3] ? ' placeholder="' + esc(f[3]) + '"' : '') + '></label>';
  });
  if (s.ek === 'dep' && +o.principal > 0 && +o.rate > 0 && o.start && o.end) { var it = depInterest(o); h += '<p class="t2">預計利息：<b>' + curFmt(o.cur, it) + '</b>' + (o.cur && o.cur !== 'HKD' ? '（約 ' + fmt(it * fxOf(o.cur, o.fx)) + '）' : '') + '</p>'; }
  h += '<button type="button" class="btn big" data-a="p2Save">儲存</button>';
  if (o.id) h += '<button type="button" class="btn ghost big" data-a="p2Del">刪除</button>';
  return h;
}
SHEETS.p2form = function () { return [(U.sheet.o.id ? '改' : '加') + P2F[U.sheet.ek].title, p2Form()]; };
A.p2set = function (x) { var i = x.indexOf('='); U.sheet.o[x.slice(0, i)] = x.slice(i + 1); render(); };
A.p2New = function (ek) {
  var o = { id: '' };
  if (ek === 'dep') Object.assign(o, { owner: '自己', cur: 'HKD', start: today() });
  if (ek === 'fixed') Object.assign(o, { acct: firstBank(), day: '1' });
  if (ek === 'debt') Object.assign(o, { leftAt: today() });
  openSheet('p2form', { ek: ek, o: o, back: U.sheet ? U.sheet.kind : '' });
};
A.p2Edit = function (x) {
  var p = x.split(':'), ek = p[0], it = S[P2F[ek].coll].filter(function (y) { return y.id === p[1]; })[0]; if (!it) return;
  var o = {}; Object.keys(it).forEach(function (k) { o[k] = it[k] == null ? '' : (typeof it[k] === 'number' ? String(it[k]) : it[k]); });
  if (ek === 'fixed') o.cs = it.cat ? it.cat + '|' + it.sub : '';
  openSheet('p2form', { ek: ek, o: o, back: U.sheet ? U.sheet.kind : '' });
};
A.p2Save = function () {
  var s = U.sheet, ek = s.ek, o = Object.assign({}, s.o), coll = S[P2F[ek].coll];
  if (!String(o.name || '').trim()) return toast('請填名稱');
  o.name = String(o.name).trim();
  ['principal', 'rate', 'fx', 'monthly', 'left', 'amt', 'target'].forEach(function (k) { if (k in o) o[k] = String(o[k]).trim() === '' ? null : r2(evalAmt(o[k])); });
  if (ek === 'dep' && !(o.principal > 0)) return toast('請填本金');
  if (ek === 'fixed') { if (!(o.amt > 0)) return toast('請填金額'); var cs = String(o.cs || '').split('|'); if (!cs[1]) return toast('請揀分類'); o.cat = cs[0]; o.sub = cs[1]; delete o.cs; o.day = Math.min(31, Math.max(1, +o.day || 1)); if (!o.acct) return toast('請揀帳戶'); }
  if (ek === 'fund') { if (!(o.target > 0)) return toast('請填目標金額'); o.deduct = String(o.deduct) !== 'false'; o.lump = String(o.lump) === 'true'; }
  if (!o.id) { o.id = p2id(); if (ek === 'dep') o.status = 'open'; coll.push(o); }
  else { var i = coll.map(function (y) { return y.id; }).indexOf(o.id); var old = coll[i]; coll[i] = Object.assign({}, old, o); }
  save(); var back = s.back; U.sheet = null; if (back && SHEETS[back]) openSheet(back, {}); else render(); toast('已儲存');
};
A.p2Del = function () { var s = U.sheet; if (!confirm('刪除「' + s.o.name + '」？（已記嘅記錄唔會刪）')) return; S[P2F[s.ek].coll] = S[P2F[s.ek].coll].filter(function (y) { return y.id !== s.o.id; }); save(); var back = s.back; U.sheet = null; if (back && SHEETS[back]) openSheet(back, {}); else render(); };

// ---------- 1. 存款同債務 ----------
function depDays(d) { return d.start && d.end ? Math.max(0, Math.round((new Date(d.end + 'T00:00:00') - new Date(d.start + 'T00:00:00')) / 86400000)) : 0; }
function depInterest(d) { return r2((+d.principal || 0) * (+d.rate || 0) / 100 * depDays(d) / 365); }
function debtTermsLeft(d) { if (!d.end) return null; return Math.max(0, monthsBetween(mkOf(today()), d.end) + (+today().slice(8) < 28 ? 1 : 0)); }
SHEETS.p2dd = function () {
  var h = '', open = S.deps.filter(function (d) { return d.status !== 'done'; }).sort(function (a, b) { return (a.end || '9') < (b.end || '9') ? -1 : 1; });
  var selfT = 0, famT = 0;
  open.forEach(function (d) { var v = (+d.principal || 0) * fxOf(d.cur, d.fx); if (d.owner === '自己') selfT += v; else famT += v; });
  h += '<section class="card"><div class="hd"><h3>定期存款</h3><button type="button" class="btn soft pillb" data-a="p2New" data-x="dep">＋ 加定期</button></div>';
  h += '<div class="kv"><span>自己</span><b>' + fmt(selfT) + '</b></div>' + (famT ? '<div class="kv"><span>屋企人（唔係你嘅錢）</span><b>' + fmt(famT) + '</b></div>' : '');
  h += open.length ? open.map(function (d) {
    var n = d.end ? daysTo(d.end) : null, it = depInterest(d);
    return '<div class="arow"><button type="button" class="grow plain" data-a="p2Edit" data-x="dep:' + d.id + '"><span class="t1s">' + esc(d.name) + (d.owner !== '自己' ? ' <i class="est">' + esc(d.owner) + '</i>' : '') + '</span><span class="t3">' +
      curFmt(d.cur, d.principal) + (d.rate ? ' · ' + d.rate + '%' : ' · <b class="warn">未填利率</b>') + (d.end ? ' · ' + d.end + (n >= 0 ? '（仲有 ' + n + ' 日）' : '（已到期）') : ' · <b class="warn">未填到期日</b>') + (it ? ' · 預計利息 ' + curFmt(d.cur, it) : '') + '</span></button>' +
      '<button type="button" class="btn ' + (n != null && n <= 3 ? '' : 'ghost ') + 'pillb" data-a="p2Mat" data-x="' + d.id + '">到期</button></div>';
  }).join('') : '<p class="t3">未有定期。</p>';
  var done = S.deps.filter(function (d) { return d.status === 'done'; }), gotSelf = 0, gotFam = 0;
  done.forEach(function (d) { var v = (+d.interest || 0) * fxOf(d.cur, d.fx); if (d.owner === '自己') gotSelf += v; else gotFam += v; });
  if (done.length) h += '<p class="t3">已完 ' + done.length + ' 張 · 自己累計利息 ' + fmt(gotSelf) + (gotFam ? ' · 屋企人 ' + fmt(gotFam) : '') + '</p>';
  h += '</section>';
  // 債務
  var cards = S.accounts.filter(function (a) { return a.type === 'card' && a.openDate; }), cardT = 0;
  cards.forEach(function (a) { cardT += Math.max(0, -bal(a.name)); });
  var loans = S.debts.slice().sort(function (a, b) { return (+b.rate || 0) - (+a.rate || 0); }), loanT = 0, monT = 0, unknown = 0;
  loans.forEach(function (d) { if (d.left != null) loanT += +d.left; else unknown++; monT += +d.monthly || 0; });
  h += '<section class="card"><div class="hd"><h3>債務</h3><button type="button" class="btn soft pillb" data-a="p2New" data-x="debt">＋ 加貸款</button></div>' +
    '<div class="kv"><span>信用卡（App 計）</span><b class="neg">' + fmt(cardT) + '</b></div>' +
    '<div class="kv"><span>貸款／分期尚欠本金' + (unknown ? '（' + unknown + ' 項未知）' : '') + '</span><b class="neg">' + fmt(loanT) + '</b></div>' +
    '<div class="kv"><span><b>合共</b></span><b class="neg">' + fmt(cardT + loanT) + '</b></div>' +
    '<div class="kv"><span>貸款每月供款</span><b>' + fmt(monT) + '</b></div><p class="t3">由利率最高排起，有錢應該先還最高息嗰項。</p>';
  h += loans.map(function (d) { var tl = debtTermsLeft(d);
    return '<button type="button" class="rrow tap" data-a="p2Edit" data-x="debt:' + d.id + '"><span class="grow"><span class="t1s">' + esc(d.name) + '</span><span class="t3">每月 ' + fmt(+d.monthly || 0) + (d.rate ? ' · ' + d.rate + '%' : ' · 利率未知') + (tl != null ? ' · 仲有 ' + tl + ' 期（' + d.end + '）' : '') + (d.payAcct ? ' · ' + esc(d.payAcct) : '') + '</span></span><span class="rr"><span class="amt neg">' + (d.left != null ? fmt(d.left) : '—') + '</span>' + (d.leftAt ? '<span class="tagp">' + md(d.leftAt) + ' 嘅數</span>' : '') + '</span></button>';
  }).join('') + '</section>';
  return ['存款同債務', h];
};
A.p2Mat = function (id) { var d = S.deps.filter(function (y) { return y.id === id; })[0]; if (!d) return; openSheet('p2mat', { id: id, got: String(r2((+d.principal || 0) + depInterest(d))), act: 'renew', to: firstBank(), end2: '', rate2: d.rate == null ? '' : String(d.rate), fx: d.fx == null ? '' : String(d.fx) }); };
SHEETS.p2mat = function () {
  var s = U.sheet, d = S.deps.filter(function (y) { return y.id === s.id; })[0]; if (!d) return ['到期', ''];
  var got = evalAmt(s.got), it = r2(got - (+d.principal || 0)), fam = d.owner !== '自己';
  var h = '<p class="t2">本金 ' + curFmt(d.cur, d.principal) + ' · 預計利息 ' + curFmt(d.cur, depInterest(d)) + '</p>' +
    '<label class="t2">實際收到（本金＋利息，' + (d.cur || 'HKD') + '）<input class="in" type="number" inputmode="decimal" value="' + esc(s.got) + '" data-f="sheet.got" data-rc="1"></label>' +
    '<p class="t1">利息：' + curFmt(d.cur, it) + (d.cur && d.cur !== 'HKD' ? '（約 ' + fmt(it * fxOf(d.cur, s.fx)) + '）' : '') + '</p>' +
    (d.cur && d.cur !== 'HKD' ? '<label class="t2">匯率（1 ' + d.cur + ' = ? 港幣）<input class="in" type="number" inputmode="decimal" value="' + esc(s.fx) + '" data-f="sheet.fx" placeholder="' + fxOf(d.cur) + '"></label>' : '') +
    '<div class="segp">' + [['renew', '續期'], ['out', '攞返錢']].map(function (k) { return '<button type="button" class="' + (s.act === k[0] ? 'on' : '') + '" data-a="p2matAct" data-x="' + k[0] + '">' + k[1] + '</button>'; }).join('') + '</div>';
  if (s.act === 'renew') h += '<div class="two"><label class="t2">新到期日<input class="in" type="date" value="' + esc(s.end2) + '" data-f="sheet.end2"></label><label class="t2">新年利率 %<input class="in" type="number" inputmode="decimal" value="' + esc(s.rate2) + '" data-f="sheet.rate2"></label></div><p class="t3">本金連利息直接續落新一張。</p>';
  else h += '<span class="t2">轉去邊個帳戶</span>' + acctChips('to', s.to, ['bank', 'wallet', 'cash']);
  h += '<p class="t3">' + (fam ? '屋企人嘅定期：利息唔計你嘅收入。' : '利息會記做你嘅「利息」收入。') + (d.acct ? '' : ' 呢張定期未揀帳戶，唔會記入任何帳戶。') + '</p>';
  return ['到期：' + d.name, h + '<button type="button" class="btn big" data-a="p2matSave">確認</button>'];
};
A.p2matAct = function (x) { U.sheet.act = x; render(); };
A.p2matSave = function () {
  var s = U.sheet, d = S.deps.filter(function (y) { return y.id === s.id; })[0]; if (!d) return;
  var got = evalAmt(s.got); if (!(got > 0)) return toast('請填實際收到幾多');
  var fx = fxOf(d.cur, s.fx); if (!(fx > 0)) return toast('請填匯率');
  var it = r2(got - (+d.principal || 0)), itH = r2(it * fx), when = d.end && d.end <= today() ? d.end : today(), fam = d.owner !== '自己';
  if (d.acct && Math.abs(itH) >= 0.01) {
    if (!fam) S.records.push({ id: nid(), date: when, type: 'inc', amt: itH, acct: d.acct, cat: '利息', note: d.name + ' 定期利息' + (d.cur && d.cur !== 'HKD' ? '（' + curFmt(d.cur, it) + '）' : ''), src: 'dep' });
    else S.records.push({ id: nid(), date: when, type: 'adj', amt: itH, acct: d.acct, note: d.owner + '定期利息（唔計收支）', src: 'dep' });
  }
  d.status = 'done'; d.got = got; d.interest = it; if (s.fx) d.fx = +s.fx;
  if (s.act === 'renew') { S.deps.push({ id: p2id(), name: d.name, owner: d.owner, cur: d.cur, principal: got, rate: s.rate2 === '' ? null : r2(evalAmt(s.rate2)), start: when, end: s.end2 || '', fx: d.fx, acct: d.acct, note: d.note || '', status: 'open' }); }
  else if (d.acct && s.to) { var rec = { id: nid(), date: when, type: 'trf', amt: r2(got * fx), acct: d.acct, to: s.to, kind: fam ? '家人定期存款' : '戶口之間', note: d.name + ' 到期', src: 'dep' }; if (fam) rec.who = d.owner; S.records.push(rec); }
  save(); U.sheet = null; openSheet('p2dd', {}); toast(s.act === 'renew' ? '已續期，記得填新到期日' : '已記到期');
};
// 調整記錄（例如屋企人定期利息）顯示備註
var _recRowP2 = recRow;
recRow = function (r, sd) { var h = _recRowP2(r, sd); if (r.type === 'adj' && r.note && r.note !== '市值調整') h = h.replace('<span class="t1">市值調整</span>', '<span class="t1">' + esc(r.note) + '</span>'); return h; };

// ---------- 2. 每月固定同預留 ----------
function fixedStatus(f, mk) {
  var key = mk + '|' + f.id; if (S.fixedDone[key]) return 'done';
  if (f.until && mk > f.until) return 'off';
  var due = dayOf(mk, f.day);
  // 已經有差唔多嘅記錄（例如由月結單或者捷徑入咗）就當入咗
  var hit = S.records.filter(function (r) { return r.type === 'exp' && r.acct === f.acct && Math.abs(r.amt - f.amt) < 0.01 && Math.abs(daysTo(r.date) - daysTo(due)) <= 4; })[0];
  if (hit) { S.fixedDone[key] = hit.id; return 'done'; }
  return due <= today() ? 'due' : 'later';
}
function fixedDueList(mk) { return S.fixed.filter(function (f) { return fixedStatus(f, mk) === 'due'; }); }
function fixedPost(f, mk) { var r = { id: nid(), date: dayOf(mk, f.day), type: 'exp', amt: +f.amt, acct: f.acct, cat: f.cat, sub: f.sub, note: f.name + '（每月固定）', src: 'fixed' }; S.records.push(r); S.fixedDone[mk + '|' + f.id] = r.id; }
function bdNext(b, from) { var y = +from.slice(0, 4), d = y + '-' + b.date; if (d < from) d = (y + 1) + '-' + b.date; return d; }
function fundTx(fd, before, after) { var s = 0; S.records.forEach(function (r) { if (r.fund !== fd.id || r.type !== 'trf') return; if (before && r.date >= before) return; if (after && r.date < after) return; if (r.to === fd.acct) s += r.amt; else if (r.acct === fd.acct) s -= r.amt; }); return r2(s); }
function fundSaved(fd) { return fundTx(fd); }
function fundNeed(fd, mk) {
  var start = mk + '-01', saved = fundTx(fd, start);
  if (fd.id === 'bday') { var cum = 0, need = 0; (S.bdays || []).map(function (b) { return [bdNext(b, start), +b.amt || 0]; }).sort(function (x, y) { return x[0] < y[0] ? -1 : 1; }).forEach(function (x) { cum += x[1]; need = Math.max(need, (cum - saved) / Math.max(1, monthsBetween(mk, mkOf(x[0])))); }); return r2(Math.max(0, need)); }
  var left = Math.max(0, (+fd.target || 0) - saved); if (!left) return 0;
  if (fd.lump) return fd.due && mk >= fd.due ? r2(left) : 0; // 一筆過（例如花紅）：到嗰個月先要存
  var m = fd.due ? monthsBetween(mk, fd.due) : 12; return r2(left / Math.max(1, m));
}
function fundMonthly(fd) { return fundNeed(fd, mkOf(today())); }
function fundPaidIn(fd, mk) { var s = 0; S.records.forEach(function (r) { if (r.fund === fd.id && r.type === 'trf' && r.to === fd.acct && mkOf(r.date) === mk) s += r.amt; }); return r2(s); }
function paydayOf(mk) { return dayOf(mk, +S.payday || 26); }
function payList(mk) {
  var items = [], pd = paydayOf(mk);
  var nx = paydayOf(addM(mk, 1));
  S.accounts.forEach(function (a) { if (a.type !== 'card' || !a.due || !a.stmt) return; var d = dayOf(mkOf(pd), a.due); if (d < pd) d = dayOf(addM(mkOf(pd), 1), a.due); if (d < nx) items.push(['card:' + a.name, '還 ' + a.name + '（' + md(d) + ' 到期，睇月結單金額）']); });
  S.funds.forEach(function (fd) { var m = fundMonthly(fd); if (m > 0) items.push(['fund:' + fd.id, '預留 ' + fd.name + ' ' + fmt(m) + (fd.acct ? ' → ' + fd.acct : '')]); });
  if (+S.saveGoal > 0) items.push(['save', '轉 ' + fmt(S.saveGoal) + ' 去儲蓄']);
  return items;
}
SHEETS.p2fx = function () {
  var mk = mkOf(today()), h = '', tot = 0;
  h += '<section class="card"><div class="hd"><h3>' + (+mk.slice(5)) + ' 月固定支出</h3><button type="button" class="btn soft pillb" data-a="p2New" data-x="fixed">＋ 加</button></div>';
  var due = 0;
  S.fixed.slice().sort(function (a, b) { return a.day - b.day; }).forEach(function (f) {
    var st = fixedStatus(f, mk); if (st === 'off') return; tot += +f.amt; if (st === 'due') due++;
    h += '<div class="arow"><button type="button" class="grow plain" data-a="p2Edit" data-x="fixed:' + f.id + '"><span class="t1s">' + esc(f.name) + '</span><span class="t3">每月 ' + f.day + ' 號 · ' + esc(f.acct) + ' · ' + esc(zh(f.cat)) + ' › ' + esc(f.sub) + (f.until ? ' · 到 ' + f.until : '') + '</span></button><b>' + fmt(f.amt) + '</b>' +
      (st === 'done' ? '<span class="tagp pos">已入</span>' : st === 'due' ? '<button type="button" class="btn pillb" data-a="p2fxPost" data-x="' + f.id + '">入數</button>' : '<span class="tagp">' + f.day + ' 號</span>') + '</div>';
  });
  h += '<div class="kv"><span><b>每月合共</b></span><b>' + fmt(tot) + '</b></div>' + (due > 1 ? '<button type="button" class="btn big" data-a="p2fxAll">全部已到期嘅一次過入數（' + due + ' 筆）</button>' : '') + '<p class="t3">已經由月結單或者捷徑入咗（同一帳戶、同一金額、相差 4 日內）會自動當「已入」，唔會重複。</p></section>';
  // 預留
  h += '<section class="card"><div class="hd"><h3>預留</h3><button type="button" class="btn soft pillb" data-a="p2New" data-x="fund">＋ 加</button></div>';
  var mt = 0;
  h += S.funds.length ? S.funds.map(function (fd) { var sv = fundSaved(fd), m = fundMonthly(fd), p = fd.target ? Math.min(100, Math.round(sv / fd.target * 100)) : 0; mt += m;
    return '<div class="pool"><div class="kv"><button type="button" class="plain t1s" data-a="p2Edit" data-x="fund:' + fd.id + '">' + esc(fd.name) + (fd.due ? ' · ' + fd.due : '') + '</button><b>' + fmt(sv) + ' / ' + fmt(fd.target) + '</b></div><span class="bar"><i style="width:' + p + '%;background:#C98A7C"></i></span>' +
      '<div class="kv"><span class="t3">' + (m ? '每月要留 ' + fmt(m) : sv >= fd.target ? '已儲夠 ✓' : '') + (fd.acct ? ' · 放喺 ' + esc(fd.acct) : ' · <b class="warn">未揀獨立帳戶</b>') + '</span><span class="btns"><button type="button" class="btn soft pillb" data-a="p2Move" data-x="in:' + fd.id + '">放錢</button><button type="button" class="btn ghost pillb" data-a="p2Move" data-x="out:' + fd.id + '">用咗</button></span></div></div>'; }).join('') : '<p class="t3">未有預留。例如牌費、保險、整牙、生日禮物。</p>';
  if (mt) h += '<div class="kv"><span><b>每月合共要留</b></span><b>' + fmt(mt) + '</b></div>';
  h += '</section>';
  // 出糧日清單
  var pl = payList(mk), chk = S.payChk[mk] || {};
  h += '<section class="card"><div class="hd"><h3>出糧日清單（' + md(paydayOf(mk)) + '）</h3><button type="button" class="btn soft pillb" data-a="p2Payset">設定</button></div>' +
    (pl.length ? pl.map(function (it) { var on = !!chk[it[0]]; return '<button type="button" class="chk ' + (on ? 'on' : '') + '" role="checkbox" aria-checked="' + on + '" data-a="p2Pay" data-x="' + esc(it[0]) + '"><i>' + (on ? '✓' : '') + '</i>' + esc(it[1]) + '</button>'; }).join('') : '<p class="t3">冇嘢要做</p>') + '</section>';
  return ['每月固定同預留', h];
};
A.p2fxPost = function (id) { var f = S.fixed.filter(function (y) { return y.id === id; })[0]; if (!f) return; fixedPost(f, mkOf(today())); save(); render(); toast('已入 ' + f.name); };
A.p2fxAll = function () { var mk = mkOf(today()), l = fixedDueList(mk); l.forEach(function (f) { fixedPost(f, mk); }); save(); render(); toast('已入 ' + l.length + ' 筆'); };
A.p2Pay = function (k) { var mk = mkOf(today()); S.payChk[mk] = S.payChk[mk] || {}; S.payChk[mk][k] = !S.payChk[mk][k]; save(); render(); };
A.p2Payset = function () { openSheet('p2pay', { day: String(S.payday || 26), goal: String(S.saveGoal || '') }); };
SHEETS.p2pay = function () { return ['出糧日設定', '<label class="t2">每月幾號出糧<input class="in" type="number" inputmode="numeric" value="' + esc(U.sheet.day) + '" data-f="sheet.day"></label><label class="t2">每月想轉去儲蓄（可留空）<input class="in" type="number" inputmode="decimal" value="' + esc(U.sheet.goal) + '" data-f="sheet.goal"></label><button type="button" class="btn big" data-a="p2PaySave">儲存</button>']; };
A.p2PaySave = function () { S.payday = Math.min(31, Math.max(1, +U.sheet.day || 26)); S.saveGoal = r2(evalAmt(U.sheet.goal)); save(); U.sheet = null; openSheet('p2fx', {}); };
A.p2Move = function (x) { var p = x.split(':'), fd = S.funds.filter(function (y) { return y.id === p[1]; })[0]; if (!fd) return; if (!fd.acct) return toast('先撳個名揀獨立帳戶'); openSheet('p2move', { dir: p[0], id: fd.id, amt: p[0] === 'in' ? String(fundMonthly(fd) || '') : '', other: firstBank() }); };
SHEETS.p2move = function () {
  var s = U.sheet, fd = S.funds.filter(function (y) { return y.id === s.id; })[0];
  return [(s.dir === 'in' ? '存入 ' : '撤回 ') + fd.name, '<label class="t2">金額<input class="in" type="number" inputmode="decimal" value="' + esc(s.amt) + '" data-f="sheet.amt"></label><span class="t2">' + (s.dir === 'in' ? '由邊個帳戶轉出' : '轉返去邊個帳戶') + '</span>' + acctChips('other', s.other, ['bank', 'wallet', 'cash', 'card']) +
    '<p class="t3">記做轉賬（唔計支出）。' + (s.dir === 'out' ? '真正嘅支出照平時記。' : '') + '</p><button type="button" class="btn big" data-a="p2MoveSave">記低</button>'];
};
A.p2MoveSave = function () {
  var s = U.sheet, fd = S.funds.filter(function (y) { return y.id === s.id; })[0], a = evalAmt(s.amt); if (!(a > 0)) return toast('請填金額'); if (!s.other) return toast('請揀帳戶');
  S.records.push({ id: nid(), date: today(), type: 'trf', amt: a, acct: s.dir === 'in' ? s.other : fd.acct, to: s.dir === 'in' ? fd.acct : s.other, kind: '存入獨立帳戶', note: (s.dir === 'in' ? '預留：' : '撤回預留：') + fd.name, fund: fd.id, src: 'fund' });
  save(); U.sheet = null; openSheet('p2fx', {}); toast('已記');
};
// SHEETS 用 data-a="p2set" 改 U.sheet.o；p2move/p2mat 用 U.sheet 本身
var _p2set = A.p2set; A.p2set = function (x) { if (U.sheet && !U.sheet.o) { var i = x.indexOf('='); U.sheet[x.slice(0, i)] = x.slice(i + 1); return render(); } _p2set(x); };

// ---------- 3. 月尾總結 ----------
SHEETS.p2sum = function () {
  var mk = U.sheet.mk || mkOf(today()), M = monthSum(mk), recs = M.recs, lash = 0, lashExp = 0, own = 0;
  recs.forEach(function (r) { if (r.type === 'inc' && r.cat === '美睫收入') lash += r.amt; if (r.type === 'exp' && r.cat === '美睫生意 Lash') lashExp += r.amt; if (r.type === 'exp') own += r.amt - (typeof oweSum === 'function' ? oweSum(r) : 0); });
  var over = FLEXCAT.concat(['住屋 Home', '醫療保險 Health', '日用品 Daily']).filter(function (c, i, a) { return a.indexOf(c) === i; }).map(function (c) { var b = effBud(mk, c), a = actual(mk, c, recs); return [c, b, a]; }).filter(function (x) { return x[1] > 0 && x[2] > x[1]; });
  var poolLeft = M.poolBase + M.carry - M.poolUsed, nm = addM(mk, 1);
  var mat = S.deps.filter(function (d) { return d.status !== 'done' && d.end && mkOf(d.end) === nm; });
  var h = '<div class="mnav out"><button type="button" class="nav" data-a="p2sumM" data-x="-1" aria-label="上個月">‹</button><b>' + mlabel(mk) + '</b><button type="button" class="nav" data-a="p2sumM" data-x="1" aria-label="下個月">›</button></div>';
  h += '<section class="card"><div class="kv"><span>收入（唔計抵銷）</span><b class="pos">' + fmt(M.income) + '</b></div><div class="kv"><span>支出（自己份）</span><b>' + fmt(own) + '</b></div><div class="kv"><span><b>淨</b></span><b class="' + (M.income - own < 0 ? 'neg' : 'pos') + '">' + fmt(M.income - own) + '</b></div>' +
    '<div class="kv"><span>可控制開支預算剩</span><b class="' + (M.cLeft < 0 ? 'neg' : 'pos') + '">' + fmt(M.cLeft) + '</b></div><div class="kv"><span>自己使剩</span><b class="' + (poolLeft < 0 ? 'neg' : 'pos') + '">' + fmt(poolLeft) + '</b></div></section>';
  h += '<section class="card ' + (over.length ? 'warnc' : 'okc') + '"><h3>' + (over.length ? '超支 ' + over.length + ' 項' : '冇超支 ✓') + '</h3>' + over.map(function (x) { return '<div class="kv"><span>' + esc(zh(x[0])) + '</span><b>超 ' + fmt(x[2] - x[1]) + '</b></div>'; }).join('') + '</section>';
  h += '<section class="card"><h3>美睫</h3><div class="kv"><span>收入</span><b class="pos">' + fmt(lash) + '</b></div><div class="kv"><span>材料等支出</span><b>' + fmt(lashExp) + '</b></div></section>';
  var ow = typeof oweTotal === 'function' ? oweTotal() : 0;
  if (ow || mat.length) h += '<section class="card">' + (ow ? '<div class="kv"><span>未收返</span><b class="neg">' + fmt(ow) + '</b></div>' : '') + mat.map(function (d) { return '<div class="kv"><span>下個月到期：' + esc(d.name) + '</span><b>' + d.end + '</b></div>'; }).join('') + '</section>';
  var can = Math.max(0, r2(M.cLeft));
  h += '<section class="card"><h3>可以轉去儲蓄</h3><p class="t2">' + (can ? '可控制開支用剩 ' + fmt(can) + '。轉去獨立帳戶就唔會唔覺意用咗。' : '今個月冇剩。') + '</p>' + (can ? '<button type="button" class="btn big" data-a="p2SaveNow" data-x="' + can + '">轉 ' + fmt(can) + ' 去儲蓄</button>' : '') + '</section>';
  return ['月尾總結', h];
};
A.p2sumM = function (x) { U.sheet.mk = addM(U.sheet.mk || mkOf(today()), +x); render(); };
A.p2SaveNow = function (x) { var env = S.accounts.filter(function (a) { return a.type === 'env'; }), to = (acctBy('緊急儲備') || env[0] || {}).name || ''; U.sheet = null; openAdd(newForm({ type: 'trf', kind: '存入獨立帳戶', acct: firstBank(), atype: 'bank', to: to, ttype: 'env', amt: String(x), note: '月尾慳到轉儲蓄' })); };

// ---------- 4. 月結單對數 ----------
function cycle(a, back) { var end = lastStmt(a); if (back < 0) end = dayOf(addM(mkOf(end), 1), a.stmt); for (var i = 0; i < back; i++) end = dayOf(addM(mkOf(end), -1), a.stmt); var prev = dayOf(addM(mkOf(end), -1), a.stmt), d = new Date(prev + 'T00:00:00'); d.setDate(d.getDate() + 1); return [iso(d), end]; }
function stmtRecs(a, c) { return sortRecs(S.records.filter(function (r) { return r.date >= c[0] && r.date <= c[1] && (r.acct === a.name || r.to === a.name) && r.type !== 'adj'; })); }
function signed(r, name) { return r.type === 'exp' && r.acct === name ? r.amt : r.type === 'inc' && r.acct === name ? -r.amt : r.type === 'trf' ? (r.to === name ? -r.amt : r.amt) : 0; }
var MON3 = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function parseLines(text, c) {
  var y = +c[1].slice(0, 4), out = [];
  String(text || '').split(/\r?\n/).forEach(function (L) {
    var line = L.trim(); if (!line) return;
    var am = line.match(/(-?[\d,]+\.\d{2})\s*(CR)?(?!.*\d+\.\d{2})/i); if (!am) return;
    var amt = parseFloat(am[1].replace(/,/g, '')), cr = !!am[2] || amt < 0 || /payment|thank you|繳款|還款|rebate|回贈|refund|退款/i.test(line); amt = Math.abs(amt);
    var dt = '', m;
    if ((m = line.match(/(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))) dt = m[1] + '-' + p2(+m[2]) + '-' + p2(+m[3]);
    else if ((m = line.match(/\b(\d{1,2})\s*([A-Za-z]{3})[a-z]*\b/)) && MON3[m[2].toLowerCase()]) dt = y + '-' + p2(MON3[m[2].toLowerCase()]) + '-' + p2(+m[1]);
    else if ((m = line.match(/\b([A-Za-z]{3})[a-z]*\s+(\d{1,2})\b/)) && MON3[m[1].toLowerCase()]) dt = y + '-' + p2(MON3[m[1].toLowerCase()]) + '-' + p2(+m[2]);
    else if ((m = line.match(/\b(\d{1,2})\/(\d{1,2})\b/))) dt = y + '-' + p2(+m[2]) + '-' + p2(+m[1]);
    if (dt && dt > c[1]) dt = (y - 1) + dt.slice(4);
    out.push({ line: line.slice(0, 60), amt: amt, cr: cr, date: dt });
  });
  return out;
}
SHEETS.p2stmt = function () {
  var s = U.sheet, cards = S.accounts.filter(function (a) { return a.type === 'card' && a.stmt; });
  var h = '<div class="chips">' + cards.map(function (a) { return '<button type="button" class="chip ' + (a.name === s.card ? 'on' : '') + '" data-a="p2stCard" data-x="' + esc(a.name) + '">' + esc(a.name) + '</button>'; }).join('') + '</div>';
  var a = acctBy(s.card); if (!a) return ['月結單對數', h + '<p class="t2">揀一張卡。</p>'];
  var c = cycle(a, +s.back || 0), rs = stmtRecs(a, c), net = 0, tk = 0, matched = {};
  h += '<div class="segp">' + [['-1', '未出月結單'], ['0', '最新月結單'], ['1', '上一期']].map(function (k) { return '<button type="button" class="' + (String(s.back || 0) === k[0] ? 'on' : '') + '" data-a="p2stBack" data-x="' + k[0] + '">' + k[1] + '</button>'; }).join('') + '</div><p class="t3">' + c[0] + ' 至 ' + c[1] + '（' + a.stmt + ' 號截數）</p>';
  // 貼月結單：自動配對
  var lines = parseLines(s.text, c), miss = [];
  lines.forEach(function (L) {
    var hit = rs.filter(function (r) { var sg = signed(r, a.name); return !matched[r.id] && Math.abs(Math.abs(sg) - L.amt) < 0.01 && (sg < 0) === L.cr && (!L.date || Math.abs(daysTo(r.date) - daysTo(L.date)) <= 5); })[0];
    if (hit) matched[hit.id] = 1; else miss.push(L);
  });
  h += '<label class="t2">貼月結單交易（可以成段複製，每行一筆）<textarea class="in" rows="5" data-f="sheet.text" data-rc="1" placeholder="例如：NOV 12 ESSO BROADWAY 1,000.00">' + esc(s.text || '') + '</textarea></label>';
  if (lines.length) h += '<p class="t2">讀到 ' + lines.length + ' 行 · 對到 ' + Object.keys(matched).length + ' 筆' + (miss.length ? ' · <b class="warn">App 冇記：' + miss.length + ' 筆</b>' : ' ✓') + '</p>' +
    miss.map(function (L, i) { return '<div class="kv"><span>' + esc(L.line) + '</span><button type="button" class="btn soft pillb" data-a="p2stAdd" data-x="' + i + '">補記</button></div>'; }).join('');
  h += '<section class="card"><div class="hd"><h3>App 記錄 ' + rs.length + ' 筆</h3><span class="t3">撳 ○ 逐筆剔</span></div>';
  rs.forEach(function (r) { var sg = signed(r, a.name), on = !!S.ticks[r.id] || !!matched[r.id]; net += sg; if (on) tk++;
    h += '<div class="arow"><button type="button" class="chk ' + (on ? 'on' : '') + '" role="checkbox" aria-checked="' + on + '" data-a="p2Tick" data-x="' + r.id + '"><i>' + (on ? '✓' : '') + '</i></button><span class="grow"><span class="t1s">' + esc(String(r.note || r.sub || r.kind || '').slice(0, 30)) + '</span><span class="t3">' + md(r.date) + (matched[r.id] ? ' · 對到月結單' : '') + '</span></span><b class="' + (sg < 0 ? 'pos' : '') + '">' + (sg < 0 ? '−' : '') + fmt(Math.abs(sg)) + '</b></div>'; });
  h += '<div class="kv"><span>已剔 ' + tk + '/' + rs.length + '</span><span>App 計本期淨簽賬 <b>' + fmt(net) + '</b></span></div>';
  if (lines.length) { var sn = lines.reduce(function (t, L) { return t + (L.cr ? -L.amt : L.amt); }, 0); h += '<div class="kv"><span>月結單貼入淨額</span><b>' + fmt(sn) + '</b></div><div class="kv"><span>相差</span><b class="' + (Math.abs(sn - net) < 0.01 ? 'pos' : 'neg') + '">' + fmt(r2(sn - net)) + '</b></div>'; }
  h += '</section>';
  return ['月結單對數', h];
};
A.p2stCard = function (x) { U.sheet.card = x; render(); };
A.p2stBack = function (x) { U.sheet.back = x; render(); };
A.p2Tick = function (id) { if (S.ticks[id]) delete S.ticks[id]; else S.ticks[id] = 1; save(); render(); };
A.p2stAdd = function (i) {
  var s = U.sheet, a = acctBy(s.card), c = cycle(a, +s.back || 0), rs = stmtRecs(a, c), matched = {}, miss = [];
  parseLines(s.text, c).forEach(function (L) { var hit = rs.filter(function (r) { var sg = signed(r, a.name); return !matched[r.id] && Math.abs(Math.abs(sg) - L.amt) < 0.01 && (sg < 0) === L.cr && (!L.date || Math.abs(daysTo(r.date) - daysTo(L.date)) <= 5); })[0]; if (hit) matched[hit.id] = 1; else miss.push(L); });
  var L = miss[+i]; if (!L) return; var keep = { kind: 'p2stmt', card: s.card, back: s.back, text: s.text };
  U.sheet = null; openAdd(Object.assign(newForm({ type: L.cr ? 'inc' : 'exp', amt: String(L.amt), acct: a.name, atype: 'card', date: L.date || c[1], note: L.line }), { after: function () { openSheet('p2stmt', keep); } }));
};

// ---------- 5. 行車記錄 ----------
function isFuel(r) { return r.type === 'exp' && r.cat === '車 Car' && r.sub === '入油'; }
var _viewAddP2 = viewAdd;
viewAdd = function () {
  var h = _viewAddP2(), f = U.f; if (!f || !(f.type === 'exp' && f.cat === '車 Car' && f.sub === '入油')) return h;
  var last = S.records.filter(function (r) { return isFuel(r) && r.odo && r.id !== f.id; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0];
  var ex = '<section class="card"><span class="t3">行車記錄（可留空）' + (last ? ' · 上次 ' + md(last.date) + ' 里數 ' + last.odo + ' km' : '') + '</span><div class="two"><label class="t2">而家里數（km）<input class="in" type="number" inputmode="numeric" value="' + esc(f.odo || '') + '" data-f="f.odo"></label><label class="t2">入咗幾多公升<input class="in" type="number" inputmode="decimal" value="' + esc(f.litre || '') + '" data-f="f.litre"></label></div></section>';
  var at = h.indexOf('<section class="card"><label class="t2 dline">日期'); return at < 0 ? h + ex : h.slice(0, at) + ex + h.slice(at);
};
var _formFromRecP2 = formFromRec; formFromRec = function (r) { var f = _formFromRecP2(r); f.odo = r.odo ? String(r.odo) : ''; f.litre = r.litre ? String(r.litre) : ''; return f; };
var _saveFormP2 = saveForm;
saveForm = function () {
  var f = U.f; if (!f) return _saveFormP2();
  var id = f.id || S.nextId, odo = +evalAmt(f.odo), lit = +evalAmt(f.litre), fuel = f.type === 'exp' && f.cat === '車 Car' && f.sub === '入油';
  _saveFormP2(); var r = S.records.filter(function (x) { return x.id === id; })[0]; if (!r || U.f) return;
  if (fuel && odo > 0) r.odo = odo; else delete r.odo; if (fuel && lit > 0) r.litre = lit; else delete r.litre; save(); render();
};
SHEETS.p2car = function () {
  var fills = S.records.filter(isFuel).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id; });
  var h = '', withOdo = fills.filter(function (r) { return r.odo; }), segs = [];
  for (var i = 1; i < withOdo.length; i++) { var km = withOdo[i].odo - withOdo[i - 1].odo; if (km > 0) segs.push({ r: withOdo[i], km: km }); }
  var kmT = segs.reduce(function (t, x) { return t + x.km; }, 0), costT = segs.reduce(function (t, x) { return t + x.r.amt; }, 0), litS = segs.filter(function (x) { return x.r.litre; }), litT = litS.reduce(function (t, x) { return t + x.r.litre; }, 0), litKm = litS.reduce(function (t, x) { return t + x.km; }, 0);
  // 每月平均（最近 6 個完整月）
  var cm = mkOf(today()), mons = [], ft = 0, carT = 0; for (var k = 6; k >= 1; k--) mons.push(addM(cm, -k));
  S.records.forEach(function (r) { if (r.type !== 'exp' || r.cat !== '車 Car' || mons.indexOf(mkOf(r.date)) < 0) return; carT += r.amt; if (r.sub === '入油') ft += r.amt; });
  var kmMon = withOdo.length >= 2 ? (withOdo[withOdo.length - 1].odo - withOdo[0].odo) / Math.max(1, (new Date(withOdo[withOdo.length - 1].date) - new Date(withOdo[0].date)) / 86400000 / 30.44) : 0;
  h += '<section class="card"><h3>平均</h3>' +
    '<div class="kv"><span>每公里油錢</span><b>' + (kmT ? '$' + (costT / kmT).toFixed(2) : '—') + '</b></div>' +
    '<div class="kv"><span>每 100 公里用油</span><b>' + (litKm ? (litT / litKm * 100).toFixed(1) + ' 公升' : '—') + '</b></div>' +
    '<div class="kv"><span>每月入油（最近 6 個月平均）</span><b>' + fmt(ft / 6) + '</b></div>' +
    '<div class="kv"><span>每月養車（車分類全部，6 個月平均）</span><b>' + fmt(carT / 6) + '</b></div>' +
    '<div class="kv"><span>每月行幾多公里</span><b>' + (kmMon ? Math.round(kmMon) + ' km' : '—') + '</b></div>' +
    '<p class="t3">記「車 › 入油」嗰陣填埋里數（同公升），入第二次油之後就計到。每公里油錢 = 今次入油錢 ÷ 上次到今次行咗幾多公里。</p></section>';
  h += '<section class="card"><h3>入油記錄</h3>' + (fills.length ? fills.slice().reverse().slice(0, 30).map(function (r) {
    var sg = segs.filter(function (x) { return x.r.id === r.id; })[0];
    return '<button type="button" class="rrow tap" data-a="p2carEdit" data-x="' + r.id + '"><span class="grow"><span class="t1s">' + md(r.date) + ' · ' + esc(String(r.note || '').slice(0, 22)) + '</span><span class="t3">' + (r.odo ? r.odo + ' km' : '<b class="warn">未填里數</b>') + (r.litre ? ' · ' + r.litre + ' L' : '') + (sg ? ' · 行咗 ' + sg.km + ' km · $' + (r.amt / sg.km).toFixed(2) + '/km' : '') + '</span></span><b>' + fmt(r.amt) + '</b></button>'; }).join('') : '<p class="t3">未有入油記錄</p>') + '</section>';
  return ['行車記錄', h];
};
A.p2carEdit = function (x) { U.sheet = null; A.editRec(x); var f = U.f; if (f) f.after = function () { openSheet('p2car', {}); }; };

// ---------- 入口：更多、首頁提醒 ----------
var P2MENU = [['存款同債務', '定期（自己／屋企人、外幣）、貸款、分期、總欠款', 27, 'p2dd'], ['每月固定同預留', '固定支出一撳入數、預留錢、出糧日清單', 41, 'p2fx'], ['月尾總結', '使咗幾多、超支、美睫、可以轉去儲蓄', 104, 'p2sum'], ['月結單對數', '貼月結單自動配對、逐筆剔、搵漏記', 86, 'p2stmt'], ['行車記錄', '每公里油錢、每月油費同里數', 53, 'p2car']];
var _viewMoreP2 = viewMore;
viewMore = function () {
  var h = _viewMoreP2(), mark = '<section class="card list">', at = h.indexOf(mark); if (at < 0) return h;
  var rows = P2MENU.map(function (it) { return '<button type="button" class="mrowi tap" data-a="p2Open" data-x="' + it[3] + '">' + ic(it[2], 44) + '<span class="grow"><span class="t1s">' + esc(it[0]) + '</span><span class="t3">' + esc(it[1]) + '</span></span><span class="chev">›</span></button>'; }).join('');
  return h.slice(0, at + mark.length) + rows + h.slice(at + mark.length);
};
A.p2Open = function (k) {
  if (k === 'p2stmt') { var c = S.accounts.filter(function (a) { return a.type === 'card' && a.stmt; })[0]; return openSheet('p2stmt', { card: c ? c.name : '', back: '0', text: '' }); }
  openSheet(k, { mk: mkOf(today()) });
};
var _todosP2 = todos;
todos = function () {
  var t = _todosP2(), mk = mkOf(today()), d = +today().slice(8);
  S.deps.forEach(function (x) { if (x.status === 'done' || !x.end) return; var n = daysTo(x.end); if (n <= 14) t.push([x.name + (n < 0 ? ' 已到期' : n === 0 ? ' 今日到期' : ' ' + n + ' 日後到期'), curFmt(x.cur, x.principal) + (x.owner !== '自己' ? ' · ' + x.owner : ''), '處理', 'p2mat:' + x.id, n <= 0]); });
  var pd = +paydayOf(mk).slice(8); if (d >= pd && d <= pd + 3) { var pl = payList(mk), chk = S.payChk[mk] || {}, left = pl.filter(function (it) { return !chk[it[0]]; }).length; if (left) t.push(['出糧日清單：仲有 ' + left + ' 樣', '還卡、預留、儲蓄', '睇', 'p2:p2fx', false]); }
  if (d >= daysIn(mk) - 2) t.push(['睇 ' + (+mk.slice(5)) + ' 月總結', '使咗幾多、可以轉幾多去儲蓄', '睇', 'p2:p2sum', false]);
  else if (d <= 3) t.push(['睇 ' + (+addM(mk, -1).slice(5)) + ' 月總結', '上個月使咗幾多', '睇', 'p2sumprev', false]);
  return t;
};
var _todoP2 = A.todo;
A.todo = function (x) {
  if (x.indexOf('p2:') === 0) return A.p2Open(x.slice(3));
  if (x === 'p2sumprev') return openSheet('p2sum', { mk: addM(mkOf(today()), -1) });
  if (x.indexOf('p2mat:') === 0) return A.p2Mat(x.slice(6));
  return _todoP2(x);
};

// ===================== v22：跟返試看版擺位 =====================
// 預留：喺「仲可以使」扣走今個月要留嘅錢
function resTotal(mk) { return r2(S.funds.filter(function (f) { return f.deduct !== false; }).reduce(function (t, f) { return t + fundNeed(f, mk); }, 0)); }
var _monthSumP3 = monthSum;
monthSum = function (mk) { var M = _monthSumP3(mk); if (mk >= (S.startMonth || '0')) { var t = resTotal(mk); M.res = t; M.cBud = r2(M.cBud - t); M.cLeft = r2(M.cLeft - t); } return M; };
// 用預留錢畀嘅支出：已經喺預留扣過，唔再計入預算
var _actualP3 = actual;
actual = function (mk, cat, recs) {
  var a = _actualP3(mk, cat, recs); recs = recs || monthRecs(mk);
  recs.forEach(function (r) { if (r.type === 'exp' && r.cat === cat && r.fundUse) a -= r.amt - (typeof oweSum === 'function' ? oweSum(r) : 0); });
  return r2(Math.max(0, a));
};
function fundById(id) { return S.funds.filter(function (f) { return f.id === id; })[0]; }
// 記一筆：「用預留咗嘅錢畀」
var _viewAddP3 = viewAdd;
viewAdd = function () {
  var h = _viewAddP3(), f = U.f; if (!f || f.type !== 'exp') return h;
  var fs = S.funds.filter(function (fd) { return fd.acct && (fundSaved(fd) > 0 || fd.id === f.fundUse); }); if (!fs.length) return h;
  var ex = '<section class="card" data-opt="' + (f.fundUse ? 'on' : 'off') + '"><span class="t3">用預留咗嘅錢畀（揀咗就唔會重複扣預算）</span><div class="chips">' +
    fs.map(function (fd) { var on = f.fundUse === fd.id; return '<button type="button" class="chip ' + (on ? 'on' : '') + '" data-a="p3Fund" data-x="' + fd.id + '">' + esc(fd.name) + ' · 有 ' + fmt(fundSaved(fd)) + '</button>'; }).join('') + '</div></section>';
  var at = h.indexOf('<section class="card"><label class="t2 dline">日期'); return at < 0 ? h + ex : h.slice(0, at) + ex + h.slice(at);
};
A.p3Fund = function (id) { U.f.fundUse = U.f.fundUse === id ? '' : id; render(); };
var _formFromRecP3 = formFromRec; formFromRec = function (r) { var f = _formFromRecP3(r); f.fundUse = r.fundUse || ''; f.fundTrf = r.fundTrf || 0; return f; };
var _saveFormP3 = saveForm;
saveForm = function () {
  var f = U.f; if (!f) return _saveFormP3();
  var isNew = !f.id, id = f.id || S.nextId, fu = f.type === 'exp' ? f.fundUse || '' : '', oldTrf = f.fundTrf || 0;
  // 可能重複：同每月固定自動入咗嘅一樣
  if (isNew && f.type === 'exp') {
    var amt = f.fx ? evalAmt(f.hkd) : evalAmt(f.amt), dt = f.date || today();
    var dup = S.records.filter(function (r) { return r.src === 'fixed' && r.acct === f.acct && Math.abs(r.amt - amt) < 0.01 && Math.abs(daysTo(r.date) - daysTo(dt)) <= 4; })[0];
    if (dup && !confirm('可能重複：' + md(dup.date) + ' 已經自動入咗「' + dup.note + '」' + fmt(dup.amt) + '。仲要記？')) return;
  }
  _saveFormP3();
  var r = S.records.filter(function (x) { return x.id === id; })[0]; if (!r || U.f) return;
  if (oldTrf) S.records = S.records.filter(function (x) { return x.id !== oldTrf; });
  var fd = fu ? fundById(fu) : null;
  if (fd && fd.acct) { var t = { id: nid(), date: r.date, type: 'trf', amt: r.amt, acct: fd.acct, to: firstBank() || r.acct, kind: '存入獨立帳戶', note: '用預留：' + fd.name + '（' + (r.note || r.sub || '') + '）', fund: fd.id, src: 'fund' }; S.records.push(t); r.fundUse = fd.id; r.fundTrf = t.id; }
  else { delete r.fundUse; delete r.fundTrf; }
  save(); render();
};
var _delRecP3 = A.delRec;
A.delRec = function (x) { var r = S.records.filter(function (y) { return y.id === +x; })[0], t = r && r.fundTrf; _delRecP3(x); if (t && !S.records.some(function (y) { return y.id === +x; })) { S.records = S.records.filter(function (y) { return y.id !== t; }); save(); render(); } };

// 每月固定：到期自動入數
function autoFixed() { var mk = mkOf(today()), n = 0; S.fixed.forEach(function (f) { if (fixedStatus(f, mk) === 'due') { fixedPost(f, mk); n++; } }); if (n) { save(); toast('已自動入 ' + n + ' 筆每月固定支出'); } }
document.addEventListener('visibilitychange', function () { if (!document.hidden) autoFixed(); });

// 生日禮物
SHEETS.p2bd = function () {
  var fd = fundById('bday'), bd = U.sheet.bd || [], tot = bd.reduce(function (t, b) { return t + (+evalAmt(b.amt) || 0); }, 0);
  var h = '<p class="t2">一年合共 ' + fmt(tot) + (fd ? ' · 錢包有 ' + fmt(fundSaved(fd)) + ' · 今個月要存 ' + fmt(fundNeed(fd, mkOf(today()))) : '') + '</p><p class="t3">生日寫 月-日（例如 12-18）。錢包會先預最早嗰個生日；買禮物時揀「用預留咗嘅錢畀 › 生日禮物」就會扣。</p>';
  h += bd.map(function (b, i) { return '<div class="two"><input class="in" type="text" value="' + esc(b.name) + '" data-f="sheet.bd.' + i + '.name" placeholder="名" aria-label="名"><input class="in" type="text" value="' + esc(b.date) + '" data-f="sheet.bd.' + i + '.date" placeholder="月-日" aria-label="生日"><input class="in" type="number" inputmode="decimal" value="' + esc(b.amt) + '" data-f="sheet.bd.' + i + '.amt" aria-label="預算"><button type="button" class="btn ghost pillb" data-a="p3BdDel" data-x="' + i + '">✕</button></div>'; }).join('');
  return ['生日禮物', h + '<button type="button" class="btn soft big" data-a="p3BdAdd">＋ 加人</button><button type="button" class="btn big" data-a="p3BdSave">儲存</button>'];
};
A.p3BdAdd = function () { U.sheet.bd = U.sheet.bd || []; U.sheet.bd.push({ name: '', date: '', amt: '1000' }); render(); };
A.p3BdDel = function (i) { U.sheet.bd.splice(+i, 1); render(); };
A.p3BdSave = function () { var bd = U.sheet.bd || []; S.bdays = bd.map(function (b) { var m = String(b.date || '').match(/(\d{1,2})\D+(\d{1,2})/); return { name: String(b.name || '').trim(), date: m ? p2(+m[1]) + '-' + p2(+m[2]) : '', amt: r2(evalAmt(b.amt)) }; }).filter(function (b) { return b.name && b.date; }); save(); U.sheet = null; render(); toast('已儲存'); };
var _p2EditP3 = A.p2Edit; A.p2Edit = function (x) { if (x === 'fund:bday') return openSheet('p2bd', { bd: JSON.parse(JSON.stringify(S.bdays || [])) }); _p2EditP3(x); };

// 定期：收息（定期仲喺度，中途收利息）
A.p3Int = function (id) { openSheet('p3int', { id: id, amt: '', fx: '' }); };
SHEETS.p3int = function () { var d = S.deps.filter(function (y) { return y.id === U.sheet.id; })[0]; return ['收息：' + d.name, '<label class="t2">收到利息（' + (d.cur || 'HKD') + '）<input class="in" type="number" inputmode="decimal" value="' + esc(U.sheet.amt) + '" data-f="sheet.amt"></label>' + (d.cur && d.cur !== 'HKD' ? '<label class="t2">匯率<input class="in" type="number" inputmode="decimal" value="' + esc(U.sheet.fx) + '" data-f="sheet.fx" placeholder="' + fxOf(d.cur, d.fx) + '"></label>' : '') + '<p class="t3">' + (d.owner === '自己' ? '記做你嘅「利息」收入。' : '屋企人嘅利息，唔計你嘅收入。') + '</p><button type="button" class="btn big" data-a="p3IntSave">記低</button>']; };
A.p3IntSave = function () { var d = S.deps.filter(function (y) { return y.id === U.sheet.id; })[0], a = evalAmt(U.sheet.amt), fx = fxOf(d.cur, U.sheet.fx || d.fx); if (!(a > 0)) return toast('請填金額'); if (!d.acct) return toast('呢張定期未揀帳戶，撳入去揀'); var h = r2(a * fx);
  S.records.push(d.owner === '自己' ? { id: nid(), date: today(), type: 'inc', amt: h, acct: d.acct, cat: '利息', note: d.name + ' 收息', src: 'dep' } : { id: nid(), date: today(), type: 'adj', amt: h, acct: d.acct, note: d.owner + '定期利息（唔計收支）', src: 'dep' });
  d.interest = r2((+d.interest || 0) + a); save(); U.sheet = null; render(); toast('已記'); };
A.p3Mat = function (x) { var p = x.split(':'); A.p2Mat(p[1]); if (U.sheet) { U.sheet.act = p[0]; render(); } };

// ---------- 主頁卡：今個月要預留、出糧日清單、定期存款 ----------
function homeCards() {
  var mk = mkOf(today()), h = '';
  // 預留
  if (S.funds.length) {
    var need = 0, paid = 0; S.funds.forEach(function (f) { var n = fundNeed(f, mk); need += n; paid += Math.min(n, fundPaidIn(f, mk)); });
    var op = U.hpRes, ok = paid >= need - 0.005;
    h += '<section class="card fu d2"><button type="button" class="hd plain" data-a="flipU" data-x="hpRes" aria-expanded="' + !!op + '"><h3>今個月要預留 ' + fmt(need) + ' <span class="car">' + (op ? '▲' : '▼') + '</span></h3><b class="' + (ok ? 'pos' : 'warn') + '">' + (ok ? '已存夠 ✓' : '未存 ' + fmt(need - paid)) + '</b></button>' +
      '<span class="t3">已存 ' + fmt(paid) + ' / ' + fmt(need) + ' · 有扣嘅已喺「仲可以使」扣走</span>';
    if (op) {
      S.funds.forEach(function (f) { var n = fundNeed(f, mk), sv = fundSaved(f), pi = fundPaidIn(f, mk), bd = f.id === 'bday', nx = '';
        if (bd) { var l = (S.bdays || []).slice().sort(function (a, b) { return bdNext(a, today()) < bdNext(b, today()) ? -1 : 1; })[0]; if (l) nx = '下一個：' + l.name + ' ' + md(bdNext(l, today())) + ' ' + fmt(l.amt); }
        h += '<div class="arow"><button type="button" class="grow plain" data-a="p2Edit" data-x="fund:' + f.id + '"><span class="t1s">' + esc(f.name) + (f.deduct === false ? ' <i class="est">唔扣仲可以使</i>' : '') + '</span><span class="t3">' + (n ? '今個月 ' + fmt(n) + (pi ? '（已存 ' + fmt(pi) + '）' : '') : '今個月唔使存') + ' · 有 ' + fmt(sv) + (bd ? ' · ' + nx : ' / ' + fmt(f.target) + (f.due ? ' · ' + f.due + ' 要用' : '')) + '</span></button>' +
          '<span class="btns"><button type="button" class="btn ghost pillb" data-a="p2Move" data-x="out:' + f.id + '">撤回</button><button type="button" class="btn pillb" data-a="p2Move" data-x="in:' + f.id + '">存入</button></span></div>'; });
      h += '<p class="t3">買嘢用預留嘅錢：記一筆時揀「用預留咗嘅錢畀」，就唔會重複扣。</p><button type="button" class="lnk" data-a="p2New" data-x="fund">＋ 新增預留</button>';
    }
    h += '</section>';
  }
  // 出糧日清單
  var pl = payList(mk), chk = S.payChk[mk] || {}, dn = pl.filter(function (it) { return chk[it[0]]; }).length, pd = paydayOf(mk), op2 = U.hpPay;
  if (pl.length) {
    h += '<section class="card fu d2"><button type="button" class="hd plain" data-a="flipU" data-x="hpPay" aria-expanded="' + !!op2 + '"><h3>💰 出糧日清單 · ' + md(pd) + ' <span class="car">' + (op2 ? '▲' : '▼') + '</span></h3><b class="' + (dn === pl.length ? 'pos' : '') + '">' + dn + ' / ' + pl.length + ' 完成</b></button>';
    if (op2) h += pl.map(function (it) { var on = !!chk[it[0]]; return '<button type="button" class="chk ' + (on ? 'on' : '') + '" role="checkbox" aria-checked="' + on + '" data-a="p2Pay" data-x="' + esc(it[0]) + '"><i>' + (on ? '✓' : '') + '</i>' + esc(it[1]) + '</button>'; }).join('') + '<button type="button" class="lnk" data-a="p2Payset">改出糧日／每月儲蓄</button>';
    h += '</section>';
  }
  // 定期存款
  var ds = S.deps.filter(function (d) { return d.status !== 'done'; }).sort(function (a, b) { return (a.end || '9') < (b.end || '9') ? -1 : 1; });
  if (ds.length) {
    var op3 = U.hpDep, nx2 = ds[0];
    h += '<section class="card fu d2"><button type="button" class="hd plain" data-a="flipU" data-x="hpDep" aria-expanded="' + !!op3 + '"><h3>定期存款 · ' + ds.length + ' 筆 <span class="car">' + (op3 ? '▲' : '▼') + '</span></h3><span class="t3">' + (nx2.end ? '下一張 ' + md(nx2.end) + ' 到期' : '有定期未填到期日') + '</span></button>';
    if (op3) { h += ds.map(depRow).join('') + '<button type="button" class="lnk" data-a="p2New" data-x="dep">＋ 新增定期</button><p class="t3">撳每筆可以改資料；到期 14 日前主頁「今日要做」會提你。</p>'; }
    h += '</section>';
  }
  return h;
}
function depRow(d) {
  var n = d.end ? daysTo(d.end) : null;
  return '<div class="arow"><button type="button" class="grow plain" data-a="p2Edit" data-x="dep:' + d.id + '"><span class="t1s">' + esc(d.name) + '</span><span class="t3">' + esc(d.acct || '未揀帳戶') + ' · ' + esc(d.owner) + ' · ' + curFmt(d.cur, d.principal) + (d.rate ? ' · ' + d.rate + '%' : ' · 未填利率') + (d.end ? ' · ' + (n < 0 ? '已到期' : n + ' 日後到期') : ' · 未填到期日') + '</span></button>' +
    '<span class="btns"><button type="button" class="btn ghost pillb" data-a="p3Int" data-x="' + d.id + '">收息</button><button type="button" class="btn ghost pillb" data-a="p3Mat" data-x="renew:' + d.id + '">續期</button><button type="button" class="btn ghost pillb" data-a="p3Mat" data-x="out:' + d.id + '">提走</button></span></div>';
}
var _viewHomeP3 = viewHome;
viewHome = function () { var h = _viewHomeP3(), mark = '<section class="card fu d3">', at = h.indexOf(mark); var c = homeCards(); return at < 0 ? h + c : h.slice(0, at) + c + h.slice(at); };

// ---------- 帳戶頁：每個帳戶「逐筆」＋ 定期存款 ----------
var _viewAcctP3 = viewAcct;
viewAcct = function () {
  var h = _viewAcctP3();
  h = h.replace(/data-x="recon:([^"]*)">對數<\/button>/g, function (m, n) { return m + '<button type="button" class="btn ghost pillb" data-a="p3Tick" data-x="' + n + '">逐筆</button>'; });
  var ds = S.deps.filter(function (d) { return d.status !== 'done'; }), sum = { self: 0, fam: 0 };
  ds.forEach(function (d) { var v = (+d.principal || 0) * fxOf(d.cur, d.fx); if (d.owner === '自己') sum.self += v; else sum.fam += v; });
  var sec = '<section class="card"><div class="hd"><h3>定期存款</h3><span class="t3">自己 ' + fmt(sum.self) + (sum.fam ? ' · 屋企人 ' + fmt(sum.fam) : '') + '</span></div>' + (ds.length ? ds.map(depRow).join('') : '<p class="t3">未有定期</p>') + '<button type="button" class="lnk" data-a="p2New" data-x="dep">＋ 新增定期</button></section>';
  var end = h.lastIndexOf('</div>'); return h.slice(0, end) + sec + h.slice(end);
};
A.p3Tick = function (n) { openSheet('p2stmt', { card: n, back: '0', text: '' }); };
// 月結單對數：冇截數日嘅帳戶用月份
var _cycleP3 = cycle;
cycle = function (a, back) { if (a.stmt) return _cycleP3(a, back); var mk = addM(mkOf(today()), -(+back || 0)); return [mk + '-01', dayOf(mk, 31)]; };
var _p2stmtSheet = SHEETS.p2stmt;
SHEETS.p2stmt = function () {
  var s = U.sheet, a = acctBy(s.card), r = _p2stmtSheet();
  r[1] = r[1].replace(/<div class="chips">[\s\S]*?<\/div>/, '<div class="chips">' + S.accounts.map(function (x) { return '<button type="button" class="chip ' + (x.name === s.card ? 'on' : '') + '" data-a="p2stCard" data-x="' + esc(x.name) + '">' + esc(x.name) + '</button>'; }).join('') + '</div>');
  if (a && !a.stmt) r[1] = r[1].replace(/（(0|undefined|) 號截數）/, '（按月）').replace('>未出月結單<', '>下個月<').replace('>最新月結單<', '>今個月<').replace('>上一期<', '>上個月<');
  return r;
};

// ---------- 預算頁：月尾預計慳到 → 當儲錢 ----------
var _viewBudgetP3 = viewBudget;
viewBudget = function () {
  var h = _viewBudgetP3(), mk = U.budTab === 'next' ? addM(mkOf(today()), 1) : U.month; if (mk !== mkOf(today())) return h;
  var M = monthSum(mk), passed = +today().slice(8), proj = r2(M.cBud - M.cAct / passed * daysIn(mk));
  var sec = '<section class="card ' + (proj > 0 ? 'okc' : 'warnc') + '"><h3>照咁落去，月尾慳到大約 ' + fmt(Math.max(0, proj)) + '</h3><p class="t3">→ 當儲錢：月尾轉去緊急儲備。自己使用剩照舊留落下個月；稅、保險、按揭呢啲固定開支唔計。' + (M.res ? '已扣今個月預留 ' + fmt(M.res) + '。' : '') + '</p>' + (M.cLeft > 0 && passed >= daysIn(mk) - 2 ? '<button type="button" class="btn soft big" data-a="p2SaveNow" data-x="' + r2(M.cLeft) + '">轉剩低嘅 ' + fmt(M.cLeft) + ' 去緊急儲備</button>' : '') + '</section>';
  var mark = '<section class="card sum3">', at = h.indexOf(mark); if (at < 0) return h; var end = h.indexOf('</section>', at) + 10; return h.slice(0, end) + sec + h.slice(end);
};

// ---------- 第一次載入：按你畀過嘅資料預先入好（只做一次，之後自己改） ----------
(function () {
  if (S.p2seed) return;
  var has = function (n) { return !!acctBy(n); }, pick = function (n) { return has(n) ? n : ''; };
  S.debts = S.debts.concat([
    { id: p2id(), name: '渣打 80k 貸款', monthly: 1629.33, rate: 8.19, left: null, leftAt: '', end: '2028-10', payAcct: pick('渣打信用卡'), note: '#36/60（2026-10）；尚欠本金約 $36,000–37,300' },
    { id: p2id(), name: '渣打 90k 貸款', monthly: 2148, rate: 15.15, left: null, leftAt: '', end: '2030-05', payAcct: pick('渣打信用卡'), note: '#18/60（2026-10）；尚欠本金約 $69,700' },
    { id: p2id(), name: '渣打 100k 貸款', monthly: 1976.66, rate: 6.93, left: 84153.93, leftAt: '2026-11-04', end: '2030-12', payAcct: pick('渣打信用卡'), note: '#12/60' },
    { id: p2id(), name: '恒生 120k 現金分期', monthly: 2956, rate: 15.9, left: 65000, leftAt: '2026-11-27', end: '2029-02', payAcct: pick('恒生信用卡'), note: '本金 $2,500 + 手續費 $456；22/48 期後計' },
    { id: p2id(), name: 'Mox 裝修分期', monthly: 814.9, rate: null, left: null, leftAt: '', end: '2028-11', payAcct: pick('Mox Credit'), note: '2026-12 係 37/60' },
    { id: p2id(), name: '恒生按揭', monthly: 17607.5, rate: null, left: null, leftAt: '', end: '', payAcct: pick('恒生戶口'), note: '尚欠本金、利率未知' }
  ]);
  var fx = function (name, amt, day, acct, cat, sub) { if (acct) S.fixed.push({ id: p2id(), name: name, amt: amt, day: day, acct: acct, cat: cat, sub: sub, until: '' }); };
  fx('管理費', 843, 2, pick('HSBC 儲蓄'), '住屋 Home', '管理費');
  fx('Manulife 危疾（1）', 1297.3, 3, pick('HSBC 儲蓄'), '醫療保險 Health', '保險');
  fx('Manulife 危疾（2）', 532.33, 3, pick('HSBC 儲蓄'), '醫療保險 Health', '保險');
  fx('HKJC OMP club', 40, 3, pick('HSBC 儲蓄'), '興趣娛樂 Leisure', '運動');
  fx('按揭', 17607.5, 4, pick('恒生戶口'), '住屋 Home', '按揭');
  fx('Mox 裝修分期', 814.9, 7, pick('Mox Credit'), '債務還款 Debt', '其他分期');
  fx('車位', 2750, 29, pick('HSBC 儲蓄'), '車 Car', '月租車位');
  if (!acctBy('預留錢')) S.accounts.push({ name: '預留錢', type: 'env', ic: 'n19', open: 0, openDate: today(), stmt: 0, due: 0, wallet: '' });
  var dAcct = '預留錢';
  [['整牙第 2 期（手術）', 26500, '2027-01'], ['整牙第 3 期（植牙）', 18000, '2027-06'], ['整牙第 4 期（完成）', 10000, '2027-10']].forEach(function (x) { S.funds.push({ id: p2id(), name: x[0], target: x[1], due: x[2], acct: dAcct, note: '' }); });
  var mum = S.accounts.filter(function (a) { return /mother|媽/i.test(a.name); })[0];
  S.deps.push({ id: p2id(), name: 'Mox 定期（媽媽）', owner: '媽媽', cur: 'HKD', principal: 100000, rate: null, start: '2026-12-07', end: '', fx: null, acct: mum ? mum.name : '', note: '舊定期 $10,000 + $90,000 12-02 到期，12-07 續', status: 'open' });
  if (!S.payday) S.payday = 26;
  S.p2seed = 1; save();
})();

// v22 種子：生日禮物錢包、整牙預留唔扣仲可以使（只做一次）
(function () {
  if (S.p3seed) return;
  if (!acctBy('預留錢')) S.accounts.push({ name: '預留錢', type: 'env', ic: 'n19', open: 0, openDate: today(), stmt: 0, due: 0, wallet: '' });
  if (!Array.isArray(S.bdays) || !S.bdays.length) S.bdays = [['Charles', '12-18', 500], ['Twisty', '12-29', 1000], ['Kaylee', '03-11', 1000], ['妹妹', '06-19', 1000], ['BB', '08-02', 1500], ['Charlene', '08-25', 500], ['Priscilla', '09-20', 1500], ['Charlotte', '10-17', 500], ['媽媽', '10-26', 1000]].map(function (x) { return { name: x[0], date: x[1], amt: x[2] }; });
  if (!fundById('bday')) S.funds.unshift({ id: 'bday', name: '生日禮物', target: 0, due: '', acct: '預留錢', deduct: true, note: '' });
  S.funds.forEach(function (f) { if (/^整牙/.test(f.name)) f.deduct = false; });
  S.p3seed = 1; save();
})();
var _sumMk = addM(mkOf(today()), -1);
if (+today().slice(8) <= 7 && S.sumSeen !== _sumMk && S.records.some(function (r) { return mkOf(r.date) === _sumMk; }) && _sumMk >= (S.startMonth || '0')) { S.sumSeen = _sumMk; save(); openSheet('p2sum', { mk: _sumMk }); }
autoFixed();

render();


/* ===================== v23：簡化同整理 ===================== */
// 樣式（唔使改 index.html）
(function () { var st = document.createElement('style'); st.textContent =
  '.homehd{position:relative;padding:calc(env(safe-area-inset-top) + 14px) 18px 6px}.homehd .swap{top:calc(env(safe-area-inset-top) + 12px)}' +
  '.homehd .g1{font-size:22px}.homehd .g2{font-size:19px}.homehd .pill{position:static;display:inline-flex;margin-top:8px;background:var(--soft);border:none}' +
  '.homep .money{margin-top:4px}.grpt{font-size:12px;font-weight:700;color:var(--mut);padding:10px 4px 2px}.moreopt{align-self:flex-start}';
  document.head.appendChild(st); })();
function ownAmt(r) { return r.type === 'exp' ? r.amt - (typeof oweSum === 'function' ? oweSum(r) : 0) : 0; }
function totalDebt() {
  var cards = 0, loans = 0; S.accounts.forEach(function (a) { if (a.type === 'card' && a.openDate) cards += Math.max(0, -bal(a.name)); });
  S.debts.forEach(function (d) { if (d.left != null) loans += +d.left; }); return [r2(cards), r2(loans)];
}

// ---------- 主頁：冇插圖、四格改返試看版、卡收埋入「今日要做」 ----------
var _viewHomeV23 = viewHome;
viewHome = function () {
  var h = _viewHomeV23(), mk = mkOf(today()), M = monthSum(mk);
  // 1. 插圖 → 簡單標題
  var hs = h.indexOf('<div class="hero">'), pe = h.indexOf('<div class="pad">');
  if (hs >= 0 && pe > hs) {
    var pend = S.records.filter(function (r) { return r.pend; }).length;
    var head = '<header class="homehd">' + swapBar('home') + '<span class="enm">' + enMonth(mk) + '</span><div class="greet" style="position:static"><span class="g1">' + greet() + '</span><span class="g2">' + esc(S.name || '你好') + ' ♡</span></div>' +
      '<div class="glass pill"><i class="live"></i>' + (S.gUrl ? '捷徑同步中' : '捷徑記錄') + ' · ' + pend + ' 筆待確認</div></header>';
    h = h.slice(0, hs) + head + h.slice(pe);
  }
  // 2. 四格：預算／本月收支／後備錢／總債務
  var ts = h.indexOf('<div class="tiles4'), te = ts >= 0 ? h.indexOf('</div>', ts) : -1;
  if (ts >= 0 && te > ts) {
    var overN = FLEXCAT.filter(function (c) { var b = effBud(mk, c); return b > 0 && actual(mk, c, M.recs) > b; }).length + (M.poolBase + M.carry - M.poolUsed < 0 ? 1 : 0);
    var own = 0; M.recs.forEach(function (r) { own += ownAmt(r); }); var net = M.income - own;
    var em = acctBy('緊急儲備'), back = em ? bal(em.name) : 0, dt = totalDebt();
    var tiles = [
      ['預算', overN ? '超支 ' + overN + ' 項' : (M.cBud ? '未超支 ✓' : '未設'), '撳睇預算', 'tab', 'budget', overN ? '#C0392B' : '#4F6B45', overN],
      ['本月收支', (net < 0 ? '−' : '+') + short(Math.abs(net)), '收入 − 自己份支出', 'tab', 'stats', net < 0 ? '#C0392B' : '#4F6B45'],
      ['後備錢', em ? short(back) : '未設', '緊急儲備', 'tab', 'acct', '#4A3A33'],
      ['總債務', short(dt[0] + dt[1]), '卡 ' + short(dt[0]) + ' ＋ 貸款', 'p2Open', 'p2dd', '#C0392B']
    ];
    h = h.slice(0, ts) + '<div class="tiles4 fu d2">' + tiles.map(function (t) { return '<button type="button" class="tile4 tap' + (t[6] ? ' hot' : '') + '" data-a="' + t[3] + '" data-x="' + t[4] + '"><span class="tl">' + t[0] + '</span><span class="tv" style="color:' + t[5] + '">' + esc(t[1]) + '</span><span class="ts">' + esc(t[2]) + '</span></button>'; }).join('') + h.slice(te);
  }
  return h;
};
// 主頁唔再放預留／出糧／定期卡（改喺「今日要做」提）
homeCards = function () { return ''; };

// ---------- 今日要做：預留、出糧日、還卡金額 ----------
function stmtDue(a) {
  var sb = (S.stmtBal || {})[a.name]; if (!sb || sb.asOf !== lastStmt(a)) return null;
  var paid = 0; S.records.forEach(function (r) { if (r.type === 'trf' && r.to === a.name && r.date > sb.asOf) paid += r.amt; if (r.type === 'inc' && r.acct === a.name && r.date > sb.asOf) paid += r.amt; });
  return r2(Math.max(0, sb.amt - paid));
}
var _todosV23 = todos;
todos = function () {
  var mk = mkOf(today()), d = +today().slice(8), t = _todosV23();
  // 移走舊嘅出糧日提醒，改用前後 3 日
  t = t.filter(function (x) { return String(x[0]).indexOf('出糧日清單') !== 0; });
  var pd = +paydayOf(mk).slice(8); if (d >= pd - 3 && d <= pd + 3) { var pl = payList(mk), chk = S.payChk[mk] || {}, left = pl.filter(function (it) { return !chk[it[0]]; }).length; if (left) t.push(['💰 出糧日清單：仲有 ' + left + ' 樣', md(paydayOf(mk)) + ' 出糧 · 還卡、預留、儲蓄', '睇', 'p2:p2fx', false]); }
  // 預留：今個月未存夠
  if (S.funds.length) { var need = 0, paid = 0; S.funds.forEach(function (f) { if (f.deduct === false) return; var n = fundNeed(f, mk); need += n; paid += Math.min(n, fundPaidIn(f, mk)); });
    if (need - paid > 0.005) t.push(['今個月要預留 ' + fmt(need), '已存 ' + fmt(paid) + ' · 仲差 ' + fmt(need - paid), '存', 'p2:p2fx', false]);
    S.funds.forEach(function (f) { if (f.deduct !== false || !f.due || monthsBetween(mk, f.due) > 2) return; var left = r2((+f.target || 0) - fundSaved(f)); if (left > 0) t.push([f.name + '：' + f.due + ' 要用', '目標 ' + fmt(f.target) + ' · 仲差 ' + fmt(left), '睇', 'p2:p2fx', monthsBetween(mk, f.due) <= 1]); }); }
  // 還卡：用月結單結欠計
  t = t.map(function (x) {
    if (String(x[3]).indexOf('pay:') !== 0) return x; var a = acctBy(x[3].slice(4)); if (!a) return x; var due = stmtDue(a);
    if (due === 0) return null;
    return ['還 ' + a.name + (due != null ? ' ' + fmt(due) : ''), x[1] + (due != null ? '' : ' · 金額睇月結單（對數填結欠就會自動計）'), x[2], x[3], x[4]];
  }).filter(Boolean);
  return t;
};
var _todoV23 = A.todo;
A.todo = function (x) {
  if (String(x).indexOf('pay:') === 0) { var c = acctBy(x.slice(4)), due = c ? stmtDue(c) : null; return openAdd(newForm({ type: 'trf', kind: '信用卡還款', to: c.name, ttype: 'card', acct: firstBank(), atype: 'bank', amt: due ? String(due) : '' })); }
  return _todoV23(x);
};
var _reconSaveV23 = A.reconSave;
A.reconSave = function () { var s = U.sheet, a = s && acctBy(s.acct), v = s ? parseFloat(s.v) : NaN, asOf = s && s.asOf; _reconSaveV23(); if (a && a.type === 'card' && !isNaN(v)) { S.stmtBal = S.stmtBal || {}; S.stmtBal[a.name] = { asOf: asOf || lastStmt(a), amt: Math.abs(v) }; save(); render(); } };

// ---------- 更多：分 4 組 ----------
viewMore = function () {
  var G = [
    ['錢', [['帳戶', '結餘、對數、逐筆、定期', 103, 'go', 'tab:acct'], ['存款同債務', '定期（自己／屋企人、外幣）、貸款、總欠款', 27, 'p2Open', 'p2dd'], ['投資', '持倉、買賣、收息、賺蝕', 27, 'go', 'tab:invest']]],
    ['計劃', [['預算', '每個分類嘅預算、實際、剩餘', 15, 'go', 'tab:budget'], ['每月固定同預留', '固定支出、預留、生日禮物、出糧日清單', 41, 'p2Open', 'p2fx'], ['月尾總結', '使咗幾多、超支、可以轉去儲蓄', 104, 'p2Open', 'p2sum'], ['未收返', '朋友、BB、公司仲欠你幾多', 'n10', 'todo', 'owe']]],
    ['工具', [['搜尋記錄', '商戶、人名、分類、帳戶或者金額', 37, 'go', 'tab:search'], ['月結單對數', '貼月結單自動配對、搵漏記', 86, 'p2Open', 'p2stmt'], ['行車記錄', '每公里油錢、每月油費同里數', 53, 'p2Open', 'p2car']]],
    ['設定', [['捷徑自動入數', S.gUrl ? 'Google 同步已開' + (S.lastSync ? ' · 上次 ' + S.lastSync.slice(5, 16).replace('T', ' ') : '') : '設定 Google 同步', 'n44', 'go', 'sheet:google'], ['匯入捷徑記錄', '揀 kuaiji.txt 或者貼上文字', 89, 'go', 'sheet:kj'], ['八達通通勤規律', '平日返工放工自動入數', 'n30', 'go', 'sheet:commute'],
      ['自動備份去 Google Drive', S.bkUrl ? '已開 · 上次 ' + (S.lastAutoBk || '未有') : '未設定 · 每星期自動備份一次', 'n19', 'v23Bk', ''], ['備份資料（手動）', S.lastBackup ? '上次 ' + S.lastBackup : '仲未備份過', 'n19', 'go', 'backup'],
      ['匯入設定檔／還原備份', '揀 .json 檔', 38, 'go', 'sheet:file'], ['你嘅名', S.name || '未設', 71, 'go', 'sheet:name'], ['預算開始月份', mlabel(S.startMonth), 41, 'go', 'sheet:start'], ['清除所有資料', '小心：清咗就冇', 76, 'go', 'wipe']]]
  ];
  return header('更多') + '<div class="pad">' + G.map(function (g) { return '<span class="grpt">' + g[0] + '</span><section class="card list">' + g[1].map(function (it) {
    return '<button type="button" class="mrowi tap" data-a="' + it[3] + '" data-x="' + esc(it[4]) + '">' + ic(it[2], 44) + '<span class="grow"><span class="t1s">' + esc(it[0]) + '</span><span class="t3">' + esc(it[1]) + '</span></span><span class="chev">›</span></button>'; }).join('') + '</section>'; }).join('') +
    '<p class="t3 center">資料只儲喺呢部手機 · ' + S.records.length + ' 筆記錄</p></div>';
};

// ---------- 記一筆：選項收埋 ----------
var _viewAddV23 = viewAdd;
viewAdd = function () {
  var h = _viewAddV23(), f = U.f; if (!f || f.type !== 'exp' || f.more) return h;
  var re = /<section class="card" data-opt="off">[\s\S]*?<\/section>/g, n = (h.match(re) || []).length; if (!n) return h;
  h = h.replace(re, '');
  var btn = '<button type="button" class="lnk moreopt" data-a="fflip" data-x="more">＋ 更多選項（幫人畀、用預留錢）</button>';
  var at = h.indexOf('<section class="card"><label class="t2 dline">日期'); return at < 0 ? h + btn : h.slice(0, at) + btn + h.slice(at);
};

// ---------- 統計：只計自己份 ----------
viewStats = function () {
  var mk = U.month, recs = monthRecs(mk), by = {}, tot = 0;
  recs.forEach(function (r) { if (r.type === 'exp' && r.cat !== '公司代付 Company') { var a = ownAmt(r); if (a <= 0) return; by[r.cat] = (by[r.cat] || 0) + a; tot += a; } });
  var cats = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; });
  var COL = ['#C98A7C', '#D9B48A', '#B7A3C9', '#9DB89A', '#E0A899', '#A8BFD0', '#D8C3A5', '#C9A0B5'];
  var h = header('統計', null, mk) + '<div class="pad"><div class="mnav out"><button type="button" class="nav" data-a="month" data-x="-1" aria-label="上個月">‹</button><b>' + mlabel(mk) + '</b><button type="button" class="nav" data-a="month" data-x="1" aria-label="下個月">›</button></div>';
  h += '<section class="card"><div class="hd"><h3>' + (+mk.slice(5)) + ' 月支出（自己份）</h3><b class="accent">' + fmt(tot) + '</b></div><p class="t3">轉賬、還卡、公司代付、幫人畀要收返嘅部分唔計</p>' + (cats.length ? '<p class="t3 accent">撳一個分類，睇呢個月用咗啲咩</p>' : '<p class="t2">呢個月未有支出</p>');
  cats.forEach(function (c, i) {
    var p = tot ? by[c] / tot : 0, op = U.open === 's:' + c;
    h += '<button type="button" class="srow tap" data-a="openCat" data-x="s:' + esc(c) + '" aria-expanded="' + op + '">' + ic(CAT[c] ? CAT[c][1] : 54, 36) + '<span class="grow"><span class="sl"><b>' + esc(zh(c)) + ' <span class="car">' + (op ? '▲' : '▼') + '</span></b><span>' + fmt(by[c]) + ' · ' + Math.round(p * 100) + '%</span></span><span class="bar"><i style="width:' + Math.max(2, Math.round(p * 100)) + '%;background:' + COL[i % COL.length] + '"></i></span></span></button>';
    if (op) { var subs = {}; recs.forEach(function (r) { if (r.type === 'exp' && r.cat === c) subs[r.sub] = (subs[r.sub] || 0) + ownAmt(r); });
      h += '<div class="inner"><p class="t3">' + Object.keys(subs).map(function (s) { return esc(s) + ' ' + fmt(subs[s]); }).join(' · ') + '</p>' + sortRecs(recs.filter(function (r) { return r.type === 'exp' && r.cat === c; })).map(function (r) { return recRow(r, true); }).join('') + '</div>'; }
  });
  h += '</section>';
  var ms = [], mx = 1; for (var i2 = 5; i2 >= 0; i2--) { var m2 = addM(mk, -i2), s2 = 0; monthRecs(m2).forEach(function (r) { if (r.type === 'exp' && r.cat !== '公司代付 Company') s2 += Math.max(0, ownAmt(r)); }); ms.push([m2, s2]); mx = Math.max(mx, s2); }
  h += '<section class="card"><h3>每月支出比較</h3><div class="bars">' + ms.map(function (m) { return '<div class="bcol"><span class="bv">' + (m[1] ? short(m[1]).replace('$', '') : '') + '</span><span class="bb" style="height:' + Math.max(2, Math.round(m[1] / mx * 130)) + 'px;background:' + (m[0] === mkOf(today()) ? '#C98A7C' : '#EBD5CB') + '"></span><span class="bm">' + (+m[0].slice(5)) + '月</span></div>'; }).join('') + '</div><p class="t3">深色 = 本月至今（未完）</p></section>';
  return h + '</div>';
};

// ---------- 自動：確認捷徑記錄、八達通通勤 ----------
function autoConfirm() { var n = 0; S.records.forEach(function (r) { if (r.pend && r.cat && r.sub && r.sure && daysTo(r.date) <= -3) { r.pend = false; if (r.mer) S.learned[String(r.mer).toLowerCase()] = [r.cat, r.sub]; n++; } }); return n; }
function autoOct() {
  var C = S.commute || {}; if (!C.on || !(+C.bus > 0) || !(+C.mtr > 0)) return 0;
  var oct = S.accounts.filter(function (a) { return a.type === 'octopus'; })[0]; if (!oct) return 0;
  var trips = octTrips({}), g = octGuess(trips), done = [], n = 0;
  trips.forEach(function (t) { var v = g[t.id]; if (!v || !(+v[1] > 0) || t.date >= today()) return; var pl = OCTP.filter(function (p) { return p[0] === v[0]; })[0] || OCTP[5];
    S.records.push({ id: nid(), date: t.date, type: 'exp', amt: +v[1], acct: oct.name, cat: pl[1], sub: pl[2], note: '八達通 · ' + v[0] + '（通勤自動）', src: 'oct', time: t.time }); done = done.concat(t.ids); n++; });
  if (n) S.octPend = S.octPend.filter(function (o) { return done.indexOf(o.id) < 0; });
  return n;
}
function autoRun() { var a = autoConfirm(), b = autoOct(); if (a || b) { save(); toast((a ? '自動確認 ' + a + ' 筆捷徑記錄' : '') + (a && b ? '，' : '') + (b ? '自動記咗 ' + b + ' 程通勤八達通' : '')); } }

// ---------- 自動備份去 Google Drive ----------
A.v23Bk = function () { openSheet('v23bk', { url: S.bkUrl || '', key: S.bkKey || '', msg: '' }); };
SHEETS.v23bk = function () { var s = U.sheet; return ['自動備份去 Google Drive', '<p class="t2">設定好之後，App 每星期會自動將全部資料備份去你自己 Google Drive 嘅「記賬備份」資料夾，保留最近 12 份。手機唔見咗都可以用「還原備份」攞返。</p>' +
  '<label class="t2">備份網址（/exec 結尾）<input class="in" type="url" value="' + esc(s.url) + '" data-f="sheet.url" placeholder="https://script.google.com/macros/s/…/exec"></label><label class="t2">密碼<input class="in" type="text" value="' + esc(s.key) + '" data-f="sheet.key" autocomplete="off"></label>' +
  '<button type="button" class="btn big" data-a="v23BkSave">儲存並即刻備份一次</button>' + (S.bkUrl ? '<button type="button" class="btn ghost big" data-a="v23BkOff">停用</button>' : '') + (s.msg ? '<p class="t1">' + esc(s.msg) + '</p>' : '') + '<p class="t3">上次：' + (S.lastAutoBk || '未有') + '</p>']; };
A.v23BkSave = function () { var u = String(U.sheet.url || '').trim(), k = String(U.sheet.key || '').trim(); if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(u)) return toast('網址要係 https://script.google.com/… 開頭'); if (!k) return toast('請填密碼'); S.bkUrl = u; S.bkKey = k; save(); U.sheet.msg = '備份緊…'; render(); autoBackup(true); };
A.v23BkOff = function () { if (!confirm('停用自動備份？')) return; S.bkUrl = ''; S.bkKey = ''; save(); U.sheet = null; render(); };
var bkBusy = false;
function autoBackup(force) {
  if (!S.bkUrl || !S.bkKey || bkBusy || !navigator.onLine) return; if (!force && S.lastAutoBk && daysTo(S.lastAutoBk) > -7) return;
  bkBusy = true; var data = JSON.stringify({ app: 'my-ledger', kind: 'backup', at: new Date().toISOString(), data: S });
  fetch(S.bkUrl, { method: 'POST', body: JSON.stringify({ key: S.bkKey, data: data }) }).then(function (r) { return r.json(); }).then(function (j) {
    bkBusy = false; if (!j.ok) throw new Error(j.err || 'err'); S.lastAutoBk = today(); S.lastBackup = today(); save(); if (U.sheet && U.sheet.kind === 'v23bk') U.sheet.msg = '✓ 已備份：' + (j.name || ''); if (force) toast('已備份去 Google Drive'); else render();
  }).catch(function (e) { bkBusy = false; if (U.sheet && U.sheet.kind === 'v23bk') { U.sheet.msg = '備份唔到：' + (e.message === 'key' ? '密碼唔啱' : '檢查網址同網絡'); render(); } });
}
document.addEventListener('visibilitychange', function () { if (!document.hidden) { autoRun(); autoBackup(false); } });

// ---------- 一次性：已知月結單結欠（之後喺「對數」填就會更新） ----------
(function () {
  if (S.v23seed) return; S.stmtBal = S.stmtBal || {};
  [['AmEx', '11', 4998.90], ['渣打信用卡', '11', 10968.56], ['恒生信用卡', '11', 4721.15], ['Mox Credit', '11', 58378.94]].forEach(function (x) { var a = acctBy(x[0]); if (!a || !a.stmt) return; var ls = lastStmt(a); if (ls.slice(0, 7) === '2026-' + x[1]) S.stmtBal[a.name] = { asOf: ls, amt: x[2] }; });
  S.v23seed = 1; save();
})();
autoRun(); autoBackup(false);
render();

/* ===================== v24：分類整理 + 自己加分類 ===================== */
var CATMAP = { '共同生活 Shared|睇戲': ['共同生活 Shared', '娛樂旅行'], '共同生活 Shared|外賣': ['共同生活 Shared', '出街食飯／外賣'], '共同生活 Shared|出街食飯': ['共同生活 Shared', '出街食飯／外賣'],
  '其他 Other|現金支出': ['其他 Other', '雜項'], '其他 Other|電子錢包小額': ['其他 Other', '雜項'], '日用品 Daily|家居用品': ['共同生活 Shared', '家居日用'], '飲食 Food|超市便利店': ['飲食 Food', '便利店'] };
function catFind(name) { var hit = null; EXP.forEach(function (g) { g.cats.forEach(function (c) { if (c[0] === name) hit = c; }); }); return hit; }
function catRebuild() { Object.keys(CAT).forEach(function (k) { if (INC.every(function (c) { return c[0] !== k; })) delete CAT[k]; }); Object.keys(SUBIC).forEach(function (k) { delete SUBIC[k]; });
  EXP.forEach(function (g) { g.cats.forEach(function (c) { CAT[c[0]] = c; c[2].forEach(function (s) { SUBIC[c[0] + '|' + s[0]] = s[1]; }); }); }); }
function catApply() {
  // 1. 內建分類整理
  var sh = catFind('共同生活 Shared'), ot = catFind('其他 Other'), dl = catFind('日用品 Daily'), fd = catFind('飲食 Food');
  if (sh) { sh[2] = sh[2].filter(function (s) { return s[0] !== '睇戲' && s[0] !== '外賣'; }); sh[2].forEach(function (s) { if (s[0] === '出街食飯') s[0] = '出街食飯／外賣'; }); }
  if (ot) ot[2] = ot[2].filter(function (s) { return s[0] !== '現金支出' && s[0] !== '電子錢包小額'; });
  if (dl) dl[2] = dl[2].filter(function (s) { return s[0] !== '家居用品'; });
  if (fd) fd[2].forEach(function (s) { if (s[0] === '超市便利店') s[0] = '便利店'; });
  // 2. 你自己加嘅分類
  var C = S.catAdd || { cats: [], subs: {} };
  (C.cats || []).forEach(function (c) { if (catFind(c.name)) return; var g = EXP[c.grp] || EXP[2]; g.cats.push([c.name, 54, (c.subs || []).map(function (s) { return [s, 54]; })]); });
  Object.keys(C.subs || {}).forEach(function (k) { var c = catFind(k); if (!c) return; C.subs[k].forEach(function (s) { if (c[2].every(function (x) { return x[0] !== s; })) c[2].push([s, 54]); }); });
  catRebuild();
}
function catMigrate() {
  if (S.catV24) return; var n = 0;
  S.records.forEach(function (r) { if (r.type !== 'exp' || !r.cat) return; var m = CATMAP[r.cat + '|' + r.sub]; if (m) { r.cat = m[0]; r.sub = m[1]; n++; } });
  (S.fixed || []).forEach(function (f) { var m = CATMAP[f.cat + '|' + f.sub]; if (m) { f.cat = m[0]; f.sub = m[1]; } });
  Object.keys(S.learned || {}).forEach(function (k) { var v = S.learned[k], m = v && CATMAP[v[0] + '|' + v[1]]; if (m) S.learned[k] = m.slice(); });
  S.recent = (S.recent || []).map(function (k) { var m = CATMAP[k]; return m ? m[0] + '|' + m[1] : k; }).filter(function (k, i, a) { return a.indexOf(k) === i; });
  S.catV24 = 1; save(); if (n) toast('分類整理：改咗 ' + n + ' 筆舊記錄');
}
catApply(); catMigrate();

// 設定：分類（加大分類、加小分類、刪自己加嘅）
SHEETS.v24cat = function () {
  var s = U.sheet, C = S.catAdd || { cats: [], subs: {} }, mine = function (cat, sub) { return (C.cats || []).some(function (c) { return c.name === cat && (!sub || (c.subs || []).indexOf(sub) >= 0); }) || ((C.subs || {})[cat] || []).indexOf(sub) >= 0; };
  var h = '<p class="t2">撳 ✕ 可以刪你自己加嘅分類（已記嘅記錄唔會刪）。內建分類唔可以刪。</p>';
  EXP.forEach(function (g, gi) { h += '<span class="grpt">' + esc(g.name) + '</span><section class="card">' + g.cats.map(function (c) {
    return '<div><span class="t1s">' + esc(zh(c[0])) + (mine(c[0]) ? ' <button type="button" class="lnk" data-a="v24Del" data-x="' + esc(c[0]) + '|">✕</button>' : '') + '</span><div class="chips">' + c[2].map(function (x) { return '<span class="chip">' + esc(x[0]) + (mine(c[0], x[0]) ? ' <button type="button" class="lnk" data-a="v24Del" data-x="' + esc(c[0] + '|' + x[0]) + '">✕</button>' : '') + '</span>'; }).join('') + '</div></div>'; }).join('') + '</section>'; });
  h += '<section class="card"><h3>加小分類</h3><label class="t2">放喺邊個大分類<select class="in" data-f="sheet.cat"><option value="">揀大分類</option>' + EXP.map(function (g) { return g.cats.map(function (c) { return '<option value="' + esc(c[0]) + '"' + (s.cat === c[0] ? ' selected' : '') + '>' + esc(zh(c[0])) + '</option>'; }).join(''); }).join('') + '</select></label>' +
    '<label class="t2">小分類名<input class="in" type="text" value="' + esc(s.sub || '') + '" data-f="sheet.sub" placeholder="例如：寵物"></label><button type="button" class="btn big" data-a="v24AddSub">加</button></section>';
  h += '<section class="card"><h3>加大分類</h3><div class="chips">' + EXP.map(function (g, i) { return '<button type="button" class="chip ' + (String(s.grp) === String(i) ? 'on' : '') + '" data-a="v24Grp" data-x="' + i + '">' + esc(g.name) + '</button>'; }).join('') + '</div>' +
    '<label class="t2">大分類名<input class="in" type="text" value="' + esc(s.ncat || '') + '" data-f="sheet.ncat" placeholder="例如：寵物"></label><label class="t2">第一個小分類<input class="in" type="text" value="' + esc(s.nsub || '') + '" data-f="sheet.nsub" placeholder="例如：糧食"></label>' +
    '<p class="t3">新大分類唔會計入預算組別；想計預算同我講。</p><button type="button" class="btn big" data-a="v24AddCat">加</button></section>';
  return ['分類', h];
};
A.v24Grp = function (x) { U.sheet.grp = x; render(); };
function catSave(C) { S.catAdd = C; save(); location.reload(); }
A.v24AddSub = function () { var c = U.sheet.cat, n = String(U.sheet.sub || '').trim(); if (!c) return toast('請揀大分類'); if (!n) return toast('請填名'); var k = catFind(c); if (k && k[2].some(function (x) { return x[0] === n; })) return toast('已經有'); var C = S.catAdd || { cats: [], subs: {} }; C.subs = C.subs || {}; var own = (C.cats || []).filter(function (x) { return x.name === c; })[0]; if (own) own.subs.push(n); else (C.subs[c] = C.subs[c] || []).push(n); catSave(C); };
A.v24AddCat = function () { var g = U.sheet.grp, n = String(U.sheet.ncat || '').trim(), sb = String(U.sheet.nsub || '').trim(); if (g == null || g === '') return toast('請揀組別'); if (!n || !sb) return toast('請填大分類同第一個小分類'); if (catFind(n)) return toast('已經有'); var C = S.catAdd || { cats: [], subs: {} }; C.cats = C.cats || []; C.cats.push({ grp: +g, name: n, subs: [sb] }); catSave(C); };
A.v24Del = function (x) { var p = x.split('|'), C = S.catAdd || { cats: [], subs: {} }; if (!confirm('刪「' + (p[1] || zh(p[0])) + '」？已記嘅記錄唔會刪，但之後要自己改返分類。')) return;
  if (!p[1]) C.cats = (C.cats || []).filter(function (c) { return c.name !== p[0]; });
  else { (C.cats || []).forEach(function (c) { if (c.name === p[0]) c.subs = c.subs.filter(function (s) { return s !== p[1]; }); }); if (C.subs && C.subs[p[0]]) C.subs[p[0]] = C.subs[p[0]].filter(function (s) { return s !== p[1]; }); }
  catSave(C); };
A.v24Cat = function () { openSheet('v24cat', { cat: '', sub: '', grp: '', ncat: '', nsub: '' }); };
var _viewMoreV24 = viewMore;
viewMore = function () { var h = _viewMoreV24(), mark = '<span class="grpt">設定</span><section class="card list">', at = h.indexOf(mark); if (at < 0) return h; at += mark.length;
  return h.slice(0, at) + '<button type="button" class="mrowi tap" data-a="v24Cat" data-x="">' + ic(54, 44) + '<span class="grow"><span class="t1s">分類</span><span class="t3">睇晒所有分類、自己加大分類或者小分類</span></span><span class="chev">›</span></button>' + h.slice(at); };
render();

/* ===================== v25：記賬｜投資 旁邊加搜尋 ===================== */
(function () { var st = document.createElement('style'); st.textContent = '.swap .srch{display:flex;align-items:center;justify-content:center;padding:7px 10px;min-width:38px}.swap .srch svg{display:block}'; document.head.appendChild(st); })();
var _swapBarV25 = swapBar;
swapBar = function (cur) {
  var h = _swapBarV25(cur), i = h.lastIndexOf('</div>');
  var b = '<button type="button" class="srch" data-a="v25Search" aria-label="搜尋記錄"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg></button>';
  return i < 0 ? h + b : h.slice(0, i) + b + h.slice(i);
};
A.v25Search = function () { U.searchFrom = U.tab === 'search' ? (U.searchFrom || 'home') : U.tab; A.tab('search'); setTimeout(function () { var el = document.querySelector('[data-f="q"]'); if (el) el.focus(); }, 60); };
var _viewSearchV25 = viewSearch;
viewSearch = function () {
  // 金額可以打 $1,000、1000 或者 1,000.00
  var raw = U.q, q = String(raw || '').trim(), num = q.replace(/[$,\s]/g, ''); if (/^\d+(\.\d+)?$/.test(num)) num = String(parseFloat(num));
  var h;
  if (/^\d+(\.\d+)?$/.test(num) && num !== q) { U.q = num; h = _viewSearchV25(); U.q = raw; h = h.replace('value="' + esc(num) + '"', 'value="' + esc(raw) + '"'); }
  else h = _viewSearchV25();
  var back = U.searchFrom || 'more';
  if (back !== 'more') h = h.replace('data-x="more">‹ 更多', 'data-x="' + back + '">‹ 返回');
  return h;
};
render();

/* ===================== v26：撳帳戶睇晒佢嘅記錄 ===================== */
SHEETS.v26acct = function () {
  var s = U.sheet, a = acctBy(s.name); if (!a) return ['帳戶', ''];
  var mk = s.mk || mkOf(today()), all = S.records.filter(function (r) { return r.acct === a.name || r.to === a.name; });
  var rs = sortRecs(all.filter(function (r) { return mkOf(r.date) === mk; })), inn = 0, out = 0;
  rs.forEach(function (r) { var sg = r.type === 'exp' && r.acct === a.name ? -r.amt : r.type === 'inc' && r.acct === a.name ? r.amt : r.type === 'adj' ? r.amt : r.type === 'trf' ? (r.to === a.name ? r.amt : -r.amt) : 0; if (sg > 0) inn += sg; else out -= sg; });
  var b = a.openDate ? bal(a.name) : null, isCard = a.type === 'card';
  var h = '<section class="card"><div class="kv"><span>' + (isCard ? '而家欠' : '而家結餘') + '</span><b class="' + (b < 0 ? 'neg' : '') + '">' + (b == null ? '未設開始銀碼' : fmt(isCard ? -b : b)) + '</b></div>' +
    '<div class="btns"><button type="button" class="btn soft pillb" data-a="sheet" data-x="recon:' + esc(a.name) + '">對數</button><button type="button" class="btn soft pillb" data-a="p3Tick" data-x="' + esc(a.name) + '">逐筆</button><button type="button" class="btn ghost pillb" data-a="sheet" data-x="acct:' + esc(a.name) + '">帳戶設定</button></div></section>';
  h += '<div class="mnav out"><button type="button" class="nav" data-a="v26M" data-x="-1" aria-label="上個月">‹</button><b>' + mlabel(mk) + '</b><button type="button" class="nav" data-a="v26M" data-x="1" aria-label="下個月">›</button></div>';
  h += '<section class="card"><div class="hd"><h3>' + rs.length + ' 筆</h3><span class="t3">入 ' + fmt(inn) + ' · 出 ' + fmt(out) + '</span></div>' +
    (rs.length ? rs.map(function (r) { return recRow(r, true).replace('data-a="editRec"', 'data-a="v26Edit"'); }).join('') : '<p class="t3">呢個月冇記錄</p>') + '</section>';
  h += '<p class="t3 center">呢個帳戶合共 ' + all.length + ' 筆記錄 · 用左右箭咀轉月份</p>';
  return [a.name, h];
};
A.v26Acct = function (n) { openSheet('v26acct', { name: n, mk: mkOf(today()) }); };
A.v26M = function (x) { U.sheet.mk = addM(U.sheet.mk || mkOf(today()), +x); render(); };
A.v26Edit = function (id) { var keep = { name: U.sheet.name, mk: U.sheet.mk }; U.sheet = null; A.editRec(id); if (U.f) U.f.after = function () { openSheet('v26acct', keep); }; };
var _viewAcctV26 = viewAcct;
viewAcct = function () { return _viewAcctV26().replace(/data-a="sheet" data-x="acct:([^"]*)"/g, 'data-a="v26Acct" data-x="$1"').replace('<button type="button" class="btn soft big" data-a="sheet" data-x="acctNew">', '<p class="t3 center">撳帳戶名睇晒佢嘅記錄</p><button type="button" class="btn soft big" data-a="sheet" data-x="acctNew">'); };
render();

/* ===================== v27：揀帳戶少撳幾下 ===================== */
// 1. 某類型得一個帳戶（例如現金、八達通），撳類型就直接揀埋
var _fsetV27 = A.fset;
A.fset = function (x) {
  var i = x.indexOf('='), k = x.slice(0, i), v = x.slice(i + 1);
  if ((k === 'atype' || k === 'ttype') && U.f) {
    var field = k === 'atype' ? 'acct' : 'to', ex = k === 'ttype' ? U.f.acct : '';
    var list = S.accounts.filter(function (a) { return a.type === v && a.name !== ex; });
    if (list.length === 1) { U.f[k] = v; U.f[field] = list[0].name; if (field === 'acct') U.acctOpen = false; else U.toOpen = false; return render(); }
  }
  return _fsetV27(x);
};
// 2. 帳戶卡下面顯示最常用嘅 4 個帳戶，一撳就揀
function freqAccts(field, f) {
  var cnt = {}, n = 0;
  for (var i = S.records.length - 1; i >= 0 && n < 300; i--) { var r = S.records[i]; if (r.type !== f.type) continue; var a = field === 'to' ? r.to : r.acct; if (a && acctBy(a)) { cnt[a] = (cnt[a] || 0) + 1; n++; } }
  return Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).filter(function (a) { return field !== 'to' || a !== f.acct; }).slice(0, 4);
}
var _viewAddV27 = viewAdd;
viewAdd = function () {
  var h = _viewAddV27(), f = U.f; if (!f) return h;
  [['acct', 'acctOpen'], ['to', 'toOpen']].forEach(function (p) {
    if (p[0] === 'to' && f.type !== 'trf') return; if (U[p[1]]) return;
    var q = freqAccts(p[0], f).filter(function (a) { return a !== f[p[0]]; }); if (!q.length) return;
    var chips = '<div class="chips">' + q.map(function (a) { var ac = acctBy(a); return '<button type="button" class="achip" data-a="pickAcct" data-x="' + p[0] + '=' + esc(a) + '">' + ic(ac.ic, 28) + esc(a) + '</button>'; }).join('') + '</div>';
    var key = 'data-a="flipU" data-x="' + p[1] + '"', at = h.indexOf(key); if (at < 0) return;
    var end = h.indexOf('</section>', at); if (end < 0) return;
    h = h.slice(0, end) + chips + h.slice(end);
  });
  return h;
};
var _pickAcctV27 = A.pickAcct;
A.pickAcct = function (x) { var i = x.indexOf('='), k = x.slice(0, i), a = acctBy(x.slice(i + 1)); if (a && U.f) { if (k === 'acct') U.f.atype = a.type; else U.f.ttype = a.type; } return _pickAcctV27(x); };
/* v29：收到花紅／公司還款／美睫收入 → 即刻提你放入預留 */
var SRC_FUND_DEF = { '花紅': ['loan100kb'], '公司報銷': ['carlic', 'loan100k'], '美睫收入': ['loan100k'] };
var LASH_KEEP = 3000; // 美睫每月頭 $3,000 留作生活，多過嘅部分先放去還貸款
var V29_FROM = '2026-12-09'; // 之前嘅收入唔再提
function srcFunds(cat) { var m = S.fundSrc || SRC_FUND_DEF; return (m[cat] || []).map(fundById).filter(function (fd) { return fd && fd.acct && (+fd.target || 0) - fundSaved(fd) > 0.005; }); }
function srcUsed(r) { var s = 0; S.records.forEach(function (x) { if (x.srcRec === r.id && x.type === 'trf') s += x.amt; }); return r2(s); }
function srcAvail(r) {
  if (r.cat !== '美睫收入') return r2(Math.max(0, r.amt - srcUsed(r)));
  var mk = mkOf(r.date), tot = 0, used = 0;
  S.records.forEach(function (x) {
    if (x.type === 'inc' && x.cat === '美睫收入' && mkOf(x.date) === mk) tot += x.amt;
    if (x.type === 'trf' && x.srcRec && mkOf(x.date) === mk) { var o = S.records.filter(function (y) { return y.id === x.srcRec; })[0]; if (o && o.cat === '美睫收入') used += x.amt; }
  });
  return r2(Math.max(0, Math.min(r.amt - srcUsed(r), tot - LASH_KEEP - used)));
}
function lashLatest(r) { // 美睫：每個月只問最後一筆（多過 $3,000 嘅部分係成個月計）
  if (r.cat !== '美睫收入') return true;
  return !S.records.some(function (x) { return x !== r && x.type === 'inc' && x.cat === '美睫收入' && mkOf(x.date) === mkOf(r.date) && (x.date > r.date || (x.date === r.date && x.id > r.id)); });
}
function srcPending() {
  return S.records.filter(function (r) { return r.type === 'inc' && r.date >= V29_FROM && !r.fundAsk && (S.fundSrc || SRC_FUND_DEF)[r.cat] && lashLatest(r) && srcAvail(r) > 0.005 && srcFunds(r.cat).length; });
}
function srcTotal(r) { var p = srcPlan(r), t = 0; Object.keys(p).forEach(function (k) { t += evalAmt(p[k]); }); return r2(t); }
function srcPlan(r) { var left = srcAvail(r), out = {}; srcFunds(r.cat).forEach(function (fd) { var need = r2(Math.max(0, (+fd.target || 0) - fundSaved(fd))), a = r2(Math.min(need, left)); out[fd.id] = a > 0 ? String(a) : ''; left = r2(left - a); }); return out; }
SHEETS.v29src = function () {
  var s = U.sheet, r = S.records.filter(function (x) { return x.id === s.id; })[0]; if (!r) return ['放入預留', '<p class="t2">搵唔到呢筆記錄</p>'];
  var av = srcAvail(r), fs = srcFunds(r.cat), tot = 0;
  var h = '<p class="t2">收到 ' + esc(r.cat) + ' ' + fmt(r.amt) + '（' + md(r.date) + '，入咗 ' + esc(r.acct) + '）。' + (r.cat === '美睫收入' ? '今個月美睫頭 ' + fmt(LASH_KEEP) + ' 留作生活，多過嘅 ' + fmt(av) + ' 可以放去還貸款。' : '可以放 ' + fmt(av) + ' 入預留。') + '</p>';
  fs.forEach(function (fd) { var need = r2(Math.max(0, (+fd.target || 0) - fundSaved(fd))), v = s.a[fd.id] || ''; tot += evalAmt(v);
    h += '<label class="t2">' + esc(fd.name) + '（仲差 ' + fmt(need) + (fd.due ? ' · ' + fd.due + ' 要用' : '') + '）<input class="in" type="number" inputmode="decimal" value="' + esc(v) + '" data-f="sheet.a.' + fd.id + '"></label>'; });
  h += '<p class="t3">已經按次序幫你分好，可以改。會記做轉賬：' + esc(r.acct) + ' → 預留帳戶（唔計支出）。' + (r.cat === '花紅' ? '花紅放完仲有剩，記得轉去緊急儲備。' : '') + '</p>';
  h += '<button type="button" class="btn big" data-a="v29Save">放入預留</button><button type="button" class="btn ghost big" data-a="v29Skip">今次唔放</button>';
  return ['放入預留', h];
};
A.v29Open = function (id) { var r = S.records.filter(function (x) { return x.id === +id; })[0]; if (!r) return; openSheet('v29src', { id: r.id, a: srcPlan(r) }); };
A.v29Save = function () {
  var s = U.sheet, r = S.records.filter(function (x) { return x.id === s.id; })[0]; if (!r) return;
  var av = srcAvail(r), tot = 0, n = 0, rows = [];
  srcFunds(r.cat).forEach(function (fd) { var a = evalAmt(s.a[fd.id]); if (a > 0) { rows.push([fd, a]); tot += a; } });
  if (!rows.length) return toast('請填金額，或者撳「今次唔放」');
  if (tot > av + 0.005) return toast('合共 ' + fmt(tot) + '，多過可以放嘅 ' + fmt(av));
  rows.forEach(function (x) { S.records.push({ id: nid(), date: today(), type: 'trf', amt: r2(x[1]), acct: r.acct, to: x[0].acct, kind: '存入獨立帳戶', note: '預留：' + x[0].name + '（' + r.cat + '）', fund: x[0].id, src: 'fund', srcRec: r.id }); n++; });
  if (srcAvail(r) <= 0.005 || r.cat !== '美睫收入') r.fundAsk = 'done';
  save(); U.sheet = null; toast('已放 ' + fmt(tot) + ' 入 ' + n + ' 個預留');
};
A.v29Skip = function () { var r = S.records.filter(function (x) { return x.id === U.sheet.id; })[0]; if (r) r.fundAsk = 'skip'; save(); U.sheet = null; render(); };
// 記低收入之後即刻問
var _saveFormV29 = saveForm;
saveForm = function () {
  var f = U.f; if (!f) return _saveFormV29();
  var isNew = !f.id, id = f.id || S.nextId, cat = f.cat, typ = f.type;
  _saveFormV29(); if (U.f || !isNew || typ !== 'inc') return;
  var r = S.records.filter(function (x) { return x.id === id; })[0];
  if (r && !r.fundAsk && (S.fundSrc || SRC_FUND_DEF)[cat] && srcAvail(r) > 0.005 && srcFunds(cat).length) A.v29Open(r.id);
};
// 今日要做：未放嘅提醒
var _todosV29 = todos;
todos = function () {
  var t = _todosV29();
  srcPending().forEach(function (r) { t.unshift(['收到 ' + r.cat + ' ' + fmt(r.amt) + '：放入預留', md(r.date) + ' · 放 ' + fmt(srcTotal(r)) + ' 去 ' + srcFunds(r.cat).map(function (fd) { return fd.name; }).join('、'), '放', 'v29:' + r.id, true]); });
  return t;
};
var _todoV29 = A.todo;
A.todo = function (x) { if (String(x).indexOf('v29:') === 0) return A.v29Open(x.slice(4)); return _todoV29(x); };
render();
