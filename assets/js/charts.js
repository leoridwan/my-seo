/* my-seo — tiny dependency-free canvas charts (line / bar / donut). */
(function (global) {
  'use strict';
  function setup(canvas, h) {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || canvas.parentElement.clientWidth || 600;
    canvas.width = w * dpr; canvas.height = (h || 220) * dpr;
    canvas.style.height = (h || 220) + 'px';
    const ctx = canvas.getContext('2d'); ctx.scale(dpr, dpr);
    return { ctx, w, h: h || 220 };
  }
  function lineChart(id, labels, values, color) {
    const c = document.getElementById(id); if (!c) return;
    const { ctx, w, h } = setup(c, 220);
    const pad = { l: 44, r: 12, t: 14, b: 26 };
    const max = Math.max.apply(null, values) * 1.15 || 1, min = 0;
    const X = i => pad.l + i * (w - pad.l - pad.r) / (values.length - 1);
    const Y = v => h - pad.b - (v - min) / (max - min) * (h - pad.t - pad.b);
    ctx.strokeStyle = '#e5e7eb'; ctx.fillStyle = '#6b7280'; ctx.font = '11px Inter, sans-serif';
    ctx.lineWidth = 1;
    for (let g = 0; g <= 3; g++) { const y = pad.t + g * (h - pad.t - pad.b) / 3;
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
      ctx.fillText(Math.round(max * (1 - g / 3) / 1000) + 'K', 6, y + 4); }
    labels.forEach((l, i) => { if (i % 2 === 0) ctx.fillText(l, X(i) - 8, h - 8); });
    const grad = ctx.createLinearGradient(0, pad.t, 0, h - pad.b);
    grad.addColorStop(0, (color || '#6366f1') + '55'); grad.addColorStop(1, (color || '#6366f1') + '00');
    ctx.beginPath(); values.forEach((v, i) => i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)));
    ctx.lineTo(X(values.length - 1), h - pad.b); ctx.lineTo(X(0), h - pad.b); ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
    ctx.beginPath(); values.forEach((v, i) => i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)));
    ctx.strokeStyle = color || '#6366f1'; ctx.lineWidth = 2.5; ctx.stroke();
    values.forEach((v, i) => { ctx.beginPath(); ctx.arc(X(i), Y(v), 3, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = color || '#6366f1'; ctx.stroke(); });
  }
  function barChart(id, labels, values, color) {
    const c = document.getElementById(id); if (!c) return;
    const { ctx, w, h } = setup(c, 220);
    const pad = { l: 10, r: 10, t: 14, b: 26 };
    const max = Math.max.apply(null, values) || 1;
    const bw = (w - pad.l - pad.r) / values.length * 0.55;
    values.forEach((v, i) => {
      const x = pad.l + i * (w - pad.l - pad.r) / values.length + ((w - pad.l - pad.r) / values.length - bw) / 2;
      const bh = v / max * (h - pad.t - pad.b);
      ctx.fillStyle = color || '#8b5cf6'; ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x, h - pad.b - bh, bw, bh, [5, 5, 0, 0]) : ctx.rect(x, h - pad.b - bh, bw, bh);
      ctx.fill();
      ctx.fillStyle = '#6b7280'; ctx.font = '10px Inter, sans-serif'; ctx.fillText(labels[i], x - 4, h - 8);
    });
  }
  function donut(id, parts, colors) {
    const c = document.getElementById(id); if (!c) return;
    const { ctx, w, h } = setup(c, 200);
    const cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2 - 14;
    const total = parts.reduce((a, b) => a + b, 0) || 1;
    let a0 = -Math.PI / 2;
    parts.forEach((v, i) => { const a1 = a0 + v / total * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, a0, a1); ctx.closePath();
      ctx.fillStyle = colors[i % colors.length]; ctx.fill(); a0 = a1; });
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.58, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.fillStyle = '#111827'; ctx.font = 'bold 20px Inter, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(Math.round(parts[0] / total * 100) + '%', cx, cy + 7); ctx.textAlign = 'left';
  }
  function ring(id, pct, color) {
    const c = document.getElementById(id); if (!c) return;
    const { ctx, w, h } = setup(c, 160);
    const cx = w / 2, cy = h / 2, r = 58;
    ctx.lineWidth = 13; ctx.strokeStyle = '#e5e7eb';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = color || '#6366f1'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + pct / 100 * Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#111827'; ctx.font = 'bold 26px Inter, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(pct, cx, cy + 9); ctx.textAlign = 'left';
  }
  function sparkline(canvas, values, color) {
    if (!canvas) return; const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 110, h = 34;
    canvas.width = w * dpr; canvas.height = h * dpr; canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d'); ctx.scale(dpr, dpr);
    const max = Math.max.apply(null, values) || 1, min = Math.min.apply(null, values);
    ctx.beginPath();
    values.forEach((v, i) => { const x = i / (values.length - 1) * w, y = h - 4 - (v - min) / ((max - min) || 1) * (h - 8); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.strokeStyle = color || '#6366f1'; ctx.lineWidth = 1.8; ctx.stroke();
  }
  global.MySeoCharts = { lineChart, barChart, donut, ring, sparkline };
})(window);
