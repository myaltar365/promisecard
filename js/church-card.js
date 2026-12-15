/* promisecard.co for churches: one renderer for the church's promise card, its face-down back,
   the shareable story image, the 16:9 QR slide and the QR code itself. Used by the church page
   (promisecard.co/<church>) and the church dashboard (promisecard.co/churches). */
(function () {
  const INK = '#1d1a2e';
  const FONTS = ['400 40px "PC Sans"', 'italic 400 40px "PC Sans"', '500 40px "PC Sans"', '400 40px "PC Serif"', 'italic 400 40px "PC Serif"', '400 40px "PC Mono"'];
  const fontsReady = () => (document.fonts ? Promise.all(FONTS.map((f) => document.fonts.load(f))).catch(() => {}) : Promise.resolve());
  const imgCache = new Map();
  function loadImg(src) {
    if (!src) return Promise.resolve(null);
    if (!imgCache.has(src)) imgCache.set(src, new Promise((res) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }));
    return imgCache.get(src);
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function cover(ctx, im, x, y, w, h) { const s = Math.max(w / im.width, h / im.height), dw = im.width * s, dh = im.height * s; ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); }
  function contain(ctx, im, x, y, maxW, maxH, alignRight) { const s = Math.min(maxW / im.width, maxH / im.height), w = im.width * s, h = im.height * s; ctx.drawImage(im, alignRight ? x + maxW - w : x + (maxW - w) / 2, y, w, h); return { w, h }; }
  function wrap(ctx, text, maxW) {
    const words = String(text).split(/\s+/).filter(Boolean), lines = []; let line = '';
    for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width <= maxW || !line) line = t; else { lines.push(line); line = w; } }
    if (line) lines.push(line); return lines;
  }
  // sentence case for headlines: a title typed in capitals becomes "Your labour in the Lord is not in vain";
  // names of God stay capitalised, and the first letter is always a capital
  function sentenceCase(s) {
    let x = String(s || '').trim(); if (!x) return x;
    if (!/[a-z]/.test(x)) {
      x = x.toLowerCase();
      for (const [re, w] of [[/\bi\b/g, 'I'], [/\bgod\b/g, 'God'], [/\blord\b/g, 'Lord'], [/\bjesus\b/g, 'Jesus'], [/\bchrist\b/g, 'Christ'], [/\bholy spirit\b/g, 'Holy Spirit'], [/\byahweh\b/g, 'Yahweh'], [/\bscripture\b/g, 'Scripture']]) x = x.replace(re, w);
    }
    return x.replace(/^([^A-Za-z]*)([a-z])/, (m, p, c) => p + c.toUpperCase());
  }
  // a promise headline in the app's poster style: last word in (italic brackets)
  function titleLines(ctx, title, size, maxW) {
    const words = sentenceCase(title).replace(/’/g, "'").split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    words[words.length - 1] = '(' + words[words.length - 1] + ')';
    const lines = []; let cur = [];
    const w = (arr) => { ctx.font = `400 ${size}px "PC Sans"`; return arr.reduce((s, x, i) => s + ctx.measureText(x + (i ? ' ' : '')).width, 0); };
    for (const x of words) { if (cur.length && w([...cur, x]) > maxW) { lines.push(cur); cur = [x]; } else cur.push(x); }
    if (cur.length) lines.push(cur); return lines;
  }
  function drawTitle(ctx, lines, x, y, size, color) {
    ctx.fillStyle = color; ctx.textBaseline = 'alphabetic';
    lines.forEach((ln, li) => {
      let cx = x + (li % 2 ? size * 0.32 : 0);
      ln.forEach((word, wi) => {
        const it = word.startsWith('(') || wi % 3 === 1;
        ctx.font = `${it ? 'italic ' : ''}400 ${size}px "PC Sans"`;
        const t = (wi ? ' ' : '') + word; ctx.fillText(t, cx, y + size * 0.86 + li * size * 0.92); cx += ctx.measureText(t).width;
      });
    });
    return y + lines.length * size * 0.92;
  }
  const W = 1200, H = 757;
  /* the card itself. d: {bg, logo, title, body, ref, side:'front'|'back', year, name}; bg/logo are loaded images or null */
  function drawCard(ctx, d, ox = 0, oy = 0, scale = 1) {
    ctx.save(); ctx.translate(ox, oy); ctx.scale(scale, scale);
    rr(ctx, 0, 0, W, H, 54); ctx.clip();
    const dark = !!d.bg;
    if (d.bg) cover(ctx, d.bg, 0, 0, W, H);
    else if (d.soft) cover(ctx, d.soft, 0, 0, W, H);
    else { const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#d9b8ff'); g.addColorStop(1, '#8c7cf0'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    const pad = 64, ink = dark ? '#ffffff' : INK;
    if (d.side === 'back') {
      ctx.fillStyle = dark ? 'rgba(12,10,24,.55)' : 'rgba(255,255,255,.35)'; ctx.fillRect(0, 0, W, H);
      let y = 150;
      if (d.logo) { const s = contain(ctx, d.logo, W / 2 - 230, 110, 460, 230); y = 110 + s.h + 50; } else y = 230;
      ctx.textAlign = 'center'; ctx.fillStyle = ink; ctx.font = '400 72px "PC Sans"';
      const t1 = 'Your promise for ', yr = '(' + (d.year || '2027') + ')';
      const w1 = ctx.measureText(t1).width; ctx.font = 'italic 400 72px "PC Sans"'; const w2 = ctx.measureText(yr).width;
      ctx.textAlign = 'left'; ctx.font = '400 72px "PC Sans"'; ctx.fillText(t1, W / 2 - (w1 + w2) / 2, y + 60);
      ctx.font = 'italic 400 72px "PC Sans"'; ctx.fillText(yr, W / 2 - (w1 + w2) / 2 + w1, y + 60);
      ctx.textAlign = 'center'; ctx.font = '400 26px "PC Mono"'; ctx.fillStyle = dark ? 'rgba(255,255,255,.8)' : 'rgba(29,26,46,.7)';
      ctx.fillText(String(d.name || '').toUpperCase(), W / 2, H - 70); ctx.textAlign = 'left';
      ctx.restore(); return;
    }
    if (dark) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(10,8,20,.45)'); g.addColorStop(.45, 'rgba(10,8,20,.18)'); g.addColorStop(1, 'rgba(10,8,20,.72)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    else { const g = ctx.createLinearGradient(0, H * .5, 0, H); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.4)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    // church logo, top right
    let logoBox = { w: 0, h: 0 };
    if (d.logo) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 18; logoBox = contain(ctx, d.logo, W - pad - 190, pad - 6, 190, 110, true); ctx.restore(); }
    // footer
    ctx.fillStyle = ink; ctx.font = '400 26px "PC Mono"'; ctx.fillText(String(d.ref || '').toUpperCase(), pad, H - 52);
    ctx.font = '500 28px "PC Sans"'; const brand = 'promisecard.co'; ctx.fillText(brand, W - pad - ctx.measureText(brand).width, H - 52);
    // headline
    let top = pad;
    if (d.title) {
      let size = 92, lines; const maxW = W - pad * 2 - (logoBox.w ? logoBox.w + 30 : 0);
      for (; size >= 54; size -= 4) { lines = titleLines(ctx, d.title, size, maxW); if (lines.length <= 3) break; }
      top = drawTitle(ctx, lines, pad, pad - 8, size, ink) + 24;
    } else top = pad + (logoBox.h ? logoBox.h + 24 : 0);
    // verse: as large as fits between the headline and the footer
    const bottom = H - 96, maxW = W - pad * 2; let vs = d.title ? 44 : 54, lines;
    for (; vs >= 20; vs -= 2) { ctx.font = `400 ${vs}px "PC Serif"`; lines = wrap(ctx, d.body || '', maxW); if (lines.length * vs * 1.22 <= bottom - top) break; }
    ctx.font = `400 ${vs}px "PC Serif"`; ctx.fillStyle = ink;
    let y = bottom - lines.length * vs * 1.22 + vs * .9;
    for (const ln of lines) { ctx.fillText(ln, pad, y); y += vs * 1.22; }
    ctx.restore();
  }
  function cardCanvas(canvas, d, scale = 1) { canvas.width = W * scale; canvas.height = H * scale; const ctx = canvas.getContext('2d'); ctx.clearRect(0, 0, canvas.width, canvas.height); drawCard(ctx, d, 0, 0, scale); }

  function qrMatrix(text) { const q = window.qrcode(0, 'H'); q.addData(text); q.make(); const n = q.getModuleCount(); return { n, dark: (r, c) => q.isDark(r, c) }; }
  // plain square modules with a 4-module quiet zone: the most reliable to scan from a projector or a phone screen
  function drawQR(ctx, text, x, y, size, color = INK, light = '#ffffff') {
    const m = qrMatrix(text), quiet = 4, cell = size / (m.n + quiet * 2);
    ctx.fillStyle = light; ctx.fillRect(x, y, size, size); ctx.fillStyle = color;
    for (let r = 0; r < m.n; r++) for (let c = 0; c < m.n; c++) if (m.dark(r, c)) {
      const x0 = Math.floor(x + (c + quiet) * cell), y0 = Math.floor(y + (r + quiet) * cell);
      ctx.fillRect(x0, y0, Math.ceil(x + (c + quiet + 1) * cell) - x0, Math.ceil(y + (r + quiet + 1) * cell) - y0);
    }
  }
  /* the 16:9 slide: church logo + "Scan to get your promise card for 2027" on one side, the QR code on the other */
  async function slide(d) {
    await fontsReady();
    const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080; const ctx = cv.getContext('2d');
    const bg = await loadImg(d.bg), logo = await loadImg(d.logo), dark = !!bg;
    if (bg) { cover(ctx, bg, 0, 0, 1920, 1080); ctx.fillStyle = 'rgba(12,10,24,.66)'; ctx.fillRect(0, 0, 1920, 1080); }
    else { ctx.fillStyle = '#f3f2f6'; ctx.fillRect(0, 0, 1920, 1080); const a = ctx.createRadialGradient(0, 0, 0, 0, 0, 1100); a.addColorStop(0, 'rgba(255,170,200,.55)'); a.addColorStop(1, 'rgba(255,170,200,0)'); ctx.fillStyle = a; ctx.fillRect(0, 0, 1920, 1080); const b = ctx.createRadialGradient(1920, 200, 0, 1920, 200, 1100); b.addColorStop(0, 'rgba(150,205,255,.55)'); b.addColorStop(1, 'rgba(150,205,255,0)'); ctx.fillStyle = b; ctx.fillRect(0, 0, 1920, 1080); }
    const ink = dark ? '#ffffff' : INK, soft = dark ? 'rgba(255,255,255,.78)' : 'rgba(29,26,46,.7)';
    const size = 104, words = `Scan to get your promise card for ${d.year || '2027'}`.split(' ');
    ctx.font = `400 ${size}px "PC Sans"`; const lines = []; let ln = '';
    for (const w of words) { const t2 = ln ? ln + ' ' + w : w; if (ctx.measureText(t2).width > 900 && ln) { lines.push(ln); ln = w; } else ln = t2; } if (ln) lines.push(ln);
    const ls = logo ? Math.min(440 / logo.width, 220 / logo.height) : 0, lh = logo ? logo.height * ls : 0;
    const blockH = (logo ? lh + 56 : 0) + 40 + 30 + lines.length * size * 1.0 + 40 + 44;
    let y = Math.max(80, (1080 - blockH) / 2);
    if (logo) { ctx.drawImage(logo, 140, y, logo.width * ls, lh); y += lh + 56; }
    ctx.fillStyle = soft; ctx.font = '400 34px "PC Mono"'; ctx.fillText(String(d.name || '').toUpperCase(), 140, y + 30); y += 70;
    ctx.fillStyle = ink;
    lines.forEach((l, i2) => { const by = y + size * .86 + i2 * size;
      if (i2 === lines.length - 1) { const parts = l.split(' '), yr = parts.pop(), head = parts.join(' ') + (parts.length ? ' ' : ''); ctx.font = `400 ${size}px "PC Sans"`; ctx.fillText(head, 140, by); const hw = ctx.measureText(head).width; ctx.font = `italic 400 ${size}px "PC Sans"`; ctx.fillText('(' + yr + ')', 140 + hw, by); }
      else { ctx.font = `400 ${size}px "PC Sans"`; ctx.fillText(l, 140, by); } });
    y += lines.length * size + 64;
    ctx.fillStyle = soft; ctx.font = '400 40px "PC Serif"'; ctx.fillText('A promise from the Bible, just for you.', 140, y);
    // QR panel
    const px = 1150, ps = 640, py = (1080 - ps - 100) / 2;
    ctx.save(); ctx.shadowColor = 'rgba(20,10,40,.35)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 20; rr(ctx, px, py, ps, ps, 56); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.restore();
    drawQR(ctx, d.qr || d.url, px + 20, py + 20, ps - 40);
    ctx.textAlign = 'center'; ctx.fillStyle = ink; ctx.font = '500 40px "PC Sans"'; ctx.fillText(d.url.replace(/^https?:\/\//, ''), px + ps / 2, py + ps + 80);
    ctx.textAlign = 'left';
    return cv;
  }
  async function qrPng(url) { const cv = document.createElement('canvas'); cv.width = cv.height = 1200; const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 1200, 1200); drawQR(ctx, url, 0, 0, 1200); return cv; }
  /* a story-size image of the card to save or share */
  /* the main colour of an image: the most common colourful shade, darkened until white text reads clearly on it */
  const colourCache = new WeakMap();
  function primaryColour(im) {
    if (!im) return null; if (colourCache.has(im)) return colourCache.get(im);
    let out = '#1d1a2e';
    try {
      const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d', { willReadFrequently: true }); cover(x, im, 0, 0, 64, 64);
      const px = x.getImageData(0, 0, 64, 64).data, bins = new Map();
      for (let i = 0; i < px.length; i += 4) {
        const r = px[i], g = px[i + 1], b = px[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
        const key = (r >> 5) << 6 | (g >> 5) << 3 | (b >> 5), w = 0.25 + sat * 2 + (mx < 24 || mn > 235 ? -0.2 : 0);
        const e = bins.get(key) || { w: 0, r: 0, g: 0, b: 0, n: 0 }; e.w += w; e.r += r; e.g += g; e.b += b; e.n++; bins.set(key, e);
      }
      let best = null; for (const e of bins.values()) if (!best || e.w > best.w) best = e;
      let r = best.r / best.n, g = best.g / best.n, b = best.b / best.n;
      const lum = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      for (let k = 0; k < 20 && (1.05 / (0.2126 * lum(r) + 0.7152 * lum(g) + 0.0722 * lum(b) + 0.05)) < 7; k++) { r *= 0.88; g *= 0.88; b *= 0.88; }
      out = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
    } catch (e) {}
    colourCache.set(im, out); return out;
  }
  async function story(d) {
    await fontsReady();
    const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1920; const ctx = cv.getContext('2d');
    const dark = !!d.bg;
    if (d.bg) { // the church's main colour at the top, deepening to a dark shade of it at the bottom
      const m = primaryColour(d.bg).match(/\d+/g).map(Number), sh = (k) => `rgb(${m.map((v) => Math.round(v * k)).join(',')})`;
      const g = ctx.createLinearGradient(0, 0, 0, 1920); g.addColorStop(0, sh(1)); g.addColorStop(0.55, sh(0.72)); g.addColorStop(1, sh(0.32));
      ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1920);
      const glow = ctx.createRadialGradient(540, 1060, 0, 540, 1060, 900); glow.addColorStop(0, 'rgba(255,255,255,.10)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, 1080, 1920); }
    else { ctx.fillStyle = '#f3f2f6'; ctx.fillRect(0, 0, 1080, 1920); const a = ctx.createRadialGradient(0, 0, 0, 0, 0, 1000); a.addColorStop(0, 'rgba(255,170,200,.6)'); a.addColorStop(1, 'rgba(255,170,200,0)'); ctx.fillStyle = a; ctx.fillRect(0, 0, 1080, 1920); }
    const ink = dark ? '#fff' : INK;
    const ls = d.logo ? Math.min(380 / d.logo.width, 190 / d.logo.height) : 0, lh = d.logo ? d.logo.height * ls : 0, cardH = 960 / W * H;
    const blockH = (d.logo ? lh + 64 : 0) + 64 + 64 + cardH + 150;
    let y = Math.max(90, (1920 - blockH) / 2);
    if (d.logo) { ctx.drawImage(d.logo, 540 - d.logo.width * ls / 2, y, d.logo.width * ls, lh); y += lh + 64; }
    // one line, smaller: "my promise for (2027)"
    const t1 = 'My promise for ', t2 = '(' + (d.year || '2027') + ')';
    ctx.fillStyle = ink; ctx.textAlign = 'left';
    ctx.font = '400 54px "PC Sans"'; const w1 = ctx.measureText(t1).width; ctx.font = 'italic 400 54px "PC Sans"'; const w2 = ctx.measureText(t2).width;
    ctx.font = '400 54px "PC Sans"'; ctx.fillText(t1, 540 - (w1 + w2) / 2, y + 48); ctx.font = 'italic 400 54px "PC Sans"'; ctx.fillText(t2, 540 - (w1 + w2) / 2 + w1, y + 48);
    y += 64 + 64;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 24; drawCard(ctx, { ...d, side: 'front' }, 60, y, 960 / W); ctx.restore();
    y += cardH + 120;
    ctx.textAlign = 'center'; ctx.fillStyle = ink; ctx.font = '400 40px "PC Sans"'; ctx.fillText('Get yours at ' + String(d.url || 'promisecard.co').replace(/^https?:\/\//, ''), 540, y);
    ctx.textAlign = 'left';
    return cv;
  }
  window.ChurchCard = { sentenceCase, W, H, loadImg, fontsReady, drawCard, cardCanvas, slide, qrPng, story };
})();
