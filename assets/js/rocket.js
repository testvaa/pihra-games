/* Pihra Games — космодром у привала.
   Ракета ждёт на столе; гость жмёт «Старт» (или через 20 с она стартует сама): отсчёт 3-2-1, дым и огонь,
   взлёт, отделение первой ступени (она спускается на парашюте), затем машина задом подвозит новую ракету,
   муравьи-рабочие в касках выходят из кабины и поднимают её на стол.
   Координаты внутри — относительно стола: dx вправо, h вверх от верха стола. */
(function () {
  'use strict';
  var P = window.Pihra, A = P.art;
  var tint = A.tint, disc = A.disc, cached = A.cached;

  var COL = [['#e84a4a', '#a82a34'], ['#3a8cf0', '#2458b0'], ['#f0a030', '#c8741a'], ['#9a5cf0', '#5e34b0']];
  var PAD = 6;               /* высота стола */
  /* расписание машины, с */
  var T_IN = 4, T_OUT_ANTS = 1.6, T_ERECT = 3, T_BACK = 1.6, T_AWAY = 3.5;

  var S = { st: 'ready', t: 0, v: 2, alt: 20, vy: 0, sep: false, bst: null, puffs: [], sparks: [], emit: 0, truckX: 10 };

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function ease(u) { u = A.clamp(u, 0, 1); return u * u * (3 - 2 * u); }

  /* ---------- спрайты ----------
     Ракета по образцу: тонкий корпус, правая треть в тени, оранжевый нос, окошко в тёмной раме,
     пояски, воротник на стыке ступеней, большие ступенчатые стабилизаторы и серое сопло.
     a/d — цвет акцента (светлый/тёмный), w — блик, c — корпус, s — тень, t — песочный поясок, k/g/h — рама, стекло, блик окна,
     r — кольцо, n — сопло, v — прорезь */
  var RK = { w: '#fffaf0', c: '#e9dfcd', s: '#b4aec4', t: '#d8b98a', k: '#2a2350', g: '#3f86d6', h: '#d6efff', r: '#2a2438', n: '#5a5468', v: '#2a2350' };
  function paint(g, rows, hi, lo, n) {
    for (var y = 0; y < rows.length; y++) for (var x = 0; x < rows[y].length; x++) {
      var ch = rows[y].charAt(x);
      if (ch === '.') continue;
      g.fillStyle = tint(ch === 'a' ? hi : ch === 'd' ? lo : RK[ch], n);
      g.fillRect(x, y, 1, 1);
    }
  }
  var UPPER = [
    '......aa......',
    '.....aaaa.....',
    '.....aaad.....',
    '....aaaaad....',
    '....aaaaad....',
    '...aaaaaadd...',
    '...dddddddd...',
    '...wccccsss...',
    '...wccccsss...',
    '...wckkkkss...',
    '...wckhgkss...',
    '...wckggkss...',
    '...wckkkkss...',
    '...wccccsss...',
    '...wccccsss...',
    '...wccccsss...',
    '...aaaaaadd...',
    '...wccccsss...',
    '...wccccsss...',
    '..awccccsssd..',
    '..awccccsssd..',
    '..dwccccsssd..',
    '...wccccsss...',
    '...rrrrrrrr...'
  ];
  var LOWER = [
    '....rrrrrrrr....',
    '....rrrrrrrr....',
    '....wccccsss....',
    '....wccccsss....',
    '....tttttttt....',
    '....wccccsss....',
    '....tttttttt....',
    '....wccccsss....',
    '....wccccsss....',
    '....wccccsss....',
    '...awccccsssd...',
    '...awcvccvssd...',
    '..aawcvccvssdd..',
    '..aawcvccvssdd..',
    '.aaawcvccvssddd.',
    '.aaawccccsssddd.',
    'aaaawccccsssdddd',
    'aaaawccccsssdddd',
    'aaaannnnnnnndddd',
    '.aaa.nnnnnn.ddd.',
    '.....nnnnnn.....',
    '....rrrrrrrr....'
  ];
  function upperSpr(v, nb) {
    return cached('rkU' + v + '_' + nb, 14, 24, function (g) { paint(g, UPPER, COL[v][0], COL[v][1], nb / 10 * 0.5); });
  }
  function lowerSpr(v, nb) {
    return cached('rkL' + v + '_' + nb, 16, 22, function (g) { paint(g, LOWER, COL[v][0], COL[v][1], nb / 10 * 0.5); });
  }
  /* грузовик-установщик: слева платформа, справа кабина (смотрит вправо) */
  function truckSpr(nb) {
    return cached('rkTruck' + nb, 86, 22, function (g) {
      var n = nb / 10 * 0.45;
      g.fillStyle = tint('#3a3448', n); g.fillRect(0, 12, 64, 4);               /* рама */
      g.fillStyle = tint('#6a6478', n); g.fillRect(0, 11, 64, 2);               /* настил */
      g.fillStyle = tint('#ffc23a', n); g.fillRect(0, 9, 3, 3);                 /* упор сзади */
      for (var i = 6; i < 60; i += 12) { g.fillStyle = tint('#4a4458', n); g.fillRect(i, 13, 2, 3); }
      /* кабина */
      g.fillStyle = tint('#ffc23a', n); g.fillRect(64, 2, 18, 15); g.fillRect(82, 7, 4, 10);
      g.fillStyle = tint('#e09a1a', n); g.fillRect(64, 13, 22, 4);
      g.fillStyle = tint('#ffe08a', n); g.fillRect(64, 2, 18, 1);
      g.fillStyle = tint('#7ad4ff', n * 0.6); g.fillRect(74, 4, 7, 6);          /* окно */
      g.fillStyle = '#ffffff'; g.fillRect(75, 5, 2, 1);
      g.fillStyle = tint('#3a3448', n); g.fillRect(67, 4, 1, 9); g.fillRect(64, 16, 22, 1);
      g.fillStyle = '#fff3c0'; g.fillRect(84, 9, 2, 2);                          /* фара */
      g.fillStyle = tint('#3a3448', n); g.fillRect(70, 0, 6, 2);                 /* основание мигалки */
    });
  }

  /* ---------- частицы ---------- */
  function puff(dx, h, vx, vy, r0, grow, life) {
    if (S.puffs.length > 260) S.puffs.shift();
    S.puffs.push({ dx: dx, h: h, vx: vx, vy: vy, r0: r0, grow: grow, life: life, age: 0 });
  }
  function spark(dx, h) {
    S.sparks.push({ dx: dx, h: h, vx: rnd(-40, 40), vy: rnd(-10, 50), age: 0, life: rnd(0.4, 0.9) });
  }
  /* выхлоп в точке dx, h; чем ближе к земле, тем шире стелется облако */
  function exhaust(dt, dx, h, rate, big) {
    S.emit += dt * rate;
    while (S.emit >= 1) {
      S.emit -= 1;
      var g = A.clamp(1 - h / 40, 0, 1);
      if (g > 0) puff(dx + rnd(-3, 3), Math.max(0, h - 6) * 0.3, rnd(-1, 1) * (16 + 34 * g), rnd(2, 8), rnd(2, 4), rnd(3.5, 5.5) * big, rnd(2.6, 3.8));
      else puff(dx + rnd(-2, 2), h - rnd(4, 10), rnd(-6, 6), rnd(-6, 2), rnd(2, 3), rnd(2.2, 3.4) * big, rnd(2.2, 3.2));
    }
  }

  /* ---------- логика ---------- */
  function launch() {
    if (S.st !== 'ready') return false;
    S.st = 'count'; S.t = 0;
    return true;
  }

  /* ракета сама не стартует: в 'ready' она ждёт, пока гость нажмёт «Старт» */
  function update(dt) {
    if (!dt) return;
    S.t += dt;
    if (S.st === 'count') {
      if (S.t > 1.6) exhaust(dt, 0, 0, 10 + (S.t - 1.6) * 14, 1.1);
      if (S.t >= 3) { S.st = 'fly'; S.t = 0; S.vy = 3; S.alt = 20; S.sep = false; }
    } else if (S.st === 'fly') {
      var a = S.sep ? 40 : (S.t < 1 ? 9 : 16);           /* медленный тяжёлый отрыв */
      S.vy += a * dt; S.alt += S.vy * dt;
      var h = S.sep ? S.alt : S.alt - 20;
      exhaust(dt, 0, h, S.sep ? 22 : 36, S.sep ? 0.8 : 1.15);
      if (!S.sep && S.alt > 130) {
        S.sep = true;
        S.bst = { h: S.alt - 20, dx: 0, vx: -14, vy: S.vy * 0.55, rot: 0, vr: -1.4, chute: 0, land: 0, wasp: null };
        for (var i = 0; i < 10; i++) puff(rnd(-5, 5), S.alt - 20 + rnd(-2, 4), rnd(-20, 20), rnd(-8, 8), 3, 5, 1.6);
        for (i = 0; i < 14; i++) spark(0, S.alt - 20);
      }
      if (S.alt > 900 && !S.bst) { S.st = 'gone'; S.t = 0; }
    } else if (S.st === 'gone') {
      if (S.t > 1.5) { S.st = 'truck'; S.t = 0; S.v = (S.v + 1 + Math.floor(Math.random() * 3)) % COL.length; }
    } else if (S.st === 'truck') {
      var t = S.t, t1 = T_IN, t4 = t1 + T_OUT_ANTS + T_ERECT + T_BACK;
      if (t < t1) S.truckX = 10 + 300 * Math.pow(1 - t / t1, 3);
      else if (t < t4) S.truckX = 10;
      else S.truckX = 10 + 320 * Math.pow((t - t4) / T_AWAY, 2);
      if (t > t4 + T_AWAY) { S.st = 'ready'; S.t = 0; }
    }

    /* первая ступень: кувыркается, раскрывает парашют; прилетает оса и уносит её */
    var b = S.bst;
    if (b) {
      var W = b.wasp;
      if (!W || !W.got) {
        if (!b.land) {
          if (b.chute) { b.vy += (-12 - b.vy) * Math.min(1, dt * 2.5); b.vx *= 1 - dt * 0.8; b.rot *= 1 - Math.min(1, dt * 2.2); b.chute = Math.min(1, b.chute + dt * 2); }
          else { b.vy -= 60 * dt; b.rot += b.vr * dt; if (b.vy < -8) b.chute = 0.01; }
          b.h += b.vy * dt; b.dx += b.vx * dt;
          if (b.h <= 0) { b.h = 0; b.land = 0.001; b.rot = 0; for (var j = 0; j < 6; j++) puff(b.dx + rnd(-8, 8), 0, rnd(-14, 14), rnd(2, 6), 2, 3, 1.2); }
        } else b.land += dt;
        /* оса вылетает из-за края, как только раскрылся парашют */
        if (!W && b.chute > 0.5) W = b.wasp = { dx: b.dx + 170, h: b.h + 120, t: 0, got: 0, face: -1 };
        if (W) {
          W.t += dt;
          var tx = b.dx, th = b.h + 22 + 2, ddx = tx - W.dx, ddh = th - W.h, d = Math.sqrt(ddx * ddx + ddh * ddh);
          var sp = Math.min(70, 30 + W.t * 20);
          if (d < 2.5 && W.t > 1) { W.got = 0.001; W.dx = tx; W.h = th; W.vx = -6; W.vh = 0; b.rot = 0; }
          else { W.dx += ddx / d * Math.min(d, sp * dt); W.h += ddh / d * Math.min(d, sp * dt); W.face = ddx < 0 ? -1 : 1; }
        }
      } else {
        /* оса держит ступень и улетает вверх-влево, ступень покачивается под ней */
        W.got += dt; W.t += dt;
        if (W.got > 0.5) { W.vx -= 26 * dt; W.vh += 22 * dt; }
        W.dx += W.vx * dt; W.h += W.vh * dt; W.face = -1;
        b.dx = W.dx; b.h = W.h - 24; b.rot = Math.sin(W.t * 4) * 0.12;
        b.chute = Math.max(0, b.chute - dt * 1.5);
        if (W.h > 420 || W.dx < -700) S.bst = null;
      }
    }

    for (var k = S.puffs.length - 1; k >= 0; k--) {
      var p = S.puffs[k];
      p.age += dt;
      if (p.age > p.life) { S.puffs.splice(k, 1); continue; }
      p.dx += p.vx * dt; p.h += p.vy * dt;
      p.vx *= 1 - Math.min(1, dt * 1.4); p.vy = p.vy * (1 - Math.min(1, dt * 1.2)) + 3 * dt;
      if (p.h < 0) p.h = 0;
    }
    for (k = S.sparks.length - 1; k >= 0; k--) {
      var s = S.sparks[k];
      s.age += dt;
      if (s.age > s.life) { S.sparks.splice(k, 1); continue; }
      s.dx += s.vx * dt; s.h += s.vy * dt; s.vy -= 90 * dt;
    }
  }

  /* ---------- рисование ---------- */
  /* факел: широкий у сопла и сужающийся к хвосту; белое ядро, жёлтая и оранжевая оболочка, рваный край и оторвавшиеся искры.
     cx — ось, y — верх факела (у сопла), len — длина, w — ширина у сопла */
  function flame(ctx, cx, y, len, w, time) {
    var f = Math.floor(time * 16);
    len = Math.round(len + (A.hash(f) - 0.5) * 4);
    ctx.globalAlpha = 0.22; ctx.fillStyle = '#ff8a2a'; disc(ctx, cx, y + 3, Math.round(w * 1.3)); ctx.globalAlpha = 1;
    for (var j = 0; j < len; j++) {
      var t = j / len;
      var hw = (w / 2 + 1) * (1 - 0.72 * Math.pow(t, 1.15)) + (A.hash(f * 31 + j) - 0.5) * 1.4;
      hw = Math.max(0.6, hw);
      var x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
      ctx.fillStyle = t < 0.5 ? '#ff7a22' : '#e8501a'; ctx.fillRect(x0, y + j, x1 - x0, 1);
      var h2 = hw * (0.86 - 0.12 * t); x0 = Math.round(cx - h2); x1 = Math.round(cx + h2);
      ctx.fillStyle = '#ffa332'; ctx.fillRect(x0, y + j, x1 - x0, 1);
      h2 = hw * (0.68 - 0.18 * t); x0 = Math.round(cx - h2); x1 = Math.round(cx + h2);
      if (x1 > x0) { ctx.fillStyle = '#ffd25a'; ctx.fillRect(x0, y + j, x1 - x0, 1); }
      h2 = hw * (0.4 - 0.32 * t); x0 = Math.round(cx - h2); x1 = Math.round(cx + h2);
      if (t < 0.7 && x1 > x0) { ctx.fillStyle = '#fffbe6'; ctx.fillRect(x0, y + j, x1 - x0, 1); }
    }
    /* оторвавшиеся искры по бокам и позади */
    ctx.fillStyle = '#ffb84a';
    for (var q = 0; q < 5; q++) {
      var hq = A.hash(f * 7 + q * 13), jq = Math.floor(len * (0.35 + 0.75 * A.hash(f * 5 + q * 29)));
      ctx.fillRect(Math.round(cx + (hq - 0.5) * (w + 6)), y + jq, 1, 1);
    }
  }
  function stack(ctx, v, nb) {          /* ракета целиком, низ — в точке (0, 0) */
    ctx.drawImage(upperSpr(v, nb), -7, -44);
    ctx.drawImage(lowerSpr(v, nb), -8, -22);
  }
  /* муравей-рабочий в каске, 22x12, смотрит вправо: брюшко, стебелёк, грудь, голова;
     o — контур, b — тело, l — блик, h/y/d — каска, e/k — глаз, m — жвалы */
  var WORKER = [
    '.............ohhho....',
    '............ohyhhho...',
    '...........oddddddddo.',
    '..oooo.......obbbbbo..',
    '.obllbo.....obbbekbo..',
    'oblbbbbo.oooobbbbbbmo.',
    'obbbbbbboblbobobbbbo.m',
    'obbbbbbooobbbo.oobo...',
    '.obbbbo...ooo.........',
    '..oooo................'
  ];
  function worker(ctx, x, gy, phase, flip, push, night) {
    x = Math.round(x);
    var dir = flip ? -1 : 1, n = night * 0.12;
    var C = { o: tint('#1e1014', n), b: tint('#7a3e2a', n), l: tint('#c8825a', n), h: tint('#ffc23a', n), y: tint('#fff0a8', n),
      d: tint('#c8861a', n), e: '#ffffff', k: '#1e1014', m: tint('#e0a070', n) };
    var step = Math.floor(phase * 4) % 2, bob = push ? step : 0, top = gy - 14 - bob;
    function px(dx, dy, w, h) { ctx.fillRect(dir > 0 ? x - 11 + dx : x + 10 - dx - w + 1, top + dy, w, h); }
    /* ноги: три пары от груди, два сегмента — бедро вверх-наружу, голень вниз к земле */
    ctx.fillStyle = C.o;
    [[9, -3], [11, 0], [12, 3]].forEach(function (L, i) {
      var o = (i + step) % 2 ? 1 : -1, sw = push ? 0 : o;
      var kx = L[0] + (L[1] > 0 ? 1 : L[1] < 0 ? -1 : 0), fx = L[0] + L[1] + sw;
      px(L[0], 8, 1, 1); px(kx, 9, 1, 1);
      var hgt = 14 + bob - 10;
      for (var yy = 0; yy < hgt; yy++) px(Math.round(kx + (fx - kx) * (yy + 1) / hgt), 10 + yy, 1, 1);
    });
    for (var r = 0; r < WORKER.length; r++) for (var c = 0; c < 22; c++) {
      var ch = WORKER[r][c];
      if (ch !== '.') { ctx.fillStyle = C[ch]; px(c, r, 1, 1); }
    }
    /* усик из-под каски */
    ctx.fillStyle = C.o; px(19, 3, 1, 1); px(20, 2, 1, 1); px(21, 1, 1, 1);
    if (push) { ctx.fillStyle = C.o; px(19, 7, 1, 1); px(20, 6, 2, 1); }   /* передняя лапка упирается в ракету */
  }
  /* где рабочий i в момент t на этапе машины: из кабины к ракете, потом обратно */
  function workerPos(i, t) {
    var cab = 72, spot = -6 + i * 19, t1 = T_IN, t2 = t1 + T_OUT_ANTS, t3 = t2 + T_ERECT, t4 = t3 + T_BACK;
    if (t < t1 + i * 0.3) return null;
    if (t < t2) { var u = A.clamp((t - t1 - i * 0.3) / (T_OUT_ANTS - 0.6), 0, 1); return { dx: cab + (spot - cab) * u, flip: true, walk: u < 1 }; }
    if (t < t3) return { dx: spot, flip: true, push: true };
    if (t < t4 - (2 - i) * 0.25) { var w = A.clamp((t - t3) / (T_BACK - 0.6), 0, 1); return { dx: spot + (cab - spot) * w, flip: false, walk: w < 1 }; }
    return null;
  }

  function draw(ctx, x, gy, time, night) {
    var nb = Math.round(night * 10), top = gy - PAD;
    var fl = null;      /* факел рисуется последним — поверх дыма, как на образце */
    /* стол и башня обслуживания */
    ctx.fillStyle = tint('#4a4458', night * 0.6);
    ctx.fillRect(x - 19, gy - 52, 2, 52); ctx.fillRect(x - 15, gy - 52, 1, 52);
    for (var yy = gy - 50; yy < gy; yy += 5) { ctx.fillRect(x - 17, yy, 2, 1); ctx.fillRect(x - 17, yy + 2, 1, 1); }
    ctx.fillRect(x - 19, gy - 53, 6, 1);
    if (S.st === 'ready' || S.st === 'count') { ctx.fillRect(x - 15, gy - 40, 8, 1); ctx.fillRect(x - 15, gy - 22, 8, 1); }   /* фермы держат ракету */
    ctx.fillStyle = (S.st === 'count' ? Math.floor(time * 6) : Math.floor(time * 2)) % 2 ? '#ff4f4f' : tint('#7a2a30', night * 0.4);
    ctx.fillRect(x - 19, gy - 55, 2, 2);
    ctx.fillStyle = tint('#6a6478', night * 0.6); ctx.fillRect(x - 14, top, 28, PAD);
    ctx.fillStyle = tint('#8a8498', night * 0.6); ctx.fillRect(x - 14, top, 28, 1);
    ctx.fillStyle = tint('#2a2438', night * 0.6); ctx.fillRect(x - 5, top, 10, 3);

    /* первая ступень на парашюте */
    var b = S.bst;
    if (b) {
      var bx = x + b.dx, by = top - b.h;
      ctx.save();
      if (b.chute > 0 && !b.land) {
        var cw = Math.round(6 + 10 * b.chute), cy = by - 22 - Math.round(12 * b.chute);
        ctx.fillStyle = tint('#d8d2e0', night * 0.4);
        A.line(ctx, bx - 4, by - 21, bx - cw, cy + 3); A.line(ctx, bx + 4, by - 21, bx + cw, cy + 3);
        for (var c = -cw; c <= cw; c++) {
          var hh = Math.round(Math.sqrt(Math.max(0, 1 - (c * c) / (cw * cw))) * (4 + 4 * b.chute));
          ctx.fillStyle = (Math.floor((c + cw) / 4) % 2) ? tint('#ff5a4a', night * 0.4) : tint('#ffffff', night * 0.4);
          ctx.fillRect(Math.round(bx + c), cy + 3 - hh, 1, hh + 1);
        }
      }
      ctx.translate(Math.round(bx), Math.round(by - 11)); ctx.rotate(b.rot);
      ctx.drawImage(lowerSpr(S.v, nb), -8, -11);
      ctx.restore();
      var Wp = b.wasp;
      if (Wp) {
        var wx = Math.round(x + Wp.dx), wy = Math.round(top - Wp.h) - 16 + Math.round(Math.sin(time * 9) * 1);
        if (Wp.got) { ctx.fillStyle = '#1b1530'; ctx.fillRect(wx - 3, wy + 15, 1, 3); ctx.fillRect(wx + 2, wy + 15, 1, 3); }   /* лапки держат ступень */
        ctx.save(); ctx.translate(wx, wy); if (Wp.face > 0) ctx.scale(-1, 1);
        A.drawWasp(ctx, -14, 0, Math.floor(time * 24) % 2);
        ctx.restore();
      }
    }

    /* ракета */
    var shake = S.st === 'count' && S.t > 1.6 ? (Math.floor(time * 30) % 2) : 0;
    if (S.st === 'ready' || S.st === 'count') {
      /* на отсчёте огня нет — только дым; факел вспыхивает, когда ракета уже пошла вверх */
      ctx.save(); ctx.translate(x + shake, top); stack(ctx, S.v, nb); ctx.restore();
    } else if (S.st === 'fly') {
      var ux = x + (S.t < 1.2 ? shake : 0);
      if (!S.sep) {
        var lb = top - (S.alt - 20);
        var rise = S.alt - 20, gf = A.clamp((rise - 1.5) / 80, 0, 1);   /* огонь растёт вместе с набором высоты */
        if (rise > 1.5) fl = [ux, Math.round(lb) - 1, 4 + 38 * Math.pow(gf, 0.8), 5 + 4 * gf];
        ctx.save(); ctx.translate(ux, Math.round(lb)); stack(ctx, S.v, nb); ctx.restore();
      } else {
        var ub = Math.round(top - S.alt);
        if (ub > -60) {
          fl = [ux, ub - 1, 26, 7];
          ctx.drawImage(upperSpr(S.v, nb), ux - 7, ub - 24);
        }
      }
    } else if (S.st === 'truck') {
      var t = S.t, t2 = T_IN + T_OUT_ANTS, ang = Math.PI / 2;
      if (t > t2) ang = Math.PI / 2 * (1 - ease((t - t2) / T_ERECT));
      var pivot = ang > 0.001 ? S.truckX - 10 : 0;
      /* машина */
      var tx = Math.round(x + S.truckX);
      if (tx < x + 400) {
        ctx.drawImage(truckSpr(nb), tx, gy - 21);
        var rollPh = Math.floor(S.truckX / 3) % 2;
        [8, 22, 50, 74].forEach(function (wx) {
          ctx.fillStyle = tint('#1a1624', night * 0.3); disc(ctx, tx + wx, gy - 4, 3);
          ctx.fillStyle = tint('#8a8498', night * 0.4); ctx.fillRect(tx + wx - 1 + rollPh, gy - 5, 1, 1); ctx.fillRect(tx + wx - rollPh, gy - 4, 1, 1);
        });
        ctx.fillStyle = Math.floor(time * 4) % 2 ? '#ff9a2e' : tint('#a85a1a', night * 0.3);   /* мигалка на крыше */
        ctx.fillRect(tx + 71, gy - 23, 4, 2);
        if (night > 0.3) { ctx.globalAlpha = 0.18 * night; ctx.fillStyle = '#fff3c0'; for (var l = 0; l < 22; l++) ctx.fillRect(tx + 86 + l, gy - 12 - (l >> 2), 1, 3 + (l >> 1)); ctx.globalAlpha = 1; }
      }
      /* ракета лежит на платформе и встаёт, поворачиваясь вокруг основания */
      ctx.save(); ctx.translate(Math.round(x + pivot), top); ctx.rotate(ang); stack(ctx, S.v, nb); ctx.restore();
      for (var i = 0; i < 3; i++) {
        var w = workerPos(i, t);
        if (w) worker(ctx, x + w.dx, gy, w.walk ? time * 3 + i : time * 2 + i * 0.5, w.flip, w.push, night);
      }
    }

    /* дым и искры поверх */
    for (var k = 0; k < S.puffs.length; k++) {
      var p = S.puffs[k], age = p.age / p.life, r = Math.round(p.r0 + p.grow * Math.sqrt(p.age) * 2.2);
      var pxx = Math.round(x + p.dx), pyy = Math.round(top - p.h);
      var hot = p.age < 0.06 && S.st === 'fly';   /* оранжевой вспышки у земли на отсчёте нет */
      ctx.globalAlpha = Math.min(1, (1 - age) * 1.3) * 0.62;
      ctx.fillStyle = hot ? '#ff9a4a' : tint('#8a8498', night * 0.55); disc(ctx, pxx, pyy, r);
      ctx.fillStyle = hot ? '#ffe0a0' : tint('#e4e0ec', night * 0.5); disc(ctx, pxx - (r >> 2), pyy - (r >> 2), Math.max(1, Math.round(r * 0.7)));
    }
    ctx.globalAlpha = 1;
    if (fl) flame(ctx, fl[0], fl[1], fl[2], fl[3], time);
    ctx.fillStyle = '#ffd23f';
    for (k = 0; k < S.sparks.length; k++) { var s = S.sparks[k]; ctx.fillRect(Math.round(x + s.dx), Math.round(top - s.h), 1, 1); }

    /* отсчёт */
    var label = '';
    if (S.st === 'count') label = String(3 - Math.min(2, Math.floor(S.t)));
    else if (S.st === 'fly' && S.t < 1.2) label = P.t('rk.go');
    if (label) {
      ctx.font = '8px "Press Start 2P", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      var ly = top - 60;
      /* не даём надписи вылезти за правый край экрана */
      var lw = ctx.canvas.width / (ctx.getTransform().a || 1), half = Math.ceil(ctx.measureText(label).width / 2) + 2;
      var lx = Math.min(x, Math.floor(lw - half));
      ctx.fillStyle = '#1b1530'; ctx.fillText(label, lx + 1, ly + 1);
      ctx.fillStyle = '#ffd23f'; ctx.fillText(label, lx, ly);
    }
  }

  P.rocket = {
    update: update, draw: draw, launch: launch,
    ready: function () { return S.st === 'ready'; },
    /* отладка: Pihra.rocket.state() */
    state: function () { return { st: S.st, t: +S.t.toFixed(2), alt: Math.round(S.alt), puffs: S.puffs.length, bst: !!S.bst }; }
  };
})();
