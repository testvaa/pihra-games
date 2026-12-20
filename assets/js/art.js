/* Pihra Games — пиксельная графика: палитра дня и ночи, пейзаж, муравей, костёр, предметы игры.
   Всё рисуется по целым логическим пикселям. Пиксель мелкий, поэтому объём передаём
   ступенчатыми тенями с упорядоченным сглаживанием (матрица Байера), как в 16-битных играх. */
(function () {
  'use strict';
  var P = window.Pihra = window.Pihra || {};

  /* ---------- цвет ---------- */
  function hex(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function css(c, a) {
    var s = (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0);
    return a === undefined ? 'rgb(' + s + ')' : 'rgba(' + s + ',' + a + ')';
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  /* Ключевые кадры времени суток: 0 — утро, 1 — ночь */
  var KEYS = [
    { t: 0.00, skyTop: '#6daae5', skyBot: '#a6d9f5', far2: '#b9d4ee', far: '#9bbcdf', mid: '#79b98a', near: '#4a915e', grass: '#99b93d', grassHi: '#c4da4c', grassDk: '#4b713a', dirt: '#8b4d2b', dirtDk: '#613521', cloud: '#ffffff', wood: '#9a6a43', mtn: '#6daae5', mtnDk: '#4a83c8', snow: '#fcfefe', snowDk: '#cff5fc', fHi: '#8fb043', fLeaf: '#6a8c3e', fMid: '#4b713a', fDk: '#2e5a4a', fDeep: '#174147', mHi: '#c4da4c', mdw: '#b7d042', mMid: '#99b93d', mDk: '#7c9b3c' },
    { t: 0.42, skyTop: '#5ea2e2', skyBot: '#91ccf2', far2: '#a7c6e8', far: '#83a7d3', mid: '#5ea56f', near: '#357b49', grass: '#91b33a', grassHi: '#bcd546', grassDk: '#466d38', dirt: '#844829', dirtDk: '#5c3220', cloud: '#ffffff', wood: '#8f603b', mtn: '#6aa4df', mtnDk: '#467fc4', snow: '#fcfefe', snowDk: '#c8eefb', fHi: '#86a83f', fLeaf: '#5c7f3d', fMid: '#47703a', fDk: '#2a5548', fDeep: '#153d45', mHi: '#bcd546', mdw: '#acc93f', mMid: '#91b33a', mDk: '#76963a' },
    { t: 0.68, skyTop: '#4a3a8e', skyBot: '#ffa06a', far2: '#b9789c', far: '#8961a0', mid: '#5d697b', near: '#3a4c51', grass: '#6b8b4b', grassHi: '#a9b96b', grassDk: '#4b6638', dirt: '#633d31', dirtDk: '#4a2c25', cloud: '#ffc6a6', wood: '#6e4632', mtn: '#a07aa8', mtnDk: '#6e5290', snow: '#ffe0c8', snowDk: '#dca8b4', fHi: '#8f8a48', fLeaf: '#6a6c48', fMid: '#4f5646', fDk: '#3a4250', fDeep: '#2a2f45', mHi: '#cdb95c', mdw: '#b2a24e', mMid: '#938c48', mDk: '#737640' },
    { t: 0.84, skyTop: '#1d194b', skyBot: '#8a4b7b', far2: '#53407e', far: '#3c3070', mid: '#2d3a5b', near: '#1e2d3c', grass: '#3e5b3f', grassHi: '#5c7954', grassDk: '#2b4231', dirt: '#3b2731', dirtDk: '#2b1c25', cloud: '#6b5a8c', wood: '#4a3038', mtn: '#4c4180', mtnDk: '#352d66', snow: '#a093c4', snowDk: '#7466a4', fHi: '#425e4e', fLeaf: '#354d44', fMid: '#2a3f3d', fDk: '#203039', fDeep: '#17222f', mHi: '#617d52', mdw: '#516d48', mMid: '#435a3f', mDk: '#364c38' },
    { t: 1.00, skyTop: '#090a1e', skyBot: '#26224f', far2: '#221f4c', far: '#1d1b45', mid: '#162439', near: '#0e1926', grass: '#21402e', grassHi: '#356049', grassDk: '#15291f', dirt: '#20161e', dirtDk: '#160f15', cloud: '#2b2952', wood: '#3a2630', mtn: '#26245c', mtnDk: '#1b1a48', snow: '#5c5c90', snowDk: '#3e3e74', fHi: '#25423b', fLeaf: '#1d3533', fMid: '#172a2c', fDk: '#112127', fDeep: '#0b161d', mHi: '#325540', mdw: '#2a4838', mMid: '#223d30', mDk: '#1b3229' }
  ];
  KEYS.forEach(function (k) { Object.keys(k).forEach(function (n) { if (n !== 't') k[n] = hex(k[n]); }); });
  var NIGHT = hex('#0b0a20'), WHITE = [255, 255, 255];

  function palette(t) {
    t = clamp(t, 0, 1);
    var i = 0;
    while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
    var a = KEYS[i], b = KEYS[i + 1], f = (t - a.t) / (b.t - a.t), out = { t: t };
    Object.keys(a).forEach(function (n) { if (n !== 't') out[n] = mix(a[n], b[n], f); });
    out.night = smooth(0.66, 0.95, t);
    return out;
  }
  /* затемнить цвет предмета к ночи */
  function tint(h, night) { return css(mix(hex(h), NIGHT, night * 0.62)); }

  /* ---------- шум и сглаживание ---------- */
  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function noise(x) {
    var i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return hash(i) + (hash(i + 1) - hash(i)) * u;
  }
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function bayer(x, y) { return (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16; }

  /* ---------- примитивы ---------- */
  function disc(ctx, cx, cy, r) {
    for (var dy = -r; dy <= r; dy++) {
      var w = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.8));
      ctx.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
    }
  }
  function line(ctx, x0, y0, x1, y1, w) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); w = w || 1;
    var dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1, e = dx + dy;
    for (;;) {
      ctx.fillRect(x0, y0, w, w);
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  /* плоский эллипс */
  function ell(ctx, cx, cy, rx, ry) {
    for (var y = Math.floor(cy - ry); y < Math.ceil(cy + ry); y++) {
      var dy = (y + 0.5 - cy) / ry;
      if (dy <= -1 || dy >= 1) continue;
      var w = rx * Math.sqrt(1 - dy * dy), x0 = Math.round(cx - w), x1 = Math.round(cx + w);
      if (x1 > x0) ctx.fillRect(x0, y, x1 - x0, 1);
    }
  }
  /* объёмный эллипс: тон по освещению, переходы — матрицей Байера.
     tones — цвета от тени к блику (null — не рисовать), cut — пороги, L — направление света */
  var LIGHT = norm([-0.45, -0.7, 0.55]);
  function norm(v) { var l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; }
  function shade(ctx, cx, cy, rx, ry, tones, cut, L, flatBottom, dz) {
    L = L || LIGHT; if (dz === undefined) dz = 0.14;
    var y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
    if (flatBottom !== undefined) y1 = Math.min(y1, flatBottom);
    for (var y = y0; y < y1; y++) {
      var ny = (y + 0.5 - cy) / ry, run = -1, runX = 0;
      if (ny <= -1 || ny >= 1) continue;
      var w = Math.sqrt(1 - ny * ny) * rx, xa = Math.round(cx - w), xb = Math.round(cx + w);
      for (var x = xa; x <= xb; x++) {
        var ti = -1;
        if (x < xb) {
          var nx = (x + 0.5 - cx) / rx, r2 = nx * nx + ny * ny;
          var nz = Math.sqrt(Math.max(0, 1 - r2));
          var v = nx * L[0] + ny * L[1] + nz * L[2] + (bayer(x, y) - 0.5) * dz;
          ti = 0; while (ti < cut.length && v > cut[ti]) ti++;
        }
        if (ti !== run) {
          if (run >= 0 && tones[run]) { ctx.fillStyle = tones[run]; ctx.fillRect(runX, y, x - runX, 1); }
          run = ti; runX = x;
        }
      }
    }
  }
  function sprite(ctx, rows, colors, x, y) {
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      for (var c = 0; c < row.length; c++) {
        var ch = row[c];
        if (ch === '.') continue;
        ctx.fillStyle = colors[ch];
        ctx.fillRect(x + c, y + r, 1, 1);
      }
    }
  }
  /* кэш спрайтов: рисуем один раз во внеэкранный холст */
  var CACHE = {};
  function cached(key, w, h, fn) {
    var c = CACHE[key];
    if (!c) {
      c = document.createElement('canvas'); c.width = w; c.height = h;
      var g = c.getContext('2d'); g.imageSmoothingEnabled = false;
      fn(g);
      CACHE[key] = c;
    }
    return c;
  }

  /* цифры 5×7 для табличек */
  var DIGITS = {
    '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
    '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
    '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110']
  };
  function digits(ctx, s, x, y) {
    for (var i = 0; i < s.length; i++) {
      var g = DIGITS[s[i]];
      for (var r = 0; r < 7; r++) for (var c = 0; c < 5; c++) if (g[r][c] === '1') ctx.fillRect(x + i * 6 + c, y + r, 1, 1);
    }
  }

  /* ---------- небо: плавный градиент с ретро-сглаживанием ---------- */
  var STARS = [];
  for (var s = 0; s < 220; s++) STARS.push([hash(s * 3.1), hash(s * 7.7), hash(s * 1.9), hash(s * 5.3)]);
  var skyCache = { key: '', c: null };

  function drawSky(ctx, W, H, horizon, pal) {
    var key = W + 'x' + H + ':' + horizon + ':' + Math.round(pal.t * 160);
    if (skyCache.key !== key) {
      var c = skyCache.c || document.createElement('canvas');
      c.width = W; c.height = H;
      var g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
      var sunset = smooth(0.5, 0.68, pal.t) * (1 - smooth(0.8, 0.95, pal.t));
      var warm = [255, 150, 90];
      for (var y = 0; y < H; y++) {
        var f = Math.pow(clamp(y / horizon, 0, 1), 1.35), q = f * 4, qi = Math.floor(q), qf = q - qi;
        var col = mix(pal.skyTop, pal.skyBot, Math.min(qi, 4) / 4), col2 = mix(pal.skyTop, pal.skyBot, Math.min(qi + 1, 4) / 4);
        /* ровные полосы, на стыке — шахматный переход в 3 строки (как на референсе) */
        var edge = qf > 0.78 ? (qf - 0.78) / 0.22 : -1;
        for (var x = 0; x < W; x++) {
          var cc = edge >= 0 && bayer(x, y) < edge ? col2 : col, i = (y * W + x) * 4;
          if (sunset > 0) cc = mix(cc, warm, sunset * Math.pow(f, 4) * 0.45);
          d[i] = clamp(Math.round(cc[0]), 0, 255);
          d[i + 1] = clamp(Math.round(cc[1]), 0, 255);
          d[i + 2] = clamp(Math.round(cc[2]), 0, 255);
          d[i + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
      skyCache.key = key; skyCache.c = c;
    }
    ctx.drawImage(skyCache.c, 0, 0);
  }

  var STAR_COL = [[255, 246, 224], [210, 226, 255], [255, 228, 190]];
  function drawStars(ctx, W, horizon, pal, time) {
    var n = pal.night;
    if (n <= 0.02) return;
    for (var i = 0; i < STARS.length; i++) {
      var st = STARS[i], y = Math.floor(st[1] * st[1] * horizon * 0.9);
      var tw = 0.6 + 0.4 * Math.sin(time * (1.5 + st[3] * 2) + i);
      var a = clamp(n * (0.25 + st[2] * 0.75) * tw, 0, 1);
      var x = Math.floor(st[0] * W), c = STAR_COL[i % 3];
      ctx.fillStyle = css(c, a);
      ctx.fillRect(x, y, 1, 1);
      if (st[2] > 0.9) {
        ctx.fillStyle = css(c, a * 0.45);
        ctx.fillRect(x - 1, y, 1, 1); ctx.fillRect(x + 1, y, 1, 1); ctx.fillRect(x, y - 1, 1, 1); ctx.fillRect(x, y + 1, 1, 1);
        if (st[2] > 0.97) { ctx.fillStyle = css(c, a * 0.2); ctx.fillRect(x - 2, y, 1, 1); ctx.fillRect(x + 2, y, 1, 1); ctx.fillRect(x, y - 2, 1, 1); ctx.fillRect(x, y + 2, 1, 1); }
      }
    }
    drawShootingStars(ctx, W, horizon, n, time);
  }

  /* падающие звёзды: раз в несколько секунд по небу пролетает светлая черта с угасающим хвостом.
     Всё считается из времени и хэша слота, без состояния, поэтому кадры не накапливают ничего. */
  var SHOOT_SLOT = 5.5, SHOOT_DUR = 0.85;
  var reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function drawShootingStars(ctx, W, horizon, n, time) {
    if (n < 0.4 || reduceMotion.matches) return;
    var slot = Math.floor(time / SHOOT_SLOT);
    for (var s = slot - 1; s <= slot; s++) {
      if (hash(s * 3.17 + 11.3) > 0.72) continue;                 /* не в каждый слот */
      var t0 = s * SHOOT_SLOT + hash(s * 5.91 + 2.7) * (SHOOT_SLOT - SHOOT_DUR);
      var p = (time - t0) / SHOOT_DUR;
      if (p < 0 || p > 1) continue;
      var dirx = hash(s * 7.43 + 5.1) < 0.5 ? -1 : 1;
      var sx = (0.15 + hash(s * 9.13 + 1.9) * 0.7) * W, sy = (0.05 + hash(s * 4.37 + 8.2) * 0.4) * horizon;
      var run = W * (0.2 + hash(s * 2.71 + 6.6) * 0.12), drop = run * 0.5;
      var e = 1 - (1 - p) * (1 - p);                              /* быстрый старт, затухающий бег */
      var hx = sx + dirx * run * e, hy = sy + drop * e;
      var env = Math.min(1, Math.sin(Math.PI * Math.min(1, p * 1.1)) * 1.6) * Math.min(1, n * 1.3);
      var tail = 26, ux = dirx * run, uy = drop, ul = Math.sqrt(ux * ux + uy * uy);
      for (var k = 0; k < tail; k++) {
        var f = 1 - k / tail, px = Math.floor(hx - ux / ul * k), py = Math.floor(hy - uy / ul * k);
        ctx.fillStyle = css(k < 4 ? [255, 255, 250] : [190, 215, 255], env * (0.15 + 0.85 * f * f));
        ctx.fillRect(px, py, 1, 1);
        if (k < 14) { ctx.fillStyle = css([170, 200, 255], env * 0.3 * f); ctx.fillRect(px, py - 1, 1, 1); }   /* хвост в два пикселя у головы */
      }
      var hxi = Math.floor(hx), hyi = Math.floor(hy);
      ctx.fillStyle = css([255, 255, 255], env); ctx.fillRect(hxi, hyi, 2, 2);
      ctx.fillStyle = css([255, 255, 240], env * 0.4);
      ctx.fillRect(hxi - 1, hyi, 1, 2); ctx.fillRect(hxi + 2, hyi, 1, 2); ctx.fillRect(hxi, hyi - 1, 2, 1); ctx.fillRect(hxi, hyi + 2, 2, 1);
    }
  }

  function drawSunMoon(ctx, W, horizon, pal) {
    var t = pal.t, sx = Math.round(W * 0.74);
    var sp = clamp((t - 0.05) / 0.75, 0, 1), sy = Math.round(horizon * 0.16 + sp * horizon * 0.98);
    if (sy < horizon + 20) {
      var sc = mix(hex('#fff3a6'), hex('#ff7a3d'), smooth(0.45, 0.75, t));
      ctx.fillStyle = css(sc, 0.08); disc(ctx, sx, sy, 34);
      ctx.fillStyle = css(sc, 0.12); disc(ctx, sx, sy, 25);
      ctx.fillStyle = css(sc, 0.25); disc(ctx, sx, sy, 19);
      ctx.fillStyle = css(mix(sc, [255, 120, 40], 0.25)); disc(ctx, sx, sy, 14);
      ctx.fillStyle = css(sc); disc(ctx, sx - 1, sy - 1, 12);
      ctx.fillStyle = css(mix(sc, WHITE, 0.55)); disc(ctx, sx - 4, sy - 4, 5);
    }
    var mp = smooth(0.74, 1, t);
    if (mp > 0) {
      var mx = Math.round(W * 0.2), my = Math.round(horizon + 20 - mp * horizon * 0.74);
      ctx.fillStyle = css([255, 244, 214], 0.05 * mp); disc(ctx, mx, my, 40);
      ctx.fillStyle = css([255, 244, 214], 0.08 * mp); disc(ctx, mx, my, 26);
      var mc = cached('moon', 30, 30, function (g) {
        shade(g, 15, 15, 13.5, 13.5, ['#b8ab8e', '#d8ccae', '#ece2c6', '#f8f0dc'], [-0.1, 0.35, 0.7]);
        var cr = [[10, 10, 3], [19, 17, 4], [12, 21, 2], [20, 8, 2], [7, 16, 2]];
        cr.forEach(function (q) {
          g.fillStyle = '#c4b796'; ell(g, q[0], q[1], q[2], q[2]);
          g.fillStyle = '#ab9e7e'; ell(g, q[0] + 0.5, q[1] + 0.6, q[2] * 0.7, q[2] * 0.7);
        });
      });
      ctx.drawImage(mc, mx - 15, my - 15);
    }
  }

  /* облака и горы — точные пиксели из референса Retro Diffusion (assets/js/refsky.js),
     перекрашиваются под время суток; кэш по оттенку */
  function refColor(kind, h, pal) {
    var c = hex(h);
    if (kind === 'm') {
      if (h === '#fcfefe') return css(pal.snow);
      if (h === '#cff5fc') return css(pal.snowDk);
      var r = pal.mtn;
      return css([clamp(c[0] * r[0] / 109, 0, 255), clamp(c[1] * r[1] / 170, 0, 255), clamp(c[2] * r[2] / 229, 0, 255)]);
    }
    if (h === '#fcfefe') return css(mix(pal.cloud, WHITE, 0.55));
    if (h === '#cff5fc') return css(mix(pal.cloud, pal.skyBot, 0.5));
    return css(mix(pal.cloud, pal.skyBot, 0.7));
  }
  var REFCH = '0123456789abcdefghijklmnopqrstuvwxyz';
  function refSprite(key, def, kind, pal, flip) {
    return cached('ref' + key + ':' + Math.round(pal.t * 30) + ':' + (flip ? 1 : 0), def.w, def.h, function (g) {
      var cols = def.pal.map(function (h) { return refColor(kind, h, pal); });
      for (var y = 0; y < def.h; y++) {
        var row = def.rows[y], x = 0;
        while (x < def.w) {
          var ch = row.charAt(x);
          if (ch === '.') { x++; continue; }
          var x0 = x; while (x < def.w && row.charAt(x) === ch) x++;
          g.fillStyle = cols[REFCH.indexOf(ch)];
          g.fillRect(flip ? def.w - x : x0, y, x - x0, 1);
        }
      }
    });
  }
  function cloudSprite(i, pal) {
    var R = P.refSky; if (!R) return cached('cl-none', 1, 1, function () {});
    var n = R.clouds.length;
    return refSprite('c' + (i % n), R.clouds[i % n], 'c', pal, (i + Math.floor(i / n)) % 2 === 1);
  }
  function drawClouds(ctx, W, horizon, pal, cam, time) {
    var a = 1 - pal.night * 0.65;
    var span = W + 260;
    ctx.globalAlpha = a;
    for (var i = 0; i < 7; i++) {
      var par = 0.04 + hash(i * 7.7) * 0.06;
      var x = Math.round(((hash(i * 9.3) * span * 3 - cam * par - time * (1 + i % 3)) % span + span) % span) - 130;
      var y = Math.round(10 + hash(i * 4.1) * horizon * 0.42);
      ctx.drawImage(cloudSprite(i, pal), x, y);
    }
    ctx.globalAlpha = 1;
  }

  /* горы: полоса из референса, зеркальные копии стыкуются без шва; под ней — продолжение нижней строки */
  function drawMountains(ctx, W, H, cam, gy, pal) {
    var R = P.refSky; if (!R) return;
    var m = R.mtn, off = Math.floor(cam * 0.05), bottom = gy - 58, top = bottom - m.h;
    for (var ti = Math.floor(off / m.w); ti * m.w - off < W; ti++) {
      var x = ti * m.w - off, spr = refSprite('m', m, 'm', pal, ti & 1);
      ctx.drawImage(spr, x, top);
      ctx.drawImage(spr, 0, m.h - 1, m.w, 1, x, bottom, m.w, H - bottom);
    }
  }

  /* лес стеной: круглые кроны с кучками листвы, свет сверху справа, низ уходит в бирюзовую тень */
  function crownSprite(r, v, pal, far) {
    var bucket = Math.round(pal.t * 24), s = 2 * r + 3;
    return cached('crown' + r + ':' + v + ':' + bucket + ':' + far, s, s, function (g) {
      var haze = far ? 0.22 : 0;
      var T = [pal.fDeep, pal.fDk, pal.fMid, pal.fLeaf, pal.fHi].map(function (c) { return css(mix(c, pal.mtnDk, haze)); });
      var c0 = r + 1.5;
      for (var y = 0; y < s; y++) for (var x = 0; x < s; x++) {
        var dx = (x + 0.5 - c0) / r, dy = (y + 0.5 - c0) / r, a = Math.atan2(dy, dx);
        var rr = 0.84 + 0.1 * Math.sin(a * 7 + v * 2.1) + 0.06 * hash(Math.floor((a + 4) * 5) + v * 9);
        var d2 = dx * dx + dy * dy;
        if (d2 > rr * rr) continue;
        var nz = Math.sqrt(Math.max(0, 1 - d2 / (rr * rr)));
        var cx = Math.floor((x + (Math.floor(y / 3) % 2) * 1.5) / 3), cy = Math.floor(y / 3);
        var L = dx * 0.5 - dy * 0.62 + nz * 0.55 + (hash(cx * 7.13 + cy * 13.7 + v * 3.3) - 0.5) * 0.42 + (hash(x * 3.1 + y * 7.7 + v) - 0.5) * 0.1;
        if (dy > 0.3) L -= (dy - 0.3) * 0.9;
        var k = L > 0.8 ? 4 : L > 0.48 ? 3 : L > 0.14 ? 2 : L > -0.22 ? 1 : 0;
        g.fillStyle = T[k]; g.fillRect(x, y, 1, 1);
      }
    });
  }
  function drawForest(ctx, W, H, cam, par, base, seed, r0, r1, pal, far) {
    var off = cam * par, cell = Math.round((r0 + r1) * 0.62);
    ctx.fillStyle = css(mix(pal.fDeep, pal.mtnDk, far ? 0.22 : 0)); ctx.fillRect(0, base, W, H - base);
    for (var row = 0; row < 2; row++) {
      var sh = row ? 0 : cell * 0.5, lift = row ? 0 : 6;
      var g0 = Math.floor((off - sh - r1 * 2) / cell), g1 = Math.ceil((off - sh + W + r1 * 2) / cell);
      for (var gi = g0; gi <= g1; gi++) {
        var hs = gi * 1.37 + seed + row * 50, r = Math.round(r0 + hash(hs * 3.7) * (r1 - r0));
        var x = Math.round(gi * cell + sh + (hash(hs * 1.3) - 0.5) * cell * 0.5 - off);
        var y = Math.round(base - r * 0.25 - lift - hash(hs * 5.9) * 6);
        ctx.drawImage(crownSprite(r, Math.floor(hash(hs * 9.1) * 4), pal, far), x - r - 1, y - r - 1);
      }
    }
  }

  /* луг перед лесом: мягкий холм, светлая кромка, штрихи травы, к низу темнее */
  function drawMeadow(ctx, W, H, cam, gy, pal) {
    var off = cam * 0.45, hi = css(pal.mHi), md = css(pal.mdw), mm = css(pal.mMid), dk = css(pal.mDk);
    for (var x = 0; x < W; x++) {
      var wx = Math.floor(x + off), top = Math.round(gy - 20 - 8 * noise(wx / 70 + 2.3) - 3 * noise(wx / 19 + 8.1));
      var d1 = top + 3, d2 = top + Math.round((gy - top) * 0.45), d3 = top + Math.round((gy - top) * 0.78);
      ctx.fillStyle = hi; ctx.fillRect(x, top, 1, d1 - top);
      ctx.fillStyle = md; ctx.fillRect(x, d1, 1, d2 - d1);
      ctx.fillStyle = mm; ctx.fillRect(x, d2, 1, d3 - d2);
      ctx.fillStyle = dk; ctx.fillRect(x, d3, 1, H - d3);
      /* шахматные переходы между полосами */
      ctx.fillStyle = hi; if (bayer(wx, d1) > 0.5) ctx.fillRect(x, d1, 1, 1);
      ctx.fillStyle = md; if (bayer(wx, d2) > 0.5) ctx.fillRect(x, d2, 1, 1);
      ctx.fillStyle = mm; if (bayer(wx, d3) > 0.5) ctx.fillRect(x, d3, 1, 1);
      /* травинки над кромкой и штрихи в траве */
      var h1 = hash(wx * 1.913 + 4);
      if (h1 > 0.62) { ctx.fillStyle = hi; ctx.fillRect(x, top - 1 - (h1 > 0.9 ? 1 : 0), 1, 1 + (h1 > 0.9 ? 1 : 0)); }
      var h2 = hash(wx * 0.731 + 9);
      if (h2 > 0.55) { ctx.fillStyle = h2 > 0.8 ? mm : dk; var sy = d1 + 1 + Math.floor(hash(wx * 2.9) * Math.max(1, gy - d1 - 4)); ctx.fillRect(x, sy, 1, 2); }
      if (h2 < 0.08) { ctx.fillStyle = hi; ctx.fillRect(x, d1 + 2 + Math.floor(hash(wx * 4.3) * Math.max(1, d2 - d1)), 1, 1); }
    }
  }

  var lastNight = 0;

  /* земля: трава с травинками и цветами, под ней слоистая почва с камушками */
  function drawGround(ctx, W, H, gy, cam, pal) {
    var off = Math.floor(cam), night = pal.night;
    ctx.fillStyle = css(pal.dirt); ctx.fillRect(0, gy + 5, W, H - gy - 5);
    ctx.fillStyle = css(pal.grass); ctx.fillRect(0, gy, W, 6);
    var hi = css(pal.grassHi), gr = css(pal.grass), gd = css(pal.grassDk), dk = css(pal.dirtDk);
    var mid = css(mix(pal.dirt, pal.dirtDk, 0.5)), lightDirt = css(mix(pal.dirt, WHITE, 0.08));
    var flowers = [tint('#ff7aa2', night), tint('#ffd84a', night), tint('#ffffff', night), tint('#8fb8ff', night)];
    var stone = tint('#81705f', night), stoneHi = tint('#a89884', night), stoneDk = tint('#594f4d', night);
    /* слои почвы */
    for (var b = 0; b < 4; b++) {
      var by = gy + 14 + b * 12;
      if (by > H) break;
      for (var x = 0; x < W; x++) {
        var wx = x + off, yy = by + Math.round(noise(wx / 23 + b * 9) * 4);
        ctx.fillStyle = b % 2 ? dk : mid;
        if (bayer(wx, yy) > 0.35) ctx.fillRect(x, yy, 1, 1);
      }
    }
    for (x = 0; x < W; x++) {
      wx = x + off;
      var h1 = hash(wx * 0.913), h2 = hash(wx * 1.731), h3 = hash(wx * 2.371);
      /* неровный нижний край дёрна */
      var lip = 5 + Math.round(noise(wx / 5) * 3);
      ctx.fillStyle = gd; ctx.fillRect(x, gy + lip - 1, 1, 2);
      if (h3 > 0.8) { ctx.fillStyle = gd; ctx.fillRect(x, gy + lip + 1, 1, 1 + Math.round(h1 * 2)); }
      /* кромка и травинки */
      ctx.fillStyle = h1 > 0.3 ? hi : gr; ctx.fillRect(x, gy, 1, 1);
      if (bayer(wx, gy + 2) > 0.6) { ctx.fillStyle = gd; ctx.fillRect(x, gy + 3, 1, 1); }
      if (h1 > 0.55) {
        var bh = 1 + Math.round(h2 * h2 * 6);
        ctx.fillStyle = h2 > 0.6 ? gr : gd; ctx.fillRect(x, gy - bh, 1, bh);
        ctx.fillStyle = hi; ctx.fillRect(x, gy - bh, 1, 1);
      }
      /* цветы */
      if (h1 > 0.985) {
        var st = 4 + Math.round(h3 * 4), fc = flowers[Math.floor(h2 * 4)];
        ctx.fillStyle = gd; ctx.fillRect(x, gy - st, 1, st);
        ctx.fillStyle = gr; ctx.fillRect(x + 1, gy - 2, 1, 1);
        ctx.fillStyle = fc; ctx.fillRect(x - 1, gy - st - 1, 3, 1); ctx.fillRect(x, gy - st - 2, 1, 3);
        ctx.fillStyle = tint('#ffcc33', night); ctx.fillRect(x, gy - st - 1, 1, 1);
      }
      /* камушки и корешки в почве */
      if (h2 > 0.93) {
        var sy = gy + 9 + Math.floor(hash(wx * 2.37) * (H - gy - 14)), sw = 2 + Math.round(h3 * 3);
        ctx.fillStyle = stoneDk; ctx.fillRect(x, sy + 1, sw, 1);
        ctx.fillStyle = stone; ctx.fillRect(x, sy, sw, 1);
        ctx.fillStyle = stoneHi; ctx.fillRect(x, sy, 1, 1);
      } else if (h2 < 0.04) {
        ctx.fillStyle = lightDirt; ctx.fillRect(x, gy + 8 + Math.floor(h3 * (H - gy - 10)), 1, 1);
      }
    }
  }

  /* фон целиком (по референсу Retro Diffusion): небо полосами, светила, облака, горы, лес, луг, земля */
  function drawWorld(ctx, o) {
    var W = o.W, H = o.H, gy = o.gy, pal = o.pal, cam = o.cam, time = o.time || 0;
    var horizon = gy - 16;
    lastNight = pal.night;
    drawSky(ctx, W, H, horizon, pal);
    drawStars(ctx, W, horizon, pal, time);
    drawSunMoon(ctx, W, horizon, pal);
    drawClouds(ctx, W, horizon, pal, cam, time);
    drawMountains(ctx, W, H, cam, gy, pal);
    drawForest(ctx, W, H, cam, 0.14, gy - 50, 7.7, 8, 13, pal, true);
    drawForest(ctx, W, H, cam, 0.26, gy - 36, 2.9, 10, 17, pal, false);
    drawMeadow(ctx, W, H, cam, gy, pal);
    drawGround(ctx, W, H, gy, cam, pal);
  }

  /* ---------- муравей (по референсу: чёрный глянец, коричневые швы и суставы, крупные жвалы) ---------- */
  /* Размер 68×38 игровых пикселей, смотрит вправо, лапки стоят на нижней строке (y + 37).
     Весь муравей нарисован с вдвое мельчим пикселем (спрайты 2×, лапки по сетке 0,5),
     со сдвигом оттенка (тени холодные сливовые, блики тёплые), цветным контуром и без дизеринга. */
  var ANT_W = 68, ANT_H = 38;
  var BODY = ['#0e0812', '#1c1020', '#2e1a2a', '#472836', '#7a4a52', '#e8bca8'];
  var BODY_CUT = [-0.15, 0.25, 0.55, 0.8, 0.968];
  var BODY_NIGHT = ['#0a0710', '#120c18', '#1a1222', '#24182c', '#34243c', '#4a3650'];
  var ANT_LINE = '#06030a';
  /* контур вокруг силуэта: каждый прозрачный пиксель рядом с непрозрачным */
  function selout(g, w, h, col) {
    var d = g.getImageData(0, 0, w, h).data, pts = [];
    function on(x, y) { return x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0; }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      if (on(x, y)) continue;
      if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) pts.push(x, y);
    }
    g.fillStyle = col;
    for (var i = 0; i < pts.length; i += 2) g.fillRect(pts[i], pts[i + 1], 1, 1);
  }
  var RIM = [null, null, null, '#5a2418', '#c8572e', '#ffb070'];
  var RIM_L = norm([0.9, 0.05, 0.12]), RIM_CUT = [0.6, 0.68, 0.76, 0.85, 0.93];
  var MOON = [null, null, null, '#26304c', '#4c5c88', '#a8b8e8'];
  var MOON_L = norm([-0.55, -0.8, 0.2]), MOON_CUT = [0.3, 0.5, 0.62, 0.74, 0.86];

  function antBody(g, rim) {
    /* всё в двойном разрешении: 136×76 */
    var tones = rim ? BODY_NIGHT : BODY;
    function part(cx, cy, rx, ry) {
      shade(g, cx, cy, rx, ry, tones, BODY_CUT, null, undefined, 0);
      if (rim === 'rim') shade(g, cx, cy, rx, ry, RIM, RIM_CUT, RIM_L, undefined, 0);
      if (rim === 'moon') shade(g, cx, cy, rx, ry, MOON, MOON_CUT, MOON_L, undefined, 0);
    }
    /* брюшко */
    part(29, 39, 27, 21);
    /* пластины брюшка: тёмный шов и светлая кромка передней пластины */
    [[17, 0.8], [29, 1], [41, 1.1]].forEach(function (sg) {
      for (var y = 18; y < 60; y++) {
        var ny = (y + 0.5 - 39) / 21;
        if (Math.abs(ny) >= 0.95) continue;
        var x = Math.round(sg[0] + ny * ny * 7 * sg[1]);
        var nx = (x + 0.5 - 29) / 27;
        if (nx * nx + ny * ny > 0.86) continue;
        g.fillStyle = ny < -0.3 ? '#2a1218' : '#160a10';
        g.fillRect(x, y, 1, 1);
        if (ny < -0.15) {
          g.fillStyle = rim ? (ny < -0.55 ? '#3e2c3e' : '#2c1e2e') : (ny < -0.55 ? '#c08a7c' : '#7e4c50');
          g.fillRect(x + 1, y, 1, 1);
        }
      }
    });
    /* стебелёк с чешуйкой */
    g.fillStyle = tones[1]; g.fillRect(54, 37, 10, 5);
    part(59, 34, 4, 7.5);
    /* грудь: заднегрудь с шипиком, среднегрудь, переднегрудь */
    part(67, 37, 6, 5.5);
    g.fillStyle = tones[3]; g.fillRect(64, 30, 1, 2); g.fillRect(63, 29, 1, 1);
    part(75, 36, 9, 7.5);
    part(85, 31, 8, 7);
    g.fillStyle = tones[1]; g.fillRect(89, 26, 9, 6);
    /* швы груди */
    g.fillStyle = '#12080e'; line(g, 70, 33, 70, 41); line(g, 79, 28, 80, 40);
    g.fillStyle = rim ? '#2c1e2e' : '#6a4048'; line(g, 71, 33, 71, 36); line(g, 80, 28, 81, 32);
    selout(g, ANT_W * 2, ANT_H * 2, ANT_LINE);
    /* редкие волоски — после контура, чтобы остались тонкими */
    g.fillStyle = rim ? '#3a2a38' : '#8a6a72';
    [8, 19, 33, 45, 60].forEach(function (hx, i) {
      var cx = hx < 56 ? 29 : 59, rx = hx < 56 ? 27 : 4, ry = hx < 56 ? 21 : 7.5, cy = hx < 56 ? 39 : 34;
      var nx = (hx + 0.5 - cx) / rx, ty = Math.round(cy - ry * Math.sqrt(Math.max(0, 1 - nx * nx)));
      g.fillRect(hx, ty - 3, 1, 2); if (i % 2) g.fillRect(hx - 1, ty - 4, 1, 1);
    });
    g.fillRect(0, 43, 1, 1); g.fillRect(1, 47, 1, 1);
  }
  /* Голова в двойном разрешении 46×48 (= 23×24 игровых пикселя): глаз, жвалы и усики чётче.
     Координаты: X = 2·(x − 45), Y = 2·y относительно спрайта тела. */
  function antHead(g, rim, open) {
    var tones = rim ? BODY_NIGHT : BODY;
    /* дальний усик и дальняя жвала — за головой */
    g.fillStyle = '#2e2530';
    line(g, 10, 14, 10, 4, 2); line(g, 10, 4, 24, 2, 2); line(g, 24, 2, 33, 8, 2);
    g.fillStyle = '#3a2a22'; g.fillRect(32, 7, 3, 3);
    curve(g, open ? [[29, 33], [32, 37], [31, 41]] : [[29, 32], [34, 34], [35, 37]], 1.6, 1, '#1e1008', '#6a3e20', null);
    /* шея */
    g.fillStyle = tones[1]; g.fillRect(0, 25, 9, 7);
    /* голова: объёмная капсула с глянцем */
    shade(g, 20, 21, 15, 14, tones, BODY_CUT, null, undefined, 0);
    if (rim === 'rim') shade(g, 20, 21, 15, 14, RIM, RIM_CUT, RIM_L, undefined, 0);
    if (rim === 'moon') shade(g, 20, 21, 15, 14, MOON, MOON_CUT, MOON_L, undefined, 0);
    /* добрая мордочка: большой круглый глаз с крупными бликами, румянец, улыбка */
    g.fillStyle = '#05040a'; ell(g, 24, 15, 8.5, 9);
    g.fillStyle = '#9a8ca6'; ell(g, 24, 15, 7.5, 8);
    g.fillStyle = '#1c1624'; ell(g, 24, 15, 6.5, 7);
    g.fillStyle = '#3a3048'; ell(g, 25, 18.5, 4.5, 3);
    g.fillStyle = '#1c1624'; ell(g, 24, 16.5, 5, 3.5);
    g.fillStyle = '#ffffff'; ell(g, 21.5, 11.5, 2.5, 2.5); g.fillRect(26, 19, 2, 2);
    g.fillStyle = '#7a3a50'; ell(g, 30.5, 24, 3, 1.6);
    g.fillStyle = '#b05a74'; g.fillRect(29, 24, 2, 1);
    if (open) {
      /* рот открыт — жуёт */
      g.fillStyle = '#2a0a14'; ell(g, 32.5, 31, 3.5, 3);
      g.fillStyle = '#d05a7a'; g.fillRect(31, 32, 3, 1);
    } else {
      g.fillStyle = '#d07890';
      [[27, 28], [28, 29], [29, 29], [30, 29], [31, 29], [32, 28]].forEach(function (t) { g.fillRect(t[0], t[1], 1, 1); });
    }
    /* ближняя жвала: маленькая, округлая */
    curve(g, open ? [[31, 31], [35, 33], [37, 38], [35, 41]] : [[31, 30], [36, 30], [39, 33], [37, 36]], 2.2, 1.2, '#2a140a', '#a8683a', '#e8a868');
    /* ближний усик: стержень, коленный сустав, членистый жгутик и булава */
    g.fillStyle = tones[1]; line(g, 16, 12, 18, 2, 3);
    g.fillStyle = '#5e3a22'; g.fillRect(17, 0, 4, 3);
    g.fillStyle = tones[1]; line(g, 20, 1, 30, 0, 2); line(g, 30, 0, 39, 5, 2); line(g, 39, 5, 43, 11, 2);
    g.fillStyle = '#6a5c6c'; [[23, 0], [27, 0], [32, 1], [36, 3], [40, 7]].forEach(function (t) { g.fillRect(t[0], t[1], 1, 1); });
    g.fillStyle = '#4e301c'; ell(g, 43.5, 13.5, 2.5, 3.2);
    g.fillStyle = '#9a6a44'; g.fillRect(43, 11, 1, 2);
    g.fillStyle = tones[4]; g.fillRect(18, 3, 1, 4);
    if (rim === 'rim') { g.fillStyle = '#ffb070'; g.fillRect(42, 9, 1, 2); g.fillRect(31, 0, 2, 1); }
  }
  /* толстая кривая по точкам: контур, заливка, блик по верхнему краю; толщина от r0 к r1 */
  function curve(g, pts, r0, r1, dark, fill, hi) {
    var seg = [];
    for (var i = 0; i < pts.length - 1; i++) for (var k = 0; k < 8; k++) {
      var f = k / 8; seg.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]);
    }
    seg.push(pts[pts.length - 1]);
    [[dark, 1], [fill, 0]].forEach(function (pass) {
      g.fillStyle = pass[0];
      seg.forEach(function (p, j) { var r = r0 + (r1 - r0) * j / (seg.length - 1) + pass[1]; ell(g, p[0], p[1], r, r); });
    });
    if (hi) { g.fillStyle = hi; seg.forEach(function (p, j) { if (j < seg.length * 0.6) g.fillRect(Math.round(p[0]), Math.round(p[1] - (r0 + (r1 - r0) * j / (seg.length - 1)) * 0.5), 1, 1); }); }
  }
  function antHeadSprite(v, open) { return cached('anthead2' + (v || '') + (open ? 'o' : ''), 50, 52, function (g) { g.save(); g.translate(2, 2); antHead(g, v, open); g.restore(); selout(g, 50, 52, ANT_LINE); }); }
  function antBodySprite(v) { return cached('ant2' + (v || ''), ANT_W * 2, ANT_H * 2, function (g) { antBody(g, v); }); }

  /* нога: крепление, колено, лапка; последний элемент — сдвиг фазы (тройной шаг муравья) */
  var LEGS = [
    [33, 21, 24, 26, 16, 37, 0],
    [37, 21, 36, 28, 32, 37, Math.PI],
    [41, 20, 50, 25, 56, 37, 0]
  ];
  /* линия по сетке полупикселей: координаты в двойном разрешении, кисть w×w */
  function lineH(ctx, x0, y0, x1, y1, w) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); w = w || 1;
    var o = Math.floor(w / 2), dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1, e = dx + dy;
    for (;;) {
      ctx.fillRect((x0 - o) / 2, (y0 - o) / 2, w / 2, w / 2);
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  /* нога в мелком пикселе: контур, бедро с бликом, голень, коричневая лапка с коготком, сустав */
  function leg(ctx, ax, ay, kx, ky, fx, fy, far) {
    var Ax = ax * 2 + 1, Ay = ay * 2 + 1, Kx = kx * 2 + 1, Ky = ky * 2 + 1, Fx = fx * 2 + 1, Fy = fy * 2 + 1;
    var Tx = Fx + (Kx - Fx) * 0.32, Ty = Fy + (Ky - Fy) * 0.32, dir = Fx >= Kx ? 1 : -1;
    ctx.fillStyle = ANT_LINE;
    lineH(ctx, Ax, Ay, Kx, Ky, 5); lineH(ctx, Kx, Ky, Fx, Fy, 4);
    ctx.fillRect((Fx + dir * 2 - 1) / 2, (Fy - 2) / 2, 1, 1);
    ctx.fillStyle = far ? '#2a1c2c' : '#1e1222';
    lineH(ctx, Ax, Ay, Kx, Ky, 3); lineH(ctx, Kx, Ky, Tx, Ty, 2);
    if (!far) { ctx.fillStyle = '#7a5260'; lineH(ctx, Ax, Ay - 1, (Ax + Kx) / 2, (Ay + Ky) / 2 - 1, 1); }
    ctx.fillStyle = far ? '#4a2c1c' : '#8a5428';
    lineH(ctx, Tx, Ty, Fx, Fy, 2);
    ctx.fillRect((Fx + dir * 2 - 1) / 2, (Fy - 1) / 2, 0.5, 0.5);
    ctx.fillStyle = far ? '#3e2418' : '#6a3e22'; ctx.fillRect((Kx - 1) / 2, (Ky - 1) / 2, 1, 1);
    if (!far) { ctx.fillStyle = '#b07a4a'; ctx.fillRect((Kx - 1) / 2, (Ky - 1) / 2, 0.5, 0.5); }
  }


  /* x,y — левый верх; phase — фаза шага; o: {flip, sit, air, vy, squash, rim — отблеск костра, moon — лунный свет,
     гибкость: bend — изгиб брюшка (+ вверх), head — наклон головы (+ вниз), tilt — наклон всего тела у лапок,
     stretch — растяжение (+ вытянут вверх, − сплющен), rot — поворот вокруг центра (кувырок)} */
  function drawAnt(ctx, x, y, phase, o) {
    o = o || {};
    x = Math.round(x); y = Math.round(y);
    ctx.save();
    if (o.flip) { ctx.translate(x * 2 + ANT_W, 0); ctx.scale(-1, 1); }
    var rot = o.rot || 0, tilt = o.tilt || 0, st = o.stretch || 0;
    if (rot) { var rcx = x + 34, rcy = y + 20; ctx.translate(rcx, rcy); ctx.rotate(rot); ctx.translate(-rcx, -rcy); }
    if (Math.abs(tilt) > 0.004 || Math.abs(st) > 0.004) {
      var px = x + 37, py = y + ANT_H;
      ctx.translate(px, py); ctx.rotate(tilt); ctx.scale(1 - st * 0.55, 1 + st); ctx.translate(-px, -py);
    }
    var walk = !o.sit && !o.air, sq = o.squash || 0;
    var by = o.sit ? 6 : walk ? Math.round(Math.max(0, Math.sin(phase * 2)) * 1.4) + Math.round(sq * 3) : 0;

    function legs(far) {
      for (var i = 0; i < 3; i++) {
        var L = LEGS[i], ph = phase + L[6] + (far ? Math.PI : 0);
        var sw = walk ? Math.sin(ph) * 5 : 0;
        var lift = walk ? Math.max(0, Math.cos(ph)) * 2.5 : 0;
        var dx = far ? 2 : 0;
        var ax = x + L[0] + dx, ay = y + L[1] + by;
        var kx = x + L[2] + dx + sw * 0.45, ky = y + L[3] - lift + by + sq * 2;
        var fx = x + L[4] + dx + sw + (L[4] < L[0] ? -1 : 1) * sq * 3, fy = y + L[5] - lift;
        if (o.air) {
          var up = (o.vy || 0) < 0, back = up ? -4 : 3;
          ky = y + L[3] - 1; fx = x + Math.round((L[4] + L[2]) / 2) + dx + back + (i - 1) * 2; fy = y + (up ? 34 : 32) - (far ? 1 : 0);
        }
        if (o.sit) { ky = y + 26; fy = y + 32; fx = x + L[4] + dx + (L[4] < L[0] ? -2 : 2); }
        if (o.curl > 0.4) {
          /* свернулся: лапки поджаты к груди и чуть подрагивают */
          var tw = Math.round(Math.sin(phase * 0.7 + i * 2 + (far ? 1 : 0)) * 1);
          kx = ax + (i - 1) * 3 + 2; ky = ay + 5; fx = ax + 6 + i * 2 + dx; fy = ay + 3 + tw;
        }
        leg(ctx, ax, ay, kx, ky, fx, fy, far);
      }
    }
    legs(true);
    /* тело из трёх частей: брюшко и голова поворачиваются на своих «шарнирах» (стебелёк и шея) */
    var spr = antBodySprite(o.rim ? 'rim' : o.moon ? 'moon' : ''), byy = y + by;
    function seg(sx, sw, pvx, pvy, ang) {
      if (Math.abs(ang) < 0.012) { ctx.drawImage(spr, sx * 2, 0, sw * 2, ANT_H * 2, x + sx, byy, sw, ANT_H); return; }
      ctx.save(); ctx.translate(x + pvx, byy + pvy); ctx.rotate(ang);
      ctx.drawImage(spr, sx * 2, 0, sw * 2, ANT_H * 2, sx - pvx, -pvy, sw, ANT_H);
      ctx.restore();
    }
    seg(0, 30, 29, 19, o.bend || 0);
    seg(27, 20, 0, 0, 0);
    /* голова — спрайт двойного разрешения, рисуется в половинном масштабе */
    var hs = antHeadSprite(o.rim ? 'rim' : o.moon ? 'moon' : '', o.chew), ha = o.head || 0;
    ctx.save(); ctx.translate(x + 47, byy + 14); if (Math.abs(ha) >= 0.012) ctx.rotate(ha);
    ctx.drawImage(hs, 0, 0, 50, 52, -3, -15, 25, 26);
    ctx.restore();
    legs(false);
    ctx.restore();
  }

  /* Муравей сидит на бревне как человек: брюшко — «попа» на бревне, грудь и голова вертикально,
     задние лапки согнуты в коленях и стоят на земле, передние держат планшет.
     px — точка стебелька (между брюшком и грудью), gy — земля; бревно высотой 11 под ним. */
  function drawAntSit(ctx, px, gy, time, o) {
    o = o || {};
    var v = o.rim ? 'rim' : o.moon ? 'moon' : '', spr = antBodySprite(v);
    var Px = Math.round(px), Py = gy - 21 + (Math.sin(time * 1.6) > 0.96 ? 1 : 0);   /* изредка «вздыхает» */
    var A = -1.25, ca = Math.cos(A), sa = Math.sin(A);
    function R(dx, dy) { return [Math.round(Px + dx * ca - dy * sa), Math.round(Py + dx * sa + dy * ca)]; }
    var feet = [[10, 0], [17, 0]];
    /* дальние ноги: колени вперёд, лапки на земле */
    function hind(far) {
      var d = far ? 2 : 0;
      [[4, 2, 13, -8, 18], [8, 2, 19, -6, 25]].forEach(function (L) {
        var a = R(L[0], L[1]);
        leg(ctx, a[0] + d, a[1], Px + L[2] + d, Py + L[3] - 1, Px + L[4] + d, gy - 1, far);
      });
    }
    hind(true);
    /* брюшко лежит на бревне, кончик чуть вниз */
    ctx.save(); ctx.translate(Px, Py); ctx.rotate(-0.3);
    ctx.drawImage(spr, 0, 0, 60, ANT_H * 2, -29, -19, 30, ANT_H);
    ctx.restore();
    /* грудь вертикально, голова сверху смотрит вперёд на планшет */
    var hb = Math.sin(time * 2.2) * 0.04;
    ctx.save(); ctx.translate(Px, Py); ctx.rotate(A);
    ctx.drawImage(spr, 60, 0, 34, ANT_H * 2, 1, -19, 17, ANT_H);
    ctx.translate(18, -5); ctx.rotate(1.1 + hb);
    ctx.drawImage(antHeadSprite(v, o.chew), 0, 0, 50, 52, -3, -15, 25, 26);
    ctx.restore();
    hind(false);
    /* планшет в передних лапках */
    var tx = Px + 22, ty = Py - 20;
    if (o.tablet !== false) drawTablet(ctx, tx, ty, time);
    var sh = R(12, 1), el = [Px + 12, Py - 4];
    leg(ctx, sh[0], sh[1], el[0], el[1], tx, ty + 10, true);
    leg(ctx, sh[0] + 2, sh[1], el[0] + 2, el[1] + 2, tx + 1, ty + 12, false);
  }

  /* ---------- предметы на дороге ---------- */
  function drawSign(ctx, x, gy, label, night) {
    var post = tint('#5e3b24', night), postHi = tint('#86583a', night);
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x - 6, gy, 16, 2);
    ctx.fillStyle = post; ctx.fillRect(x, gy - 30, 4, 30);
    ctx.fillStyle = postHi; ctx.fillRect(x, gy - 30, 1, 30);
    /* доска из двух планок */
    ctx.fillStyle = tint('#3e2616', night); ctx.fillRect(x - 15, gy - 46, 34, 20);
    ctx.fillStyle = tint('#c98f55', night); ctx.fillRect(x - 14, gy - 45, 32, 8); ctx.fillRect(x - 14, gy - 36, 32, 9);
    ctx.fillStyle = tint('#e8b878', night); ctx.fillRect(x - 14, gy - 45, 32, 1); ctx.fillRect(x - 14, gy - 36, 32, 1);
    ctx.fillStyle = tint('#a8703f', night); ctx.fillRect(x - 14, gy - 38, 32, 1); ctx.fillRect(x - 14, gy - 28, 32, 1);
    ctx.fillRect(x - 9, gy - 42, 6, 1); ctx.fillRect(x + 8, gy - 32, 7, 1);
    ctx.fillStyle = tint('#5e3b24', night); ctx.fillRect(x - 12, gy - 43, 1, 1); ctx.fillRect(x + 15, gy - 43, 1, 1); ctx.fillRect(x - 12, gy - 30, 1, 1); ctx.fillRect(x + 15, gy - 30, 1, 1);
    ctx.fillStyle = tint('#2a1a12', night); digits(ctx, label, x - 3, gy - 40);
  }

  function drawFlag(ctx, x, gy, time, night) {
    ctx.fillStyle = tint('#5e3b24', night); ctx.fillRect(x, gy - 40, 2, 40);
    ctx.fillStyle = tint('#ffd23f', night); ctx.fillRect(x - 1, gy - 42, 4, 3);
    for (var c = 0; c < 20; c++) {
      var wv = Math.round(Math.sin(time * 4 - c * 0.45) * 1.5 * (c / 20));
      ctx.fillStyle = tint(c % 10 < 5 ? '#ff5d73' : '#ff7d8f', night);
      ctx.fillRect(x + 2 + c, gy - 39 + wv, 1, 12);
      ctx.fillStyle = tint('#c23a52', night); ctx.fillRect(x + 2 + c, gy - 28 + wv, 1, 1);
    }
    ctx.fillStyle = tint('#ffd23f', night); ctx.fillRect(x + 8, gy - 36 + Math.round(Math.sin(time * 4 - 3) * 0.6), 4, 4);
  }

  function drawTent(ctx, x, gy, night, glow) {
    var nb = Math.round(night * 10);
    var spr = cached('tent' + nb, 92, 50, function (g) {
      var cx = 46, base = 48;
      g.fillStyle = tint('#3a1a1a', night); g.fillRect(2, base, 88, 2);
      for (var r = 0; r < 42; r++) {
        var w = Math.round(r * 0.95) + 1, y = base - 42 + r;
        g.fillStyle = tint('#d4643a', night); g.fillRect(cx - w, y, w, 1);
        g.fillStyle = tint('#a8452a', night); g.fillRect(cx, y, w, 1);
        if (r % 9 === 8) { g.fillStyle = tint('#e8865a', night); g.fillRect(cx - w, y, w, 1); g.fillStyle = tint('#8a3a24', night); g.fillRect(cx, y, w, 1); }
        g.fillStyle = tint('#f0a070', night); g.fillRect(cx - w, y, 1, 1);
        if (r > 14) { var dw = Math.round((r - 14) * 0.48); g.fillStyle = tint('#2a1214', night); g.fillRect(cx - dw, y, dw * 2, 1); }
      }
      /* откинутый полог */
      for (r = 16; r < 42; r++) { var fw = Math.round((r - 14) * 0.22); g.fillStyle = tint('#e8865a', night); g.fillRect(cx - Math.round((r - 14) * 0.48) - fw, base - 42 + r, fw, 1); }
      g.fillStyle = tint('#5e3b24', night); g.fillRect(cx, 0, 2, 8);
      g.fillStyle = tint('#d8c8a8', night); line(g, cx - 2, 8, 2, base - 1); line(g, cx + 2, 8, 89, base - 1);
      g.fillStyle = tint('#5e3b24', night); g.fillRect(1, base - 2, 2, 3); g.fillRect(88, base - 2, 2, 3);
    });
    ctx.drawImage(spr, x - 46, gy - 48);
    if (glow > 0) { /* тёплый свет внутри палатки */
      ctx.fillStyle = 'rgba(255,170,80,' + (0.35 * glow).toFixed(2) + ')';
      for (var r = 18; r < 42; r++) { var dw = Math.round((r - 14) * 0.48) - 1; if (dw > 0) ctx.fillRect(x - dw, gy - 48 + r + 6, dw * 2, 1); }
    }
  }

  /* берёзовое бревно-сиденье: белая кора с чёрными чечевичками и «глазками», отслоившаяся
     береста, срез с годичными кольцами, росток и опята у земли. Корпус 44x12, как прежде */
  function drawLog(ctx, x, gy, night) {
    var nb = Math.round(night * 10);
    ctx.drawImage(cached('birch2_' + nb, 66, 20, function (g) {
      function T(c) { return tint(c, night * 0.5); }
      var X = 3, Y = 8, L = 57;                     /* корпус длиннее прежнего: левый конец выглядывает из-под муравья */
      /* кора: цилиндр — блик сверху, тень снизу */
      var rows = ['#3a3442', '#ffffff', '#f4efe4', '#ece5d6', '#e6dece', '#ded5c3', '#d4cab6', '#c8bda8', '#b9ad98', '#a3967f', '#857a68', '#3a3442'];
      for (var r = 0; r < 12; r++) { g.fillStyle = T(rows[r]); g.fillRect(X + 1, Y + r, L - 1, 1); }
      /* левый торец — скруглённая кора */
      g.fillStyle = T('#3a3442'); g.fillRect(X, Y + 1, 1, 10); g.fillRect(X - 1, Y + 3, 1, 6);
      g.fillStyle = T('#d4cab6'); g.fillRect(X, Y + 3, 1, 6);
      /* чёрные чечевички — короткие горизонтальные штрихи */
      g.fillStyle = T('#2a2430');
      [[5, 3, 3], [11, 6, 4], [16, 2, 2], [19, 8, 3], [25, 4, 4], [30, 7, 2], [33, 2, 3], [8, 9, 2], [36, 5, 3], [22, 10, 3], [14, 4, 2], [28, 9, 3],
       [40, 3, 3], [44, 8, 4], [48, 4, 2], [51, 9, 3], [53, 2, 2], [46, 6, 2]]
        .forEach(function (d) { g.fillRect(X + d[0], Y + d[1], d[2], 1); });
      /* «глазки» берёзы — тёмные пятна от сучков */
      g.fillStyle = T('#2a2430');
      g.fillRect(X + 8, Y + 4, 4, 2); g.fillRect(X + 9, Y + 3, 2, 1); g.fillRect(X + 7, Y + 5, 1, 1); g.fillRect(X + 12, Y + 5, 1, 1);
      g.fillRect(X + 27, Y + 5, 3, 2); g.fillRect(X + 26, Y + 6, 1, 1); g.fillRect(X + 30, Y + 6, 1, 1);
      g.fillRect(X + 42, Y + 3, 4, 2); g.fillRect(X + 43, Y + 2, 2, 1); g.fillRect(X + 41, Y + 4, 1, 1); g.fillRect(X + 46, Y + 4, 1, 1);
      g.fillStyle = T('#5a5060'); g.fillRect(X + 43, Y + 4, 2, 1); g.fillRect(X + 9, Y + 5, 2, 1); g.fillRect(X + 28, Y + 6, 1, 1);
      /* отслоившаяся береста — завиток с рыжей изнанкой */
      g.fillStyle = T('#e08a50'); g.fillRect(X + 18, Y + 1, 5, 2);
      g.fillStyle = T('#ffffff'); g.fillRect(X + 18, Y, 5, 1); g.fillRect(X + 23, Y + 1, 1, 1);
      g.fillStyle = T('#b8603a'); g.fillRect(X + 18, Y + 2, 5, 1);
      /* мох у основания */
      g.fillStyle = T('#5aa04a'); g.fillRect(X + 3, Y + 10, 7, 1); g.fillRect(X + 4, Y + 9, 3, 1); g.fillRect(X + 31, Y + 10, 5, 1);
      g.fillStyle = T('#8ccf5a'); g.fillRect(X + 5, Y + 9, 1, 1); g.fillRect(X + 32, Y + 10, 2, 1);
      /* правый срез: кора-ободок, светлая древесина, годичные кольца, трещина */
      var cx = X + L + 1, cy = Y + 6;
      g.fillStyle = T('#3a3442'); ell(g, cx, cy, 4.2, 6.4);
      g.fillStyle = T('#f4efe4'); ell(g, cx, cy, 3.6, 5.8);
      g.fillStyle = T('#f2d49a'); ell(g, cx, cy, 2.9, 4.9);
      g.fillStyle = T('#d8a868'); ell(g, cx, cy, 2.2, 3.7);
      g.fillStyle = T('#f2d49a'); ell(g, cx, cy, 1.5, 2.5);
      g.fillStyle = T('#c08850'); ell(g, cx, cy, 0.8, 1.2);
      g.fillStyle = T('#8a5a34'); g.fillRect(cx + 1, cy - 4, 1, 3);
      /* росток с двумя листиками на конце бревна */
      g.fillStyle = T('#4a8a3a'); g.fillRect(X + 53, Y - 5, 1, 5);
      g.fillStyle = T('#7cc850'); g.fillRect(X + 51, Y - 5, 2, 2); g.fillRect(X + 54, Y - 7, 2, 2);
      g.fillStyle = T('#b4ea80'); g.fillRect(X + 51, Y - 5, 1, 1); g.fillRect(X + 55, Y - 7, 1, 1);
      /* опята у земли слева */
      [[2, 15, 3], [6, 16, 2]].forEach(function (m) {
        var mx = m[0], my = m[1], w = m[2];
        g.fillStyle = T('#f0e0c0'); g.fillRect(mx, my, 1, 20 - my);
        g.fillStyle = T('#c8641e'); g.fillRect(mx - w + 1, my - 1, 2 * w - 1, 2); g.fillRect(mx - w + 2, my - 2, 2 * w - 3, 1);
        g.fillStyle = T('#f0a050'); g.fillRect(mx - w + 2, my - 2, 2, 1);
      });
    }), x - 19, gy - 20);
  }

  /* Темнота вокруг костра: ночью мир за пределами света костра тонет во мраке, как на картинке SpriteCook.
     amt — сила темноты (0 днём, 1 глубокой ночью) */
  function drawCampDark(ctx, x, gy, W, H, amt) {
    if (amt <= 0.02) return;
    var cy = gy - 16, g = ctx.createRadialGradient(x, cy, 30, x, cy, 250);
    g.addColorStop(0, 'rgba(6,4,14,0)');
    g.addColorStop(0.35, 'rgba(6,4,14,' + (0.3 * amt).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(6,4,14,' + (0.72 * amt).toFixed(3) + ')');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  /* Камень очага в мелком пикселе. w, h — размер в мелких пикселях; side: -1 камень слева от огня, 1 справа, 0 по центру;
     back — задний ряд (огонь перед ним, светит в лицо), иначе передний (огонь за ним: светятся только верх и бок к огню).
     Форма — неровный валун с плоским низом, поверхность разбита на грани (как сколы), свет — луна сверху слева
     и огонь; сверху крапинки гранита, трещина, иногда мох */
  function hearthStone(w, h, side, back, seed, night) {
    return cached('hst' + w + 'x' + h + ':' + side + (back ? 'b' : 'f') + seed + (night ? 'n' : 'd'), w + 2, h + 2, function (g) {
      var COLD = night ? ['#141118', '#201c26', '#2e2a36', '#423d4c', '#5a5466'] : ['#3a3542', '#55505e', '#736e7e', '#948fa0', '#b9b4c4'];
      var WARM = ['#3c2220', '#6a3426', '#a4522c', '#e08442', '#ffc070', '#ffe6b0'];
      var LM = norm([-0.45, -0.85, 0.35]), fd = side < 0 ? 1 : side > 0 ? -1 : 0;
      var LF = back ? norm([fd * 0.45, -0.2, 0.85]) : norm([fd * 0.75, -0.75, -0.25]);
      var cx = w / 2, cy = h * 0.62, rx = w / 2, ry = h * 0.62;
      /* грани: несколько точек на поверхности, у каждой своя плоскость с лёгким наклоном */
      var F = [];
      for (var i = 0; i < 6; i++) {
        var fx = (hash(seed * 13 + i) * 1.6 - 0.8), fy = (hash(seed * 29 + i * 3) * 1.3 - 0.9);
        var nz = Math.sqrt(Math.max(0.05, 1 - fx * fx - fy * fy));
        F.push({ x: cx + fx * rx, y: cy + fy * ry, n: norm([fx + (hash(seed + i * 7) - 0.5) * 0.5, fy + (hash(seed + i * 11) - 0.5) * 0.4, nz]) });
      }
      g.translate(1, 1);
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry, ang = Math.atan2(v, u);
        var rr = 1 + (noise(ang * 1.6 + seed * 5) - 0.5) * 0.28;
        if (u * u + v * v > rr * rr) continue;
        var best = 0, bd = 1e9;
        for (var j = 0; j < F.length; j++) { var dx = x - F[j].x, dy = (y - F[j].y) * 1.3, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = j; } }
        /* сглаживаем грань с общей округлостью, чтобы валун не стал кристаллом */
        var ez = Math.sqrt(Math.max(0, 1 - u * u - v * v)), fn = F[best].n;
        var n = norm([fn[0] * 0.6 + u * 0.4, fn[1] * 0.6 + v * 0.4, fn[2] * 0.6 + ez * 0.4]);
        var m = n[0] * LM[0] + n[1] * LM[1] + n[2] * LM[2];
        var fl = night ? Math.max(0, n[0] * LF[0] + n[1] * LF[1] + n[2] * LF[2]) * (back ? 1 : 1.4) : 0;
        var sp = hash(x * 7.3 + y * 13.1 + seed * 3.7);
        var ci = m < -0.05 ? 0 : m < 0.25 ? 1 : m < 0.55 ? 2 : m < 0.8 ? 3 : 4;
        if (sp > 0.9 && ci < 4) ci++; else if (sp < 0.08 && ci > 0) ci--;
        var col = COLD[ci];
        if (fl > 0.3) {
          var wi = fl < 0.45 ? 0 : fl < 0.6 ? 1 : fl < 0.74 ? 2 : fl < 0.86 ? 3 : fl < 0.95 ? 4 : 5;
          if (!back && wi > 4) wi = 4;
          if (sp > 0.88 && wi < 5) wi++;
          col = WARM[wi];
        }
        /* низ уходит в землю — темнее */
        if (y >= h - 2) col = y === h - 1 ? COLD[0] : (fl > 0.45 ? WARM[0] : COLD[Math.max(0, ci - 1)]);
        g.fillStyle = col; g.fillRect(x, y, 1, 1);
      }
      /* трещина: короткая ломаная сверху вниз */
      var tx = Math.round(w * (0.3 + hash(seed * 3.1) * 0.4)), ty = Math.round(h * 0.25), d0 = g.getImageData(0, 0, w + 2, h + 2).data;
      for (var t = 0; t < Math.round(h * 0.45); t++) {
        var ax = tx + 1, ay = ty + t + 1;
        if (d0[(ay * (w + 2) + ax) * 4 + 3] === 0) break;
        g.fillStyle = night ? '#0c0a10' : '#2a2630'; g.fillRect(tx, ty + t, 1, 1);
        if (hash(seed * 17 + t) > 0.6) tx += hash(seed * 5 + t) > 0.5 ? 1 : -1;
      }
      /* мох на холодной макушке крайнего левого камня — подальше от огня */
      if (seed === 1) {
        for (var mx = 0; mx < w; mx++) {
          var top = -1;
          for (var my = 0; my < h; my++) if (d0[((my + 1) * (w + 2) + mx + 1) * 4 + 3]) { top = my; break; }
          if (top < 0 || hash(mx * 3.7 + seed) < 0.35 || mx > w * 0.45) continue;
          g.fillStyle = night ? '#24361e' : '#4f7a34'; g.fillRect(mx, top, 1, 1);
          if (hash(mx * 9.1 + seed) > 0.5) { g.fillStyle = night ? '#1a2816' : '#3a5c28'; g.fillRect(mx, top + 1, 1, 1); }
        }
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      selout(g, w + 2, h + 2, night ? '#08060a' : '#1e1a24');
    });
  }

  /* костёр со светом; time — секунды */
  function drawFire(ctx, x, gy, time, glow) {
    var f = Math.sin(time * 9) + Math.sin(time * 13.7) * 0.6;
    if (glow > 0) {
      /* мягкий тёплый ореол без колец: радиальный градиент, который чуть дышит вместе с пламенем */
      /* «дыхание» света, как у SpriteCook: раз в 3,6 с ореол чуть растёт и становится ярче */
      var br = (Math.sin(time * Math.PI * 2 / 3.6) + 1) / 2, ga = glow * (0.7 + 0.35 * br);
      var R = (100 + f * 4) * (1 + 0.05 * br), cy = gy - 14;
      var gr = ctx.createRadialGradient(x, cy, 2, x, cy, R);
      gr.addColorStop(0, 'rgba(255,190,100,' + (0.42 * ga).toFixed(3) + ')');
      gr.addColorStop(0.25, 'rgba(255,150,70,' + (0.22 * ga).toFixed(3) + ')');
      gr.addColorStop(0.6, 'rgba(255,120,50,' + (0.07 * ga).toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(255,110,40,0)');
      ctx.fillStyle = gr; ctx.fillRect(x - R, cy - R, R * 2, R * 2);
      /* пятно света на земле — тот же градиент, сплюснутый по высоте */
      ctx.save(); ctx.translate(x, gy); ctx.scale(1, 0.22);
      var gg = ctx.createRadialGradient(0, 0, 2, 0, 0, 80 + f * 3);
      gg.addColorStop(0, 'rgba(255,180,90,' + (0.5 * ga).toFixed(3) + ')');
      gg.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = gg; ctx.fillRect(-90, -90, 180, 180);
      ctx.restore();
    }
    /* камни очага — спрайты в мелком пикселе (как голова муравья), см. hearthStone */
    var night = glow > 0.4;
    function stone(cx, w, h, side, back, seed, yb) {
      var spr = hearthStone(w * 2, h * 2, side, back, seed, night);
      var x0 = Math.round(cx - w / 2) - 1, yB = (yb === undefined ? gy + 1 : yb);
      /* тень в землю под камнем */
      ctx.fillStyle = 'rgba(8,4,10,0.45)'; ctx.fillRect(x0 + 1, yB - 1, w + 1, 1); ctx.fillRect(x0 + 2, yB, w - 1, 1);
      ctx.drawImage(spr, 0, 0, spr.width, spr.height, x0, yB - h - 1, spr.width / 2, spr.height / 2);
    }
    /* задний ряд — за огнём, чуть выше по земле */
    stone(x - 15, 9, 6, -1, true, 11, gy - 2); stone(x - 5, 8, 6, -1, true, 12, gy - 3); stone(x + 5, 9, 6, 1, true, 13, gy - 3); stone(x + 15, 8, 5, 1, true, 14, gy - 2);
    /* круг тлеющих углей и золы на земле — плоский эллипс, горячий в центре, с тёмной золой по краю */
    var ek = Math.floor(time * 6);
    for (var ry = -3; ry <= 3; ry++) {
      var hw0 = 21 * Math.sqrt(1 - (ry / 3.6) * (ry / 3.6));
      for (var rx = -Math.ceil(hw0) - 1; rx <= Math.ceil(hw0) + 1; rx++) {
        var edge = hw0 + (hash(rx * 3.1 + ry * 17.3) - 0.5) * 3, ad = Math.abs(rx);
        if (ad > edge) continue;
        var r = Math.sqrt((rx / 21) * (rx / 21) + (ry / 3.6) * (ry / 3.6)), hh = hash(rx * 7.7 + ry * 31.1);
        var fl = hash(rx * 1.3 + ry * 5.9 + ek * 0.37);
        var c = r < 0.5 ? (fl > 0.45 ? '#ffe08a' : '#ffb04a') : r < 0.74 ? (fl > 0.75 ? '#ffd27a' : '#f59a42') : r < 0.9 ? (hh > 0.8 ? '#4a2a20' : '#d8662e') : (hh > 0.55 ? '#3a2220' : '#a0442a');
        if (glow < 0.4 && r > 0.4) c = hh > 0.5 ? '#4a4048' : '#6e6470';      /* днём — серая зола */
        ctx.fillStyle = c; ctx.fillRect(x + rx, gy + ry, 1, 1);
      }
    }
    /* разбросанные вокруг ветки и головёшки */
    [[-30, 1, 7, 2, 0], [-25, -2, 5, -1, 1], [24, 2, 8, -2, 1], [31, -1, 5, 1, 0], [-17, 4, 4, 1, 1], [15, 4, 5, -1, 0]].forEach(function (b) {
      var bx = x + b[0], by = gy + b[1];
      ctx.fillStyle = '#2a1810'; line(ctx, bx, by + 1, bx + b[2], by + b[3] + 1, 1);
      ctx.fillStyle = '#5a3a24'; line(ctx, bx, by, bx + b[2], by + b[3], 1);
      if (b[4] && glow > 0.4) { ctx.fillStyle = Math.sin(time * 5 + b[0]) > 0 ? '#ff8a3a' : '#c84a22'; ctx.fillRect(b[2] > 0 ? bx + b[2] - (b[0] < 0 ? 0 : b[2]) : bx, by, 1, 1); }
    });
    /* пламя — кадры по 10 в секунду, как в пиксельной анимации: главный язык-капля и два боковых.
       Каждый слой — та же форма, только уже и ниже: тёмно-красный, оранжевый, жёлтый, светлое ядро */
    var k = Math.floor(time * 10), base = gy - 4;
    function jit(n, a) { return (hash(k * 7 + n) - 0.5) * a; }
    var tongues = [
      { dx: 0, H: 30 + Math.round(jit(1, 6)), W: 9, sw: Math.round(Math.sin(k * 0.7) * 2 + jit(2, 2)) },
      { dx: -6, H: 17 + Math.round(jit(3, 6)), W: 5, sw: -2 + Math.round(jit(4, 2)) },
      { dx: 6, H: 19 + Math.round(jit(5, 6)), W: 5, sw: 2 + Math.round(jit(6, 2)) }
    ];
    var layers = [['#b82418', 1, 1], ['#f05a1e', 0.8, 0.84], ['#ffa62a', 0.6, 0.64], ['#ffd85a', 0.4, 0.44], ['#fff6c8', 0.2, 0.24]];
    layers.forEach(function (Lr) {
      ctx.fillStyle = Lr[0];
      tongues.forEach(function (tg) {
        var H = Math.round(tg.H * Lr[2]), W = tg.W * Lr[1];
        for (var yy = 0; yy < H; yy++) {
          var u = yy / H;
          /* капля: широкое скруглённое основание, острый кончик, верх клонится в сторону */
          var hw = W * (u < 0.3 ? 0.75 + 0.25 * Math.sin(u / 0.3 * Math.PI / 2) : Math.pow((1 - u) / 0.7, 1.1));
          var c = x + tg.dx + tg.sw * u * u;
          var xa = Math.round(c - hw), xb = Math.round(c + hw);
          if (xb > xa) ctx.fillRect(xa, base - yy, xb - xa, 1);
          else if (u < 0.97) ctx.fillRect(Math.round(c), base - yy, 1, 1);
        }
      });
    });
    /* оторвавшиеся язычки над кончиком */
    for (var t = 0; t < 2; t++) {
      var life = (time * 1.4 + t * 0.5) % 1, tx = x + Math.round(Math.sin(time * 4 + t * 2.4) * 3 + (t ? 2 : -2));
      if (life > 0.7) continue;
      ctx.fillStyle = life < 0.35 ? '#ffa62a' : '#f05a1e';
      ctx.fillRect(tx, base - 32 - Math.round(life * 14), 2, life < 0.35 ? 3 : 2);
    }
    /* поленья крест-накрест поверх основания пламени: обугленные, с тлеющими трещинами */
    [[x - 12, gy, x + 6, gy - 8], [x + 12, gy, x - 6, gy - 8]].forEach(function (lg, i) {
      ctx.fillStyle = '#1a100c'; line(ctx, lg[0], lg[1], lg[2], lg[3], 2);
      ctx.fillStyle = glow > 0.4 ? '#8a4a26' : '#5a3a24'; line(ctx, lg[0], lg[1] - 1, lg[2], lg[3] - 1, 1);
      if (glow > 0.4) for (var q = 1; q < 6; q++) {
        if (hash(q * 3.3 + i * 9.1 + Math.floor(time * 4 + q) * 0.71) < 0.45) continue;
        ctx.fillStyle = q % 2 ? '#ff9a3a' : '#ffd060';
        ctx.fillRect(Math.round(lg[0] + (lg[2] - lg[0]) * q / 6), Math.round(lg[1] + (lg[3] - lg[1]) * q / 6), 1, 1);
      }
    });
    /* передний ряд камней — перед огнём: светятся только верх и бок к костру */
    stone(x - 20, 12, 8, -1, false, 1); stone(x - 9, 10, 6, -1, false, 2); stone(x + 1, 9, 5, 0, false, 3); stone(x + 11, 11, 7, 1, false, 4); stone(x + 22, 12, 8, 1, false, 5);

    /* искры */
    for (var s = 0; s < 9; s++) {
      var lf = ((time * 0.55 + s * 0.117) % 1);
      ctx.fillStyle = 'rgba(255,' + (200 - Math.round(lf * 80)) + ',90,' + (1 - lf).toFixed(2) + ')';
      ctx.fillRect(x + Math.round(Math.sin(time * 2.2 + s * 2.3) * (3 + lf * 10) + (s - 4) * 1.2), base - 30 - Math.round(lf * 60), 1, 1);
    }
    /* дымок: толстая пиксельная струйка завитком — светлая сторона и тень, вверху тает */
    var sb = base - 31, NS = 16;
    for (var sm = NS - 1; sm >= 0; sm--) {
      var u = sm / NS, ph = time * 1.1;
      var sx = x + Math.round(Math.sin(u * 4.2 - ph) * (0.5 + u * 7) + u * 2);
      var sy = sb - Math.round(sm * 2.2);
      var sa = (1 - u) * (glow > 0.4 ? 0.95 : 0.6), wdt = u < 0.2 ? 2 : 3;
      ctx.fillStyle = 'rgba(120,112,128,' + sa.toFixed(2) + ')'; ctx.fillRect(sx - 1, sy + 1, wdt, 2);
      ctx.fillStyle = 'rgba(214,208,220,' + sa.toFixed(2) + ')'; ctx.fillRect(sx, sy, wdt, 2);
    }
  }

  function drawFireflies(ctx, W, gy, time, night) {
    if (night < 0.3) return;
    for (var i = 0; i < 16; i++) {
      var x = Math.round((hash(i * 3.3) * W + Math.sin(time * 0.6 + i) * 20 + W) % W);
      var y = Math.round(gy - 14 - hash(i * 6.1) * 80 + Math.sin(time * 1.3 + i * 2) * 8);
      var a = (0.5 + 0.5 * Math.sin(time * 3 + i * 1.7)) * night;
      ctx.fillStyle = 'rgba(255,246,150,' + (a * 0.18).toFixed(2) + ')'; ctx.fillRect(x - 2, y - 1, 5, 3); ctx.fillRect(x - 1, y - 2, 3, 5);
      ctx.fillStyle = 'rgba(255,246,150,' + (a * 0.45).toFixed(2) + ')'; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3);
      ctx.fillStyle = 'rgba(255,255,220,' + a.toFixed(2) + ')'; ctx.fillRect(x, y, 1, 1);
    }
  }

  /* ---------- предметы мини-игры (их же рисует подсказка «Как играть») ---------- */
  var ROCK = ['#2e2c38', '#4a4756', '#6a6678', '#8f8ba0', '#c0bccc'];
  /* sand — светлый песчаник третьего уровня: тёплый, мокрый от дождя, тёмный контур — заметен ночью */
  var SAND = ['#4a2c1c', '#8a5a3a', '#c4875a', '#e6b07a', '#ffe0b0'];
  function drawRock(ctx, x, y, w, h, night, sand) {
    var n = night || 0;
    ctx.drawImage(cached('rock' + (sand ? 's' : '') + w + 'x' + h + ':' + Math.round(n * 10), w, h, function (g) {
      if (sand) {
        shade(g, w / 2, h * 0.95, w / 2, h * 0.95, SAND.map(function (c) { return tint(c, n * 0.22); }), [-0.15, 0.2, 0.55, 0.85], null, h);
        /* слои песчаника */
        g.fillStyle = tint('#a86a44', n * 0.22);
        for (var ly = Math.round(h * 0.45); ly < h - 2; ly += 5) for (var lx = 3; lx < w - 3; lx++) if (hash(lx * 1.3 + ly) > 0.35) {
          var nx = (lx - w / 2) / (w / 2), ny = (ly - h * 0.95) / (h * 0.95);
          if (nx * nx + ny * ny < 0.8) g.fillRect(lx, ly, 1, 1);
        }
        /* крапинки и сколы — фактура камня */
        for (var sp = 0; sp < w * h / 14; sp++) {
          var sx = Math.floor(hash(sp * 7.1 + w) * w), sy = Math.floor(hash(sp * 3.7 + h) * h);
          var qx = (sx - w / 2) / (w / 2), qy = (sy - h * 0.95) / (h * 0.95);
          if (qx * qx + qy * qy > 0.7) continue;
          g.fillStyle = tint(sp % 3 ? '#7a4a30' : '#fff0d0', n * 0.22); g.fillRect(sx, sy, 1, 1);
        }
        /* грань: светлый скол слева сверху */
        g.fillStyle = tint('#fff0d0', n * 0.22); line(g, Math.round(w * 0.18), Math.round(h * 0.55), Math.round(w * 0.32), Math.round(h * 0.3));
        /* трещина */
        g.fillStyle = '#3a2014'; line(g, Math.round(w * 0.6), Math.round(h * 0.25), Math.round(w * 0.52), Math.round(h * 0.55)); line(g, Math.round(w * 0.52), Math.round(h * 0.55), Math.round(w * 0.6), Math.round(h * 0.8));
        /* мокрые блики дождя сверху */
        g.fillStyle = 'rgba(255,255,255,.85)';
        g.fillRect(Math.round(w * 0.3), Math.round(h * 0.12), 4, 1); g.fillRect(Math.round(w * 0.25), Math.round(h * 0.18), 1, 2);
        g.fillRect(Math.round(w * 0.6), Math.round(h * 0.1), 2, 1);
        /* мох */
        g.fillStyle = '#6fa24a'; g.fillRect(Math.round(w * 0.42), 0, 5, 1); g.fillRect(Math.round(w * 0.44), 1, 2, 1);
        return;
      }
      shade(g, w / 2, h * 0.95, w / 2, h * 0.95, ROCK.map(function (c) { return tint(c, n * 0.7); }), [-0.15, 0.25, 0.6, 0.85], null, h);
      /* трещинка и мох */
      g.fillStyle = '#3a3846'; line(g, Math.round(w * 0.55), Math.round(h * 0.35), Math.round(w * 0.65), Math.round(h * 0.7));
      g.fillStyle = '#6fa24a'; g.fillRect(Math.round(w * 0.25), 1, 4, 1); g.fillRect(Math.round(w * 0.3), 0, 2, 1);
    }), Math.round(x), Math.round(y));
  }
  /* мухомор, растущий из земли 20×24: красная шляпка в белых точках, юбочка, травинки у ножки */
  function drawToadstool(ctx, x, gy, night) {
    var nb = Math.round((night || 0) * 10), n = (night || 0) * 0.35;
    ctx.drawImage(cached('toad' + nb, 20, 24, function (g) {
      /* ножка */
      g.fillStyle = tint('#c8bca8', n); g.fillRect(8, 11, 5, 12);
      g.fillStyle = tint('#fffaf0', n); g.fillRect(8, 11, 3, 12);
      /* юбочка */
      g.fillStyle = tint('#e8dcc8', n); g.fillRect(7, 15, 7, 2);
      g.fillStyle = tint('#b0a490', n); g.fillRect(7, 17, 7, 1);
      /* шляпка */
      g.fillStyle = tint('#7a0e0a', n); ell(g, 10, 8, 10, 6.5);
      g.fillStyle = tint('#d8201a', n); ell(g, 10, 7.5, 9, 5.5);
      g.fillStyle = tint('#ff4a3a', n); ell(g, 8.5, 6, 6, 3.4);
      g.fillStyle = tint('#ff8a7a', n); g.fillRect(5, 4, 3, 1);
      g.fillStyle = tint('#7a0e0a', n); g.fillRect(1, 12, 18, 1);
      g.fillStyle = tint('#f0e4cc', n); g.fillRect(3, 11, 14, 1);
      /* белые точки */
      g.fillStyle = '#ffffff';
      [[4, 7, 2], [9, 3, 2], [14, 6, 2], [11, 8, 1], [6, 10, 1], [16, 9, 1], [12, 4, 1]].forEach(function (d) { g.fillRect(d[0], d[1], d[2], d[2]); });
      /* травинки */
      g.fillStyle = tint('#3f8540', n); g.fillRect(4, 20, 1, 4); g.fillRect(5, 18, 1, 2); g.fillRect(15, 19, 1, 5); g.fillRect(16, 21, 1, 3);
      g.fillStyle = tint('#76c15b', n); g.fillRect(3, 21, 1, 3); g.fillRect(14, 21, 1, 3);
    }), Math.round(x), gy - 24);
  }
  /* ветка-палка 46×20: толстая, с корой, развилкой и листом */
  var TWIG_W = 46, TWIG_H = 20;
  function drawTwig(ctx, x, y, night) {
    var nb = Math.round((night || 0) * 10);
    ctx.drawImage(cached('twig' + nb, TWIG_W, TWIG_H, function (g) {
      var t = ['#2e1a0e', '#4a2a18', '#6b4228', '#8d5a35', '#b27a4a'].map(function (c) { return tint(c, night || 0); });
      /* ствол палки — цилиндр со светом сверху */
      for (var c = 0; c < TWIG_W - 2; c++) {
        var yy = 11 + Math.round(Math.sin(c * 0.12) * 0.8);
        g.fillStyle = t[0]; g.fillRect(c + 1, yy - 1, 1, 9);
        g.fillStyle = t[1]; g.fillRect(c + 1, yy, 1, 7);
        g.fillStyle = t[2]; g.fillRect(c + 1, yy, 1, 4);
        g.fillStyle = t[3]; g.fillRect(c + 1, yy, 1, 2);
        if (hash(c * 1.9) > 0.7) { g.fillStyle = t[4]; g.fillRect(c + 1, yy, 1, 1); }
        if (hash(c * 4.3) > 0.78) { g.fillStyle = t[0]; g.fillRect(c + 1, yy + 2 + Math.round(hash(c) * 3), 2, 1); }
      }
      /* срезы на концах */
      g.fillStyle = tint('#d6a878', night || 0); g.fillRect(0, 11, 2, 7); g.fillRect(TWIG_W - 1, 12, 1, 6);
      g.fillStyle = tint('#a8784a', night || 0); g.fillRect(1, 13, 1, 3);
      /* развилка и отломанный сучок */
      g.fillStyle = t[1]; line(g, 16, 11, 22, 3, 3); line(g, 33, 11, 36, 6, 2);
      g.fillStyle = t[3]; line(g, 17, 10, 22, 3); g.fillRect(35, 6, 2, 1);
      /* лист на развилке */
      g.fillStyle = tint('#2f6a34', night || 0); ell(g, 27.5, 3.5, 6, 2.8);
      g.fillStyle = tint('#5aa548', night || 0); ell(g, 27, 3, 5, 2);
      g.fillStyle = tint('#a8e07a', night || 0); g.fillRect(24, 2, 4, 1);
      g.fillStyle = tint('#2f6a34', night || 0); g.fillRect(22, 3, 11, 1);
    }), Math.round(x), Math.round(y));
  }
  /* шишка 22×28: стоит торчком, чешуйки рядами */
  function drawCone(ctx, x, y, night) {
    var nb = Math.round((night || 0) * 10);
    ctx.drawImage(cached('cone' + nb, 22, 28, function (g) {
      var t = ['#2a160c', '#4e2c16', '#7a4a26', '#a8703f', '#d6a06a'].map(function (c) { return tint(c, night || 0); });
      shade(g, 11, 16, 10, 12, t, [-0.2, 0.2, 0.55, 0.85], null, 28);
      /* чешуйки: тёмная тень снизу, светлый кончик */
      for (var r = 0; r < 6; r++) {
        var cy = 7 + r * 3.6, off = r % 2 ? 2 : 0;
        for (var cx = off - 1; cx < 22; cx += 5) {
          var nx = (cx + 2 - 11) / 10, ny = (cy - 16) / 12;
          if (nx * nx + ny * ny > 0.85) continue;
          var X = Math.round(cx), Y = Math.round(cy);
          g.fillStyle = t[0]; g.fillRect(X, Y + 2, 5, 1); g.fillRect(X, Y + 1, 1, 1); g.fillRect(X + 4, Y + 1, 1, 1);
          g.fillStyle = nx < 0.2 ? t[4] : t[3]; g.fillRect(X + 1, Y + 1, 3, 1);
          g.fillStyle = t[nx < 0 ? 3 : 2]; g.fillRect(X + 1, Y, 3, 1);
        }
      }
      /* хвостик сверху и тень */
      g.fillStyle = t[1]; g.fillRect(10, 0, 2, 4); g.fillStyle = t[3]; g.fillRect(10, 0, 1, 3);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(2, 27, 18, 1);
    }), Math.round(x), Math.round(y));
  }
  /* ямка в земле шириной w, глубиной 34: тёмная нора с корешками, края с нависающей травой */
  var HOLE_D = 48, HOLE_TOP = 8;   /* глубина и высота земляных бугорков над краями */
  function drawHole(ctx, x, gy, w, night) {
    x = Math.round(x);
    var nb = Math.round((night || 0) * 10);
    ctx.drawImage(cached('hole' + w + ':' + nb, w + 24, HOLE_D + 8 + HOLE_TOP, function (g) {
      var n0 = (night || 0) * 0.5;
      /* бугорки выкопанной земли по краям — ямку видно издалека */
      [[8, -1], [w + 16, 1]].forEach(function (m) {
        for (var i = -9; i <= 9; i++) {
          var hh = Math.round(Math.sqrt(Math.max(0, 1 - (i / 9.5) * (i / 9.5))) * (HOLE_TOP - 1));
          for (var yy = 0; yy < hh; yy++) {
            var lit = (i * m[1] < 0 ? 0.25 : 0) + yy / hh;
            g.fillStyle = tint(lit > 0.85 ? '#d0a070' : lit > 0.5 ? '#a8784a' : '#7a5232', n0);
            g.fillRect(m[0] + i, HOLE_TOP - yy, 1, 1);
          }
          if (hash(i * 3.1 + m[0]) > 0.75) { g.fillStyle = tint('#5a3a22', n0); g.fillRect(m[0] + i, HOLE_TOP - Math.max(1, hh - 2), 1, 1); }
        }
      });
      g.translate(8, HOLE_TOP);
      var n = night || 0, D = HOLE_D;
      var wall = tint('#5a3a22', n), wallDk = tint('#3a2416', n), back = tint('#24160e', n), deep = tint('#140c08', n), lit = tint('#7a5432', n);
      for (var i = 0; i < w; i++) {
        var e = Math.min(i, w - 1 - i), d = Math.min(D, Math.round(6 + e * 4));
        for (var yy = 0; yy < d; yy++) {
          var f = yy / D;
          g.fillStyle = bayer(i, yy) < f * 1.3 ? deep : back;
          g.fillRect(i + 4, yy + 2, 1, 1);
        }
        /* дно с камешками */
        g.fillStyle = wallDk; g.fillRect(i + 4, d + 1, 1, 2);
        if (hash(i * 2.9) > 0.8 && d === D) { g.fillStyle = lit; g.fillRect(i + 4, d, 2, 1); }
      }
      /* стенки: левая освещена, правая в тени */
      for (var yy2 = 0; yy2 < D; yy2++) {
        var ex = Math.max(0, Math.round((yy2 - 6) / 4));
        g.fillStyle = lit; g.fillRect(4 + ex, yy2 + 2, 2, 1);
        g.fillStyle = wall; g.fillRect(4 + w - 2 - ex, yy2 + 2, 2, 1);
      }
      /* корешки, свисающие со стенок */
      g.fillStyle = tint('#c8a070', n);
      line(g, 7, 8, 10, 15); line(g, 10, 15, 9, 20); line(g, w, 7, w - 3, 13); line(g, w - 3, 13, w - 2, 17);
      /* нависающий дёрн по краям */
      g.fillStyle = tint('#3f8540', n); g.fillRect(0, 0, 8, 3); g.fillRect(w, 0, 8, 3);
      g.fillStyle = tint('#76c15b', n); g.fillRect(0, 0, 7, 1); g.fillRect(w + 1, 0, 7, 1);
      g.fillStyle = tint('#2f6a34', n); g.fillRect(5, 3, 2, 2); g.fillRect(w + 1, 3, 2, 3); g.fillRect(7, 3, 1, 4);
      /* камешек и корень поглубже */
      g.fillStyle = tint('#c8a070', n); line(g, 12, 22, 16, 30); line(g, w - 6, 20, w - 9, 28);
    }), x - 12, gy - 2 - HOLE_TOP);
  }
  /* оса: смотрит влево (летит навстречу), два кадра крыльев */
  function drawWasp(ctx, x, y, frame) {
    ctx.drawImage(cached('wasp' + frame, 30, 20, function (g) {
      /* крылья */
      g.fillStyle = 'rgba(220,240,255,.75)';
      if (frame) { ell(g, 12, 4, 5, 3); ell(g, 17, 5, 4, 2.5); } else { ell(g, 13, 8, 6, 2); ell(g, 18, 8, 4, 1.8); }
      g.fillStyle = 'rgba(160,190,230,.9)'; if (frame) { g.fillRect(9, 4, 6, 1); } else { g.fillRect(9, 8, 8, 1); }
      /* брюшко с полосками и жалом */
      shade(g, 20, 12, 7, 4.5, ['#a86a00', '#e0a000', '#ffc62e', '#ffe27a'], [-0.1, 0.3, 0.7]);
      g.fillStyle = '#1b1530'; [17, 21, 25].forEach(function (b) { g.fillRect(b, 8, 2, 9); });
      g.fillRect(27, 12, 2, 1); g.fillRect(29, 12, 1, 1);
      /* грудь и голова */
      shade(g, 11, 11, 3.5, 3.5, ['#0d0a10', '#1b1530', '#3a3048', '#6e6080'], [-0.1, 0.4, 0.75]);
      shade(g, 5, 10, 3.5, 3.5, ['#a86a00', '#e0a000', '#ffc62e', '#fff0a0'], [-0.1, 0.35, 0.75]);
      g.fillStyle = '#1b1530'; g.fillRect(3, 9, 2, 2); g.fillRect(2, 12, 3, 1);
      g.fillStyle = '#ffffff'; g.fillRect(3, 9, 1, 1);
      g.fillStyle = '#1b1530'; line(g, 4, 7, 2, 3); line(g, 2, 3, 0, 4);
      line(g, 10, 14, 9, 17); line(g, 12, 14, 13, 18); line(g, 14, 14, 16, 17);
    }), Math.round(x), Math.round(y));
  }
  /* паук на нити */
  function drawSpider(ctx, x, y, time) {
    var sx = Math.round(x), sy = Math.round(y);
    ctx.fillStyle = 'rgba(235,235,255,.65)'; ctx.fillRect(sx + 11, 0, 1, sy + 4);
    ctx.fillStyle = '#3e3452';
    for (var i = 0; i < 4; i++) {
      var w = Math.round(Math.sin(time * 9 + i) * 1), ly = sy + 7 + i * 2;
      line(ctx, sx + 9, ly, sx + 3 - i, ly - 4 + i * 2 + w); line(ctx, sx + 3 - i, ly - 4 + i * 2 + w, sx + 1 - i, ly + 3 + i);
      line(ctx, sx + 13, ly, sx + 19 + i, ly - 4 + i * 2 - w); line(ctx, sx + 19 + i, ly - 4 + i * 2 - w, sx + 21 + i, ly + 3 + i);
    }
    ctx.drawImage(cached('spider', 24, 20, function (g) {
      shade(g, 11.5, 7, 6, 6, ['#0d0a10', '#1b1530', '#2e2640', '#5a4e70', '#9a8eb0'], [-0.2, 0.25, 0.6, 0.85]);
      g.fillStyle = '#ff5d73'; g.fillRect(10, 5, 3, 1); g.fillRect(11, 4, 1, 3);
      shade(g, 11.5, 14, 4, 3.5, ['#0d0a10', '#1b1530', '#3a3048', '#6e6080'], [-0.1, 0.4, 0.75]);
      g.fillStyle = '#ff3b5c'; g.fillRect(9, 15, 1, 1); g.fillRect(14, 15, 1, 1); g.fillRect(10, 16, 1, 1); g.fillRect(13, 16, 1, 1);
      g.fillStyle = '#ffffff'; g.fillRect(9, 15, 1, 1); g.fillRect(14, 15, 1, 1);
    }), sx, sy);
  }
  /* кубик сахара */
  function drawSugar(ctx, x, y) {
    ctx.drawImage(cached('sugar', 11, 11, function (g) {
      g.fillStyle = '#6a7690'; g.fillRect(1, 0, 9, 11); g.fillRect(0, 1, 11, 9);
      g.fillStyle = '#ffffff'; g.fillRect(1, 1, 9, 3);
      g.fillStyle = '#e6eef8'; g.fillRect(1, 4, 5, 5);
      g.fillStyle = '#c3d0e2'; g.fillRect(6, 4, 4, 5);
      g.fillStyle = '#d4deec'; g.fillRect(2, 6, 1, 1); g.fillRect(4, 8, 1, 1);
      g.fillStyle = '#ffffff'; g.fillRect(2, 1, 2, 1);
    }), Math.round(x), Math.round(y));
  }
  /* ---------- еда: ягоды, грибы, фрукты (14×14) ----------
     straw — клубника, blue — черника, rasp — малина, bolet — боровик (минус 0,3 с),
     apple — яблоко, lemon — лимон (ускорение), amanita — мухомор (замедление) */
  var FOOD_KINDS = ['straw', 'blue', 'rasp', 'bolet', 'apple', 'lemon', 'amanita'];
  var FOOD_DRAW = {
    straw: function (g) {
      g.fillStyle = '#5a0c18';
      for (var y = 4; y < 14; y++) { var w = Math.round(5.6 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 6.5) / 7.5, 2))) * (y < 6 ? 1 : 1 - (y - 6) / 11)); g.fillRect(7 - w, y, w * 2, 1); }
      shade(g, 7, 7.5, 5, 5.5, ['#7a1020', '#c41e34', '#ef3e52', '#ff8a96'], [-0.1, 0.35, 0.78]);
      g.fillStyle = '#ffe27a'; [[4, 6], [8, 5], [6, 8], [10, 8], [5, 10], [8, 11], [3, 8]].forEach(function (p) { g.fillRect(p[0], p[1], 1, 1); });
      g.fillStyle = '#2f7a34'; g.fillRect(3, 2, 8, 2); g.fillRect(6, 0, 2, 2);
      g.fillStyle = '#6cc04a'; g.fillRect(4, 2, 2, 1); g.fillRect(8, 2, 2, 1); g.fillRect(6, 1, 1, 1);
    },
    blue: function (g) {
      var t = ['#141a40', '#273a8a', '#4462c8', '#8aa4f0'];
      shade(g, 4.5, 9, 3.6, 3.6, t, [-0.1, 0.35, 0.8]); shade(g, 9.5, 9.5, 3.6, 3.6, t, [-0.1, 0.35, 0.8]); shade(g, 7, 5.5, 3.6, 3.6, t, [-0.1, 0.35, 0.8]);
      g.fillStyle = '#0c1030'; g.fillRect(7, 4, 1, 1); g.fillRect(4, 8, 1, 1); g.fillRect(9, 9, 1, 1);
      g.fillStyle = '#d0dcff'; g.fillRect(6, 4, 1, 1); g.fillRect(3, 8, 1, 1); g.fillRect(8, 8, 1, 1);
      g.fillStyle = '#3f8540'; line(g, 7, 2, 10, 0); g.fillStyle = '#76c15b'; g.fillRect(10, 0, 3, 2);
    },
    rasp: function (g) {
      shade(g, 7, 8, 5.5, 5.5, ['#6a0e2c', '#b0204e', '#e04a78', '#ff9ab8'], [-0.1, 0.35, 0.78]);
      g.fillStyle = '#8a1440';
      for (var y = 4; y < 13; y += 2) for (var x = 3 + (y % 4 ? 1 : 0); x < 12; x += 2) { var nx = (x - 7) / 5.5, ny = (y - 8) / 5.5; if (nx * nx + ny * ny < 0.8) g.fillRect(x, y, 1, 1); }
      g.fillStyle = '#ffd0e0'; g.fillRect(5, 5, 1, 1); g.fillRect(4, 7, 1, 1);
      g.fillStyle = '#2f7a34'; g.fillRect(4, 2, 6, 1); g.fillRect(6, 0, 2, 2); g.fillStyle = '#6cc04a'; g.fillRect(5, 2, 2, 1);
    },
    bolet: function (g) {
      g.fillStyle = '#a08868'; g.fillRect(5, 7, 5, 7); g.fillStyle = '#efe2c4'; g.fillRect(5, 7, 4, 7); g.fillStyle = '#fff6e0'; g.fillRect(6, 8, 1, 5);
      g.fillStyle = '#c8b48c'; g.fillRect(5, 12, 1, 1); g.fillRect(8, 10, 1, 1);
      shade(g, 7, 7, 7, 6, ['#3a200e', '#6b3a1a', '#9a5a2a', '#c8864a'], [-0.15, 0.3, 0.72], null, 8);
      g.fillStyle = '#e0c890'; g.fillRect(1, 7, 12, 1);
      g.fillStyle = '#f0b878'; g.fillRect(4, 2, 2, 1);
    },
    amanita: function (g) {
      g.fillStyle = '#c8c0b0'; g.fillRect(5, 7, 5, 7); g.fillStyle = '#ffffff'; g.fillRect(5, 7, 4, 7);
      g.fillStyle = '#e8e0d0'; g.fillRect(4, 10, 6, 1); g.fillStyle = '#ffffff'; g.fillRect(4, 9, 6, 1);
      shade(g, 7, 7, 7, 6, ['#6a0808', '#b81414', '#e8281e', '#ff6a50'], [-0.15, 0.3, 0.72], null, 8);
      g.fillStyle = '#ffffff'; [[3, 4], [7, 2], [10, 4], [5, 6], [11, 6], [2, 6], [8, 5]].forEach(function (p) { g.fillRect(p[0], p[1], 1, 1); });
      g.fillRect(7, 2, 2, 1); g.fillRect(3, 4, 1, 2);
      g.fillStyle = '#f0e8d8'; g.fillRect(1, 7, 12, 1);
    },
    apple: function (g) {
      shade(g, 7, 8, 6, 5.6, ['#5a0c10', '#a8141c', '#e02a2a', '#ff7a6a', '#ffe0d0'], [-0.15, 0.25, 0.65, 0.9]);
      g.fillStyle = '#5a0c10'; g.fillRect(6, 3, 2, 1);
      g.fillStyle = '#4e2c16'; g.fillRect(7, 0, 1, 4);
      g.fillStyle = '#3f8540'; g.fillRect(8, 1, 4, 2); g.fillStyle = '#86d05a'; g.fillRect(9, 1, 2, 1);
    },
    lemon: function (g) {
      shade(g, 7, 7.5, 6, 4.6, ['#8a6a00', '#d0a800', '#ffd81e', '#fff27a', '#fffbd0'], [-0.15, 0.25, 0.65, 0.9]);
      g.fillStyle = '#d0a800'; g.fillRect(0, 7, 2, 2); g.fillRect(12, 6, 2, 2);
      g.fillStyle = '#ffe85a'; g.fillRect(0, 7, 1, 1); g.fillRect(13, 6, 1, 1);
      g.fillStyle = '#3f8540'; g.fillRect(9, 1, 4, 2); g.fillStyle = '#86d05a'; g.fillRect(10, 1, 2, 1);
      g.fillStyle = '#4e2c16'; g.fillRect(9, 3, 1, 1);
    }
  };
  function foodSprite(k) { return cached('food:' + k, 14, 14, FOOD_DRAW[k] || FOOD_DRAW.straw); }
  function drawFood(ctx, k, x, y) { ctx.drawImage(foodSprite(k), Math.round(x), Math.round(y)); }
  /* картинка еды для HTML (доска побед, итог): data-URL 14×14 */
  var foodUrls = {};
  function foodIcon(k) {
    if (!foodUrls[k]) { try { foodUrls[k] = foodSprite(k).toDataURL(); } catch (e) { foodUrls[k] = ''; } }
    return foodUrls[k];
  }

  /* пенёк 30×24 с годичными кольцами и корнями */
  /* пенёк w×h; sk — порода: 0 дуб, 1 берёза, 2 сосна (рыжая кора), 3 старый, тёмный, весь во мху */
  var STUMP = [
    { bark: ['#2e1a0e', '#4a2c18', '#6b4228', '#8d5a35', '#b27a4a'], cut: ['#c89a62', '#e8c08a', '#b6844e'], moss: 0.25 },
    { bark: ['#5a5460', '#a8a0a0', '#d8d0c4', '#ece6da', '#ffffff'], cut: ['#d8b078', '#f2d49a', '#c8945a'], moss: 0.1, birch: 1 },
    { bark: ['#3a1a10', '#6a2e1a', '#9a4a2a', '#c06a3a', '#e0905a'], cut: ['#d8a860', '#f4d08a', '#c08848'], moss: 0.15 },
    { bark: ['#1e1a14', '#2e2a1e', '#443c2a', '#5a503a', '#706448'], cut: ['#8a7a5a', '#a8946a', '#6a5a40'], moss: 0.7 }
  ];
  function drawStump(ctx, x, y, night, w, h, sk) {
    w = w || 32; h = h || 25; sk = sk || 0;
    var nb = Math.round((night || 0) * 10);
    ctx.drawImage(cached('stump' + sk + '_' + w + 'x' + h + '_' + nb, w, h, function (g) {
      var n = night || 0, P = STUMP[sk], t = P.bark.map(function (c) { return tint(c, n); });
      var ry = Math.max(2.5, Math.round(w / 9)), top = Math.round(ry), x0 = 4, x1 = w - 4, mid = w / 2, half = (x1 - x0) / 2;
      /* корни, расходятся в стороны */
      g.fillStyle = t[1]; line(g, 0, h - 1, x0 + 2, h - 7, 2); line(g, w - 1, h - 1, x1 - 2, h - 7, 2);
      if (w > 30) { line(g, 6, h - 1, x0 + 6, h - 5, 2); }
      g.fillStyle = t[3]; g.fillRect(1, h - 3, 2, 1); g.fillRect(w - 3, h - 3, 2, 1);
      /* ствол-цилиндр: свет слева, тень справа */
      for (var c = x0; c < x1; c++) {
        var u = (c - mid) / half, v = -u * 0.8 + 0.2, seed = sk * 31 + w * 7 + h;
        g.fillStyle = v > 0.55 ? t[4] : v > 0.25 ? t[3] : v > -0.2 ? t[2] : v > -0.6 ? t[1] : t[0];
        g.fillRect(c, top, 1, h - top);
        if (P.birch) {   /* берёза: чёрные чечевички */
          if (hash(c * 3.1 + seed) > 0.55) { g.fillStyle = t[0]; g.fillRect(c, top + 3 + Math.round(hash(c + seed) * (h - top - 7)), 1 + (hash(c * 7) > 0.6 ? 1 : 0), 1); }
        } else if (hash(c * 2.3 + seed) > 0.62) {   /* трещины коры */
          g.fillStyle = t[0]; g.fillRect(c, top + 3 + Math.round(hash(c + seed) * (h - top) * 0.4), 1, 3 + Math.round(hash(c * 5 + seed) * (h - top) * 0.25));
        }
      }
      /* срез сверху с кольцами */
      var C = P.cut.map(function (c2) { return tint(c2, n); });
      g.fillStyle = C[0]; ell(g, mid, top, half + 0.5, ry);
      g.fillStyle = C[1]; ell(g, mid - 0.5, top - 0.5, half - 1.2, ry - 0.8);
      for (var r = 0.65; r > 0.1; r -= 0.3) { g.fillStyle = C[2]; ell(g, mid, top, half * r, Math.max(0.8, ry * r)); g.fillStyle = C[1]; ell(g, mid, top, half * r - 1.6, Math.max(0.5, ry * r - 0.6)); }
      g.fillStyle = tint('#7a5030', n); line(g, Math.round(mid), top, Math.round(mid + half * 0.5), top - 1);
      /* мох у основания и на боку — у старого пня его много */
      var mh = Math.round((h - top) * P.moss);
      g.fillStyle = tint('#4f9a48', n); g.fillRect(x0, h - 2 - mh, 3, mh + 2); g.fillRect(x0 + 1, top + 3, 2, 2 + Math.round(mh / 2));
      if (P.moss > 0.5) { g.fillRect(x0 + 3, top + 1, half, 2); g.fillRect(x1 - 4, h - 4, 3, 4); }
      g.fillStyle = tint('#86d05a', n); g.fillRect(x0, h - 2 - mh, 2, 1); g.fillRect(x0 + 1, top + 3, 1, 1);
      /* на высоком пне — маленький трутовик-полочка */
      if (h >= 26) { g.fillStyle = tint('#d8a050', n); g.fillRect(x1 - 1, top + 6, 4, 2); g.fillStyle = tint('#fff0b8', n); g.fillRect(x1 - 1, top + 6, 4, 1); }
    }), Math.round(x), Math.round(y));
  }
  /* жёлудь 20×26 со шляпкой */
  function drawAcorn(ctx, x, y, night) {
    var nb = Math.round((night || 0) * 10);
    ctx.drawImage(cached('acorn' + nb, 20, 26, function (g) {
      var n = night || 0;
      shade(g, 10, 15, 8, 10.5, ['#5a3010', '#8a5420', '#c08038', '#e8b060', '#fff0c0'].map(function (c) { return tint(c, n); }), [-0.15, 0.25, 0.65, 0.9], null, 26);
      g.fillStyle = tint('#6a3a14', n); g.fillRect(9, 24, 2, 2);
      /* шляпка с чешуйками */
      shade(g, 10, 8, 10, 5.5, ['#2e1a0e', '#4e3018', '#6e4a2a', '#94704a'].map(function (c) { return tint(c, n); }), [-0.15, 0.3, 0.7], null, 11);
      g.fillStyle = tint('#2e1a0e', n);
      for (var yy = 4; yy < 11; yy += 2) for (var xx = 2 + (yy % 4 ? 1 : 0); xx < 19; xx += 3) { var nx = (xx - 10) / 10, ny = (yy - 8) / 5.5; if (nx * nx + ny * ny < 0.85) g.fillRect(xx, yy, 2, 1); }
      g.fillStyle = tint('#4e3018', n); g.fillRect(9, 0, 2, 4);
    }), Math.round(x), Math.round(y));
  }

  /* ---------- украшения вдоль дороги: кусты, цветы, трава; на ветке — листики и цветы ---------- */
  var FLOWER = ['#ff7aa2', '#ffd84a', '#ffffff', '#8fb8ff', '#c87aff', '#ff9a3a'];
  function bushSprite(v, n) {
    return cached('bush' + v + ':' + Math.round(n * 10), 44, 26, function (g) {
      var t = ['#1e4a26', '#2f6a34', '#3f8540', '#5aa548', '#86c95e'].map(function (c) { return tint(c, n); });
      var blobs = [[12, 16, 10, 9], [24, 12, 12, 11], [35, 17, 8, 8]];
      if (v === 1) blobs = [[10, 17, 9, 8], [21, 14, 10, 10], [32, 15, 10, 9]];
      blobs.forEach(function (b) { shade(g, b[0], b[1], b[2], b[3], t, [-0.25, 0.1, 0.45, 0.78], null, 26); });
      /* листья-зубчики по краю и ягодки/цветы */
      for (var i = 0; i < 14; i++) { g.fillStyle = t[i % 2 ? 4 : 3]; g.fillRect(Math.round(4 + hash(i * 3.1 + v) * 36), Math.round(3 + hash(i * 1.7 + v) * 10), 2, 1); }
      var fc = v === 1 ? tint('#e03040', n) : tint(FLOWER[(v * 3) % FLOWER.length], n);
      for (i = 0; i < 6; i++) { var fx = Math.round(6 + hash(i * 5.3 + v * 9) * 32), fy = Math.round(7 + hash(i * 2.9 + v * 4) * 12); g.fillStyle = fc; g.fillRect(fx, fy, 2, 2); g.fillStyle = tint('#ffffff', n); g.fillRect(fx, fy, 1, 1); }
    });
  }
  function flowerTuft(ctx, x, gy, s, n, time) {
    var cnt = 2 + Math.floor(hash(s * 4.1) * 3);
    for (var i = 0; i < cnt; i++) {
      var h = 6 + Math.round(hash(s * 1.3 + i) * 9), fx = x + i * 4 + Math.round(hash(s + i * 7) * 2);
      var sway = Math.round(Math.sin(time * 1.6 + s + i) * 0.8);
      ctx.fillStyle = tint('#2f7a34', n); ctx.fillRect(fx, gy - h, 1, h);
      ctx.fillStyle = tint('#4f9a48', n); ctx.fillRect(fx - 1, gy - Math.round(h / 2), 1, 2);
      var c = tint(FLOWER[Math.floor(hash(s * 2.7 + i * 3) * FLOWER.length)], n);
      ctx.fillStyle = c; ctx.fillRect(fx - 1 + sway, gy - h - 2, 3, 3);
      ctx.fillStyle = tint('#ffe27a', n); ctx.fillRect(fx + sway, gy - h - 1, 1, 1);
    }
  }
  function grassTuft(ctx, x, gy, s, n, time) {
    for (var i = 0; i < 5; i++) {
      var h = 4 + Math.round(hash(s * 3.3 + i) * 7), sw = Math.round(Math.sin(time * 2 + s + i * 0.7) * 1);
      ctx.fillStyle = tint(i % 2 ? '#3f8540' : '#5aa548', n);
      line(ctx, x + i * 2, gy, x + i * 2 + (i - 2) + sw, gy - h);
    }
  }
  /* ряд за дорогой (кусты, цветы) и ряд перед ней (трава и цветы на нижнем крае экрана) */
  function drawDecor(ctx, W, H, gy, cam, night, time, branch) {
    var n = night || 0, TILE = 70;
    var i0 = Math.floor((cam - 60) / TILE), i1 = Math.ceil((cam + W + 10) / TILE);
    for (var i = i0; i <= i1; i++) {
      var h = hash(i * 7.13 + 2.1), wx = i * TILE + Math.round(hash(i * 3.7) * 30), x = Math.round(wx - cam);
      if (branch) {
        /* на ветке: побеги с листиками и розовые цветочки */
        if (h < 0.45) {
          var sh = 8 + Math.round(hash(i * 1.9) * 10), sw = Math.round(Math.sin(time * 1.5 + i) * 1);
          ctx.fillStyle = tint('#4e3018', n); line(ctx, x, gy, x + 2 + sw, gy - sh);
          ctx.fillStyle = tint('#3f8540', n); ell(ctx, x + 5 + sw, gy - sh + 1, 3.5, 1.8); ell(ctx, x - 2, gy - Math.round(sh / 2), 3, 1.6);
          ctx.fillStyle = tint('#86c95e', n); ctx.fillRect(x + 4 + sw, gy - sh, 3, 1);
        } else if (h < 0.7) {
          for (var k = 0; k < 3; k++) { var bx = x + k * 5, by = gy - 3 - (k % 2) * 3; ctx.fillStyle = tint('#ffb0c8', n); ctx.fillRect(bx - 1, by, 3, 1); ctx.fillRect(bx, by - 1, 1, 3); ctx.fillStyle = tint('#ffe27a', n); ctx.fillRect(bx, by, 1, 1); }
        } else if (h < 0.85) {
          ctx.fillStyle = tint('#5a8a3a', n); ctx.fillRect(x, gy - 2, 12, 2); ctx.fillStyle = tint('#86b860', n); ctx.fillRect(x + 2, gy - 3, 7, 1);
        }
        continue;
      }
      if (h < 0.3) ctx.drawImage(bushSprite(Math.floor(hash(i * 9.7) * 3), n), x - 22, gy - 25);
      else if (h < 0.62) flowerTuft(ctx, x, gy, i, n, time);
      else if (h < 0.85) grassTuft(ctx, x, gy, i, n, time);
    }
    if (branch) return;
    /* передний ряд у нижнего края экрана — движется быстрее (параллакс) */
    var fc = cam * 1.3, T2 = 54;
    for (var j = Math.floor((fc - 40) / T2); j <= Math.ceil((fc + W + 20) / T2); j++) {
      var fh = hash(j * 5.31 + 0.7), fx = Math.round(j * T2 + hash(j * 2.2) * 24 - fc);
      if (fh < 0.45) grassTuft(ctx, fx, H, j + 50, n * 0.9, time);
      else if (fh < 0.75) flowerTuft(ctx, fx, H, j + 80, n * 0.9, time);
    }
  }

  /* дождь: косые струи, брызги на земле, лёгкое потемнение */
  function drawRain(ctx, W, H, gy, time, k) {
    if (k <= 0) return;
    ctx.fillStyle = 'rgba(16,22,48,' + (0.18 * k).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H);
    var N = Math.round(90 * k * W / 512);
    for (var i = 0; i < N; i++) {
      var sp = 380 + hash(i * 1.37) * 160, len = 5 + Math.round(hash(i * 2.1) * 5);
      var span = H + 40, y = ((time * sp + hash(i * 4.7) * span) % span) - 30;
      var x = Math.round((hash(i * 9.1) * (W + 80) - y * 0.28 + time * 30) % (W + 80));
      if (x < 0) x += W + 80;
      ctx.fillStyle = 'rgba(180,200,255,' + (0.35 + hash(i) * 0.3).toFixed(2) + ')';
      for (var s = 0; s < len; s++) ctx.fillRect(x - Math.round(s * 0.28), Math.round(y) + s, 1, 1);
      /* брызги там, где капля упала на дорогу */
      if (y > gy - 8 && y < gy + 2) { ctx.fillStyle = 'rgba(200,215,255,.7)'; ctx.fillRect(x - 3, gy - 2, 1, 1); ctx.fillRect(x + 1, gy - 2, 1, 1); ctx.fillRect(x - 1, gy - 1, 1, 1); }
    }
  }

  /* муравейник — финиш уровня */
  function drawAnthill(ctx, x, gy, time, night) {
    night = night || 0;
    ctx.drawImage(cached('hill' + Math.round(night * 10), 96, 44, function (g) {
      shade(g, 48, 44, 46, 40, ['#4a2c1c', '#6d452e', '#8e5d3d', '#b07a52', '#cf9a6c'].map(function (c) { return tint(c, night); }), [-0.2, 0.15, 0.5, 0.8], null, 44);
      for (var i = 0; i < 160; i++) {
        var px = Math.round(hash(i * 1.7) * 92 + 2), py = Math.round(4 + hash(i * 3.9) * 40);
        var nx = (px - 48) / 46, ny = (py - 44) / 40;
        if (nx * nx + ny * ny > 0.92) continue;
        g.fillStyle = tint(hash(i * 7.3) > 0.5 ? '#d8a878' : '#3e2416', night); g.fillRect(px, py, 1, 1);
      }
      g.fillStyle = tint('#3e2416', night); ell(g, 28, 44, 14, 27);
      g.fillStyle = '#120c0a'; ell(g, 28, 44, 12, 25);
      g.fillStyle = tint('#cf9a6c', night); g.fillRect(20, 18, 16, 1);
      g.fillStyle = '#4f9a45'; g.fillRect(70, 22, 1, 4); g.fillRect(72, 24, 1, 3); g.fillRect(8, 38, 1, 3);
    }), Math.round(x) - 48, gy - 44);
    drawFlag(ctx, Math.round(x) + 2, gy - 38, time, night);
  }

  /* ---------- уровень 2: бег по ветке высоко на дереве ---------- */
  /* ряд крон внизу: «зубчатые» шапки деревьев, освещённые сверху-слева, с пятнами листвы */
  function drawCanopy(ctx, W, H, cam, par, base, c, seed, r0, r1) {
    var off = cam * par, cell = Math.round((r0 + r1) * 0.9);
    var col = css(c), hi = css(mix(c, WHITE, 0.14 * (1 - lastNight))), dk = css(mix(c, NIGHT, 0.22));
    for (var x = 0; x < W; x++) {
      var wx = Math.floor(x + off), top = H;
      /* соседние кроны перекрываются: берём самую высокую в этой колонке */
      for (var g = Math.floor(wx / cell) - 1; g <= Math.floor(wx / cell) + 1; g++) {
        var r = r0 + hash(g * 3.7 + seed) * (r1 - r0), cx = g * cell + hash(g * 1.3 + seed) * cell * 0.5, u = (wx - cx) / r;
        if (u > -1 && u < 1) top = Math.min(top, base - hash(g * 5.9 + seed) * 8 - r * Math.sqrt(1 - u * u));
      }
      top = Math.round(Math.min(top, base));
      ctx.fillStyle = col; ctx.fillRect(x, top, 1, H - top);
      ctx.fillStyle = hi; ctx.fillRect(x, top, 1, 1);
      if (bayer(wx, top + 1) > 0.45) ctx.fillRect(x, top + 1, 1, 1);
      ctx.fillStyle = dk;
      for (var y = top + 4; y < H; y += 3) if (hash(wx * 1.7 + y * 3.1 + seed) > 0.8) ctx.fillRect(x, y, 1, 1);
    }
  }
  /* лист: овал с прожилкой; кэш по оттенку */
  function leafSprite(v, c, bucket) {
    return cached('leaf' + v + ':' + bucket, 13, 9, function (g) {
      var dark = css(mix(c, NIGHT, 0.3)), mid = css(c), hi = css(mix(c, WHITE, 0.3));
      g.fillStyle = dark; ell(g, 6.5, 4.5, 6.2, 3.6);
      g.fillStyle = mid; ell(g, 6, 4, 5.4, 2.8);
      g.fillStyle = hi; g.fillRect(3, 2, 4, 1);
      g.fillStyle = dark; line(g, 1, 6, 11, 3);
      if (v) { g.fillStyle = tint('#d98a3a', lastNight); g.fillRect(9, 5, 2, 1); }
    });
  }
  /* сама ветка: круглая кора с пластинами и трещинами, мох сверху, листья снизу.
     Рисуется один раз в полосу шириной 640 (узор повторяется без шва) и прокручивается. */
  var BR = 640, TAU = Math.PI * 2;
  function pn(wx, a, b, c) { return 0.5 + 0.25 * Math.sin(TAU * wx / BR * a + c) + 0.25 * Math.sin(TAU * wx / BR * b + c * 1.7); }
  function branchStrip(pal) {
    var n = pal.night, bucket = Math.round(pal.t * 40);
    return cached('branch' + bucket, BR, 48, function (g) {
      var bark = mix(pal.wood, hex('#7a5236'), 0.5);
      var T = [css(mix(bark, NIGHT, 0.62)), css(mix(bark, NIGHT, 0.38)), css(mix(bark, NIGHT, 0.16)), css(bark), css(mix(bark, WHITE, 0.16 * (1 - n))), css(mix(bark, WHITE, 0.3 * (1 - n)))];
      var moss = css(pal.grass), mossHi = css(pal.grassHi), mossDk = css(pal.grassDk), lich = tint('#b9c7a0', n);
      for (var x = 0; x < BR; x++) {
        for (var y = 0; y < 21; y++) {
          /* цилиндр: свет сверху, тень снизу; пластины коры — периодический шум */
          var cyl = Math.cos((y / 20) * Math.PI * 0.9) * 0.5 + 0.5;
          var plate = pn(x + Math.round(y * 0.6), 23, 41, y * 0.35) - 0.5;
          var v = cyl * 5.2 + plate * 1.4 + (bayer(x, y) - 0.5) * 0.9 - 0.2;
          g.fillStyle = T[clamp(Math.floor(v), 0, 5)]; g.fillRect(x, y, 1, 1);
        }
        /* трещины между пластинами: короткие, вразбивку */
        var h = hash(x * 0.913);
        if (h > 0.93) { var cy = 4 + Math.floor(hash(x * 3.1) * 10), cl = 3 + Math.floor(hash(x * 5.7) * 4); g.fillStyle = T[0]; g.fillRect(x, cy, 1, cl); g.fillStyle = T[4]; g.fillRect(x + 1, cy, 1, Math.max(1, cl - 2)); }
        if (h < 0.012) { g.fillStyle = lich; g.fillRect(x, 8 + Math.floor(hash(x * 7.3) * 6), 2, 1); }
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, 21, 1, 2);
        /* мох пятнами по верху */
        var m = pn(x, 7, 13, 1.1);
        if (m > 0.62) {
          var mh = 1 + Math.round((m - 0.62) * 14), up = hash(x * 1.731) > 0.55 ? 1 : 0;
          g.fillStyle = mossDk; g.fillRect(x, 0, 1, mh + 1);
          g.fillStyle = moss; g.fillRect(x, 0, 1, mh);
          if (up) { g.fillStyle = moss; g.fillRect(x, 0, 1, 1); }
          if (h > 0.5) { g.fillStyle = mossHi; g.fillRect(x, 0, 1, 1); }
        }
      }
      /* листья, свисающие с нижней стороны */
      var leafC = mix(pal.near, pal.grass, 0.5), lb = Math.round(pal.t * 20);
      for (var i = 0; i < BR / 23; i++) {
        if (hash(i * 2.3) < 0.5) continue;
        var lx = i * 23 + Math.round(hash(i * 4.1) * 10), len = 2 + Math.round(hash(i * 6.7) * 9);
        g.fillStyle = T[1]; g.fillRect(lx, 21, 1, len);
        g.drawImage(leafSprite(hash(i) > 0.8 ? 1 : 0, leafC, lb), lx - 6, 19 + len);
        if (hash(i * 9.1) > 0.5) g.drawImage(leafSprite(0, mix(leafC, NIGHT, 0.15), lb), lx - 1, 20 + Math.round(len * 0.5));
      }
    });
  }
  function drawBranch(ctx, W, H, gy, cam, pal) {
    var strip = branchStrip(pal), off = ((Math.floor(cam) % BR) + BR) % BR;
    for (var x = -off; x < W; x += BR) ctx.drawImage(strip, x, gy - 1);
  }
  /* дальние стволы: кора полосами, свет справа, толстые ветви с шапками листвы */
  function foliage(ctx, cx, cy, r, c) {
    ctx.fillStyle = css(mix(c, NIGHT, 0.3)); disc(ctx, cx, cy + 1, r); disc(ctx, cx - r, cy + 3, Math.round(r * 0.7)); disc(ctx, cx + r, cy + 2, Math.round(r * 0.75));
    ctx.fillStyle = css(c); disc(ctx, cx, cy - 1, r - 1); disc(ctx, cx - r + 1, cy + 1, Math.round(r * 0.6)); disc(ctx, cx + r - 1, cy, Math.round(r * 0.62));
    ctx.fillStyle = css(mix(c, WHITE, 0.18 * (1 - lastNight))); disc(ctx, cx + Math.round(r * 0.3), cy - Math.round(r * 0.45), Math.max(1, Math.round(r * 0.4)));
  }
  function drawFarTrunks(ctx, W, gy, cam, pal) {
    var off = cam * 0.4, cell = 230, n = pal.night;
    var c = mix(mix(pal.wood, pal.far, 0.5), pal.skyTop, 0.1);
    var T = [css(mix(c, NIGHT, 0.4)), css(mix(c, NIGHT, 0.2)), css(c), css(mix(c, WHITE, 0.12 * (1 - n)))];
    var leafC = mix(mix(pal.near, pal.mid, 0.5), pal.far, 0.25);
    var g0 = Math.floor((off - 80) / cell), g1 = Math.ceil((off + W + 80) / cell);
    for (var g = g0; g <= g1; g++) {
      var x = Math.round(g * cell + hash(g * 3.3) * 90 - off), w = 16 + Math.round(hash(g * 5.5) * 10), bot = gy + 30;
      /* ветви — за стволом и перед ним */
      var by = 40 + Math.round(hash(g * 7.1) * 60), by2 = by + 50 + Math.round(hash(g * 2.1) * 30);
      ctx.fillStyle = T[1]; line(ctx, x + w - 2, by + 16, x + w + 46, by - 8, 4); line(ctx, x + 2, by2 + 14, x - 40, by2 - 6, 3);
      ctx.fillStyle = T[2]; line(ctx, x + w - 2, by + 14, x + w + 46, by - 10, 2); line(ctx, x + 2, by2 + 12, x - 40, by2 - 8, 1);
      for (var i = 0; i < w; i++) {
        var u = i / (w - 1), t = u < 0.18 ? 0 : u < 0.42 ? 1 : u < 0.82 ? 2 : 3;
        if (u > 0.36 && u < 0.46 && bayer(x + i, 0) > 0.5) t = 2;
        ctx.fillStyle = T[t]; ctx.fillRect(x + i, 0, 1, bot);
        ctx.fillStyle = T[Math.max(0, t - 1)];
        for (var y = Math.floor(hash(g + i * 0.7) * 9); y < bot; y += 9) if (hash(g * 13 + i * 7.3 + y) > 0.72) ctx.fillRect(x + i, y, 1, 4 + (y % 3));
      }
      foliage(ctx, x + w + 50, by - 14, 12, leafC);
      foliage(ctx, x - 44, by2 - 10, 10, leafC);
      foliage(ctx, x + Math.round(w / 2), -4, 20, leafC);
    }
  }
  function drawCrownTop(ctx, W, cam, pal, time) {
    var off = cam * 1.25, bucket = Math.round(pal.t * 20), leafC = pal.near, cell = 90;
    var g0 = Math.floor((off - 60) / cell), g1 = Math.ceil((off + W + 60) / cell);
    for (var g = g0; g <= g1; g++) {
      if (hash(g * 1.9 + 4) < 0.35) continue;
      var x = Math.round(g * cell + hash(g * 2.7) * 40 - off);
      ctx.fillStyle = css(mix(pal.wood, NIGHT, 0.5)); line(ctx, x - 30, 0, x + 26, 10, 2);
      for (var i = 0; i < 9; i++) {
        var sw = Math.round(Math.sin(time * 1.6 + g + i) * 1);
        var lx = x - 30 + i * 7 + sw, ly = Math.round(i * 1.1 + hash(g * 3 + i) * 10);
        ctx.drawImage(leafSprite(hash(g + i * 0.37) > 0.85 ? 1 : 0, mix(leafC, NIGHT, hash(i + g) * 0.3), bucket), lx, ly);
      }
    }
  }
  /* падающие листья */
  function drawFallingLeaves(ctx, W, H, pal, time) {
    var bucket = Math.round(pal.t * 20);
    for (var i = 0; i < 6; i++) {
      var sp = 14 + hash(i * 4.4) * 12, y = ((time * sp + hash(i * 2.2) * H) % (H + 20)) - 10;
      var x = Math.round(((hash(i * 7.7) * W - time * 30 + Math.sin(time * 1.5 + i) * 14) % W + W) % W);
      ctx.drawImage(leafSprite(i % 2, mix(pal.grass, hex('#e0a040'), 0.35 + (i % 3) * 0.15), bucket), x, Math.round(y));
    }
  }
  function drawBranchWorld(ctx, o) {
    var W = o.W, H = o.H, gy = o.gy, pal = o.pal, cam = o.cam, time = o.time || 0, horizon = gy - 8;
    lastNight = pal.night;
    drawSky(ctx, W, H, horizon, pal);
    drawStars(ctx, W, horizon, pal, time);
    drawSunMoon(ctx, W, horizon, pal);
    drawClouds(ctx, W, horizon, pal, cam, time);
    drawCanopy(ctx, W, H, cam, 0.06, gy - 14, mix(pal.far2, pal.skyBot, 0.25), 1.3, 10, 18);
    drawCanopy(ctx, W, H, cam, 0.14, gy + 4, pal.far, 6.1, 13, 22);
    drawFarTrunks(ctx, W, gy, cam, pal);
    drawCanopy(ctx, W, H, cam, 0.3, gy + 18, mix(pal.mid, pal.near, 0.4), 9.4, 16, 28);
    drawBranch(ctx, W, H, gy, cam, pal);
    drawCrownTop(ctx, W, cam, pal, time);
    drawFallingLeaves(ctx, W, H, pal, time);
  }

  /* сучок на ветке — препятствие второго уровня (вместо камня) */
  function drawKnot(ctx, x, y, w, h, night) {
    ctx.drawImage(cached('knot' + w + 'x' + h + ':' + Math.round((night || 0) * 10), w, h + 2, function (g) {
      var t = ['#3a2216', '#5a3824', '#7a5236', '#9a6e4a', '#c29468'].map(function (c) { return tint(c, night || 0); });
      shade(g, w / 2, h, w / 2, h, t, [-0.15, 0.25, 0.6, 0.85], null, h + 2);
      g.fillStyle = t[0]; ell(g, w / 2 + 1, h * 0.55, w * 0.18, h * 0.22);
      g.fillStyle = t[1]; ell(g, w / 2 + 1, h * 0.55, w * 0.28, h * 0.32); g.fillStyle = t[0]; ell(g, w / 2 + 1, h * 0.58, w * 0.14, h * 0.16);
      g.fillStyle = t[4]; g.fillRect(Math.round(w * 0.3), Math.round(h * 0.25), 2, 1);
    }), Math.round(x), Math.round(y));
  }

  /* дупло в стволе — финиш второго уровня; вход по центру x − 20, как у муравейника */
  function drawHollow(ctx, x, gy, H, night) {
    x = Math.round(x);
    var spr = cached('hollow' + H + ':' + Math.round(night * 10), 100, H, function (g) {
      var t = ['#2a1810', '#3e2518', '#5a3824', '#74492e', '#93633f'].map(function (c) { return tint(c, night); });
      for (var c = 0; c < 92; c++) {
        var nx = (c - 46) / 46, v = -nx * 0.7 + Math.sqrt(Math.max(0, 1 - nx * nx)) * 0.5;
        for (var y = 0; y < H; y += 2) {
          var vv = v + (bayer(c, y) - 0.5) * 0.18 + (noise(c / 3 + y / 40) - 0.5) * 0.25, ti = vv < -0.2 ? 0 : vv < 0.1 ? 1 : vv < 0.4 ? 2 : vv < 0.62 ? 3 : 4;
          g.fillStyle = t[ti]; g.fillRect(c + 4, y, 1, 2);
        }
      }
      /* трещины коры */
      g.fillStyle = t[0];
      for (var i = 0; i < 12; i++) { var cx = 8 + Math.round(hash(i * 3.3) * 84), cy = Math.round(hash(i * 5.1) * H); line(g, cx, cy, cx + Math.round(hash(i) * 4 - 2), cy + 18 + Math.round(hash(i * 2) * 20)); }
      /* наплыв коры у входа */
      shade(g, 30, gy - 30, 18, 33, t, [-0.25, 0.05, 0.35, 0.65], null, gy);
      /* вход — арка до уровня ветки, внутри тёплый свет */
      var ex = 30, ery = 26;
      for (var yy = gy - ery; yy < gy; yy++) {
        var dy = (yy + 0.5 - gy) / ery, w = 13 * Math.sqrt(Math.max(0, 1 - dy * dy));
        g.fillStyle = '#120a08'; g.fillRect(Math.round(ex - w), yy, Math.round(w * 2), 1);
      }
      g.fillStyle = 'rgba(255,170,80,' + (0.18 + night * 0.25).toFixed(2) + ')'; ell(g, ex + 3, gy - 6, 6, 6);
      g.fillStyle = t[4]; line(g, ex - 13, gy - 1, ex - 10, gy - 18); line(g, ex - 9, gy - 21, ex + 2, gy - 26);
      /* мох и гриб-трутовик */
      g.fillStyle = tint('#6b8b4b', night); g.fillRect(60, gy - 70, 14, 2); g.fillRect(62, gy - 72, 8, 2);
      shade(g, 70, gy - 44, 12, 4, ['#7a4a22', '#b07a3a', '#e0b070', '#f4d8a0'].map(function (c) { return tint(c, night); }), [-0.2, 0.3, 0.7], null, gy - 43);
    });
    ctx.drawImage(spr, x - 50, 0);
  }

  /* большая оса-погоня: смотрит вправо (на муравья), 46×32, два кадра крыльев */
  function drawBigWasp(ctx, x, y, frame, flip) {
    var spr = cached('bigwasp' + frame, 46, 32, function (g) {
      var Y = ['#8a5200', '#c88400', '#f0b000', '#ffd23f', '#fff0a0'], K = ['#08060c', '#140f1e', '#241c33', '#3f3452', '#6e6088'];
      /* дальнее крыло */
      g.fillStyle = 'rgba(200,225,255,.45)';
      if (frame) ell(g, 19, 6, 11, 4); else ell(g, 21, 11, 12, 2.6);
      /* брюшко с полосами и жалом */
      shade(g, 13, 19, 12, 8, Y, [-0.25, 0.1, 0.45, 0.8]);
      g.save(); g.beginPath(); [[5, 3], [10, 3], [15, 3], [20, 2]].forEach(function (b) { g.rect(b[0], 0, b[1], 32); }); g.clip();
      shade(g, 13, 19, 12, 8, K, [-0.25, 0.1, 0.45, 0.8]);
      g.restore();
      g.fillStyle = K[0]; g.fillRect(0, 20, 3, 1); g.fillRect(0, 19, 1, 1);
      /* грудь и голова */
      g.fillStyle = K[1]; g.fillRect(24, 15, 3, 3);
      shade(g, 30, 14, 6, 6, K, [-0.2, 0.2, 0.5, 0.8]);
      g.fillStyle = Y[3]; g.fillRect(28, 9, 4, 1); g.fillRect(31, 17, 2, 1);
      shade(g, 39, 14, 5, 5.5, Y, [-0.25, 0.1, 0.5, 0.82]);
      g.fillStyle = K[0]; ell(g, 40.5, 12.5, 2.4, 3.2);
      g.fillStyle = '#ffffff'; g.fillRect(40, 11, 1, 1);
      g.fillStyle = K[1]; g.fillRect(42, 17, 3, 1); g.fillRect(44, 18, 1, 2); g.fillRect(42, 19, 2, 1);
      line(g, 39, 9, 41, 4); line(g, 41, 4, 45, 3);
      /* лапки */
      g.fillStyle = K[2];
      line(g, 26, 19, 23, 25); line(g, 23, 25, 24, 29); line(g, 29, 20, 28, 26); line(g, 28, 26, 30, 30); line(g, 32, 19, 34, 25); line(g, 34, 25, 36, 28);
      g.fillStyle = Y[2]; g.fillRect(24, 29, 1, 1); g.fillRect(30, 30, 1, 1); g.fillRect(36, 28, 1, 1);
      /* ближнее крыло с прожилкой */
      g.fillStyle = 'rgba(225,240,255,.6)';
      if (frame) ell(g, 22, 5, 11, 4.5); else ell(g, 22, 12, 12, 3);
      g.fillStyle = 'rgba(150,180,220,.9)';
      if (frame) line(g, 30, 8, 13, 4); else line(g, 30, 11, 11, 12);
    });
    x = Math.round(x); y = Math.round(y);
    if (flip) { ctx.save(); ctx.translate(x + 46, y); ctx.scale(-1, 1); ctx.drawImage(spr, 0, 0); ctx.restore(); }
    else ctx.drawImage(spr, x, y);
  }

  /* ---------- уровень 3: ручей, ямка муравьиного льва ---------- */
  /* ручей шириной w: вода от gy+6 до низа экрана, откосы, камыш и лунная дорожка.
     front — только толща воды поверх утонувшего муравья */
  function drawStream(ctx, x, gy, w, H, time, night, front) {
    x = Math.round(x);
    var top = gy + 4;
    var deep = tint('#0b2240', night * 0.4), mid = tint('#1a4778', night * 0.4), hi = tint('#4f93cc', night * 0.4);
    var foam = tint('#d8ecff', night * 0.3), moon = '#f4ead0';
    if (front) {
      ctx.save(); ctx.globalAlpha = 0.82;
      ctx.fillStyle = mid; ctx.fillRect(x + 6, top, w - 12, H - top);
      ctx.restore();
      ctx.fillStyle = hi; ctx.fillRect(x + 6, top, w - 12, 1);
      return;
    }
    /* яма и вода */
    ctx.fillStyle = tint('#4a3020', night); ctx.fillRect(x, gy - 2, w, top - gy + 2);
    ctx.fillStyle = tint('#2a1a10', night); ctx.fillRect(x, top - 1, w, 1);
    for (var y = top; y < H; y++) {
      var f = (y - top) / Math.max(1, H - top);
      for (var i = 0; i < w; i += 1) {
        ctx.fillStyle = bayer(i, y) < f * 1.6 ? deep : mid;
        ctx.fillRect(x + i, y, 1, 1);
      }
    }
    /* рябь на поверхности и блики */
    ctx.fillStyle = hi; ctx.fillRect(x, top, w, 1);
    for (i = 0; i < w; i++) {
      var s = Math.sin(time * 3 + i * 0.55) + Math.sin(time * 1.7 - i * 0.23);
      if (s > 1.2) { ctx.fillStyle = foam; ctx.fillRect(x + i, top, 1, 1); }
      if (s < -1.3) { ctx.fillStyle = hi; ctx.fillRect(x + i, top + 3 + Math.round(hash(i) * 4), 2, 1); }
    }
    /* лунная дорожка */
    if (night > 0.4) {
      var mx = x + Math.round(w * 0.55);
      for (y = top + 2; y < Math.min(H, top + 40); y += 3) {
        var len = Math.max(1, Math.round(5 - (y - top) / 10 + Math.sin(time * 4 + y) * 1.5));
        ctx.fillStyle = 'rgba(244,234,208,' + (0.75 - (y - top) / 60).toFixed(2) + ')';
        ctx.fillRect(mx - Math.round(len / 2) + Math.round(Math.sin(time * 2 + y * 0.7)), y, len, 1);
      }
      ctx.fillStyle = moon; ctx.fillRect(mx - 1, top + 1, 3, 1);
    }
    /* откосы берегов */
    var bank = tint('#4a3020', night), bankHi = tint('#7a5636', night), grass = tint('#3f8540', night);
    for (i = 0; i < 7; i++) {
      ctx.fillStyle = bank;
      ctx.fillRect(x + i, gy + i, 1, top + 3 - gy - i + (6 - i));
      ctx.fillRect(x + w - 1 - i, gy + i, 1, top + 3 - gy - i + (6 - i));
      ctx.fillStyle = bankHi; ctx.fillRect(x + i, gy + i, 1, 1); ctx.fillRect(x + w - 1 - i, gy + i, 1, 1);
    }
    ctx.fillStyle = grass; ctx.fillRect(x - 2, gy, 3, 2); ctx.fillRect(x + w - 1, gy, 3, 2);
    /* камыш на берегах */
    [[-4, 22, 0], [-1, 17, 1.3], [w + 1, 20, 2.1], [w + 4, 15, 0.7]].forEach(function (r) {
      var rx = x + r[0], sway = Math.round(Math.sin(time * 1.4 + r[2]) * 1);
      ctx.fillStyle = tint('#2f6a34', night); ctx.fillRect(rx, gy - r[1] + 5, 1, r[1] - 5);
      ctx.fillStyle = tint('#4f9a48', night); ctx.fillRect(rx - 1, gy - 6, 1, 6);
      ctx.fillStyle = tint('#5a3420', night); ctx.fillRect(rx + sway - 1, gy - r[1], 3, 6);
      ctx.fillStyle = tint('#8a5634', night); ctx.fillRect(rx + sway - 1, gy - r[1], 1, 5);
      ctx.fillStyle = tint('#2f6a34', night); ctx.fillRect(rx + sway, gy - r[1] - 3, 1, 3);
    });
  }

  /* ямка-воронка муравьиного льва; shake — дрожь песка перед броском */
  var SAND = ['#5a3e22', '#86643c', '#b08a58', '#d6b47e', '#f0d8a4'];
  function drawPit(ctx, x, gy, w, night, shake) {
    x = Math.round(x) + (shake ? Math.round(shake) : 0);
    var t = SAND.map(function (c) { return tint(c, night); });
    for (var i = 0; i < w; i++) {
      var u = (i + 0.5) / w * 2 - 1, a = Math.abs(u);
      var depth = Math.round((1 - a) * 11);
      var rim = Math.round(Math.max(0, 1 - Math.abs(a - 0.82) / 0.2) * 3);
      if (rim) { ctx.fillStyle = t[3]; ctx.fillRect(x + i, gy - rim, 1, rim); ctx.fillStyle = t[4]; ctx.fillRect(x + i, gy - rim, 1, 1); }
      ctx.fillStyle = t[2]; ctx.fillRect(x + i, gy - 1, 1, 3);
      if (depth > 0) {
        ctx.fillStyle = u < 0 ? t[2] : t[1]; ctx.fillRect(x + i, gy, 1, depth + 2);
        ctx.fillStyle = t[0]; ctx.fillRect(x + i, gy + depth, 1, 2);
        if (bayer(i, gy + depth - 1) > 0.5) { ctx.fillStyle = t[1]; ctx.fillRect(x + i, gy + depth - 1, 1, 1); }
      }
      if (hash(i * 3.7) > 0.8) { ctx.fillStyle = t[4]; ctx.fillRect(x + i, gy + Math.round(hash(i) * depth), 1, 1); }
    }
  }
  /* муравьиный лев: личинка с огромными серповидными челюстями, вид спереди.
     up — насколько высунулся (0…1), open — челюсти раскрыты */
  function drawAntlion(ctx, cx, gy, up, open, night) {
    if (up <= 0) return;
    var spr = cached('antlion' + (open ? 1 : 0) + ':' + Math.round(night * 10), 56, 46, function (g) {
      var J = ['#2a120a', '#5a2c12', '#8a4a20', '#c8823e', '#f0c080'].map(function (c) { return tint(c, night * 0.4); });
      var B = ['#3e2a18', '#6a4a2a', '#8e6a40', '#b89260', '#dcc08a'].map(function (c) { return tint(c, night * 0.4); });
      /* челюсти-серпы: от головы в стороны, потом вверх и внутрь; зубцы смотрят внутрь */
      function jaw(s) {
        var ax = 28 + s * 9, bx = 28 + s * (open ? 22 : 18), cx2 = 28 + s * (open ? 19 : 12), tx = 28 + s * (open ? 11 : 2);
        g.fillStyle = J[0]; line(g, ax, 33, bx, 21, 4); line(g, bx, 21, cx2, 8, 3); line(g, cx2, 8, tx, 2, 2);
        g.fillStyle = J[2]; line(g, ax, 32, bx, 20, 2); line(g, bx, 20, cx2, 8, 2); line(g, cx2, 7, tx, 2);
        g.fillStyle = J[3]; line(g, ax + s, 31, bx + s, 20); line(g, bx, 18, cx2 + s, 9);
        g.fillStyle = J[4]; g.fillRect(tx, 2, 1, 1); g.fillRect(bx + s, 20, 1, 1);
        /* зубцы */
        g.fillStyle = '#f4e6c8';
        [[0.25, 3], [0.55, 3], [0.8, 2]].forEach(function (tt) {
          var px = Math.round(bx + (cx2 - bx) * tt[0]), py = Math.round(21 + (8 - 21) * tt[0]);
          g.fillRect(s > 0 ? px - tt[1] : px + 1, py, tt[1], 1);
        });
      }
      jaw(-1); jaw(1);
      /* голова, покрытая щетинками */
      shade(g, 28, 38, 16, 9, B, [-0.2, 0.15, 0.5, 0.82]);
      shade(g, 28, 34, 9, 5, B, [-0.1, 0.3, 0.6, 0.88]);
      g.fillStyle = B[0];
      [[15, 35], [18, 32], [38, 32], [41, 35], [22, 41], [34, 41], [28, 30], [13, 39], [43, 39]].forEach(function (p) { g.fillRect(p[0], p[1], 1, 2); });
      g.fillStyle = B[1]; g.fillRect(24, 37, 2, 1); g.fillRect(31, 38, 2, 1); g.fillRect(27, 40, 2, 1);
      /* глазки на бугорках */
      [[19, 32], [35, 32]].forEach(function (e) {
        g.fillStyle = B[3]; g.fillRect(e[0] - 1, e[1] - 1, 4, 4);
        g.fillStyle = '#100806'; g.fillRect(e[0], e[1], 2, 2);
        g.fillStyle = '#ffe0a0'; g.fillRect(e[0], e[1], 1, 1);
      });
    });
    var h = Math.round(40 * up);
    ctx.save(); ctx.beginPath(); ctx.rect(Math.round(cx) - 30, 0, 60, gy + 4); ctx.clip();
    ctx.drawImage(spr, Math.round(cx) - 28, gy + 2 - h);
    ctx.restore();
  }

  /* планшет в лапах у сидящего муравья: на экране крутится мини-игра */
  function drawTablet(ctx, x, y, time) {
    x = Math.round(x); y = Math.round(y);
    ctx.fillStyle = 'rgba(120,210,255,.08)'; disc(ctx, x + 6, y + 8, 16);
    ctx.fillStyle = 'rgba(120,210,255,.12)'; disc(ctx, x + 6, y + 8, 10);
    ctx.fillStyle = '#16121f'; ctx.fillRect(x, y, 13, 17);
    ctx.fillStyle = '#4a4262'; ctx.fillRect(x, y, 13, 1); ctx.fillRect(x, y, 1, 17);
    ctx.fillStyle = '#6a6286'; ctx.fillRect(x + 5, y + 15, 3, 1);
    var sx = x + 2, sy = y + 2;
    ctx.fillStyle = '#5ab8f0'; ctx.fillRect(sx, sy, 9, 12);
    ctx.fillStyle = '#8ad4ff'; ctx.fillRect(sx, sy, 9, 4);
    ctx.fillStyle = '#58b84a'; ctx.fillRect(sx, sy + 8, 9, 1);
    ctx.fillStyle = '#7a4a2a'; ctx.fillRect(sx, sy + 9, 9, 3);
    var ph = (time * 0.9) % 1, ox = sx + 8 - Math.floor(ph * 10);
    var j = (ph > 0.38 && ph < 0.7) ? Math.sin((ph - 0.38) * Math.PI / 0.32) : 0;
    if (ox >= sx) { ctx.fillStyle = '#8a8494'; ctx.fillRect(ox, sy + 7, 1, 1); }
    ctx.fillStyle = '#ffffff'; if (Math.floor(time * 2) % 2) ctx.fillRect(sx + 6, sy + 3, 1, 1);
    ctx.fillStyle = '#120d18'; ctx.fillRect(sx + 2, sy + 6 - Math.round(j * 3), 3, 2);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(sx + 1, sy + 1, 2, 1);
  }

  P.art = {
    drawStream: drawStream, drawPit: drawPit, drawAntlion: drawAntlion, drawTablet: drawTablet,
    hex: hex, mix: mix, css: css, clamp: clamp, smooth: smooth, hash: hash, noise: noise, bayer: bayer,
    palette: palette, tint: tint, disc: disc, line: line, ell: ell, shade: shade, sprite: sprite, digits: digits, cached: cached,
    drawWorld: drawWorld, drawAnt: drawAnt, drawAntSit: drawAntSit, antW: ANT_W, antH: ANT_H, drawSign: drawSign, drawFlag: drawFlag, drawTent: drawTent,
    drawLog: drawLog, drawFire: drawFire, drawCampDark: drawCampDark, drawFireflies: drawFireflies,
    drawRock: drawRock, drawToadstool: drawToadstool, drawTwig: drawTwig, drawCone: drawCone, drawHole: drawHole, drawStump: drawStump, drawAcorn: drawAcorn, drawFood: drawFood, foodIcon: foodIcon, foodKinds: FOOD_KINDS, drawDecor: drawDecor, drawRain: drawRain, holeD: HOLE_D, twigW: TWIG_W, twigH: TWIG_H, drawWasp: drawWasp, drawSpider: drawSpider, drawSugar: drawSugar, drawAnthill: drawAnthill,
    drawBranchWorld: drawBranchWorld, drawKnot: drawKnot, drawHollow: drawHollow, drawBigWasp: drawBigWasp
  };
})();
