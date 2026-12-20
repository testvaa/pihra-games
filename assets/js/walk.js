/* Pihra Games — прогулка: прокрутка ведёт муравья по дороге, день сменяется ночью, в конце костёр. */
(function () {
  'use strict';
  var P = window.Pihra, A = P.art;
  var canvas = document.getElementById('world');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var panels = Array.prototype.slice.call(document.querySelectorAll('.panel'));
  var dots = Array.prototype.slice.call(document.querySelectorAll('.route a'));
  var N = panels.length - 1;               /* число переходов между главами */
  var SEG = 340;                            /* логических пикселей дороги на главу */
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var meta = document.querySelector('meta[name="theme-color"]');

  var k = 2, LW = 600, LH = 360, GY = 300, AX = 160, SHIFT = 0;
  var pTarget = 0, pView = -1, camPrev = 0, phase = 0, dir = 1, time = 0, last = 0, raf = 0, idle = 0;
  var curCh = -1, paused = false;
  var bubble = document.getElementById('say'), bubbleKey = '';
  var launchBtn = document.getElementById('launch'), launchKey = '', padX = 0;

  function resize() {
    var dpr = window.devicePixelRatio || 1, W = window.innerWidth, H = window.innerHeight;
    /* мелкий пиксель: около 380 логических строк на экран */
    k = Math.max(1, Math.round(Math.min(H * dpr / 380, W * dpr / 236)));
    /* Пробные режимы масштаба (совет «масштабируй всю сцену целиком в 2×, 3×, 4×, фильтр — ближайший сосед»):
       ?px=1 — сцена рисуется в буфер LW×LH, одна клетка мира = один пиксель буфера;
       ?px=2 — буфер на мелкой сетке (клетка мира = 2×2), а k всегда чётный, чтобы мелкий пиксель был целым */
    var mode = (location.search.match(/[?&]px=(\d)/) || [])[1], kk = k;
    if (mode === '2') { var kf = Math.max(1, Math.round(Math.min(H * dpr / 760, W * dpr / 472))); k = kf * 2; kk = 2; }
    else if (mode === '1') kk = 1;
    LW = Math.ceil(W * dpr / k); LH = Math.ceil(H * dpr / k);
    canvas.width = LW * kk; canvas.height = LH * kk;
    canvas.style.width = (LW * k / dpr) + 'px'; canvas.style.height = (LH * k / dpr) + 'px';
    ctx.setTransform(kk, 0, 0, kk, 0, 0);
    ctx.imageSmoothingEnabled = false;
    GY = LH - Math.max(48, Math.round(LH * 0.16));
    /* верх сцены у костра (облачко «Давай играть!» и «Старт») — по нему CSS ограничивает высоту карточек */
    document.documentElement.style.setProperty('--scene-top', Math.round((GY - 60) * k / dpr - 52) + 'px');
    AX = Math.round(LW * (LW < 340 ? 0.14 : 0.3));
    /* финал на широком экране: слева карточка с доской, справа вся сцена привала (бревно, костёр, палатка, ракета).
       SHIFT — на сколько логических пикселей сдвигаем сцену вправо, чтобы привал встал в центр свободной половины */
    SHIFT = 0;
    var fin = document.getElementById('ch5');
    if (fin && W >= 760 && W / H >= 1.25) {
      var edge = fin.getBoundingClientRect().right * dpr / k + 10;   /* правый край карточки */
      var span = 306;                                                /* ширина привала: от бревна до ракеты */
      var fx = edge + Math.max(0, (LW - edge - span) / 2) + 106;     /* куда встанет костёр */
      fx = Math.min(fx, LW - 124);
      SHIFT = Math.max(0, Math.round(fx - (AX + 80)));
    }
    readScroll();
    pView = pTarget;
    kick();
  }

  function total() { return Math.max(1, document.documentElement.scrollHeight - window.innerHeight); }
  /* отладка: ?at=0.5 ставит муравья в нужную точку пути без прокрутки */
  var forced = (location.search.match(/[?&]at=([\d.]+)/) || [])[1];
  forced = forced === undefined ? null : parseFloat(forced);
  function readScroll() { pTarget = forced !== null ? forced : A.clamp(window.scrollY / total(), 0, 1); }

  function camAt(p) { return p * N * SEG; }

  /* ---------- главы ---------- */
  function updatePanels(p) {
    var x = p * N, best = Math.round(x);
    panels.forEach(function (el, i) {
      var d = x - i, ad = Math.abs(d);
      var o = A.clamp(1 - (ad - 0.28) / 0.22, 0, 1);
      if (i === N && d > 0) o = 1;
      var shown = o > 0.01;
      el.style.opacity = o.toFixed(3);
      el.style.visibility = shown ? 'visible' : 'hidden';
      var ty = reduce.matches ? 0 : Math.round(-d * 40);
      el.style.translate = '0 ' + ty + 'px';
      var on = o > 0.6;
      el.classList.toggle('on', on);
      el.inert = !on;
    });
    if (best !== curCh) {
      curCh = best;
      dots.forEach(function (a, i) {
        if (i === best) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
        a.classList.toggle('past', i < best);
      });
    }
  }

  /* ---------- кадр ---------- */
  function draw() {
    /* сдвиг сцены вправо нарастает на последнем отрезке пути: муравей идёт к своему костру в правой половине */
    var sh = Math.round(SHIFT * A.clamp((pView - 0.82) / 0.18, 0, 1));
    var cam = camAt(pView) - sh, pal = A.palette(pView);
    var night = pal.night;
    A.drawWorld(ctx, { W: LW, H: LH, gy: GY, cam: cam, pal: pal, time: time });

    var off = Math.floor(cam);
    /* таблички глав: стоят там, где муравей останавливается на главе */
    for (var i = 1; i < N; i++) {
      var sx = Math.round(camAt(i / N) + AX + 104 - off);
      if (sx > -40 && sx < LW + 40) A.drawSign(ctx, sx, GY, '0' + i, night);
    }
    /* старт: флажок */
    var st = Math.round(AX - 36 - off);
    if (st > -30) A.drawFlag(ctx, st, GY, time, night);
    /* привал в конце */
    var endCam = camAt(1), fireX = Math.round(endCam + AX + 80 - off);
    if (fireX < LW + 160) {
      /* космодром — за палаткой; на узком экране ракета взлетает из-за неё */
      padX = Math.min(fireX + 178, LW - 26);
      if (P.rocket) P.rocket.draw(ctx, padX, GY, time, night);
      A.drawTent(ctx, fireX + 84, GY, night, night);
      A.drawLog(ctx, fireX - 84, GY, night);
    }

    var sit = pView > 0.992;
    var ay = GY - 38;
    if (fireX < LW + 160) {
      A.drawCampDark(ctx, fireX, GY, LW, LH, night);
      A.drawFire(ctx, fireX, GY, time, night);
    }
    if (sit) {
      /* сидит на бревне и держит планшет: на экране крутится та самая мини-игра */
      A.drawAntSit(ctx, fireX - 64, GY, time, { rim: true });
    } else {
      A.drawAnt(ctx, AX + sh, ay, phase, { flip: dir < 0, moon: night > 0.45 });
    }
    A.drawFireflies(ctx, LW, GY, time, night);

    if (meta) meta.setAttribute('content', A.css(pal.skyTop));
    placeBubble(sit && fireX < LW + 160 ? fireX - 52 : null, GY - 60);
    placeLaunch(sit && P.rocket && P.rocket.ready() && fireX < LW + 160 ? padX : null, GY - 58);
  }

  /* облачко «Давай играть!» над головой сидящего муравья (HTML поверх холста) */
  function placeBubble(lx, ly) {
    if (!bubble) return;
    var show = lx !== null && !paused;
    var dpr = window.devicePixelRatio || 1;
    var key = show ? Math.round(lx * k / dpr) + ',' + Math.round((LH - ly) * k / dpr) : 'off';
    if (key === bubbleKey) return;
    bubbleKey = key;
    bubble.hidden = !show;
    if (!show) return;
    bubble.style.left = Math.round(lx * k / dpr) + 'px';
    bubble.style.bottom = Math.round((LH - ly) * k / dpr) + 'px';
  }

  /* кнопка «Старт» над ракетой */
  function placeLaunch(lx, ly) {
    if (!launchBtn) return;
    var show = lx !== null && !paused;
    var dpr = window.devicePixelRatio || 1;
    var key = show ? Math.round(lx * k / dpr) + ',' + Math.round((LH - ly) * k / dpr) : 'off';
    if (key === launchKey) return;
    launchKey = key;
    launchBtn.hidden = !show;
    if (!show) return;
    launchBtn.style.left = Math.round(lx * k / dpr) + 'px';
    launchBtn.style.bottom = Math.round((LH - ly) * k / dpr) + 'px';
  }
  if (launchBtn) launchBtn.addEventListener('click', function () { if (P.rocket && P.rocket.launch()) { placeLaunch(null); kick(); } });

  function frame(now) {
    raf = 0;
    var dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    time += dt;
    if (P.rocket) P.rocket.update(dt);
    var prev = pView;
    if (reduce.matches) pView = pTarget;
    else pView += (pTarget - pView) * Math.min(1, dt * 7);
    if (Math.abs(pTarget - pView) < 0.00005) pView = pTarget;

    var cam = camAt(pView), dc = cam - camPrev;
    camPrev = cam;
    if (Math.abs(dc) > 0.02) { dir = dc > 0 ? 1 : -1; phase += Math.abs(dc) * 0.3; idle = 0; }
    else idle += dt;

    updatePanels(pView);
    draw();

    var moving = pView !== pTarget || prev !== pView;
    var animated = !reduce.matches && pView > 0.6;   /* огонь, светлячки, звёзды */
    if (!paused && !document.hidden && (moving || animated)) raf = requestAnimationFrame(frame);
    else last = 0;
  }

  function kick() { if (!raf && !paused) raf = requestAnimationFrame(frame); }

  P.walk = {
    pause: function () { paused = true; if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; placeBubble(null); placeLaunch(null); },
    resume: function () { paused = false; kick(); }
  };

  /* ---------- события ---------- */
  /* доводчик: когда прокрутка остановилась между главами, плавно доехать до ближайшей */
  var settleT = 0, touching = false;
  function settle() {
    if (touching || paused || forced !== null) return;
    var x = pTarget * N, near = Math.round(x);
    if (Math.abs(x - near) > 0.015) window.scrollTo({ top: Math.round(near / N * total()), behavior: reduce.matches ? 'auto' : 'smooth' });
  }
  window.addEventListener('touchstart', function () { touching = true; }, { passive: true });
  window.addEventListener('touchend', function () { touching = false; clearTimeout(settleT); settleT = setTimeout(settle, 400); }, { passive: true });
  window.addEventListener('scroll', function () {
    readScroll(); kick();
    clearTimeout(settleT); settleT = setTimeout(settle, 320);
  }, { passive: true });
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) kick(); });

  function goto(i) {
    var top = (i / N) * total();
    window.scrollTo({ top: top, behavior: reduce.matches ? 'auto' : 'smooth' });
  }
  document.querySelectorAll('[data-goto]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      goto(+a.getAttribute('data-goto'));
      var panel = panels[+a.getAttribute('data-goto')];
      if (panel) setTimeout(function () { var f = panel.querySelector('a,button'); if (f && f.closest('.panel.on')) f.focus({ preventScroll: true }); }, 900);
    });
  });
  /* ← → (и A/D, Ф/В): удержание — муравей идёт по дороге, отпустил — доходит до ближайшей главы по ходу движения */
  var held = 0, keyRaf = 0, keyLast = 0, keyMoved = false;
  function keyDir(e) {
    if (e.code === 'ArrowRight' || e.code === 'KeyD') return 1;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') return -1;
    return 0;
  }
  function keyBlocked(e) {
    if (paused || e.altKey || e.ctrlKey || e.metaKey) return true;
    var t = e.target;
    return !!(t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)));
  }
  function keyStep(now) {
    if (!held) { keyRaf = 0; return; }
    var dt = keyLast ? Math.min(0.05, (now - keyLast) / 1000) : 0;
    keyLast = now;
    var px = held * dt * 0.9 * total() / N;           /* 0,9 главы в секунду */
    if (Math.abs(px) >= 0.5) { window.scrollBy(0, px); keyMoved = true; }
    clearTimeout(settleT);
    keyRaf = requestAnimationFrame(keyStep);
  }
  function keyRelease() {
    if (!held) return;
    var d = held; held = 0; keyLast = 0;
    if (keyRaf) cancelAnimationFrame(keyRaf); keyRaf = 0;
    clearTimeout(settleT);
    var x = pTarget * N, near = Math.round(x);
    /* короткое нажатие или остановка между главами — следующая глава в сторону движения */
    var to = Math.abs(x - near) < 0.02 && keyMoved ? near : (d > 0 ? Math.floor(x + 0.02) + 1 : Math.ceil(x - 0.02) - 1);
    goto(A.clamp(to, 0, N));
  }
  document.addEventListener('keydown', function (e) {
    var d = keyDir(e);
    if (!d || keyBlocked(e)) return;
    e.preventDefault();
    if (e.repeat && held) return;
    if (held !== d) { held = d; keyMoved = false; keyLast = 0; if (!keyRaf) keyRaf = requestAnimationFrame(keyStep); }
  });
  document.addEventListener('keyup', function (e) { if (keyDir(e) === held) keyRelease(); });
  window.addEventListener('blur', keyRelease);

  /* «Сразу к костру» */
  var skip = document.querySelector('.skip');
  if (skip) skip.addEventListener('click', function (e) {
    e.preventDefault(); goto(N);
    setTimeout(function () { var b = document.querySelector('[data-play]'); if (b) b.focus({ preventScroll: true }); }, 900);
  });
  /* Tab в скрытую главу: перевести прокрутку на неё */
  document.addEventListener('focusin', function (e) {
    var panel = e.target.closest && e.target.closest('.panel');
    if (panel && !panel.classList.contains('on')) goto(+panel.getAttribute('data-ch'));
  });

  /* ссылка с адресом #ch3 или #play (со страницы награды) — сразу на нужную главу */
  if ('scrollRestoration' in history && /^#(ch\d|play)$/.test(location.hash)) history.scrollRestoration = 'manual';
  function jumpToHash() {
    var m = location.hash.match(/^#(?:ch(\d)|play)$/);
    if (!m) return;
    var i = m[1] !== undefined ? Math.min(N, +m[1]) : N;
    window.scrollTo(0, Math.round(i / N * total()));
    readScroll(); pView = pTarget; camPrev = camAt(pView); kick();
  }

  resize();
  camPrev = camAt(pView);
  jumpToHash();
  window.addEventListener('hashchange', jumpToHash);
})();
