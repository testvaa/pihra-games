/* Pihra Games — мини-игра «Муравей-бегун».
   Цикл: окно «Как играть» → уровень с таймером → прыжки и сахар → таймер дошёл до нуля →
   муравей забегает в муравейник → следующий уровень (утро, закат на ветке, ночь) → победа →
   ник на доску побед → «Поделиться» → награда.
   Очки — за время: секундомер забега идёт, пока играешь, и не сбрасывается, если споткнулся;
   сахар отнимает от него 0,3 с. Чем быстрее пройдены все три уровня, тем больше очков. */
(function () {
  'use strict';
  var P = window.Pihra, A = P.art;
  var dlg = document.getElementById('game');
  if (!dlg) return;
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('game-canvas'), ctx = cv.getContext('2d'), screen = $('g-screen');
  var elScore = $('g-score'), elBest = $('g-best'), elLevel = $('g-level'), elTime = $('g-time');
  var ov = $('g-overlay'), howto = $('g-howto'), msg = $('g-msg'), ovT = $('g-ov-title'), ovP = $('g-ov-text');
  var ovRec = $('g-record'), btnStart = $('g-start'), btnLabel = $('g-start-label');
  var btnPause = $('g-pause'), btnSound = $('g-sound'), btnClose = $('g-close'), btnHelp = $('g-help');
  var toast = $('g-toast'), btnReward = $('g-reward'), ovNext = $('g-ov-next');
  var pad = $('g-pad'), jumpBtn = $('g-jump'), sideBtn = $('g-side'), coachEl = $('g-coach'), coachN = $('g-coach-n');
  var sign = $('g-sign'), nickIn = $('g-nick'), signErr = $('g-sign-err'), shared = $('g-shared'), placeEl = $('g-place'), shareBox = $('g-share');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  var GW = 512, GH = 288, GY = 240, AX = 68, ANT_Y = GY - A.antH;

  /* Физика. Шаг фиксированный (1/120 с) — движение одинаково плавное на любом мониторе.
     Прыжок: пока кнопку держат, тяжесть меньше (прыжок выше); отпустил — подъём быстро гасится;
     у вершины короткое «зависание»; падение быстрее подъёма — так прыжок ощущается упругим. */
  var STEP = 1 / 120;
  var JUMP_V = 540, G_HOLD = 1500, G_CUT = 3600, G_FALL = 2600, MAX_FALL = 1000, HANG = 90;
  var COYOTE = 0.08, BUFFER = 0.13, LAND = 0.14;
  var MIN_HOLD = 0.14;   /* даже короткое нажатие — прыжок не ниже, чем при удержании 0,14 с: хватает на крупный камень */

  /* Уровни: длительность, скорость в начале и в конце, время суток, набор препятствий */
  var LEVELS = [
    { time: 30, v0: 210, v1: 250, t0: 0.02, t1: 0.36, name: 'g.l1', pool: ['rock', 'rock', 'cone', 'twig', 'stump', 'hole', 'food', 'food', 'shroom'] },
    /* второй уровень — на ветке высоко на дереве, за муравьём гонится оса */
    { time: 40, v0: 230, v1: 280, t0: 0.46, t1: 0.7, name: 'g.l2', world: 'branch', chase: true, ax: 120, pool: ['knot', 'knot', 'acorn', 'acorn', 'cone', 'twig', 'knots', 'food', 'food', 'shroom'] },
    /* третий — ночь под дождём: на середине пути ручей, под конец один раз вылезает муравьиный лев */
    { time: 50, v0: 270, v1: 330, t0: 0.74, t1: 0.88, name: 'g.l3', rain: true, bigRocks: true, pool: ['rock', 'rock', 'stump', 'twig', 'cone', 'acorn', 'hole', 'wasp', 'rocks', 'spider', 'spider', 'food', 'food', 'shroom'],
      events: [{ at: 0.42, t: 'water' }, { at: 0.8, t: 'lion' }] }
  ];

  var state = 'intro', raf = 0, last = 0, acc = 0;
  /* сенсорный режим: большая кнопка прыжка под сценой и подсказка перед первым уровнем */
  var touch = false, COACH_T = 4, coachT = 0;
  var coachSeen = P.store.get('coach') === '1' && !/[?&]coach\b/.test(location.search);
  var padSide = P.store.get('padSide') === 'left' ? 'left' : 'right';
  var lv = 0, L = LEVELS[0];
  var ant, obs, items, parts, hill, dist, cam, speed, elapsed, shake, freeze, antX, lockUntil, isRecord, warned;
  var chase = null, chaseTold = false, deathBy = '', night = 0, evI = 0;
  var ko = null, flash = 0, bites = [], slow = 0, SLOW = 1.5, HOLD = 0;   /* slow — сколько ещё длится замедление после удара (реальные секунды) */   /* bites — еда, летящая в рот муравью */
  var BITE_T = 0.14, MOUTH_X = 59, MOUTH_Y = 12;   /* ko — муравей после удара: отлетает, кувыркается, лежит на спине; flash — вспышка */
  /* секундомер забега: run — всё время игры, cut — сахар пройденных уровней, cutLv — сахар текущей попытки */
  var run = 0, cut = 0, cutLv = 0, SUGAR_CUT = 0.3, finalTime = 0, signed = false;
  /* съеденное: eat — за пройденные уровни, eatLv — в текущей попытке; fx — действие фрукта или мухомора */
  var eat = {}, eatLv = {}, finalEat = {}, fx = null, mult = 1, FX_T = 3.5;
  function addEat(a, b) { var r = {}; A.foodKinds.forEach(function (k) { var v = (a[k] || 0) + (b[k] || 0); if (v) r[k] = v; }); return r; }
  var held = false, buffer = 0, coyote = 0, nextAt = 0, time = 0;
  var best = parseFloat(P.store.get('bestTime') || '0') || 0;   /* лучшее время, с */
  function runTime() { return Math.max(run * 0.6, run - cut - cutLv); }
  var soundOn = P.store.get('sound') !== 'off';

  /* ---------- звук ---------- */
  var ac = null;
  function audio() {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function beep(f1, f2, dur, type, vol, delay) {
    if (!soundOn) return;
    try {
      audio();
      var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + (delay || 0);
      o.type = type || 'square';
      o.frequency.setValueAtTime(f1, t);
      o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(0.0001, ac.currentTime);
      g.gain.setValueAtTime(vol || 0.06, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) {}
  }
  var sfx = {
    jump: function () { beep(300, 620, 0.12, 'square', 0.045); },
    land: function () { beep(140, 70, 0.06, 'triangle', 0.05); },
    sugar: function () { beep(880, 1320, 0.08, 'square', 0.035); },
    fast: function () { [660, 880, 1175].forEach(function (f, i) { beep(f, f * 1.2, 0.07, 'square', 0.04, i * 0.06); }); },
    slow: function () { beep(500, 120, 0.6, 'triangle', 0.06); beep(380, 90, 0.6, 'sine', 0.04, 0.08); },
    tick: function () { beep(1200, 1200, 0.04, 'square', 0.03); },
    hit: function () { beep(220, 55, 0.35, 'sawtooth', 0.07); },
    sting: function () { beep(2200, 500, 0.12, 'sawtooth', 0.05); beep(140, 50, 0.5, 'square', 0.06, 0.04); beep(900, 300, 0.25, 'triangle', 0.04, 0.12); },
    buzz: function () { beep(170, 230, 0.55, 'sawtooth', 0.03); },
    dash: function () { beep(520, 180, 0.22, 'sawtooth', 0.045); },
    splash: function () { beep(900, 120, 0.4, 'triangle', 0.06); beep(400, 90, 0.3, 'sawtooth', 0.03, 0.05); },
    rumble: function () { beep(70, 50, 0.5, 'sawtooth', 0.05); },
    snap: function () { beep(260, 900, 0.06, 'square', 0.05); beep(900, 200, 0.08, 'square', 0.05, 0.07); },
    win: function () { [523, 659, 784, 1046].forEach(function (f, i) { beep(f, f, 0.13, 'square', 0.05, i * 0.11); }); }
  };

  /* ---------- размер: целое число экранных пикселей на игровой ---------- */
  function fit() {
    var dpr = window.devicePixelRatio || 1;
    var w = screen.clientWidth, h;
    if (!touch) h = window.innerHeight - 210;
    else if (window.matchMedia('(orientation: landscape) and (max-height: 540px)').matches) h = window.innerHeight - 112;   /* кнопка лежит поверх сцены */
    else h = window.innerHeight - 210 - pad.offsetHeight;                                                               /* кнопка под сценой */
    h = Math.max(200, h);
    var kk = Math.max(1, Math.round(w * dpr / 512));
    if (GH * kk / dpr > h) kk = Math.max(1, Math.floor(h * dpr / GH));
    GW = A.clamp(Math.floor(w * dpr / kk), 360, 960);
    cv.width = GW * kk; cv.height = GH * kk;
    cv.style.width = (GW * kk / dpr) + 'px'; cv.style.height = (GH * kk / dpr) + 'px';
    ctx.setTransform(kk, 0, 0, kk, 0, 0);
    ctx.imageSmoothingEnabled = false;
    render();
  }

  /* ---------- уровень ---------- */
  function reset() {
    L = LEVELS[lv];
    ant = { y: ANT_Y, vy: 0, ground: true, phase: 0, land: 0, bend: 0, bv: 0, st: 0, sv: 0, tilt: 0 };
    ko = null; flash = 0; slow = 0;
    obs = []; items = []; parts = []; bites = []; hill = null;
    dist = 0; cam = 0; speed = L.v0; cutLv = 0; eatLv = {}; fx = null; mult = 1; elapsed = 0; shake = 0; freeze = 0; antX = L.ax || AX; evI = 0;
    chase = L.chase ? { x: -60, y: ANT_Y - 60, mode: 'follow', t: 0, cd: 3.2, flip: false } : null; deathBy = '';
    nextAt = 420; held = false; buffer = 0; coyote = 0; isRecord = false; warned = false; acc = 0;
    hud(true);
  }

  var hudCache = '';
  function hud(force) {
    var rem = Math.ceil(Math.max(0, L.time - elapsed));
    var t = Math.floor(rem / 60) + ':' + ('0' + rem % 60).slice(-2);
    var rt = P.fmtTime(runTime()), key = rt + '|' + best + '|' + lv + '|' + t;
    if (!force && key === hudCache) return;
    hudCache = key;
    elScore.textContent = run > 0 ? rt : '0:00.0'; elBest.textContent = P.fmtTime(best);
    elLevel.textContent = (lv + 1) + '/' + LEVELS.length; elTime.textContent = t;
    elTime.parentNode.classList.toggle('low', state === 'play' && rem <= 5);
  }

  function rnd(a, b) { return a + Math.random() * (b - a); }

  function spawn() {
    var x = GW + 16, kind = L.pool[Math.floor(Math.random() * L.pool.length)], extra = 0;
    if (kind === 'knot') {
      var kw = 28 + Math.round(rnd(0, 6)), kh = 18 + Math.round(rnd(0, 4));
      obs.push({ t: 'knot', x: x, y: GY - kh, w: kw, h: kh });
      if (Math.random() < 0.5) arc(x - 30, 5);
    } else if (kind === 'knots') {
      obs.push({ t: 'knot', x: x, y: GY - 18, w: 26, h: 18 });
      obs.push({ t: 'knot', x: x + 170, y: GY - 18, w: 26, h: 18 });
      extra = 170;
    } else if (kind === 'rock' && L.bigRocks) {
      /* третий уровень: крупные светлые валуны, мокрые от дождя — видно и ночью */
      var bw = 34 + Math.round(rnd(0, 10)), bh = 23 + Math.round(rnd(0, 5));
      obs.push({ t: 'rock', x: x, y: GY - bh, w: bw, h: bh, sand: 1 });
      if (Math.random() < 0.5) arc(x - 30, 5);
    } else if (kind === 'rocks' && L.bigRocks) {
      obs.push({ t: 'rock', x: x, y: GY - 24, w: 34, h: 24, sand: 1 });
      obs.push({ t: 'rock', x: x + 200, y: GY - 24, w: 34, h: 24, sand: 1 });
      extra = 200;
    } else if (kind === 'rock') {
      var w = 24 + Math.round(rnd(0, 8)), h = 16 + Math.round(rnd(0, 5));
      obs.push({ t: 'rock', x: x, y: GY - h, w: w, h: h });
      if (Math.random() < 0.5) arc(x - 30, 5);
    } else if (kind === 'rocks') {
      obs.push({ t: 'rock', x: x, y: GY - 18, w: 26, h: 18 });
      obs.push({ t: 'rock', x: x + 170, y: GY - 18, w: 26, h: 18 });
      extra = 170;
    } else if (kind === 'twig') {
      obs.push({ t: 'twig', x: x, y: GY - A.twigH + 1, w: A.twigW, h: A.twigH });
      if (Math.random() < 0.5) arc(x - 10, 6);
      extra = 20;
    } else if (kind === 'cone') {
      obs.push({ t: 'cone', x: x, y: GY - 27, w: 22, h: 28 });
      if (Math.random() < 0.5) arc(x - 36, 5);
    } else if (kind === 'stump') {
      /* пеньки разные: низкий и широкий, средний или высокий и узкий; порода — дуб, берёза, сосна, старый мшистый */
      var sv = Math.random(), sw, sh;
      if (sv < 0.34) { sw = 36 + 2 * Math.floor(Math.random() * 4); sh = 14 + 2 * Math.floor(Math.random() * 3); }
      else if (sv < 0.72) { sw = 28 + 2 * Math.floor(Math.random() * 4); sh = 20 + 2 * Math.floor(Math.random() * 3); }
      else { sw = 22 + 2 * Math.floor(Math.random() * 3); sh = 26 + 2 * Math.floor(Math.random() * 2); }
      obs.push({ t: 'stump', x: x, y: GY - sh + 1, w: sw, h: sh, sk: Math.floor(Math.random() * 4) });
      if (Math.random() < 0.5) arc(x - 30, 5);
    } else if (kind === 'acorn') {
      obs.push({ t: 'acorn', x: x, y: GY - 25, w: 20, h: 26 });
      if (Math.random() < 0.5) arc(x - 36, 5);
    } else if (kind === 'hole') {
      var hw = HOLE_W + Math.round(rnd(0, 10));
      obs.push({ t: 'hole', x: x, y: GY, w: hw, h: 0 });
      if (Math.random() < 0.6) arc(x - 6 + (hw - 72) / 2, 5);
      extra = hw;
    } else if (kind === 'shroom') {
      /* мухомор растёт отдельно, у самой земли: не хочешь — перепрыгни */
      items.push({ x: x, y: GY - 14, k: 'amanita', grow: 1 });
      extra = 40;
    } else if (kind === 'wasp') {
      obs.push({ t: 'wasp', x: x, y: GY - 86, by: GY - 86, w: 30, h: 20, ph: Math.random() * 6 });
      row(x - 6, 4);
      extra = 40;
    } else if (kind === 'spider') {
      obs.push({ t: 'spider', x: x + 20, y: 14, w: 24, h: 20, ph: Math.random() * 6, top: 14, low: GY - 26 });
      extra = 60;
    } else {
      if (Math.random() < 0.5) row(x, 5); else arc(x, 5);
      extra = 80;
    }
    var gap = 140 + speed * 0.62;
    nextAt = dist + extra + rnd(gap, gap * 1.6);
  }
  /* особые места уровня: ручей и ямка муравьиного льва */
  function eventAt() { var ev = L.events && L.events[evI]; return ev ? ev.at * L.time : Infinity; }
  function rightClear() {
    for (var i = 0; i < obs.length; i++) if (obs[i].x + obs[i].w > GW - 40) return false;
    return true;
  }
  function spawnEvent(t) {
    var x = GW + 16;
    if (t === 'water') {
      obs.push({ t: 'water', x: x, y: GY, w: 92, h: 0 });
      arc(x + 10, 5);
      say(P.t('g.waterGo'));
      nextAt = dist + 92 + 160 + speed * 0.5;
    } else {
      obs.push({ t: 'lion', x: x, y: GY, w: 60, h: 0, up: 0, st: 'hide', sh: 0 });
      say(P.t('g.lionGo'));
      nextAt = dist + 60 + 220 + speed * 0.6;
    }
  }
  function stepLion(o, dt) {
    var d = o.x - (antX + 58);
    if (o.st === 'hide' && d < speed * 1.1) { o.st = 'shake'; sfx.rumble(); }
    if (o.st === 'shake') {
      o.sh = Math.round(Math.sin(time * 70));
      if (Math.random() < 0.25) burst(o.x + rnd(8, o.w - 8), GY - 1, 1, ['#d6b47e', '#b08a58'], 40, 1.2);
      if (d < speed * 0.42) { o.st = 'up'; o.sh = 0; sfx.snap(); burst(o.x + o.w / 2, GY - 2, 10, ['#d6b47e', '#f0d8a4', '#86643c'], 90); }
    } else if (o.st === 'up') {
      o.up = Math.min(1, o.up + dt * 7);
      if (o.x + o.w < antX + 6) o.st = 'down';
    } else if (o.st === 'down') o.up = Math.max(0, o.up - dt * 2.5);
  }

  /* еда по дуге или в ряд: одна ягода или гриб на всю цепочку; иногда в середине — фрукт (быстрее). Мухомор — отдельно (spawn 'shroom') */
  var BASIC = ['straw', 'straw', 'blue', 'rasp', 'bolet'];
  var HOLE_W = 72;   /* ямка 72–82 в ширину */
  function foods(n) {
    var k = BASIC[Math.floor(Math.random() * BASIC.length)], a = [];
    for (var i = 0; i < n; i++) a.push(k);
    if (Math.random() < 0.3) a[Math.floor(n / 2)] = Math.random() < 0.5 ? 'apple' : 'lemon';
    return a;
  }
  function arc(x, n) {
    var f = foods(n);
    for (var i = 0; i < n; i++) items.push({ x: x + i * 18, y: Math.round(GY - 25 - Math.sin(Math.PI * i / (n - 1)) * 52), k: f[i] });
  }
  function row(x, n) { var f = foods(n); for (var i = 0; i < n; i++) items.push({ x: x + i * 18, y: GY - 22, k: f[i] }); }

  function hit(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
  function hitbox(o) {
    if (o.t === 'water' || o.t === 'hole') return null;
    if (o.t === 'cone') return { x: o.x + 4, y: o.y + 4, w: 14, h: 24 };
    if (o.t === 'acorn') return { x: o.x + 4, y: o.y + 5, w: 12, h: 21 };
    if (o.t === 'stump') return { x: o.x + Math.round(o.w * 0.16), y: o.y + 3, w: Math.round(o.w * 0.68), h: o.h - 3 };
    /* челюсти видны до GY-36, но кусают пониже и только в середине — короткого прыжка хватает */
    if (o.t === 'lion') return o.up > 0.25 ? { x: o.x + o.w / 2 - 8, y: GY - Math.round(26 * o.up), w: 16, h: Math.round(26 * o.up) + 4 } : null;
    if (o.t === 'rock' || o.t === 'knot') return { x: o.x + 3, y: o.y + 3, w: o.w - 6, h: o.h - 3 };
    if (o.t === 'twig') return { x: o.x + 5, y: o.y + 11, w: o.w - 10, h: 8 };
    if (o.t === 'wasp') return { x: o.x + 1, y: o.y + 4, w: 27, h: 13 };
    return { x: o.x + 4, y: o.y + 1, w: 16, h: 18 };
  }
  function burst(x, y, n, cols, sp, up) {
    for (var i = 0; i < n; i++) parts.push({ x: x, y: y, vx: rnd(-sp, sp), vy: rnd(-sp * (up || 1.4), -sp * 0.2), life: rnd(0.3, 0.7), c: cols[i % cols.length], s: Math.random() < 0.3 ? 2 : 1 });
  }

  function jump() {
    ant.vy = -JUMP_V; ant.ground = false; coyote = 0; buffer = 0; ant.land = 0; ant.air = 0;
    /* толчок: тело вытягивается, брюшко по инерции отстаёт вниз */
    ant.sv += 3.2; ant.bv -= 4.5;
    burst(antX + 24, GY, 6, ['#d8b88a', '#a8855c'], 60, 0.8);
    sfx.jump();
  }
  function land() {
    var k = Math.min(1, ant.vy / 700);
    /* удар о землю: сплющивается и пружинит, брюшко и голова продолжают движение вниз */
    ant.sv -= 4.5 * k; ant.bv -= 5 * k;
    ant.y = ANT_Y; ant.vy = 0; ant.ground = true; ant.land = LAND;
    burst(antX + 20, GY, 4, ['#d8b88a'], 50, 0.6); burst(antX + 46, GY, 4, ['#d8b88a'], 50, 0.6);
    sfx.land();
  }

  /* муравей: прыжок с буфером и «койотом» — прыжок прощает опоздание на пару кадров */
  function stepAnt(dt) {
    buffer -= dt;
    if (ant.ground) coyote = COYOTE; else coyote -= dt;
    if ((state === 'play' || state === 'coach') && buffer > 0 && (ant.ground || coyote > 0)) jump();
    if (!ant.ground) {
      ant.air = (ant.air || 0) + dt;
      var g = ant.vy < 0 ? (held || ant.air < MIN_HOLD ? G_HOLD : G_CUT) : G_FALL;
      if (held && Math.abs(ant.vy) < HANG) g *= 0.55;
      ant.vy = Math.min(MAX_FALL, ant.vy + g * dt);
      ant.y += ant.vy * dt;
      if (ant.y >= ANT_Y) land();
    }
    ant.land = Math.max(0, ant.land - dt);
    flex(dt);
  }
  /* Гибкость — затухающие пружины. Брюшко тянется к позе: на бегу покачивается в такт шагу,
     в полёте отстаёт от движения (на взлёте висит вниз, при падении задирается вверх).
     Растяжение возвращается к нулю с лёгким «желе», наклон корпуса следует за скоростью. */
  function flex(dt) {
    var eq = ant.ground ? Math.sin(ant.phase * 2) * 0.05 : A.clamp(ant.vy / 1500, -0.28, 0.3);
    ant.bv += (-190 * (ant.bend - eq) - 11 * ant.bv) * dt; ant.bend += ant.bv * dt;
    ant.sv += (-320 * ant.st - 13 * ant.sv) * dt; ant.st += ant.sv * dt;
    ant.st = A.clamp(ant.st, -0.24, 0.22); ant.bend = A.clamp(ant.bend, -0.5, 0.45);
    var tt = ant.ground ? 0 : A.clamp(ant.vy / 1300, -0.26, 0.32);
    ant.tilt += (tt - ant.tilt) * Math.min(1, dt * 12);
  }
  function antPose(o) {
    o.bend = ant.bend; o.head = -ant.bend * 0.55 - ant.tilt * 0.35; o.tilt = ant.tilt; o.stretch = ant.st;
    return o;
  }

  function scroll(dx) {
    dist += dx; cam += dx;
    if (hill) hill.x -= dx;
    for (var i = obs.length - 1; i >= 0; i--) { obs[i].x -= dx; if (obs[i].x + obs[i].w < -30) obs.splice(i, 1); }
    for (var j = items.length - 1; j >= 0; j--) { items[j].x -= dx; if (items[j].x < -12) items.splice(j, 1); }
  }

  function update(dt) {
    ant.chew = Math.max(0, (ant.chew || 0) - dt);
    for (var bi = bites.length - 1; bi >= 0; bi--) {
      bites[bi].t += dt;
      if (bites[bi].t >= BITE_T) { bites.splice(bi, 1); burst(antX + MOUTH_X + 4, ant.y + MOUTH_Y + 5, 3, ['#ffe0b0', '#d8b88a'], 40, 0.8); }
    }
    time += dt;
    if (state === 'finish') return finish(dt);
    /* фрукт ускоряет муравья, мухомор замедляет: и мир, и таймер уровня идут в mult раз быстрее —
       быстрее добежишь до дома (меньше время забега), но и препятствия летят чаще */
    if (fx) { fx.t -= dt; if (fx.t <= 0) fx = null; }
    var want = fx ? (fx.k === 'fast' ? 1.4 : 0.7) : 1;
    mult += (want - mult) * Math.min(1, dt * 5);
    elapsed += dt * mult; run += dt;
    var rem = L.time - elapsed;
    var base = L.v0 + (L.v1 - L.v0) * A.clamp(elapsed / L.time, 0, 1);
    speed = base * mult;
    var dx = speed * dt;
    scroll(dx);
    stepAnt(dt);
    if (ant.ground) ant.phase += dx * 0.3;

    var evT = eventAt();
    if (rem > 3.4 && dist >= nextAt && elapsed < evT - 1.4) spawn();
    if (elapsed >= evT && rightClear()) spawnEvent(L.events[evI++].t);
    /* муравейник появляется так, чтобы вход оказался перед муравьём ровно к нулю на таймере */
    if (!hill && rem < 2.6) hill = { x: antX + 124 + base * rem };
    if (!warned && rem <= 5) { warned = true; say(P.t('g.left')); }

    var box = { x: antX + 16, y: ant.y + 9, w: 38, h: 25 };
    if (chase) {
      stepChase(dt, rem);
      if (chase.mode === 'dash' && hit(box, { x: chase.x + 10, y: chase.y + 14, w: 26, h: 8 })) { die('sting', null, 1); return; }
    }
    for (var i = 0; i < obs.length; i++) {
      var o = obs[i];
      if (o.t === 'wasp') { o.x -= 30 * dt; o.y = Math.round(o.by + Math.sin(time * 6 + o.ph) * 3); }
      if (o.t === 'spider') {
        var s = (Math.sin(time * 2.2 + o.ph) + 1) / 2;
        o.y = o.top + (o.low - o.top) * s * s;
      }
      if (o.t === 'water') {
        var mid = antX + 34;
        if (ant.ground && mid > o.x + 8 && mid < o.x + o.w - 8) { die('water'); return; }
        continue;
      }
      if (o.t === 'hole') {
        var hm = antX + 34;
        if (ant.ground && hm > o.x + 6 && hm < o.x + o.w - 6) { die('hole', o); return; }
        continue;
      }
      if (o.t === 'lion') stepLion(o, dt);
      var hb = hitbox(o);
      if (hb && hit(box, hb)) { die(o.t === 'lion' ? 'lion' : 'trip', o); return; }
    }
    for (var j = items.length - 1; j >= 0; j--) {
      var it = items[j];
      if (hit(box, { x: it.x - 2, y: it.y - 2, w: 18, h: 18 })) {
        items.splice(j, 1); eatLv[it.k] = (eatLv[it.k] || 0) + 1;
        /* муравей ест ртом: еда летит к жвалам, рот жуёт */
        bites.push({ k: it.k, x: it.x, y: it.y, t: 0 }); ant.chew = 0.45;
        if (it.k === 'apple' || it.k === 'lemon') {
          fx = { k: 'fast', t: FX_T, f: it.k }; sfx.fast(); say(P.t(it.k === 'apple' ? 'g.apple' : 'g.lemon'));
          burst(it.x + 7, it.y + 7, 14, ['#ffd23f', '#fff3b8', '#ff8a24', '#ffffff'], 110);
        } else if (it.k === 'amanita') {
          fx = { k: 'slow', t: FX_T, f: it.k }; sfx.slow(); say(P.t('g.amanita'));
          burst(it.x + 7, it.y + 7, 14, ['#c87aff', '#7ad0a0', '#ffffff', '#e8281e'], 80);
        } else {
          cutLv += SUGAR_CUT; sfx.sugar();
          burst(it.x + 7, it.y + 7, 8, it.k === 'blue' ? ['#8aa4f0', '#ffffff', '#4462c8'] : it.k === 'bolet' ? ['#c8864a', '#fff6e0', '#ffd23f'] : ['#ff8a96', '#ffffff', '#ffd23f'], 80);
        }
      }
    }
    var sec = Math.ceil(rem);
    if (rem <= 5 && rem > 0 && Math.ceil(rem + dt) !== sec) sfx.tick();
    if (rem <= 0) { state = 'finish'; held = false; }
  }

  /* Оса-погоня. Висит сзади над муравьём и подбирается ближе к концу уровня.
     Время от времени над ней мигает «!» — через миг она бросается вперёд низко над веткой:
     надо подпрыгнуть, и она пролетит под муравьём. Потом разворачивается и возвращается поверху. */
  function ease(a, b, k) { return a + (b - a) * Math.min(1, k); }
  function stepChase(dt, rem) {
    var c = chase, prog = A.clamp(elapsed / L.time, 0, 1);
    var fx = antX - 74 + prog * 16 + Math.sin(time * 1.7) * 4, fy = Math.min(ant.y, ANT_Y) - 36 + Math.sin(time * 5) * 3;
    if (c.mode === 'follow') {
      c.flip = false;
      c.x = ease(c.x, fx, dt * 3); c.y = ease(c.y, fy, dt * 5);
      c.cd -= dt;
      if (c.cd <= 0 && rem > 3) {
        var reach = antX + 48 + speed * 1.5, clear = true;
        for (var i = 0; i < obs.length; i++) if (obs[i].x < reach && obs[i].x + obs[i].w > antX - 10) clear = false;
        if (clear) {
          c.mode = 'warn'; c.t = 0.85;
          nextAt = Math.max(nextAt, dist + speed * 1.1);
          sfx.buzz();
          if (!chaseTold) { chaseTold = true; say(P.t('g.waspGo')); }
        } else c.cd = 0.3;
      }
    } else if (c.mode === 'warn') {
      c.t -= dt;
      /* опускается к ветке и чуть отходит назад — замах перед рывком */
      c.x = ease(c.x, antX - 112 - (c.t < 0.25 ? 10 : 0), dt * 7); c.y = ease(c.y, GY - 28, dt * 9);
      if (c.t <= 0) { c.mode = 'dash'; sfx.dash(); }
    } else if (c.mode === 'dash') {
      c.x += 400 * dt; c.y = GY - 28 + Math.round(Math.sin(time * 30));
      if (c.x > antX + 110) { c.mode = 'back'; c.flip = true; }
    } else if (c.mode === 'back') {
      c.x = ease(c.x, fx, dt * 2.2); c.y = ease(c.y, 18, dt * 4);
      if (Math.abs(c.x - fx) < 8) { c.mode = 'follow'; c.cd = rnd(3.6, 5.4); }
    } else if (c.mode === 'crash') {
      c.flip = false; c.vx = Math.min(470, c.vx + 1100 * dt); c.x += c.vx * dt; c.y = ease(c.y, GY - 76, dt * 6);
      var trunk = hill ? hill.x - 46 : GW + 100;
      if (c.x + 44 >= trunk) {
        c.x = trunk - 44; c.mode = 'fall'; c.vy = -90; c.rot = 0; c.hitT = 0; c.hx = trunk; c.hy = c.y + 15;
        shake = reduce.matches ? 0 : 0.22; sfx.hit(); beep(1400, 300, 0.09, 'square', 0.05);
        burst(trunk, c.y + 15, 16, ['#ffffff', '#ffd23f', '#5a3824', '#93633f'], 140);
        burst(trunk + 6, c.y - 10, 8, ['#5aa548', '#86c95e', '#3f8540'], 60, 0.5);
        say(P.t('g.waspCrash'));
      }
    } else if (c.mode === 'fall') {
      /* отскакивает от ствола, кувыркается и падает вниз, мимо ветки */
      c.hitT += dt; c.vy += 760 * dt; c.y += c.vy * dt; c.x -= 34 * dt; c.rot += 6 * dt;
      if (c.y > GH + 40) c.mode = 'gone';
    } else if (c.mode === 'leave') {
      c.flip = true; c.x -= 160 * dt; c.y = ease(c.y, 10, dt * 2);
    }
  }

  /* финиш: мир замедляется, муравей сам добегает и скрывается во входе */
  function finish(dt) {
    /* оса не успевает затормозить и врезается в ствол над дуплом */
    if (chase) { if (chase.mode !== 'crash' && chase.mode !== 'fall' && chase.mode !== 'gone') { chase.mode = 'crash'; chase.vx = 120; chase.flip = false; } stepChase(dt, 0); }
    speed = Math.max(0, speed - 700 * dt);
    var dx = speed * dt;
    scroll(dx);
    stepAnt(dt);
    var door = hill.x - 20;
    var walk = ant.ground ? 150 * dt : 0;
    antX += walk;
    if (ant.ground) ant.phase += (dx + walk) * 0.3;
    if (antX >= door + 2 && state === 'finish') {
      state = 'done';
      burst(door, GY - 6, 10, ['#d8b88a', '#ffd23f', '#ffffff'], 70);
      complete();
    }
  }

  function complete() {
    cut += cutLv; cutLv = 0; eat = addEat(eat, eatLv); eatLv = {}; fx = null; mult = 1;
    if (lv >= LEVELS.length - 1) {
      finalTime = Math.round(runTime() * 10) / 10; signed = false; finalEat = eat;
      P.store.set('winEat', JSON.stringify(eat));
      if (!best || finalTime < best) { best = finalTime; isRecord = true; P.store.set('bestTime', String(best)); }
      P.store.set('won', '1'); P.store.set('winTime', String(finalTime)); P.store.set('winScore', String(P.scoreFor(finalTime)));
    }
    sfx.win();
    hud(true);
    setTimeout(function () {
      if (state !== 'done') return;
      if (lv >= LEVELS.length - 1) { state = 'win'; overlay('win'); }
      else { state = 'clear'; overlay('clear'); }
    }, chase && chase.mode !== 'gone' ? 1300 : 500);
  }

  function stepParts(dt) {
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.life -= dt; p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y > GY) { p.y = GY; p.vy *= -0.3; p.vx *= 0.6; }
      if (p.life <= 0) parts.splice(i, 1);
    }
    if (shake > 0) shake = Math.max(0, shake - dt);
  }

  /* удар: стоп-кадр, вспышка, звезда в точке удара, предмет вздрагивает,
     муравья отбрасывает назад кувырком — он падает на спину, дрыгает лапками, над ним кружат звёздочки */
  function die(why, o, dir) {
    state = 'over'; deathBy = why || 'trip';
    freeze = reduce.matches ? 0 : 0.12;          /* стоп-кадр в момент удара */
    SLOW = deathBy === 'sting' ? 2.8 : deathBy === 'trip' ? 2.4 : 1.5;   /* удар о препятствие и укус осы — долгая «матричная» съёмка */
    HOLD = deathBy === 'sting' ? 0.3 : deathBy === 'trip' ? 0.24 : 0;
    slow = reduce.matches ? 0 : SLOW;            /* потом — замедленная съёмка, плавно возвращается к обычной скорости */
    shake = reduce.matches ? 0 : 0.28;
    var calm = reduce.matches;
    if (deathBy === 'water') {
      ant.y = ANT_Y + 16; ant.vy = 0;
      burst(antX + 34, GY + 6, 22, ['#cfe8ff', '#5aa0d8', '#ffffff'], 130, 1.8);
      sfx.splash();
    } else if (deathBy === 'hole') {
      /* провалился: съезжает в ямку носом вниз */
      ko = { mode: 'fall', x: antX, y: ant.y, vx: 0, vy: 40, rot: 0, t: 0, hole: o, cx: o.x + o.w / 2 - 44 };
      burst(o.x + 6, GY, 8, ['#d8b88a', '#a8855c', '#6b4228'], 70, 1); burst(o.x + o.w - 6, GY, 8, ['#d8b88a', '#a8855c'], 70, 1);
      sfx.hit(); shake = calm ? 0 : 0.18;
    } else if (deathBy === 'lion') {
      burst(antX + 34, ant.y + 18, 18, ['#ff5d73', '#ffd23f', '#17121a', '#ffffff'], 120);
      sfx.hit();
    } else if (deathBy === 'sting') {
      /* оса вонзила жало: муравей стоит, оса разворачивается хвостом и бьёт; потом подбрасывает, он переворачивается и сжимается */
      var sx0 = antX + 5, sy0 = ant.y + 24;
      ko = { mode: 'stung', sting: true, x: antX, y: ant.y, vx: 0, vy: 0, rot: 0, vr: -8, t: 0, ix2: sx0, iy2: sy0, bounces: 0, dripAt: 0 };
      chase.mode = 'stab'; chase.x0 = chase.x; chase.y0 = chase.y; chase.sx = 1; chase.flip = false;
      shake = calm ? 0 : 0.1;
      sfx.dash();
    } else {
      var ix = antX + 60, iy = ant.y + 24;
      if (o) { ix = Math.max(antX + 40, Math.min(antX + 64, o.x + 4)); iy = Math.max(o.y + 4, Math.min(ant.y + 30, GY - 6)); o.kick = 0.4; }
      if (dir) { ix = antX + 10; iy = ant.y + 22; }
      ko = { mode: 'fly', x: antX, y: ant.y, vx: dir ? 90 : -75, vy: -330, rot: 0, vr: dir ? 9 : -9.5, t: 0, ix: ix, iy: iy, bounces: 0 };
      flash = calm ? 0 : 0.09;
      burst(ix, iy, 20, ['#ffffff', '#ffd23f', '#ff8a24', '#17121a'], 150);
      if (o && (o.t === 'rock' || o.t === 'cone' || o.t === 'knot')) burst(o.x + o.w / 2, o.y + 2, 6, o.t === 'rock' ? ['#8f8ba0', '#4a4756'] : ['#a8703f', '#4e2c16'], 90);
      sfx.hit(); beep(1400, 300, 0.09, 'square', 0.05);
    }
    hud(true);
    lockUntil = performance.now() + 700;
    setTimeout(function () { if (state === 'over') overlay('over'); }, ko ? (ko.sting ? (slow ? 3800 : 1900) : (slow ? (deathBy === 'trip' ? 3300 : 1900) : 800)) : 450);
  }
  /* Укус осы. Время k.t (в замедлении): 0–0,07 оса разворачивается хвостом к муравью, 0,07–0,12 бросок жалом,
     0,12 — жало входит: вспышка, волна, зелёные капли, муравья подбрасывает; до 0,6 оса держится, потом выдёргивает жало и улетает */
  var T_TURN = 0.07, T_JAB = 0.12, T_OUT = 0.6;
  function lerp(a, b, u) { return a + (b - a) * u; }
  function stingWasp(k, dt) {
    var c = chase, t = k.t, ix = k.ix2, iy = k.iy2, tipX = ix - 46, tipY = iy - 20;   /* куда ставить оса: жало (левый край спрайта при развороте — правый) у брюшка */
    if (!c) return;
    if (t < T_TURN) {
      var u = t / T_TURN;
      c.sx = Math.cos(u * Math.PI); c.x = lerp(c.x0, tipX - 12, u); c.y = lerp(c.y0, tipY, u);
    } else if (t < T_JAB) {
      var j = (t - T_TURN) / (T_JAB - T_TURN);
      c.sx = -1; c.x = lerp(tipX - 12, tipX, j * j); c.y = tipY;
    } else if (t < T_OUT) {
      c.sx = -1; c.x = tipX + Math.sin(t * 90) * 0.8; c.y = tipY;   /* жало засело — оса дрожит */
    } else {
      c.mode = 'leave'; c.flip = true; c.sx = -1;
      c.x -= (130 + (t - T_OUT) * 500) * dt; c.y -= (60 + (t - T_OUT) * 300) * dt;
      if (!k.out) { k.out = 1; burst(ix, iy, 6, ['#b8ff5a', '#e8ff9a', '#ffffff'], 60, 1); }
    }
    if (!k.hit && t >= T_JAB) {
      k.hit = 1;
      k.mode = 'fly'; k.vy = -250; k.vx = -22; k.vr = -7;   /* подбросило: в воздухе кувыркается, дальше как «лежит на спине и сжимается» */
      flash = reduce.matches ? 0 : 0.1; shake = reduce.matches ? 0 : 0.3;
      burst(ix, iy, 18, ['#b8ff5a', '#e8ff9a', '#ffffff', '#5ac84a', '#ffd23f'], 120, 1.3);
      burst(ix, iy, 6, ['#ff5d73', '#ffd0d8'], 70);
      sfx.sting();
    }
    if (k.hit && t < T_OUT + 0.9 && t >= k.dripAt) {   /* капли яда стекают из ранки */
      k.dripAt = t + 0.05;
      parts.push({ x: ix + rnd(-3, 3), y: iy + 2, vx: rnd(-14, 14), vy: rnd(-10, 25), life: rnd(0.5, 0.9), c: Math.random() < 0.5 ? '#b8ff5a' : '#5ac84a', s: 1 });
    }
  }
  /* две расходящиеся волны от точки удара (c0 — цвет первой, c1 — второй, без закрывающей скобки) */
  function drawRings(x, y, age, c0, c1) {
    x = Math.round(x); y = Math.round(y);
    for (var w = 0; w < 2; w++) {
      var ag = age - w * 0.1; if (ag < 0) continue;
      var r = ag * 150, al = Math.max(0, 1 - ag / 0.5);
      if (al <= 0) continue;
      ctx.fillStyle = w ? c1 + (al * 0.7).toFixed(2) + ')' : c0 + (al * 0.9).toFixed(2) + ')';
      for (var an = 0; an < 6.283; an += 1.1 / Math.max(6, r)) ctx.fillRect(Math.round(x + Math.cos(an) * r), Math.round(y + Math.sin(an) * r * 0.8), 1, 1);
    }
  }
  /* эффект укуса: острая звезда, две расходящиеся волны, красная точка в ранке */
  function drawStingFx(x, y, age) {
    if (age < 0 || age > 0.7) return;
    x = Math.round(x); y = Math.round(y);
    ctx.save();
    var a = 1 - age / 0.7;
    drawRings(x, y, age, 'rgba(255,255,255,', 'rgba(184,255,90,');
    /* звезда */
    var rr = 6 + age * 130; ctx.globalAlpha = Math.min(1, a * 1.4);
    for (var i = 0; i < 8; i++) {
      var ang = i * Math.PI / 4 + 0.3, len = i % 2 ? rr * 0.55 : rr;
      for (var q = rr * 0.2; q < len; q++) {
        ctx.fillStyle = q > len * 0.7 ? '#b8ff5a' : '#fff6c0';
        ctx.fillRect(Math.round(x + Math.cos(ang) * q), Math.round(y + Math.sin(ang) * q), i % 2 ? 1 : 2, i % 2 ? 1 : 2);
      }
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff'; A.disc(ctx, x, y, Math.max(1, Math.round(5 - age * 14)));
    ctx.restore();
    /* ранка */
    ctx.fillStyle = '#7a1230'; ctx.fillRect(x - 1, y - 1, 3, 3); ctx.fillStyle = '#b8ff5a'; ctx.fillRect(x, y, 1, 1);
  }
  /* виньетка и холодный тон на время замедленной съёмки */
  function drawBulletTime() {
    var k = A.clamp(slow / (SLOW * 0.55), 0, 1);
    if (k <= 0) return;
    ctx.fillStyle = 'rgba(40,60,120,' + (0.24 * k).toFixed(3) + ')'; ctx.fillRect(0, 0, GW, GH);
    ctx.fillStyle = 'rgba(10,0,25,' + (0.18 * k).toFixed(3) + ')';
    for (var i = 0; i < 5; i++) { var d = 5 + i * 7; ctx.fillRect(0, 0, GW, d); ctx.fillRect(0, GH - d, GW, d); ctx.fillRect(0, 0, d, GH); ctx.fillRect(GW - d, 0, d, GH); }
  }

  function stepKo(dt) {
    var k = ko; k.t += dt;
    if (k.sting) { stingWasp(k, dt); if (k.mode === 'stung') return; }
    if (k.mode === 'fall') {
      /* падает на дно ямки, а там сворачивается калачиком: брюшко под себя, голова вниз, лапки поджаты */
      var bottom = GY + A.holeD - 46;   /* клубок занимает ~40 px в высоту — целиком помещается на дне */
      k.vy += 1100 * dt; k.y += k.vy * dt;
      if (k.y >= bottom) {
        k.y = bottom;
        if (!k.land) { k.land = k.t; burst(k.x + 34, GY + A.holeD - 4, 6, ['#a8855c', '#6b4228'], 50, 0.8); sfx.land(); }
        k.vy = 0;
      }
      k.x += (k.cx - k.x) * Math.min(1, dt * 8);
      var cg = k.land ? Math.min(1, (k.t - k.land) / 0.35) : Math.min(0.35, k.t * 1.2);
      /* сворачивание с лёгким пружинистым перебором */
      k.curl = cg < 1 ? cg * (1.15 - 0.15 * cg) + Math.sin(cg * Math.PI) * 0.12 : 1;
      k.rot += (0.45 * (k.curl || 0) - k.rot) * Math.min(1, dt * 10);
      return;
    }
    if (k.mode === 'fly') {
      k.vy += 1500 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.rot += k.vr * dt;
      var floor = ANT_Y - 2;
      if (k.y >= floor && k.vy > 0) {
        k.y = floor; k.bounces++;
        burst(k.x + 34, GY, 6, ['#d8b88a', '#a8855c'], 70, 0.8);
        if (k.bounces >= 2 || Math.abs(k.vy) < 160) { k.mode = 'rest'; k.vx = 0; }
        else { k.vy *= -0.38; k.vx *= 0.5; k.vr *= 0.45; sfx.land(); }
      }
    } else {
      /* ложится на спину (поворот ±π) и медленно сворачивается: брюшко и голова подтягиваются, лапки поджимаются */
      var target = k.vr < 0 ? -Math.PI : Math.PI;
      k.rot += (target - k.rot) * Math.min(1, dt * 8);
      k.y += (ANT_Y - 2 - k.y) * Math.min(1, dt * 10);
      k.rest = (k.rest || 0) + dt;
      var ru = Math.min(1, Math.max(0, k.rest - 0.15) / 1.4);
      k.curl = ru * ru * (3 - 2 * ru);
    }
  }
  /* комикс-звезда удара */
  function drawImpact(x, y, age) {
    if (age > 0.22) return;
    var r = 6 + age * 70, a = 1 - age / 0.22;
    x = Math.round(x); y = Math.round(y);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = '#ffd23f';
    for (var i = 0; i < 8; i++) {
      var an = i * Math.PI / 4 + 0.2, len = i % 2 ? r * 0.6 : r;
      for (var s = r * 0.35; s < len; s += 1) ctx.fillRect(Math.round(x + Math.cos(an) * s), Math.round(y + Math.sin(an) * s), i % 2 ? 1 : 2, i % 2 ? 1 : 2);
    }
    ctx.fillStyle = '#ffffff'; A.disc(ctx, x, y, Math.max(2, Math.round(7 - age * 25)));
    ctx.restore();
  }
  /* ускорение: линии ветра за муравьём */
  function speedLines() {
    for (var i = 0; i < 6; i++) {
      var y = Math.round(ant.y + 8 + i * 5), len = 14 + Math.round(((time * 9 + i * 0.37) % 1) * 18);
      var x = Math.round(antX - 6 - ((time * 260 + i * 37) % 30));
      ctx.fillStyle = i % 2 ? 'rgba(255,240,170,.75)' : 'rgba(255,255,255,.6)';
      ctx.fillRect(x - len, y, len, 1);
    }
  }
  /* значок действия над муравьём: фрукт или мухомор и полоска оставшегося времени */
  function fxBadge() {
    var x = Math.round(antX + 28), y = Math.round(ant.y - 22), f = A.clamp(fx.t / FX_T, 0, 1);
    if (fx.k === 'slow') {
      for (var i = 0; i < 3; i++) {   /* пузырьки «дурмана» */
        var a = time * 3 + i * 2.1, bx = Math.round(antX + 52 + Math.cos(a) * 9), by = Math.round(ant.y + 2 - ((time * 14 + i * 7) % 18));
        ctx.fillStyle = i % 2 ? 'rgba(200,122,255,.8)' : 'rgba(122,208,160,.8)'; ctx.fillRect(bx, by, 2, 2);
      }
    }
    ctx.fillStyle = 'rgba(11,10,32,.6)'; ctx.fillRect(x - 2, y - 2, 18, 22);
    A.drawFood(ctx, fx.f, x, y);
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x, y + 16, 14, 2);
    ctx.fillStyle = fx.k === 'fast' ? '#ffd23f' : '#c87aff'; ctx.fillRect(x, y + 16, Math.round(14 * f), 2);
  }
  /* звёздочки над оглушённым муравьём */
  function drawDizzy(cx, cy) {
    for (var i = 0; i < 3; i++) {
      var an = time * 5 + i * 2.09, sx = Math.round(cx + Math.cos(an) * 14), sy = Math.round(cy + Math.sin(an) * 4);
      var front = Math.sin(an) > 0;
      ctx.fillStyle = '#17121a'; ctx.fillRect(sx - 2, sy - 1, 5, 3); ctx.fillRect(sx - 1, sy - 2, 3, 5);
      ctx.fillStyle = front ? '#ffd23f' : '#c8a020'; ctx.fillRect(sx - 1, sy, 3, 1); ctx.fillRect(sx, sy - 1, 1, 3);
      ctx.fillStyle = '#ffffff'; if (front) ctx.fillRect(sx, sy, 1, 1);
    }
  }

  /* ---------- рисование ---------- */
  function drawBites() {
    for (var i = 0; i < bites.length; i++) {
      var b = bites[i], f = Math.min(1, b.t / BITE_T), e = f * f;
      var cx = b.x + 7 + (antX + MOUTH_X - b.x - 7) * e, cy = b.y + 7 + (ant.y + MOUTH_Y - b.y - 7) * e, sc = 1 - 0.75 * f;
      ctx.save(); ctx.translate(Math.round(cx), Math.round(cy)); ctx.scale(sc, sc);
      A.drawFood(ctx, b.k, -7, -7);
      ctx.restore();
    }
  }

  function drawObs(o) {
    if (o.t === 'water') return A.drawStream(ctx, o.x, GY, o.w, GH, time, night);
    if (o.t === 'hole') return A.drawHole(ctx, o.x, GY, o.w, night);
    /* предмет, в который врезались, вздрагивает и чуть сдвигается */
    var kx = 0, ky = 0;
    if (o.kick > 0) { kx = Math.round(Math.sin(o.kick * 60) * o.kick * 6) + Math.round((0.4 - o.kick) * 8); ky = -Math.round(Math.max(0, Math.sin(o.kick * 30)) * o.kick * 4); }
    var ox = o.x + kx, oy = o.y + ky;
    if (o.t === 'lion') { A.drawPit(ctx, o.x, GY, o.w, night, o.sh); A.drawAntlion(ctx, o.x + o.w / 2, GY, o.up, Math.floor(time * 6) % 2 === 0 || deathBy === 'lion', night); }
    else if (o.t === 'rock') A.drawRock(ctx, ox, oy, o.w, o.h, night, o.sand);
    else if (o.t === 'stump') A.drawStump(ctx, ox, oy, night, o.w, o.h, o.sk);
    else if (o.t === 'acorn') A.drawAcorn(ctx, ox, oy, night);
    else if (o.t === 'knot') A.drawKnot(ctx, ox, oy, o.w, o.h, night);
    else if (o.t === 'twig') A.drawTwig(ctx, ox, oy, night);
    else if (o.t === 'cone') A.drawCone(ctx, ox, oy, night);
    else if (o.t === 'wasp') A.drawWasp(ctx, o.x, o.y, Math.floor(time * 24) % 2);
    else A.drawSpider(ctx, o.x, o.y, time);
  }

  function progressBar() {
    var w = Math.min(220, GW - 140), x = Math.round((GW - w) / 2), y = 10;
    var f = A.clamp(elapsed / L.time, 0, 1), fx = Math.round(w * f);
    ctx.fillStyle = 'rgba(11,10,32,.55)'; ctx.fillRect(x - 2, y - 2, w + 4, 8);
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x, y, w, 4);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(x, y, fx, 4);
    ctx.fillStyle = '#fff3b8'; ctx.fillRect(x, y, fx, 1);
    /* метка-муравей и домик в конце */
    ctx.fillStyle = '#17121a'; ctx.fillRect(x + fx - 4, y - 3, 7, 6); ctx.fillRect(x + fx - 7, y - 1, 3, 4);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x + fx + 1, y - 2, 1, 1);
    ctx.fillStyle = '#8e5d3d'; ctx.fillRect(x + w + 4, y - 1, 10, 5); ctx.fillRect(x + w + 6, y - 3, 6, 2);
    ctx.fillStyle = '#1b1012'; ctx.fillRect(x + w + 6, y + 1, 3, 3);
    ctx.fillStyle = '#ff5d73'; ctx.fillRect(x + w + 10, y - 9, 1, 6); ctx.fillRect(x + w + 11, y - 9, 4, 3);
  }

  function render() {
    if (!ant) reset();
    ctx.save();
    if (shake > 0) { var m = shake / 0.28 * 3; ctx.translate(Math.round(rnd(-m, m)), Math.round(rnd(-m, m))); }
    var t = L.t0 + (L.t1 - L.t0) * A.clamp(elapsed / L.time, 0, 1);
    var pal = A.palette(t);
    night = pal.night;
    var branch = L.world === 'branch';
    (branch ? A.drawBranchWorld : A.drawWorld)(ctx, { W: GW, H: GH, gy: GY, cam: cam, pal: pal, time: time });
    A.drawDecor(ctx, GW, GH, GY, cam, pal.night, time, branch);
    if (!L.rain) A.drawFireflies(ctx, GW, GY, time, pal.night);
    if (hill) { if (branch) A.drawHollow(ctx, hill.x, GY, GH, pal.night); else A.drawAnthill(ctx, hill.x, GY, time, pal.night); }
    for (var j = 0; j < items.length; j++) {
      var it = items[j], bob = Math.round(Math.sin(time * 4 + it.x * 0.05) * 1.5);
      if (it.grow) { A.drawToadstool(ctx, it.x - 3, GY, pal.night); continue; }
      A.drawFood(ctx, it.k, it.x - 1, it.y + bob - 1);
      if ((Math.floor(time * 3 + j) % 7) === 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(it.x) + 11, it.y + bob - 3, 1, 3); ctx.fillRect(Math.round(it.x) + 10, it.y + bob - 2, 3, 1); }
    }
    /* ручей и ямка — часть земли, их рисуем первыми */
    var FLAT = { water: 1, lion: 1, hole: 1 };
    for (var i = 0; i < obs.length; i++) if (FLAT[obs[i].t]) drawObs(obs[i]);
    for (i = 0; i < obs.length; i++) if (!FLAT[obs[i].t]) drawObs(obs[i]);
    var moon = pal.night > 0.45;
    if (ko) {
      ctx.save();
      if (ko.mode === 'fall') {
        /* в ямке видна только часть муравья над землёй и внутри норы */
        var ho = ko.hole;
        ctx.beginPath(); ctx.rect(0, 0, GW, GY + 1); ctx.rect(Math.round(ho.x), GY, ho.w, A.holeD); ctx.clip();
        var c = ko.curl || 0, br = ko.land ? Math.sin(time * 3) * 0.03 : 0;   /* «дышит» */
        A.drawAnt(ctx, ko.x, ko.y, time * 30, { tilt: ko.rot, moon: moon, curl: c, air: true, vy: 1, bend: -1.95 * c + br, head: 1.35 * c - br });
      } else {
        var rc = ko.mode === 'rest' ? (ko.curl || 0) : 0, rb = rc > 0.95 ? Math.sin(time * 3) * 0.03 : 0;   /* свернулся — чуть «дышит» */
        var trem = ko.sting && ko.hit && rc < 0.95 ? Math.sin(time * 38) * 0.07 : 0;   /* пытается вытащить жало: дёргается */
        if (ko.mode === 'stung') A.drawAnt(ctx, ko.x, ko.y, ant.phase, antPose({ air: ko.y < ANT_Y - 1, vy: ant.vy, squash: 0, moon: moon }));
        else A.drawAnt(ctx, ko.x, ko.y, 0, { air: true, vy: -1, rot: ko.rot + trem, moon: moon, curl: rc, bend: ko.mode === 'rest' ? -1.95 * rc + rb : 0.3, head: 1.35 * rc - rb });
      }
      ctx.restore();
      if (ko.ix) { drawImpact(ko.ix, ko.iy, ko.t); drawRings(ko.ix, ko.iy, ko.t, 'rgba(255,255,255,', 'rgba(255,210,63,'); }
      if (ko.mode === 'rest' || ko.mode === 'fall') drawDizzy(ko.x + 34, (ko.mode === 'fall' ? GY - 8 : GY - 46));
    } else {
      ctx.save();
      if (hill) { ctx.beginPath(); ctx.rect(0, 0, Math.round(hill.x - 20), GH); ctx.clip(); }
      if (fx && fx.k === 'fast') speedLines();
      var pose = antPose({ air: !ant.ground, vy: ant.vy, squash: ant.land / LAND, moon: moon });
      if (fx && fx.k === 'slow') { pose.tilt += Math.sin(time * 5) * 0.07; pose.head += Math.sin(time * 7) * 0.12; }
      pose.chew = ant.chew > 0 && Math.floor(ant.chew * 14) % 2 === 0;
      A.drawAnt(ctx, antX, ant.y, ant.phase, pose);
      ctx.restore();
      drawBites();
      if (fx) fxBadge();
    }
    /* утонул — вода поверх муравья; пойман — челюсти поверх */
    for (i = 0; i < obs.length; i++) {
      if (deathBy === 'water' && obs[i].t === 'water') A.drawStream(ctx, obs[i].x, GY, obs[i].w, GH, time, night, true);
      if (deathBy === 'lion' && obs[i].t === 'lion') A.drawAntlion(ctx, obs[i].x + obs[i].w / 2, GY, obs[i].up, true, night);
    }
    if (chase && chase.mode === 'fall') {
      ctx.save(); ctx.translate(Math.round(chase.x + 23), Math.round(chase.y + 16)); ctx.rotate(chase.rot);
      A.drawBigWasp(ctx, -23, -16, 0, false);
      ctx.restore();
      drawImpact(chase.hx, chase.hy, chase.hitT);
      drawDizzy(chase.x + 23, chase.y - 6);
    } else if (chase && chase.x > -50 && chase.mode !== 'gone') {
      if (chase.mode === 'stab') {   /* разворот: сжатие по ширине, как у монетки */
        ctx.save(); ctx.translate(Math.round(chase.x + 23), 0); ctx.scale(chase.sx, 1);
        A.drawBigWasp(ctx, -23, Math.round(chase.y), Math.floor(time * 30) % 2, false); ctx.restore();
      } else A.drawBigWasp(ctx, chase.x, chase.y, Math.floor(time * 30) % 2, chase.flip);
      if (chase.mode === 'warn' && Math.floor(time * 8) % 2 === 0) {
        var ex = Math.round(Math.max(4, chase.x + 30)), ey = Math.round(chase.y - 16);
        ctx.fillStyle = '#1b1530'; ctx.fillRect(ex - 1, ey - 1, 5, 11); ctx.fillRect(ex - 1, ey + 11, 5, 5);
        ctx.fillStyle = '#ff5d73'; ctx.fillRect(ex, ey, 3, 8); ctx.fillRect(ex, ey + 12, 3, 3);
        ctx.fillStyle = '#ffd0d8'; ctx.fillRect(ex, ey, 1, 3);
      }
    }
    if (ko && ko.sting && ko.hit) drawStingFx(ko.ix2, ko.iy2, ko.t - T_JAB);   /* поверх осы */
    for (var p = 0; p < parts.length; p++) {
      var q = parts[p];
      ctx.fillStyle = q.c; ctx.fillRect(Math.round(q.x), Math.round(q.y), q.s, q.s);
    }
    if (L.rain) {
      A.drawRain(ctx, GW, GH, GY, time, A.clamp(elapsed / 3, 0, 1));
      var lt = time % 11;   /* молния: две короткие вспышки раз в 11 с */
      if ((lt > 6 && lt < 6.06) || (lt > 6.14 && lt < 6.19)) { ctx.fillStyle = 'rgba(230,235,255,.35)'; ctx.fillRect(0, 0, GW, GH); }
    }
    if (deathBy === 'sting' || deathBy === 'trip') drawBulletTime();
    progressBar();
    ctx.restore();
    if (flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (flash / 0.09 * 0.55).toFixed(2) + ')'; ctx.fillRect(0, 0, GW, GH); }
  }

  function loop(now) {
    raf = 0;
    var dt = Math.min(0.1, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    var raw = dt;
    if (freeze > 0) { freeze -= dt; dt = 0; }
    if (flash > 0 && freeze <= 0) flash = Math.max(0, flash - raw);
    if (slow > 0 && freeze <= 0) {
      /* замедление: сначала треть скорости, затем плавный разгон до обычной */
      var su = 1 - slow / SLOW; slow = Math.max(0, slow - raw);
      /* HOLD — доля времени, пока кадр почти стоит («как в Матрице»), потом плавный разгон */
      var uu = HOLD ? A.clamp((su - HOLD) / (1 - HOLD), 0, 1) : su;
      dt *= (HOLD ? 0.1 : 0.28) + (HOLD ? 0.9 : 0.72) * uu * uu;
    }
    if (ko && state === 'over') stepKo(dt);
    if (state === 'done' && chase) stepChase(dt, 0);
    for (var oi = 0; obs && oi < obs.length; oi++) if (obs[oi].kick > 0) obs[oi].kick = Math.max(0, obs[oi].kick - dt);
    if (state === 'coach') {
      /* подсказка: мир стоит, муравей ждёт и прыгает по нажатию — можно попробовать */
      time += dt; coachT -= dt;
      acc += dt;
      while (acc >= STEP) { stepAnt(STEP); acc -= STEP; }
      var cn = Math.max(1, Math.ceil(coachT));
      if (coachN.textContent !== String(cn)) coachN.textContent = cn;
      if (coachT <= 0) endCoach();
    } else if (state === 'play' || state === 'finish') {
      acc += dt;
      while (acc >= STEP) {
        update(STEP); acc -= STEP;
        if (state !== 'play' && state !== 'finish') { acc = 0; break; }
      }
    } else time += dt;
    stepParts(dt);
    render();
    hud();
    if (state === 'play' || state === 'finish' || state === 'coach' || parts.length || shake > 0 || freeze > 0 || flash > 0 || (ko && ko.t < 4) || slow > 0 || (chase && (chase.mode === 'crash' || chase.mode === 'fall'))) raf = requestAnimationFrame(loop);
    else last = 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(loop); }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; }

  /* ---------- окна поверх игры ---------- */
  var ovMode = 'intro';
  var DEATH = { sting: 'g.stungT', water: 'g.waterT', lion: 'g.lionT', hole: 'g.holeT' };
  function overlay(mode) {
    ovMode = mode; dlg.classList.toggle('ov', !!mode);
    screen.classList.toggle('intro', mode === 'intro' || mode === 'win' || mode === 'clear');
    if (!mode) { ov.hidden = true; return; }
    ov.hidden = false;
    howto.hidden = mode !== 'intro';
    msg.hidden = mode === 'intro';
    ovRec.hidden = true; ovNext.hidden = true; $('g-eat').hidden = true;
    var n = lv + 1, win = mode === 'win';
    if (mode === 'intro') btnLabel.textContent = P.t(state === 'pause' ? 'g.resume' : 'g.go');
    btnReward.hidden = !win;
    btnStart.classList.toggle('primary', !win);
    sign.hidden = !win || signed; shared.hidden = !win || !signed;
    if (mode === 'over') {
      ovT.textContent = P.t(DEATH[deathBy] || 'g.overT');
      ovP.textContent = P.t('g.overP', { n: n, t: P.fmtTime(runTime()) });
      btnLabel.textContent = P.t('g.again');
    }
    if (mode === 'clear') {
      var nx = LEVELS[lv + 1], left = LEVELS.length - n;
      ovT.textContent = P.t('g.clearT', { n: n });
      ovP.textContent = P.t('g.clearP', { t: P.fmtTime(runTime()) }) + (nx.chase ? ' ' + P.t('g.tip2') : nx.events ? ' ' + P.t('g.tip3') : '');
      /* сколько осталось и что ждёт в конце */
      ovNext.textContent = P.t(left > 1 ? 'g.rem2' : 'g.rem1', { n: left });
      ovNext.hidden = false;
      btnLabel.textContent = P.t('g.next');
    }
    if (win) {
      ovT.textContent = P.t('g.winT');
      ovP.textContent = P.t('g.winP', { t: P.fmtTime(finalTime), s: P.scoreFor(finalTime) });
      btnLabel.textContent = P.t('g.replay'); ovRec.hidden = !isRecord;
      $('g-eat').hidden = false; P.foodLine($('g-eat-line'), finalEat, true);
      if (!signed && !nickIn.value) nickIn.value = P.store.get('nick') || '';
      signErr.hidden = true;
    }
    if (mode === 'pause') { ovT.textContent = P.t('g.pauseT'); ovP.textContent = P.t('g.pauseP'); btnLabel.textContent = P.t('g.resume'); }
    if (win && !signed) nickIn.focus({ preventScroll: true });
    else (win ? btnReward : btnStart).focus({ preventScroll: true });
  }

  /* победа: ник → доска побед → «Поделиться» */
  var lastPlace = 0, lastEntry = null;
  function showPlaced() {
    placeEl.textContent = lastPlace ? P.t('g.placed', { n: lastPlace }) : P.t('g.placedOut');
    P.shareRow(shareBox, lastEntry);
  }
  sign.addEventListener('submit', function (e) {
    e.preventDefault();
    var nick = P.cleanNick(nickIn.value);
    if (nick.length < 2) { signErr.hidden = false; nickIn.focus(); return; }
    var r = P.board.add(nick, finalTime, finalEat);
    lastPlace = r.place; lastEntry = r.entry; signed = true;
    showPlaced();
    sign.hidden = true; shared.hidden = false;
    btnReward.focus({ preventScroll: true });
  });
  var toastT = 0;
  function say(s) {
    toast.textContent = s; toast.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { toast.classList.remove('show'); }, 1500);
  }

  function begin() {
    reset(); overlay(null);
    if (touch && lv === 0 && !coachSeen) return startCoach();
    state = 'play';
    say(P.t('g.level', { n: lv + 1, name: P.t(L.name) }));
    screen.focus({ preventScroll: true });
    kick();
  }
  /* первый запуск на сенсорном экране: 4 секунды показываем кнопку прыжка со стрелкой, потом бег */
  function startCoach() {
    state = 'coach'; coachT = COACH_T; coachSeen = true; P.store.set('coach', '1');
    coachN.textContent = COACH_T;
    coachEl.hidden = false; dlg.classList.add('coaching');
    screen.focus({ preventScroll: true });
    kick();
  }
  function hideCoach() { coachEl.hidden = true; dlg.classList.remove('coaching'); }
  function endCoach() {
    hideCoach(); state = 'play'; held = false; buffer = 0;
    say(P.t('g.level', { n: lv + 1, name: P.t(L.name) }));
  }
  function start() {
    if (state === 'over' && performance.now() < lockUntil) return;
    if (state === 'pause') { state = 'play'; overlay(null); screen.focus({ preventScroll: true }); kick(); return; }
    if (state === 'clear') lv++;
    else if (state === 'win' || state === 'intro') { lv = 0; run = 0; cut = 0; eat = {}; }
    else if (state === 'done' || state === 'finish') return;
    begin();
  }
  function pause() {
    if (state !== 'play') return;
    state = 'pause'; held = false; overlay('pause'); stop(); render();
  }
  function help() {
    if (state === 'play') { state = 'pause'; held = false; stop(); render(); }
    if (state === 'pause' || state === 'intro') overlay('intro');
  }

  function press() {
    if (state === 'play' || state === 'coach') { held = true; buffer = BUFFER; }
    else if (state === 'intro' || state === 'over' || state === 'pause' || state === 'clear') start();
  }
  function release() { held = false; }

  /* после победы у костра появляется кнопка «Моя награда» */

  /* ---------- открыть / закрыть ---------- */
  function open() {
    if (P.walk) P.walk.pause();
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    hideCoach(); setTouch(detectTouch() || touch); setSide();
    state = 'intro'; lv = 0; run = 0; cut = 0; eat = {}; chaseTold = false; reset();
    overlay('intro'); fit();
    btnStart.focus({ preventScroll: true });
  }
  function close() { if (dlg.open) dlg.close(); }
  dlg.addEventListener('close', function () {
    if (state === 'play') state = 'pause';
    if (state === 'coach') { state = 'intro'; hideCoach(); }
    stop(); held = false;
    if (P.walk) P.walk.resume();
    var b = document.querySelector('[data-play]'); if (b) b.focus({ preventScroll: true });
  });
  document.querySelectorAll('[data-play]').forEach(function (b) { b.addEventListener('click', open); });
  btnClose.addEventListener('click', close);
  btnStart.addEventListener('click', function (e) { e.stopPropagation(); start(); });
  btnPause.addEventListener('click', function () { if (state === 'play') pause(); else if (state === 'pause') start(); });
  btnHelp.addEventListener('click', help);
  function soundUI() { btnSound.setAttribute('aria-pressed', String(soundOn)); }
  btnSound.addEventListener('click', function () { soundOn = !soundOn; P.store.set('sound', soundOn ? 'on' : 'off'); soundUI(); });
  soundUI();

  /* клавиши работают только в открытом окне игры */
  var JUMP_KEYS = { Space: 1, ArrowUp: 1, KeyW: 1 };
  dlg.addEventListener('keydown', function (e) {
    if (e.target === nickIn) return;   /* в поле ника клавиши — для текста */
    if (JUMP_KEYS[e.code]) {
      if (e.target.closest && e.target.closest('.game-tools, summary, .pad-side')) return;   /* пробел на «Все правила» раскрывает список */
      e.preventDefault();
      if (!e.repeat) press();
    } else if (e.code === 'Enter' && state !== 'play' && e.target === btnStart) {
      e.preventDefault(); start();
    } else if (e.code === 'KeyP') {
      if (state === 'play') pause(); else if (state === 'pause') start();
    } else if (e.key === '?' || e.code === 'KeyH') {
      help();
    } else if (e.code === 'Escape' && state === 'play') {
      pause();
    }
  });
  dlg.addEventListener('keyup', function (e) { if (JUMP_KEYS[e.code]) { e.preventDefault(); release(); } });
  screen.setAttribute('tabindex', '-1');
  cv.addEventListener('pointerdown', function (e) { e.preventDefault(); press(); });
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('blur', function () { if (dlg.open) pause(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && dlg.open) pause(); });
  window.addEventListener('resize', function () { if (dlg.open) fit(); });
  P.onLang(function () {
    if (dlg.open && ovMode && !ov.hidden) overlay(ovMode);
    if (signed && lastEntry) showPlaced();
  });

  /* картинки в подсказке «Как играть» рисуются тем же кодом, что и в игре */
  document.querySelectorAll('[data-ico]').forEach(function (c) {
    var g = c.getContext('2d'), k = c.getAttribute('data-ico');
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#bfe3f5'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#86cf62'; g.fillRect(0, c.height - 3, c.width, 3);
    g.fillStyle = '#c6f28c'; g.fillRect(0, c.height - 3, c.width, 1);
    var gy = c.height - (k === 'water' || k === 'lion' || k === 'hole' ? 10 : 3);
    if (gy !== c.height - 3) { g.fillStyle = '#bfe3f5'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#86cf62'; g.fillRect(0, gy - 1, c.width, 2); }
    if (k === 'rock') { A.drawRock(g, 1, gy - 16, 22, 16); A.drawCone(g, 24, gy - 27); A.drawTwig(g, 31, gy - A.twigH + 1); }
    else if (k === 'hole') { g.fillStyle = '#8a5a34'; g.fillRect(0, gy + 1, c.width, c.height - gy); A.drawHole(g, 8, gy, 40, 0); }
    else if (k === 'wasp') A.drawWasp(g, 2, 2, 0);
    else if (k === 'spider') A.drawSpider(g, 4, 3, 0);
    else if (k === 'water') {
      g.fillStyle = '#8a5a34'; g.fillRect(0, gy + 1, c.width, c.height - gy);
      A.drawStream(g, 12, gy, 30, c.height, 0.6, 0);
    } else if (k === 'lion') {
      g.fillStyle = '#8a5a34'; g.fillRect(0, gy + 1, c.width, c.height - gy);
      A.drawPit(g, 3, gy, 40, 0); A.drawAntlion(g, 23, gy, 1, true, 0);
    } else if (k === 'chase') { A.drawBigWasp(g, 1, 0, 0); g.fillStyle = '#ff5d73'; g.fillRect(c.width - 5, 3, 3, 8); g.fillRect(c.width - 5, 13, 3, 3); }
    else if (k === 'food') { ['straw', 'blue', 'rasp', 'bolet'].forEach(function (f, i) { A.drawFood(g, f, 1 + i * 13, gy - 15); }); }
    else if (k === 'fruit') { ['apple', 'lemon', 'amanita'].forEach(function (f, i) { A.drawFood(g, f, 3 + i * 17, gy - 15); }); }
    c.style.width = (c.width * 2) + 'px'; c.style.height = (c.height * 2) + 'px';
  });

  /* ---------- сенсорное управление ---------- */
  var mqCoarse = window.matchMedia('(pointer: coarse)');
  function detectTouch() {
    return mqCoarse.matches || /[?&]touch\b/.test(location.search) ||
      (navigator.maxTouchPoints > 0 && window.matchMedia('(any-hover: none)').matches);
  }
  function setTouch(on) {
    if (touch === on) return;
    touch = on; dlg.classList.toggle('touch', on);
    if (dlg.open) fit();
  }
  function setSide() { dlg.setAttribute('data-side', padSide); }
  /* палец на экране — включаем кнопку, даже если система приняла устройство за обычный компьютер */
  dlg.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') setTouch(true); }, true);
  jumpBtn.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    try { jumpBtn.setPointerCapture(e.pointerId); } catch (x) {}
    jumpBtn.classList.add('down');
    if ((state === 'play' || state === 'coach') && navigator.vibrate) navigator.vibrate(8);
    press();
  });
  function padUp() { jumpBtn.classList.remove('down'); }
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { jumpBtn.addEventListener(n, padUp); });
  pad.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  sideBtn.addEventListener('click', function () {
    padSide = padSide === 'left' ? 'right' : 'left';
    P.store.set('padSide', padSide); setSide();
  });

  P.game = { open: open, close: close };
  /* ?game и #play открывают игру сразу (ссылка «Сыграть ещё раз») */
  window.addEventListener('hashchange', function () { if (location.hash === '#play' && !dlg.open) setTimeout(open, 50); });
  if (/[?&]game\b/.test(location.search) || location.hash === '#play') document.addEventListener('DOMContentLoaded', function () { setTimeout(open, 50); });
})();
