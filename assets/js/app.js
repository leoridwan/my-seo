/* my-seo app — routing + all 18 tools. Uses MySeoData (deterministic) + MySeoCharts. */
(function () {
  'use strict';
  const D = window.MySeoData, C = window.MySeoCharts;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function toast(msg) { const t = $('toast'); t.innerHTML = '<div class="toast">' + esc(msg) + '</div>'; setTimeout(() => t.innerHTML = '', 2800); }
  function saveHistory(kind, label, score) {
    try { const h = JSON.parse(localStorage.getItem('myseo_history') || '[]');
      h.unshift({ kind, label, score, date: new Date().toLocaleString() }); localStorage.setItem('myseo_history', JSON.stringify(h.slice(0, 50))); } catch (e) {}
  }
  function getHistory() { try { return JSON.parse(localStorage.getItem('myseo_history') || '[]'); } catch (e) { return []; } }
  function download(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
  function csv(rows) { return rows.map(r => r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\n'); }
  function kdBadge(kd) { return kd <= 30 ? '<span class="badge badge-green">Easy ' + kd + '</span>' : kd <= 60 ? '<span class="badge badge-amber">Medium ' + kd + '</span>' : '<span class="badge badge-red">Hard ' + kd + '</span>'; }
  function table(head, rows) { return '<div style="overflow-x:auto"><table><thead><tr>' + head.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div>'; }
  function kpi(label, value, sub) { return '<div class="card kpi"><span>' + label + '</span><b>' + value + '</b><span style="color:var(--green)">' + (sub || '') + '</span></div>'; }

  /* ---------- Routing ---------- */
  const ROUTES = ['dashboard', 'domain', 'keyword', 'gap', 'serp', 'audit', 'backlinks', 'intersect', 'rank', 'traffic', 'ai', 'content', 'writing', 'ppc', 'local', 'publisher', 'reports', 'generators'];
  function route() {
    const raw = location.hash.replace(/^#\/?/, '');
    const [name, query] = raw.split('?');
    const r = ROUTES.includes(name) ? name : 'dashboard';
    document.querySelectorAll('.tool-panel').forEach(p => p.classList.remove('active'));
    const panel = $('panel-' + r); if (panel) panel.classList.add('active');
    document.querySelectorAll('#sidebar a').forEach(a => a.classList.toggle('active', a.dataset.route === r));
    const params = new URLSearchParams(query || '');
    if (r === 'dashboard') renderDashboard();
    if (r === 'rank') renderRank();
    if (r === 'reports') renderReports();
    if (r === 'domain' && params.get('q')) { $('domainInput').value = params.get('q'); runDomain(); }
    if (r === 'keyword' && params.get('q')) { $('kwInput').value = params.get('q'); runKeywords(); }
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  document.querySelectorAll('#sidebar a').forEach(a => a.addEventListener('click', () => location.hash = '#/' + a.dataset.route));
  $('appSearch').addEventListener('keydown', e => { if (e.key !== 'Enter') return; const q = e.target.value.trim().toLowerCase();
    const map = { audit: 'audit', keyword: 'keyword', backlink: 'backlinks', rank: 'rank', ai: 'ai', serp: 'serp', content: 'content', ppc: 'ppc', local: 'local', gap: 'gap', traffic: 'traffic', report: 'reports', generat: 'generators', domain: 'domain', writing: 'writing', publisher: 'publisher', intersect: 'intersect' };
    const k = Object.keys(map).find(x => q.includes(x)); location.hash = '#/' + (k ? map[k] : 'dashboard'); });

  /* ---------- Dashboard ---------- */
  function renderDashboard() {
    const s = D.domainStats('petcircle.bd');
    $('dashKpis').innerHTML = kpi('Authority Score', s.authority + '/100', '▲ +3 this month') + kpi('Organic Traffic', D.fmt(s.traffic), '▲ 12.4%') + kpi('Ranking Keywords', D.fmt(s.keywords), '▲ 8.1%') + kpi('Backlinks', D.fmt(s.backlinks), '▲ 214 new');
    C.lineChart('dashChart', D.MONTHS, s.trafficSeries, '#6366f1');
    C.ring('dashRing', s.health, '#059669');
    $('dashHealthText').textContent = 'Health score ' + s.health + '/100 — Good. Run a Site Audit for the full fix list.';
    const kws = D.relatedKeywords('dog food').slice(0, 5);
    $('dashKeywords').innerHTML = table(['Keyword', 'Volume', 'KD', 'CPC', 'Position'], kws.map((k, i) => '<tr><td><b>' + esc(k.keyword) + '</b></td><td>' + D.fmt(k.volume) + '</td><td>' + kdBadge(k.kd) + '</td><td>' + D.money(k.cpc) + '</td><td><b>#' + (i + 1) + '</b></td></tr>').join(''));
    const h = getHistory();
    $('dashHistory').innerHTML = h.length ? table(['Type', 'Target', 'Score', 'When'], h.slice(0, 5).map(x => '<tr><td>' + esc(x.kind) + '</td><td>' + esc(x.label) + '</td><td>' + esc(x.score || '—') + '</td><td>' + esc(x.date) + '</td></tr>').join('')) : '<p style="color:var(--muted)">No audits yet — run one from Site Audit.</p>';
  }

  /* ---------- Domain ---------- */
  window.runDomain = function () {
    const s = D.domainStats($('domainInput').value);
    const pages = D.topPages(s.domain);
    const countries = D.COUNTRIES.map(c => '<tr><td>' + c[0] + '</td><td>' + Math.round(c[2] * 100) + '%</td><td>' + D.fmt(s.traffic * c[2]) + '</td></tr>').join('');
    $('domainOut').innerHTML =
      '<div class="grid4">' + kpi('Authority Score', s.authority + '/100', 'Domain Rating') + kpi('Organic Traffic', D.fmt(s.traffic) + '/mo', '▲ 12.4%') + kpi('Keywords', D.fmt(s.keywords), 'ranking') + kpi('Backlinks', D.fmt(s.backlinks), D.fmt(s.refDomains) + ' ref. domains') + '</div>' +
      '<div class="grid3" style="grid-template-columns:2fr 1fr"><div class="panel"><h3>Traffic trend</h3><canvas id="domChart" style="width:100%"></canvas></div>' +
      '<div class="panel"><h3>Traffic by country</h3>' + table(['Country', 'Share', 'Visits'], countries) + '</div></div>' +
      '<div class="panel"><h3>Top pages — ' + esc(s.domain) + '</h3>' + table(['Page', 'Traffic', 'Keywords', 'Value'], pages.map(p => '<tr><td><a href="#" onclick="return false">' + esc(p.url) + '</a></td><td>' + D.fmt(p.traffic) + '</td><td>' + D.fmt(p.keywords) + '</td><td>' + p.value + '</td></tr>').join('')) + '</div>';
    C.lineChart('domChart', D.MONTHS, s.trafficSeries, '#8b5cf6');
    saveHistory('Domain Overview', s.domain, s.authority + '/100');
  };

  /* ---------- Keywords ---------- */
  let lastKeywords = [];
  window.runKeywords = function () {
    const seed = $('kwInput').value.trim() || 'seo tools';
    let rows = D.relatedKeywords(seed);
    const intent = $('kwIntent').value, maxKd = +$('kwKd').value, sort = $('kwSort').value;
    if (intent) rows = rows.filter(r => r.intent === intent);
    rows = rows.filter(r => r.kd <= maxKd);
    rows.sort((a, b) => sort === 'kd' ? a.kd - b.kd : sort === 'cpc' ? b.cpc - a.cpc : b.volume - a.volume);
    lastKeywords = rows;
    const main = rows[0];
    $('kwOut').innerHTML = (main ? '<div class="grid4">' + kpi('Seed volume', D.fmt(main.volume), esc(main.keyword)) + kpi('Keyword Difficulty', main.kd + '/100', main.kd <= 30 ? 'Easy to rank' : main.kd <= 60 ? 'Moderate' : 'Very hard') + kpi('CPC', D.money(main.cpc), 'avg. paid click') + kpi('Traffic Potential', D.fmt(main.trafficPotential), 'clicks / month') + '</div>' : '<p>No keywords match those filters — loosen KD / intent.</p>') +
      table(['Keyword', 'Volume', 'KD', 'CPC', 'Intent', 'Clicks', 'Trend (12 mo)'], rows.map((k, i) => '<tr><td><b>' + esc(k.keyword) + '</b></td><td>' + D.fmt(k.volume) + '</td><td>' + kdBadge(k.kd) + '</td><td>' + D.money(k.cpc) + '</td><td><span class="badge badge-indigo">' + k.intent + '</span></td><td>' + D.fmt(k.clicks) + '</td><td><canvas class="spark" data-i="' + i + '" width="110" height="34"></canvas></td></tr>').join(''));
    rows.forEach((k, i) => { const cv = document.querySelector('canvas.spark[data-i="' + i + '"]'); if (cv) C.sparkline(cv, k.trend, k.kd <= 30 ? '#059669' : '#6366f1'); });
    saveHistory('Keyword Explorer', seed, rows.length + ' keywords');
  };
  window.exportKeywords = function () {
    if (!lastKeywords.length) { toast('Run the Keyword Explorer first.'); return; }
    download('my-seo-keywords.csv', csv([['Keyword', 'Volume', 'KD', 'CPC', 'Intent', 'Clicks']].concat(lastKeywords.map(k => [k.keyword, k.volume, k.kd, k.cpc, k.intent, k.clicks]))));
    toast('Keywords exported to CSV ✓');
  };

  /* ---------- Gap ---------- */
  window.runGap = function () {
    const mine = D.cleanDomain($('gapMine').value), c1 = D.cleanDomain($('gapC1').value), c2 = D.cleanDomain($('gapC2').value);
    const rng = D.rngFor('gap:' + mine + c1 + c2);
    const seeds = ['best dog food', 'cat food price', 'dog toys', 'pet grooming', 'cat litter', 'dog collar', 'bird food', 'fish food', 'pet shampoo', 'dog treats', 'cat toys', 'pet carrier'];
    const rows = seeds.map(s => { const k = D.keywordRow(s + ' ' + mine); const inMine = rng() > 0.45, inC1 = rng() > 0.3, inC2 = rng() > 0.3;
      return { kw: s, vol: k.volume, kd: k.kd, mine: inMine, c1: inC1, c2: inC2, pos: inMine ? D.int(rng, 1, 20) : '—' }; });
    const missing = rows.filter(r => !r.mine && (r.c1 || r.c2));
    $('gapOut').innerHTML = '<div class="grid4">' + kpi('Shared keywords', rows.filter(r => r.mine && r.c1 && r.c2).length, 'all three rank') + kpi('Missing opportunities', missing.length, 'competitors rank, you don\'t') + kpi('Unique to you', rows.filter(r => r.mine && !r.c1 && !r.c2).length, 'your edge') + kpi('Total compared', rows.length, 'keywords') + '</div>' +
      '<div class="panel"><h3>Gap table — <span class="badge badge-red">Missing = your content opportunity</span></h3>' + table(['Keyword', 'Volume', 'KD', 'You', c1, c2], rows.map(r => '<tr><td><b>' + esc(r.kw) + '</b></td><td>' + D.fmt(r.vol) + '</td><td>' + kdBadge(r.kd) + '</td><td>' + (r.mine ? '<span class="badge badge-green">#' + r.pos + '</span>' : '<span class="badge badge-red">Missing</span>') + '</td><td>' + (r.c1 ? '✓' : '—') + '</td><td>' + (r.c2 ? '✓' : '—') + '</td></tr>').join('')) + '</div>';
    saveHistory('Keyword Gap', mine + ' vs ' + c1, missing.length + ' missing');
  };

  /* ---------- SERP ---------- */
  window.runSerp = function () {
    const kw = $('serpInput').value.trim() || 'best dog food', eng = $('serpEngine').value;
    const res = D.serpResults(kw, eng);
    $('serpOut').innerHTML = '<div class="panel"><h3>Top 10 on ' + esc(eng) + ' for “' + esc(kw) + '”</h3>' + table(['#', 'Result', 'DR', 'Backlinks', 'Traffic'], res.map(r => '<tr><td><b>' + r.pos + '</b></td><td><b>' + esc(r.title) + '</b><br><span style="color:var(--green);font-size:12px">' + esc(r.url) + '</span></td><td>' + r.dr + '</td><td>' + D.fmt(r.backlinks) + '</td><td>' + D.fmt(r.traffic) + '</td></tr>').join('')) + '</div>';
    saveHistory('SERP Checker', kw + ' (' + eng + ')', '10 results');
  };

  /* ---------- Audit ---------- */
  let lastAudit = null;
  window.runAudit = function () {
    const url = $('auditInput').value.trim() || 'https://example.com';
    const prog = $('auditProgress'); prog.style.display = 'block';
    const steps = ['Crawling homepage…', 'Checking meta tags & headings…', 'Testing page speed…', 'Finding broken links…', 'Checking mobile usability…', 'Scoring Core Web Vitals…'];
    let i = 0; $('auditBar').style.width = '4%';
    const timer = setInterval(() => {
      $('auditStatus').textContent = steps[Math.min(i, steps.length - 1)];
      $('auditBar').style.width = Math.round((i + 1) / steps.length * 100) + '%'; i++;
      if (i > steps.length) { clearInterval(timer); finishAudit(url); }
    }, 450);
  };
  function finishAudit(url) {
    const rng = D.rngFor('audit2:' + url);
    const issues = D.auditIssues(url);
    const errs = issues.filter(x => x.type === 'error').length, warns = issues.filter(x => x.type === 'warning').length, notes = issues.filter(x => x.type === 'notice').length;
    const health = Math.max(45, 100 - errs * 9 - warns * 4 - notes * 1);
    lastAudit = { url, health, issues };
    const vitals = [['LCP', (1.8 + rng() * 1.4).toFixed(1) + 's', 68 + D.int(rng, 0, 25)], ['INP', D.int(rng, 90, 260) + 'ms', 70 + D.int(rng, 0, 25)], ['CLS', (rng() * 0.2).toFixed(2), 75 + D.int(rng, 0, 22)]];
    $('auditOut').innerHTML = '<div class="grid4">' + kpi('Health Score', health + '/100', health >= 80 ? 'Good' : 'Needs work') + kpi('Errors', errs, 'fix first') + kpi('Warnings', warns, '') + kpi('Notices', notes, '') + '</div>' +
      '<div class="panel"><h3>Core Web Vitals</h3><div class="gauge-row">' + vitals.map(v => '<div><b style="font-size:22px">' + v[1] + '</b><p style="color:var(--muted);font-size:13px">' + v[0] + '</p><div class="bar"><i style="width:' + v[2] + '%"></i></div><small>' + v[2] + '/100</small></div>').join('') + '</div></div>' +
      '<div class="panel"><h3>Issues found</h3>' + issues.map(x => '<div style="padding:12px 0;border-bottom:1px solid #f1f5f9"><span class="badge ' + (x.type === 'error' ? 'badge-red' : x.type === 'warning' ? 'badge-amber' : 'badge-grey') + '">' + x.type.toUpperCase() + '</span> <b>' + esc(x.title) + '</b><p style="color:var(--muted);font-size:14px">' + esc(x.detail) + ' <b style="color:var(--ink)">Fix:</b> ' + esc(x.fix) + '</p></div>').join('') + '</div>';
    saveHistory('Site Audit', url, health + '/100');
    toast('Audit complete — health ' + health + '/100');
  }
  window.exportAudit = function () {
    if (!lastAudit) { toast('Run an audit first.'); return; }
    download('my-seo-audit.csv', csv([['URL', 'Health', 'Type', 'Issue', 'Fix']].concat(lastAudit.issues.map(x => [lastAudit.url, lastAudit.health, x.type, x.title, x.fix]))));
    toast('Audit report exported ✓');
  };

  /* ---------- Backlinks ---------- */
  window.runBacklinks = function () {
    const dom = D.cleanDomain($('blInput').value), b = D.backlinks(dom);
    $('blOut').innerHTML = '<div class="grid4">' + kpi('Total Backlinks', D.fmt(b.total), '') + kpi('Referring Domains', D.fmt(b.refDomains), '') + kpi('Dofollow', b.dofollow + '%', (100 - b.dofollow) + '% nofollow') + kpi('Toxicity', b.toxicity + '/100', b.toxicity < 15 ? 'Low risk ✓' : 'Review links') + '</div>' +
      '<div class="grid3" style="grid-template-columns:1fr 1fr"><div class="panel"><h3>New vs lost links (12 mo)</h3><canvas id="blChart" style="width:100%"></canvas></div>' +
      '<div class="panel"><h3>Link type</h3><canvas id="blDonut" style="width:100%"></canvas><p style="text-align:center;color:var(--muted);font-size:13px">Dofollow ' + b.dofollow + '% · Nofollow ' + (100 - b.dofollow) + '%</p></div></div>' +
      '<div class="grid3" style="grid-template-columns:1fr 1fr"><div class="panel"><h3>Top anchor text</h3>' + table(['Anchor', 'Links', 'Share'], b.anchors.map(a => '<tr><td>' + esc(a.anchor) + '</td><td>' + D.fmt(a.count) + '</td><td>' + a.pct + '%</td></tr>').join('')) + '</div>' +
      '<div class="panel"><h3>Top referring domains</h3>' + table(['Domain', 'DR', 'Links', 'First seen'], b.top.map(t => '<tr><td><b>' + esc(t.domain) + '</b></td><td>' + t.dr + '</td><td>' + D.fmt(t.links) + '</td><td>' + t.firstSeen + '</td></tr>').join('')) + '</div></div>';
    C.barChart('blChart', D.MONTHS, b.newLost.map(x => x.n), '#6366f1');
    C.donut('blDonut', [b.dofollow, 100 - b.dofollow], ['#6366f1', '#e5e7eb']);
    saveHistory('Backlink Analytics', dom, D.fmt(b.total) + ' links');
  };
  window.exportCsv = function (kind) { download('my-seo-' + kind + '.csv', csv([['Domain', 'Metric', 'Value'], [D.cleanDomain($('blInput') ? $('blInput').value : 'example.com'), 'export', 'see dashboard']])); toast('CSV exported ✓'); };

  /* ---------- Intersect ---------- */
  window.runIntersect = function () {
    const mine = D.cleanDomain($('ixMine').value);
    const b1 = D.backlinks($('ixC1').value), b2 = D.backlinks($('ixC2').value);
    const merged = {}; b1.top.concat(b2.top).forEach(t => { merged[t.domain] = merged[t.domain] || t; });
    const rows = Object.values(merged).sort((a, b) => b.dr - a.dr);
    $('ixOut').innerHTML = '<div class="panel"><h3>' + rows.length + ' domains link to your competitors but not to you — reach out to them first 👇</h3>' + table(['Domain', 'DR', 'Links to competitors', 'Action'], rows.map(t => '<tr><td><b>' + esc(t.domain) + '</b></td><td>' + t.dr + '</td><td>' + D.fmt(t.links) + '</td><td><button class="btn btn-ghost btn-sm" onclick="toast(\'Outreach draft saved for ' + esc(t.domain) + ' ✓\')">✉ Draft outreach</button></td></tr>').join('')) + '</div>';
    saveHistory('Link Intersect', mine, rows.length + ' prospects');
  };

  /* ---------- Rank Tracker ---------- */
  function getRanks() { try { return JSON.parse(localStorage.getItem('myseo_ranks') || '[]'); } catch (e) { return []; } }
  function renderRank() {
    const rows = getRanks();
    $('rankOut').innerHTML = rows.length ? table(['Keyword', 'Domain', 'Device', 'Location', 'Position', 'Change', ''], rows.map((r, i) => '<tr><td><b>' + esc(r.kw) + '</b></td><td>' + esc(r.dom) + '</td><td>' + esc(r.device) + '</td><td>' + esc(r.loc) + '</td><td><b>#' + r.pos + '</b></td><td>' + (r.change >= 0 ? '<span style="color:var(--green)">▲ +' + r.change + '</span>' : '<span style="color:var(--red)">▼ ' + r.change + '</span>') + '</td><td><button class="btn btn-ghost btn-sm" onclick="removeRank(' + i + ')">Remove</button></td></tr>').join('')) : '<p style="color:var(--muted)">No keywords tracked yet — add your first one above. Try “best cat food”.</p>';
    const rng = D.rngFor('rankchart:' + rows.map(r => r.kw).join(','));
    C.lineChart('rankChart', D.MONTHS, D.series(rng, 12, 62, 18), '#059669');
  }
  window.removeRank = function (i) { const r = getRanks(); r.splice(i, 1); localStorage.setItem('myseo_ranks', JSON.stringify(r)); renderRank(); toast('Keyword removed.'); };
  $('rankForm').addEventListener('submit', e => { e.preventDefault();
    const kw = $('rankKw').value.trim(); if (!kw) return;
    const rng = D.rngFor('rank:' + kw + $('rankDom').value);
    const rows = getRanks(); rows.unshift({ kw, dom: $('rankDom').value, device: $('rankDevice').value, loc: $('rankLoc').value, pos: D.int(rng, 1, 48), change: D.int(rng, -6, 9) });
    localStorage.setItem('myseo_ranks', JSON.stringify(rows)); $('rankKw').value = ''; renderRank(); toast('“' + kw + '” is now tracked ✓');
  });

  /* ---------- Traffic ---------- */
  window.runTraffic = function () {
    const a = D.domainStats($('trA').value), b = D.domainStats($('trB').value);
    $('trOut').innerHTML = '<div class="grid4">' + kpi(a.domain + ' traffic', D.fmt(a.traffic), '') + kpi(b.domain + ' traffic', D.fmt(b.traffic), '') + kpi('Traffic gap', D.fmt(Math.abs(a.traffic - b.traffic)), (a.traffic > b.traffic ? a.domain : b.domain) + ' leads') + kpi('Combined keywords', D.fmt(a.keywords + b.keywords), '') + '</div>' +
      '<div class="grid3" style="grid-template-columns:2fr 1fr"><div class="panel"><h3>Traffic comparison (12 mo)</h3><canvas id="trChart" style="width:100%"></canvas><p style="color:var(--muted);font-size:13px">— ' + esc(a.domain) + ' (indigo) vs ' + esc(b.domain) + ' (fuchsia, scaled)</p></div>' +
      '<div class="panel"><h3>Traffic sources — ' + esc(a.domain) + '</h3><canvas id="trDonut" style="width:100%"></canvas><p style="font-size:13px;color:var(--muted)">Organic 52% · Direct 24% · Social 14% · Referral 10%</p></div></div>';
    C.lineChart('trChart', D.MONTHS, a.trafficSeries, '#6366f1');
    C.donut('trDonut', [52, 24, 14, 10], ['#6366f1', '#8b5cf6', '#d946ef', '#f59e0b']);
    saveHistory('Traffic Analytics', a.domain + ' vs ' + b.domain, D.fmt(a.traffic));
  };

  /* ---------- AI Visibility ---------- */
  window.runAI = function () {
    const brand = $('aiInput').value.trim() || 'Pet Circle';
    const rows = D.aiVisibility(brand);
    const avg = Math.round(rows.reduce((s, r) => s + r.visibility, 0) / rows.length);
    $('aiOut').innerHTML = '<div class="grid4">' + kpi('Overall AI Visibility', avg + '%', avg >= 50 ? 'Strong presence' : 'Room to grow') + kpi('Total citations', D.fmt(rows.reduce((s, r) => s + r.citations, 0)), 'across AI engines') + kpi('Top engine', rows.slice().sort((x, y) => y.visibility - x.visibility)[0].platform, '') + kpi('Sentiment', 'Mostly Positive', 'from cited answers') + '</div>' +
      '<div class="panel"><h3>Visibility by AI engine — “' + esc(brand) + '”</h3>' + rows.map(r => '<div style="margin:14px 0"><div style="display:flex;justify-content:space-between"><b>' + r.platform + '</b><span>' + r.visibility + '% · ' + r.citations + ' citations · ' + r.sentiment + '</span></div><div class="bar"><i style="width:' + r.visibility + '%"></i></div><small style="color:var(--muted)">Sample prompt: “' + esc(r.prompt) + '”</small></div>').join('') + '</div>';
    saveHistory('AI Visibility', brand, avg + '%');
  };

  /* ---------- Content ---------- */
  window.runContent = function () {
    const topic = $('ctInput').value.trim() || 'dog grooming';
    const arts = D.articles(topic);
    $('ctOut').innerHTML = '<div class="panel"><h3>Top articles about “' + esc(topic) + '”</h3>' + table(['Article', 'DR', 'Traffic', 'Shares', 'Published'], arts.map(a => '<tr><td><b>' + esc(a.title) + '</b><br><span style="color:var(--green);font-size:12px">' + esc(a.url) + '</span></td><td>' + a.dr + '</td><td>' + D.fmt(a.traffic) + '</td><td>' + D.fmt(a.shares) + '</td><td>' + a.date + '</td></tr>').join('')) + '</div>';
    saveHistory('Content Explorer', topic, arts.length + ' articles');
  };
  window.scoreContent = function () {
    const text = $('ctText').value, kw = ($('ctKw').value || '').toLowerCase();
    const words = text.trim().split(/\s+/).filter(Boolean);
    const count = words.length;
    const kwCount = kw ? text.toLowerCase().split(kw).length - 1 : 0;
    const density = count ? (kwCount / count * 100) : 0;
    const sentences = text.split(/[.!?]+/).filter(s => s.trim()).length || 1;
    const readability = Math.max(20, Math.min(98, Math.round(100 - (count / sentences) * 1.2)));
    const hasH = /best|guide|how/i.test(text);
    let score = 50; if (count >= 300) score += 15; else if (count >= 100) score += 8;
    if (density >= 0.5 && density <= 2.5) score += 15; if (readability >= 60) score += 10; if (hasH) score += 10;
    score = Math.min(100, score);
    $('ctScore').innerHTML = '<div class="grid4">' + kpi('SEO Score', score + '/100', score >= 80 ? 'Publish-ready ✓' : 'Improve below') + kpi('Word count', count, count >= 300 ? 'Good length' : 'Aim for 300+ words') + kpi('Readability', readability + '/100', readability >= 60 ? 'Easy to read' : 'Shorten sentences') + kpi('Keyword density', density.toFixed(2) + '%', 'target 0.5–2.5%') + '</div>' +
      '<p style="color:var(--muted)">' + (count < 300 ? '• Add more depth — aim for 300+ words.<br>' : '') + (density < 0.5 ? '• Use your target keyword a few more times naturally.<br>' : density > 2.5 ? '• Keyword stuffing risk — reduce keyword repeats.<br>' : '') + (readability < 60 ? '• Shorten long sentences for readability.<br>' : '') + '• Add H2/H3 headings with your keyword for structure.</p>';
  };

  /* ---------- Writing ---------- */
  window.runWriting = function () {
    const t = $('wrInput').value.trim() || 'cat food';
    const rng = D.rngFor('write:' + t);
    const qs = ['What is the best ' + t + '?', 'How much does ' + t + ' cost in Bangladesh?', 'Is ' + t + ' good for beginners?', 'Where to buy ' + t + ' online?', 'What are the benefits of ' + t + '?'];
    const titles = ['10 Best ' + t + ' Options in 2026 (Tested & Reviewed)', 'The Ultimate ' + t + ' Guide for Beginners', t + ': Prices, Reviews & Buying Guide', 'How to Choose the Right ' + t + ' — Expert Tips'];
    $('wrOut').innerHTML = '<div class="grid3" style="grid-template-columns:1fr 1fr 1fr">' +
      '<div class="panel"><h3>📋 Outline</h3><ol style="padding-left:20px;display:grid;gap:8px;font-size:14px"><li>Introduction — what is ' + esc(t) + '?</li><li>Why ' + esc(t) + ' matters in 2026</li><li>Top 5 picks compared</li><li>Buying guide &amp; prices</li><li>Common mistakes to avoid</li><li>FAQ &amp; conclusion</li></ol></div>' +
      '<div class="panel"><h3>❓ People Also Ask</h3><ul style="padding-left:18px;display:grid;gap:8px;font-size:14px">' + qs.map(q => '<li>' + esc(q) + '</li>').join('') + '</ul></div>' +
      '<div class="panel"><h3>💡 Title ideas</h3><ul style="padding-left:18px;display:grid;gap:8px;font-size:14px">' + titles.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul><p style="margin-top:10px"><span class="badge badge-green">Readability: ' + (60 + D.int(rng, 0, 30)) + '/100</span> <span class="badge badge-indigo">Target: 1,500 words</span></p></div></div>';
    saveHistory('Writing Assistant', t, 'brief generated');
  };

  /* ---------- PPC ---------- */
  window.runPPC = function () {
    const dom = D.cleanDomain($('ppcInput').value);
    const kws = D.relatedKeywords('pet supplies').slice(0, 6);
    $('ppcOut').innerHTML = '<div class="grid4">' + kpi('Paid keywords', D.fmt(D.int(D.rngFor('ppc:' + dom), 40, 900)), '') + kpi('Avg. CPC', D.money(0.4 + D.rngFor('ppc2:' + dom)() * 2), '') + kpi('Est. ad spend', '$' + D.fmt(800 + D.rngFor('ppc3:' + dom)() * 9000) + '/mo', '') + kpi('Ad competitors', D.int(D.rngFor('ppc4:' + dom), 3, 18), '') + '</div>' +
      '<div class="panel"><h3>Top paid keywords — ' + esc(dom) + '</h3>' + table(['Keyword', 'CPC', 'Volume', 'Competition'], kws.map(k => '<tr><td><b>' + esc(k.keyword) + '</b></td><td>' + D.money(k.cpc) + '</td><td>' + D.fmt(k.volume) + '</td><td>' + (k.kd > 60 ? 'High' : k.kd > 30 ? 'Medium' : 'Low') + '</td></tr>').join('')) + '</div>' +
      '<div class="panel"><h3>Sample ad copy</h3><p><b>Best Pet Supplies — Free Delivery in Dhaka | ' + esc(dom) + '</b><br><span style="color:var(--muted)">Shop premium pet food, toys &amp; care at the best prices. Order online today — COD available nationwide.</span></p></div>';
    saveHistory('PPC Research', dom, 'paid keywords');
  };

  /* ---------- Local ---------- */
  window.runLocal = function () {
    const biz = $('locBiz').value.trim() || 'Pet Circle', city = $('locCity').value.trim() || 'Dhaka', cat = $('locCat').value.trim() || 'Pet Store';
    const rng = D.rngFor('local:' + biz + city);
    const pack = [biz, 'Happy Paws ' + city, 'Pet Mart ' + city].map((n, i) => ({ n, rating: (4.2 + rng() * 0.7).toFixed(1), reviews: D.int(rng, 40, 1200), pos: i + 1 }));
    $('locOut').innerHTML = '<div class="grid4">' + kpi('Local pack position', '#1', 'in ' + esc(city)) + kpi('Google rating', pack[0].rating + ' ★', pack[0].reviews + ' reviews') + kpi('Listings found', D.int(rng, 8, 24) + '/28', 'directories') + kpi('Map visibility', D.int(rng, 55, 96) + '%', '3 km radius') + '</div>' +
      '<div class="panel"><h3>Local pack — “' + esc(cat) + ' in ' + esc(city) + '”</h3>' + table(['#', 'Business', 'Rating', 'Reviews'], pack.map(p => '<tr><td><b>' + p.pos + '</b></td><td>' + esc(p.n) + (p.pos === 1 ? ' <span class="badge badge-green">YOU</span>' : '') + '</td><td>' + p.rating + ' ★</td><td>' + D.fmt(p.reviews) + '</td></tr>').join('')) + '</div>' +
      '<div class="panel"><h3>Listings check</h3><p style="font-size:14px">✓ Google Business Profile &nbsp; ✓ Facebook &nbsp; ✓ Bing Places &nbsp; <span style="color:var(--amber)">△ Yelp — claim it</span> &nbsp; <span style="color:var(--amber)">△ TripAdvisor — claim it</span></p><p style="color:var(--muted);font-size:13px">Tip: keep NAP (name, address, phone) identical everywhere — it lifts map rank.</p></div>';
    saveHistory('Local SEO', biz + ', ' + city, '#1 local pack');
  };

  /* ---------- Publisher ---------- */
  window.runPublisher = function () {
    const q = $('pubInput').value.trim() || 'pet', cms = $('pubCms').value;
    let rows = D.siteDb(q); if (cms) rows = rows.filter(r => r.cms === cms);
    const nets = {}; rows.forEach(r => nets[r.network] = (nets[r.network] || 0) + 1);
    $('pubOut').innerHTML = '<div class="panel"><h3>Site DB — ' + rows.length + ' sites matching “' + esc(q) + '”' + (cms ? ' · ' + esc(cms) : '') + '</h3><p style="color:var(--muted);font-size:14px">Shared publisher networks: ' + Object.entries(nets).map(e => e[0] + ' ×' + e[1]).join(' · ') + '</p>' + table(['Domain', 'Niche', 'CMS', 'Language', 'Age', 'Traffic', 'Ad network'], rows.map(r => '<tr><td><b>' + esc(r.domain) + '</b></td><td>' + r.niche + '</td><td>' + r.cms + '</td><td>' + r.lang + '</td><td>' + r.age + '</td><td>' + D.fmt(r.traffic) + '</td><td><span class="badge badge-indigo">' + r.network + '</span></td></tr>').join('')) + '</div>';
    saveHistory('Publisher Networks', q, rows.length + ' sites');
  };

  /* ---------- Reports ---------- */
  function renderReports() {
    const h = getHistory();
    $('reportsOut').innerHTML = h.length ? table(['Type', 'Target', 'Result', 'When'], h.map(x => '<tr><td>' + esc(x.kind) + '</td><td>' + esc(x.label) + '</td><td>' + esc(x.score || '—') + '</td><td>' + esc(x.date) + '</td></tr>').join('')) : '<p style="color:var(--muted)">No history yet. Run any tool — Domain, Keyword, Audit, Backlinks… — and it will appear here.</p>';
  }
  window.exportHistory = function () { const h = getHistory(); if (!h.length) { toast('No history to export yet.'); return; } download('my-seo-history.csv', csv([['Type', 'Target', 'Result', 'When']].concat(h.map(x => [x.kind, x.label, x.score || '', x.date])))); toast('History exported ✓'); };
  window.clearHistory = function () { localStorage.removeItem('myseo_history'); renderReports(); renderDashboard(); toast('History cleared.'); };
  window.scheduleReport = function () { $('schedMsg').textContent = '✓ Weekly report scheduled — every Monday 09:00, PDF summary of all tracked domains (demo: saved locally).'; };

  /* ---------- Generators ---------- */
  window.copyText = function (id) { const el = $(id); const txt = el.textContent || el.innerText; if (!txt.trim()) { toast('Generate something first.'); return; } (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('Copied to clipboard ✓')).catch(() => { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('Copied to clipboard ✓'); }); };
  window.genMeta = function () { $('gMetaOut').textContent = '<title>' + $('gTitle').value + '</title>\n<meta name="description" content="' + $('gDesc').value + '">\n<link rel="canonical" href="' + $('gUrl').value + '">\n<meta property="og:title" content="' + $('gTitle').value + '">\n<meta property="og:description" content="' + $('gDesc').value + '">\n<meta property="og:url" content="' + $('gUrl').value + '">\n<meta name="twitter:card" content="summary_large_image">'; };
  window.genRobots = function () { let s = 'User-agent: *\n' + ($('gBlockAdmin').checked ? 'Disallow: /admin/\n' : '') + 'Allow: /\n\nSitemap: ' + $('gSitemap').value;
    if ($('gAllowAI').checked) s += '\n\n# AI crawlers — allowed\nUser-agent: GPTBot\nUser-agent: ClaudeBot\nUser-agent: PerplexityBot\nAllow: /';
    $('gRobotsOut').textContent = s; };
  window.genSitemap = function () { const urls = $('gUrls').value.split('\n').map(u => u.trim()).filter(Boolean);
    $('gSitemapOut').textContent = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.map(u => '  <url><loc>' + u + '</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>').join('\n') + '\n</urlset>'; };
  window.genSchema = function () { const t = $('gSchemaType').value, n = $('gSchemaName').value, p = $('gSchemaPrice').value;
    let obj = { '@context': 'https://schema.org', '@type': t, name: n };
    if (t === 'Product') obj = Object.assign(obj, { offers: { '@type': 'Offer', priceCurrency: 'BDT', price: p, availability: 'https://schema.org/InStock' } });
    if (t === 'FAQPage') obj = Object.assign(obj, { mainEntity: [{ '@type': 'Question', name: 'What is ' + n + '?', acceptedAnswer: { '@type': 'Answer', text: n + ' — see our store for details.' } }] });
    if (t === 'Article') obj = Object.assign(obj, { headline: n, author: { '@type': 'Organization', name: 'my-seo' } });
    if (t === 'Organization') obj = Object.assign(obj, { url: 'https://petcircle.bd' });
    $('gSchemaOut').textContent = '<script type="application/ld+json">\n' + JSON.stringify(obj, null, 2) + '\n<\/script>'; };
  window.countWords = function () { const text = $('gText').value; const words = text.trim().split(/\s+/).filter(Boolean);
    const freq = {}; words.forEach(w => { const k = w.toLowerCase().replace(/[^a-z0-9]/g, ''); if (k.length > 2) freq[k] = (freq[k] || 0) + 1; });
    const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 5);
    $('gCountOut').innerHTML = '<p><b>' + words.length + '</b> words · <b>' + text.length + '</b> characters · <b>' + text.split(/[.!?]+/).filter(s => s.trim()).length + '</b> sentences</p><p style="margin-top:8px;font-size:14px">Top keywords: ' + top.map(t => t[0] + ' (' + ((t[1] / words.length) * 100).toFixed(1) + '%)').join(', ') + '</p>'; };

  route();
})();
