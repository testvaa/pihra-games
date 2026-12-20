/* Pihra Games — страница награды: ночь у костра, муравей дома, салют; книга-подарок в ленточке. */
(function () {
  'use strict';
  var P = window.Pihra, A = P.art;
  var won = P.store.get('won') === '1';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  var sc = document.getElementById('r-score');
  var wt = parseFloat(P.store.get('winTime') || P.store.get('bestTime') || '0');
  if (sc) sc.textContent = wt ? P.scoreFor(wt) : (P.store.get('winScore') || '0');
  var tm = document.getElementById('r-time');
  if (tm) tm.textContent = P.fmtTime(wt);
  /* сколько еды съедено в победном забеге */
  var re = document.getElementById('r-eat');
  function showEat() {
    var e = {}; try { e = JSON.parse(P.store.get('winEat') || '{}') || {}; } catch (x) {}
    if (re && P.foodTotal(e)) { re.hidden = false; P.foodLine(document.getElementById('r-eat-line'), e, true); }
  }
  showEat(); if (P.onLang) P.onLang(showEat);

  /* ---------- сцена ---------- */
  var cv = document.getElementById('scene'), ctx = cv.getContext('2d');
  var k = 2, LW = 600, LH = 360, GY = 300, FX = 400, time = 0, last = 0, raf = 0, nextShot = 0.4;
  var pal = A.palette(1), sparks = [];
  var SETS = [['#ffd23f', '#fff0a0', '#ff9a3d'], ['#ff5d73', '#ffb3c0', '#ffd23f'], ['#88d066', '#d8ff9a', '#ffffff'], ['#8fb8ff', '#d8e6ff', '#ffffff']];

  function resize() {
    var dpr = window.devicePixelRatio || 1, W = window.innerWidth, H = window.innerHeight;
    k = Math.max(1, Math.round(Math.min(H * dpr / 380, W * dpr / 236)));
    LW = Math.ceil(W * dpr / k); LH = Math.ceil(H * dpr / k);
    cv.width = LW * k; cv.height = LH * k;
    cv.style.width = (LW * k / dpr) + 'px'; cv.style.height = (LH * k / dpr) + 'px';
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.imageSmoothingEnabled = false;
    GY = LH - Math.max(48, Math.round(LH * 0.16));
    FX = Math.round(LW * (W >= 1000 ? 0.74 : 0.5));
    draw();
  }

  function shot() {
    var x = LW * (0.15 + Math.random() * 0.7), y = 24 + Math.random() * Math.max(30, GY - 200);
    var set = SETS[Math.floor(Math.random() * SETS.length)], n = 36 + Math.floor(Math.random() * 16), sp = 50 + Math.random() * 40;
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2, v = sp * (0.6 + Math.random() * 0.5);
      sparks.push({ x: x, y: y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 + Math.random() * 0.6, c: set[i % 3] });
    }
  }

  function draw() {
    A.drawWorld(ctx, { W: LW, H: LH, gy: GY, cam: 2400, pal: pal, time: time });
    for (var i = 0; i < sparks.length; i++) {
      var s = sparks[i], al = Math.min(1, s.life);
      ctx.globalAlpha = al * 0.5; ctx.fillStyle = s.c; ctx.fillRect(Math.round(s.px), Math.round(s.py), 1, 1);
      ctx.globalAlpha = al; ctx.fillRect(Math.round(s.x), Math.round(s.y), 1, 1);
    }
    ctx.globalAlpha = 1;
    A.drawAnthill(ctx, FX + 200, GY, time, 0.9);
    A.drawTent(ctx, FX + 84, GY, 1, 1);
    A.drawLog(ctx, FX - 74, GY, 1);
    A.drawCampDark(ctx, FX, GY, LW, LH, 1);
    A.drawFire(ctx, FX, GY, time, 1);
    A.drawAntSit(ctx, FX - 54, GY, time, { rim: true });
    A.drawFireflies(ctx, LW, GY, time, 1);
  }

  function frame(now) {
    raf = 0;
    var dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now; time += dt;
    if (won) {
      nextShot -= dt;
      if (nextShot <= 0) { shot(); nextShot = 0.7 + Math.random() * 1.1; }
    }
    for (var i = sparks.length - 1; i >= 0; i--) {
      var s = sparks[i];
      s.px = s.x; s.py = s.y;
      s.vx *= 1 - dt * 1.2; s.vy = s.vy * (1 - dt * 1.2) + 40 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt * 0.8;
      if (s.life <= 0) sparks.splice(i, 1);
    }
    draw();
    if (!reduce.matches && !document.hidden) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  function kick() { if (!raf && !reduce.matches) raf = requestAnimationFrame(frame); }
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) kick(); });
  resize();
  kick();

  /* ---------- книга в подарочной ленте ---------- */
  var bk = document.getElementById('r-book');
  if (bk) {
    var g = bk.getContext('2d');
    g.imageSmoothingEnabled = false;
    /* тень */
    g.fillStyle = 'rgba(0,0,0,.3)'; A.ell(g, 32, 52, 27, 3);
    /* страницы снизу и справа */
    g.fillStyle = '#c9b48c'; g.fillRect(9, 47, 47, 4); g.fillRect(51, 9, 5, 42);
    g.fillStyle = '#f4ead0'; g.fillRect(9, 47, 46, 3); g.fillRect(51, 9, 4, 41);
    g.fillStyle = '#d8c8a4';
    for (var y = 11; y < 49; y += 2) g.fillRect(52, y, 3, 1);
    for (var x = 11; x < 52; x += 3) g.fillRect(x, 48, 2, 1);
    /* обложка: свет сверху-слева, переходы — матрицей Байера */
    var T = ['#2c1758', '#3d2178', '#512c98', '#6a3cb8', '#8a5ed6'];
    for (var yy = 6; yy < 47; yy++) for (var xx = 6; xx < 51; xx++) {
      var v = 1 - ((xx - 6) / 45 * 0.55 + (yy - 6) / 41 * 0.45) + (A.bayer(xx, yy) - 0.5) * 0.18;
      g.fillStyle = T[Math.max(0, Math.min(4, Math.floor(v * 5)))]; g.fillRect(xx, yy, 1, 1);
    }
    g.fillStyle = '#1e0f40'; g.fillRect(6, 6, 4, 41); g.fillRect(5, 7, 1, 39); g.fillRect(6, 46, 45, 1);
    g.fillStyle = '#a888e8'; g.fillRect(10, 6, 41, 1); g.fillRect(10, 7, 1, 39);
    /* тиснение: муравей на обложке */
    g.fillStyle = '#c99a2e';
    A.ell(g, 17, 39, 3.5, 2.6); A.ell(g, 22, 38, 2, 1.8); A.ell(g, 26, 37, 2.2, 2);
    A.line(g, 27, 35, 29, 32); A.line(g, 18, 41, 16, 43); A.line(g, 21, 40, 21, 43); A.line(g, 24, 40, 26, 43);
    /* лента крест-накрест */
    var R = ['#8a5200', '#d09200', '#ffd23f', '#fff0a0'];
    g.fillStyle = R[1]; g.fillRect(28, 6, 6, 41); g.fillRect(5, 23, 46, 6);
    g.fillStyle = R[2]; g.fillRect(29, 6, 3, 41); g.fillRect(5, 24, 46, 3);
    g.fillStyle = R[3]; g.fillRect(29, 6, 1, 41); g.fillRect(5, 24, 46, 1);
    g.fillStyle = R[0]; g.fillRect(33, 6, 1, 41); g.fillRect(5, 28, 46, 1);
    /* бант */
    g.fillStyle = R[0]; A.ell(g, 24, 4.5, 6.5, 4.5); A.ell(g, 38, 4.5, 6.5, 4.5);
    g.fillStyle = R[2]; A.ell(g, 24, 4, 5.5, 3.5); A.ell(g, 38, 4, 5.5, 3.5);
    g.fillStyle = R[0]; A.ell(g, 25, 4.5, 2.5, 1.5); A.ell(g, 37, 4.5, 2.5, 1.5);
    g.fillStyle = R[3]; g.fillRect(20, 2, 3, 1); g.fillRect(36, 2, 3, 1);
    g.fillStyle = R[1]; g.fillRect(28, 1, 6, 7); g.fillStyle = R[2]; g.fillRect(29, 2, 3, 5); g.fillStyle = R[3]; g.fillRect(29, 2, 1, 2);
    g.fillStyle = R[1]; A.line(g, 29, 8, 26, 13, 2); A.line(g, 33, 8, 36, 13, 2);
    /* бирка с вопросом: что внутри — пока секрет */
    g.fillStyle = '#6b4a2a'; A.line(g, 34, 28, 43, 34);
    g.fillStyle = '#1b1530'; g.fillRect(42, 33, 14, 12);
    g.fillStyle = '#fff6e6'; g.fillRect(43, 34, 12, 10);
    g.fillStyle = '#e6d8b8'; g.fillRect(43, 43, 12, 1);
    g.fillStyle = '#ff5d73'; g.fillRect(47, 35, 4, 1); g.fillRect(51, 36, 1, 2); g.fillRect(49, 38, 2, 1); g.fillRect(49, 39, 1, 2); g.fillRect(49, 42, 1, 1);
    /* искорки */
    g.fillStyle = '#fff0a0';
    [[3, 14], [58, 4], [60, 24], [2, 34]].forEach(function (p) { g.fillRect(p[0], p[1] - 1, 1, 3); g.fillRect(p[0] - 1, p[1], 3, 1); });
  }
})();

/* вкладки «Подарок» / «Что дальше»: работают только на узком экране, на широком видны обе карточки */
(function () {
  var list = document.querySelector('.r-tabs');
  if (!list) return;
  var tabs = [].slice.call(list.querySelectorAll('[role=tab]'));
  var mq = window.matchMedia('(max-width: 999px)'), cur = 0;
  function panel(t) { return document.getElementById(t.getAttribute('aria-controls')); }
  function apply() {
    var on = mq.matches;
    tabs.forEach(function (t, i) {
      var p = panel(t), sel = i === cur;
      t.setAttribute('aria-selected', String(sel)); t.tabIndex = sel ? 0 : -1;
      p.classList.toggle('r-off', on && !sel);
      if (on) { p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', t.id); }
      else { p.removeAttribute('role'); p.removeAttribute('aria-labelledby'); }
    });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { cur = i; apply(); });
    t.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault(); cur = (cur + d + tabs.length) % tabs.length; apply(); tabs[cur].focus();
    });
  });
  if (mq.addEventListener) mq.addEventListener('change', apply); else mq.addListener(apply);
  apply();
})();
