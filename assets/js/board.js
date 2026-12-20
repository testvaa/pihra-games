/* Pihra Games — доска побед и «Поделиться».
   Очки считаются от времени забега: чем быстрее пройдены все три уровня, тем больше очков.
   Сейчас доска хранится в браузере игрока (localStorage). Чтобы у всех была общая доска,
   нужен сервер: достаточно заменить функции load/save на запросы к нему — остальное не меняется. */
(function () {
  'use strict';
  var P = window.Pihra;
  var KEY = 'board', MAX = 50, TOP = 3;
  var subs = [], expanded = false;

  /* ---------- время и очки ---------- */
  P.fmtTime = function (sec) {
    if (!isFinite(sec) || sec <= 0) return '—';
    var m = Math.floor(sec / 60), s = sec - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
  };
  /* 2:00 (без ошибок, без сахара) — около 8300 очков; каждая лишняя секунда отнимает */
  P.scoreFor = function (sec) { return Math.round(1000000 / Math.max(30, sec)); };
  /* еда: { straw: 3, apple: 1, … } — сколько съедено каждого вида */
  P.foodTotal = function (eat) { var n = 0; for (var k in eat || {}) n += eat[k] || 0; return n; };
  /* строка «картинка × число» по всем видам еды; total — добавить «= итог» */
  P.foodLine = function (el, eat, total) {
    el.textContent = '';
    var any = false;
    (P.art ? P.art.foodKinds : []).forEach(function (k) {
      var n = (eat || {})[k] || 0;
      if (!n) return;
      any = true;
      var s = document.createElement('span'); s.className = 'food-n';
      var img = document.createElement('img'); img.src = P.art.foodIcon(k); img.alt = P.t('f.' + k); img.title = P.t('f.' + k); img.width = 14; img.height = 14;
      s.appendChild(img); s.appendChild(document.createTextNode('×' + n));
      el.appendChild(s);
    });
    if (!any) { el.textContent = P.t('b.none'); return; }
    if (total) { var t = document.createElement('b'); t.className = 'food-sum'; t.textContent = '= ' + P.foodTotal(eat); el.appendChild(t); }
  };
  P.cleanNick = function (s) {
    return String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  };

  /* ---------- хранилище ---------- */
  function valid(e) { return e && typeof e.nick === 'string' && e.nick && isFinite(e.time) && e.time > 0 && isFinite(e.date); }
  function load() {
    try { var a = JSON.parse(P.store.get(KEY) || '[]'); return Array.isArray(a) ? a.filter(valid) : []; } catch (e) { return []; }
  }
  function save(a) { P.store.set(KEY, JSON.stringify(a)); }
  function sorted(a) { return a.sort(function (x, y) { return x.time - y.time || x.date - y.date; }); }
  function mine() { try { return JSON.parse(P.store.get('mine') || '[]'); } catch (e) { return []; } }

  P.board = {
    list: function () { return sorted(load()); },
    add: function (nick, time, eat) {
      var e = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), nick: nick, time: Math.round(time * 10) / 10, score: P.scoreFor(time), date: Date.now(), eat: eat || {} };
      var a = sorted(load().concat(e)).slice(0, MAX);
      save(a);
      var m = mine(); m.push(e.id); P.store.set('mine', JSON.stringify(m.slice(-20)));
      P.store.set('nick', nick);
      subs.forEach(function (fn) { fn(); });
      var place = 0;
      a.forEach(function (x, i) { if (x.id === e.id) place = i + 1; });
      return { entry: e, place: place };
    },
    /* лучший результат этого игрока */
    myBest: function () {
      var m = mine(), a = this.list();
      for (var i = 0; i < a.length; i++) if (m.indexOf(a[i].id) >= 0) return { entry: a[i], place: i + 1 };
      return null;
    },
    onChange: function (fn) { subs.push(fn); }
  };

  /* ---------- поделиться ---------- */
  function pageUrl() {
    if (P.links.site) return P.links.site;
    if (/^https?:$/.test(location.protocol)) return location.origin + location.pathname.replace(/[^/]*$/, '') + '#play';
    return P.links.x;
  }
  var ICONS = {
    x: 'M0 0h2v1h1v1h2V1h1V0h2v1H7v1H6v1H5v2h1v1h1v1h1v1H6V7H5V6H3v1H2v1H0V7h1V6h1V5h1V3H2V2H1V1H0z',
    copy: 'M2 0h6v6H6V2H2zM0 2h5v6H0z'
  };
  function icon(d) {
    return '<svg width="16" height="16" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="' + d + '"/></svg>';
  }
  /* заполняет контейнер двумя кнопками: пост в X и «Скопировать ссылку» */
  P.shareRow = function (box, entry) {
    var text = P.t('s.text', { t: P.fmtTime(entry.time), s: entry.score, f: P.foodTotal(entry.eat) }), url = pageUrl();
    var enc = encodeURIComponent;
    var links = [
      ['x', P.t('s.x'), 'https://x.com/intent/post?text=' + enc(text) + '&url=' + enc(url)]
    ];
    box.textContent = '';
    links.forEach(function (l) {
      var a = document.createElement('a');
      a.className = 'share-btn'; a.href = l[2]; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.innerHTML = icon(ICONS[l[0]]) + '<span></span>';
      a.lastChild.textContent = l[1];
      box.appendChild(a);
    });
    var cp = document.createElement('button');
    cp.type = 'button'; cp.className = 'share-btn';
    cp.innerHTML = icon(ICONS.copy) + '<span></span>';
    cp.lastChild.textContent = P.t('s.copy');
    cp.addEventListener('click', function () {
      var done = function () { cp.lastChild.textContent = P.t('s.copied'); setTimeout(function () { cp.lastChild.textContent = P.t('s.copy'); }, 1600); };
      var all = text + ' ' + url;
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(all).then(done, function () { fallbackCopy(all); done(); });
      else { fallbackCopy(all); done(); }
    });
    box.appendChild(cp);
  };
  function fallbackCopy(s) {
    var ta = document.createElement('textarea');
    ta.value = s; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }

  /* ---------- таблица у костра ---------- */
  function fmtDate(ms) {
    var d = new Date(ms);
    return d.toLocaleDateString(P.lang === 'ru' ? 'ru-RU' : 'en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' });
  }
  function foodTitle(eat) {
    var r = [];
    (P.art ? P.art.foodKinds : []).forEach(function (k) { if (eat && eat[k]) r.push(P.t('f.' + k) + ' ×' + eat[k]); });
    return r.join(', ');
  }
  function td(tr, text, cls) { var c = document.createElement('td'); c.textContent = text; if (cls) c.className = cls; tr.appendChild(c); return c; }

  function render() {
    var wrap = document.getElementById('board-table');
    if (!wrap) return;
    var a = P.board.list(), m = mine();
    wrap.textContent = '';
    if (!a.length) {
      var p = document.createElement('p'); p.className = 'board-empty'; p.textContent = P.t('b.empty');
      wrap.appendChild(p);
    } else {
      var t = document.createElement('table'), head = document.createElement('tr');
      ['#', P.t('b.nick'), P.t('b.time'), P.t('b.score'), P.t('b.food'), P.t('b.date')].forEach(function (h, i) {
        var th = document.createElement('th'); th.scope = 'col'; th.textContent = h; if (i === 5) th.className = 'date'; if (i === 4) th.className = 'food'; head.appendChild(th);
      });
      var thead = document.createElement('thead'); thead.appendChild(head); t.appendChild(thead);
      var body = document.createElement('tbody');
      a.slice(0, expanded ? MAX : TOP).forEach(function (e, i) {
        var tr = document.createElement('tr');
        if (m.indexOf(e.id) >= 0) tr.className = 'me';
        td(tr, String(i + 1), 'place p' + (i + 1));
        td(tr, e.nick, 'nick');
        td(tr, P.fmtTime(e.time), 'num');
        td(tr, String(e.score), 'num');
        var fc = td(tr, String(P.foodTotal(e.eat)), 'num food');
        fc.title = foodTitle(e.eat);
        td(tr, fmtDate(e.date), 'date');
        body.appendChild(tr);
      });
      t.appendChild(body);
      wrap.appendChild(t);
      /* кнопка разворачивает остальные места и итоги по еде */
      var more = document.createElement('button');
      more.type = 'button'; more.className = 'board-more';
      more.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      more.textContent = expanded ? P.t('b.less') : a.length > TOP ? P.t('b.all', { n: a.length }) : P.t('b.more');
      more.addEventListener('click', function () {
        expanded = !expanded; render();
        var nb = wrap.querySelector('.board-more'); if (nb) nb.focus({ preventScroll: true });
      });
      wrap.appendChild(more);
      /* в свёрнутом виде — только тройка лидеров; общий итог — сколько всего съели все, кто на доске */
      if (expanded) {
        var all = {};
        a.forEach(function (e) { for (var k in e.eat || {}) all[k] = (all[k] || 0) + e.eat[k]; });
        var sum = document.createElement('div'); sum.className = 'board-total';
        var lab = document.createElement('span'); lab.className = 'food-label'; lab.textContent = P.t('b.total');
        var line = document.createElement('span'); line.className = 'food-line';
        P.foodLine(line, all, true);
        sum.appendChild(lab); sum.appendChild(line);
        wrap.appendChild(sum);
      }
    }
    /* свой лучший результат и кнопки «Поделиться» */
    var me = document.getElementById('board-me'), row = document.getElementById('board-share');
    var b = P.board.myBest();
    if (me && row) {
      me.hidden = !b;
      if (b) {
        document.getElementById('board-me-text').textContent = P.t('b.me', { n: b.place, nick: b.entry.nick, t: P.fmtTime(b.entry.time), s: b.entry.score });
        var mf = document.getElementById('board-me-food');
        if (mf) { mf.hidden = !expanded; P.foodLine(mf, b.entry.eat, true); }
        P.shareRow(row, b.entry);
      }
    }
  }
  P.board.onChange(render);
  P.onLang(render);
  P.board.render = render;

  /* на узких экранах доска открывается вместо карточки костра */
  document.addEventListener('DOMContentLoaded', function () {
    var fin = document.querySelector('.finale');
    document.querySelectorAll('[data-board]').forEach(function (b) {
      b.addEventListener('click', function () {
        var open = !fin.classList.contains('show-board');
        fin.classList.toggle('show-board', open);
        var target = fin.querySelector(open ? '.board [data-board]' : '.main [data-board]');
        if (target) target.focus({ preventScroll: true });
      });
    });
  });
})();
