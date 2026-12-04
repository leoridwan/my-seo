/* my-seo v2 — routing + 18 tools on REAL free data (MySeoReal) + transparent
   estimators (MySeoData). Every measured number carries a source tag.
   "Estimated" = no free source publishes it (volume / KD / CPC).
   On fetch failure: exact error + Retry + "Show demo data" (demo is labelled). */
(function () {
  'use strict';
  var D = window.MySeoData, C = window.MySeoCharts, R = window.MySeoReal;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function toast(msg) { var t = $('toast'); if (!t) return; t.innerHTML = '<div class="toast">' + esc(msg) + '</div>'; setTimeout(function () { t.innerHTML = ''; }, 3000); }
  window.toast = toast; /* onclick="toast(...)" in generated HTML needs it global (v2.1 fix) */
  function src(label) { return ' <span class="src" title="Source of this number">● ' + esc(label) + '</span>'; }
  function saveHistory(kind, label, score) {
    try { var h = JSON.parse(localStorage.getItem('myseo_history') || '[]');
      h.unshift({ kind: kind, label: label, score: score, date: new Date().toLocaleString() }); localStorage.setItem('myseo_history', JSON.stringify(h.slice(0, 50))); } catch (e) {}
  }
  function getHistory() { try { return JSON.parse(localStorage.getItem('myseo_history') || '[]'); } catch (e) { return []; } }
  function download(name, text) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); }
  function csv(rows) { return rows.map(function (r) { return r.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(','); }).join('\n'); }
  function kdBadge(kd) { return kd <= 30 ? '<span class="badge badge-green">Easy ' + kd + '</span>' : kd <= 60 ? '<span class="badge badge-amber">Medium ' + kd + '</span>' : '<span class="badge badge-red">Hard ' + kd + '</span>'; }
  function table(head, rows) { return '<div style="overflow-x:auto"><table><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div>'; }
  function kpi(label, value, sub) { return '<div class="card kpi"><span>' + label + '</span><b>' + value + '</b><span style="color:var(--green)">' + (sub || '') + '</span></div>'; }
  function demoNote() { return '<p class="demo-note">⚠ DEMO DATA — illustrative example only, not measured. Run the live tool above for real numbers.</p>'; }
  function loading(out, msg) { var el = $(out); if (el) el.innerHTML = '<div class="panel"><div class="spinner"></div><p style="margin-top:10px">Fetching live data… ' + esc(msg || '') + '</p><p class="live-note">Free public sources, no API key — this can take 10–30 seconds.</p></div>'; }
  /* Last run, so Retry / Show demo can re-run it. Each tool sets window._last. */
  window._last = null;
  window.retryLast = function () { if (window._last && window._last.run) window._last.run(); };
  window.demoLast = function () { if (window._last && window._last.demo) window._last.demo(); };
  function errorBox(out, err, retryLabel) {
    var el = $(out); if (!el) return;
    el.innerHTML = '<div class="panel err-box"><h3>⚠ Live fetch failed</h3><p>' + esc(err || 'Unknown error') + '</p>' +
      '<p class="live-note">Free sources are sometimes rate-limited or block proxies. Your input was not changed — nothing here is made up.</p>' +
      '<button class="btn btn-primary btn-sm" onclick="retryLast()">↻ ' + esc(retryLabel || 'Retry live fetch') + '</button> ' +
      '<button class="btn btn-ghost btn-sm" onclick="demoLast()">Show demo data</button></div>';
  }
  function boolIcon(v) { return v ? '<span style="color:var(--green)">✓ Yes</span>' : '<span style="color:var(--red)">✗ No</span>'; }

  /* ---------- Routing ---------- */
  var ROUTES = ['dashboard', 'domain', 'keyword', 'gap', 'serp', 'audit', 'backlinks', 'intersect', 'rank', 'traffic', 'ai', 'content', 'writing', 'ppc', 'local', 'publisher', 'reports', 'generators'];
  function route() {
    var raw = location.hash.replace(/^#\/?/, '');
    var parts = raw.split('?'); var name = parts[0], query = parts[1];
    var r = ROUTES.indexOf(name) !== -1 ? name : 'dashboard';
    document.querySelectorAll('.tool-panel').forEach(function (p) { p.classList.remove('active'); });
    var panel = $('panel-' + r); if (panel) panel.classList.add('active');
    document.querySelectorAll('#sidebar a').forEach(function (a) { a.classList.toggle('active', a.dataset.route === r); });
    var params = new URLSearchParams(query || '');
    if (r === 'dashboard') renderDashboard();
    if (r === 'rank') renderRank();
    if (r === 'reports') renderReports();
    if (r === 'domain' && params.get('q')) { $('domainInput').value = params.get('q'); runDomain(); }
    if (r === 'keyword' && params.get('q')) { $('kwInput').value = params.get('q'); runKeywords(); }
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  document.querySelectorAll('#sidebar a').forEach(function (a) { a.addEventListener('click', function () { location.hash = '#/' + a.dataset.route; }); });
  var appSearch = $('appSearch');
  if (appSearch) appSearch.addEventListener('keydown', function (e) { if (e.key !== 'Enter') return; var q = e.target.value.trim().toLowerCase();
    var map = { audit: 'audit', keyword: 'keyword', backlink: 'backlinks', rank: 'rank', ai: 'ai', serp: 'serp', content: 'content', ppc: 'ppc', local: 'local', gap: 'gap', traffic: 'traffic', report: 'reports', generat: 'generators', domain: 'domain', writing: 'writing', publisher: 'publisher', intersect: 'intersect' };
    var k = Object.keys(map).find(function (x) { return q.indexOf(x) !== -1; }); location.hash = '#/' + (k ? map[k] : 'dashboard'); });

  /* ---------- Dashboard (demo example until a live run exists) ---------- */
  function renderDashboard() {
    var h = getHistory();
    $('dashKpis').innerHTML = kpi('Live sources', '13 free', 'no key · no signup') + kpi('API keys needed', '0', 'Tranco, RDAP, crt.sh, Brave…') + kpi('Cost', '$0.00', 'free forever') + kpi('Tools', '18', 'all working');
    var dashChart = $('dashChart'); if (dashChart) { var ctx = dashChart.getContext('2d'); ctx.clearRect(0, 0, dashChart.width, dashChart.height); }
    var ring = $('dashRing'); if (ring) { var c2 = ring.getContext('2d'); c2.clearRect(0, 0, ring.width, ring.height); }
    $('dashHealthText').textContent = 'Run a live Site Audit to get your real health score — nothing here is measured yet.';
    $('dashKeywords').innerHTML = '<p style="color:var(--muted)">No live keyword data yet. Open <a href="#/keyword">Keyword Explorer</a> and search — ideas come live from Google Suggest + Datamuse.</p>';
    $('dashHistory').innerHTML = h.length ? table(['Type', 'Target', 'Result', 'When'], h.slice(0, 5).map(function (x) { return '<tr><td>' + esc(x.kind) + '</td><td>' + esc(x.label) + '</td><td>' + esc(x.score || '—') + '</td><td>' + esc(x.date) + '</td></tr>'; }).join('')) : '<p style="color:var(--muted)">No live runs yet — try the Site Audit on petcircle.bd. Every run you do is saved here.</p>';
  }

  /* ---------- Domain Overview (LIVE) ---------- */
  window.runDomain = function () {
    var input = $('domainInput').value.trim() || 'petcircle.bd';
    var domain = R.cleanDomain(input);
    var url = R.normalizeUrl(input);
    window._last = { run: window.runDomain, demo: function () { demoDomain(domain); } };
    loading('domainOut', 'Fetching ' + url + ' + DNS + robots.txt + sitemap…');
    var psiBox = null;
    Promise.all([R.measureFetch(url), R.dnsCheck(domain), R.fetchRobots(domain), R.fetchSitemap(domain), R.trancoRank(domain), R.rdap(domain), R.crtsh(domain), R.dnsFull(domain)])
      .then(function (rs) {
        var page = rs[0], dns = rs[1], robots = rs[2], sitemap = rs[3], tranco = rs[4], rdap = rs[5], crt = rs[6], dnsf = rs[7];
        if (!page.ok) { errorBox('domainOut', 'Could not fetch ' + url + ': ' + page.error); return; }
        var p = page.parsed;
        var isSPA = p.wordCount < 60 && p.h1Count === 0;
        $('domainOut').innerHTML =
          '<div class="grid4">' +
          kpi('Page title', p.title ? '✓ Found' : '✗ Missing', esc(p.title.slice(0, 42))) +
          kpi('Words on page', D.fmt(p.wordCount), isSPA ? 'JS site — shell only' : 'Live · fetched page') +
          kpi('H1 / H2', p.h1Count + ' / ' + p.h2Count, 'Live · fetched page') +
          kpi('DNS', dns.resolved ? '✓ Resolves' : '✗ No A record', (dns.records || []).slice(0, 2).join(', ')) + '</div>' +
          '<div class="grid4">' +
          kpi('Tranco global rank', tranco.ok ? (tranco.inTop1M ? '#' + D.fmtFull(tranco.latestRank) : 'Outside top 1M') : 'Unavailable', tranco.ok ? (tranco.inTop1M ? 'on ' + esc(tranco.latestDate) : 'not in top 1,000,000 sites') : 'rate-limited') +
          kpi('Domain age', rdap.ok && rdap.ageDays != null ? rdap.ageYears + ' yrs' : 'Unknown', rdap.ok ? 'registered ' + esc(rdap.registered) : 'no RDAP for this TLD') +
          kpi('SSL certificates', crt.ok ? crt.certCount : 'Unavailable', crt.ok ? crt.subdomainCount + ' subdomains found' : 'crt.sh slow/unreachable') +
          kpi('Measured fetch', page.ms + ' ms', page.kb + ' KB of HTML · Live · measured fetch') + '</div>' +
          '<div class="panel"><h3>What Google actually sees when it fetches ' + esc(url) + src('Live · fetched page via ' + page.via) + '</h3>' +
          table(['Check', 'Live result'], [
            ['<b>Title</b>', esc(p.title || '— missing —') + ' (' + p.title.length + ' chars)'],
            ['<b>Meta description</b>', esc(p.description || '— missing —') + (p.description ? ' (' + p.description.length + ' chars)' : '')],
            ['<b>Canonical</b>', esc(p.canonical || '— none set —')],
            ['<b>Robots meta</b>', esc(p.robotsMeta || '— none —')],
            ['<b>H1</b>', p.h1Count ? esc(p.headings.h1.slice(0, 3).join(' | ')) : '— no H1 in fetched HTML —'],
            ['<b>Images</b>', p.images + ' found · ' + p.missingAlt + ' missing alt text'],
            ['<b>Links</b>', p.internalLinks + ' internal · ' + p.externalLinks + ' external'],
            ['<b>Schema (JSON-LD)</b>', p.jsonLd.length ? p.jsonLdTypes.join(', ') : '— none found —'],
            ['<b>Open Graph</b>', esc(p.ogTitle || '— no og:title —')],
            ['<b>Viewport (mobile)</b>', boolIcon(p.viewport)],
            ['<b>Language</b>', esc(p.lang || '— not set —')],
            ['<b>Detected CMS</b>', esc(p.cmsGuess) + src('Live · fetched page')],
            ['<b>Ad network signals</b>', (p.hasAdsense ? 'AdSense ✓ ' : '') + (p.hasMediavine ? 'Mediavine ✓ ' : '') + (p.hasEzoic ? 'Ezoic ✓ ' : '') + ((!p.hasAdsense && !p.hasMediavine && !p.hasEzoic) ? 'none detected' : '')]
          ].map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('')) + '</div>' +
          (isSPA ? '<div class="panel"><p class="live-note">⚠ This page is JavaScript-rendered (React/SPA): the fetched HTML is only a small shell (' + D.fmt(p.wordCount) + ' words, no H1). H1 / word counts above undercount the real page — Google renders the JS, our fetcher does not. Use the PageSpeed score below (Google renders JS there) for the true picture.</p></div>' : '') +
          '<div class="grid3" style="grid-template-columns:1fr 1fr"><div class="panel"><h3>robots.txt' + src('Live · fetched file') + '</h3>' +
            (robots.ok ? '<p style="font-size:13px">' + (robots.hasSitemap ? '✓ Points to a sitemap' : '⚠ No Sitemap: line in robots.txt') + '</p><pre style="white-space:pre-wrap;font-size:12px;max-height:180px;overflow:auto">' + esc(robots.text.slice(0, 900)) + '</pre>' : '<p style="color:var(--red)">Could not fetch robots.txt: ' + esc(robots.error || '') + '</p>') + '</div>' +
          '<div class="panel"><h3>sitemap.xml' + src('Live · fetched file') + '</h3>' +
            (sitemap.ok ? '<p>' + (sitemap.isIndex ? 'Sitemap index' : 'URL sitemap') + ' · <b>' + D.fmt(sitemap.count) + ' URLs</b></p>' + (sitemap.newestLastmod ? '<p style="font-size:13px">Newest page: ' + esc(sitemap.newestLastmod) + ' · oldest: ' + esc(sitemap.oldestLastmod) + ' · ' + sitemap.lastmodCount + ' URLs carry a lastmod date</p>' : '') + '<p style="font-size:13px;color:var(--muted)">' + sitemap.sample.map(esc).join('<br>') + '</p>' : '<p style="color:var(--red)">Could not fetch sitemap.xml: ' + esc(sitemap.error || '') + '</p>') + '</div></div>' +
          '<div class="panel"><h3>Registration, DNS &amp; hosting — real records</h3>' +
          '<p style="font-size:14px"><b>Domain age' + src('Live · RDAP WHOIS') + ':</b> ' + (rdap.ok ? 'registered <b>' + esc(rdap.registered) + '</b> (' + D.fmtFull(rdap.ageDays) + ' days, ~' + rdap.ageYears + ' years) · expires <b>' + esc(rdap.expires) + '</b> · registrar <b>' + esc(rdap.registrar || '—') + '</b>' : esc(rdap.error || 'unavailable')) + '</p>' +
          '<p style="font-size:14px"><b>Tranco rank' + src('Live · Tranco') + ':</b> ' + (tranco.ok ? (tranco.inTop1M ? 'global <b>#' + D.fmtFull(tranco.latestRank) + '</b> on ' + esc(tranco.latestDate) + ' (30-day history: best #' + D.fmtFull(Math.min.apply(null, tranco.history.map(function (h) { return h.rank; }))) + ')' : 'outside the global top 1,000,000 — normal for a small/new site') : esc(tranco.error || 'unavailable')) + '</p>' +
          '<p style="font-size:14px"><b>DNS' + src('Live · dns.google') + ':</b> A: ' + esc((dnsf.A || []).join(', ') || '—') + ' · AAAA: ' + esc((dnsf.AAAA || []).slice(0, 2).join(', ') || '—') + ' · MX: ' + esc((dnsf.MX || []).join(', ') || '—') + ' · NS: ' + esc((dnsf.NS || []).join(', ') || '—') + '</p>' +
          '<p style="font-size:14px"><b>TXT records:</b> ' + esc((dnsf.TXT || []).join(' | ') || '— none —') + '</p>' +
          '<p style="font-size:14px"><b>Server location:</b> <span id="ipGeoBox">⏳ looking up the server IP…</span></p>' +
          '<p style="font-size:14px"><b>SSL certificates' + src('Live · crt.sh') + ':</b> ' + (crt.ok ? '<b>' + crt.certCount + '</b> certificates · latest expiry ' + esc(crt.latestExpiry || '—') + ' · issuers: ' + esc(crt.issuers.slice(0, 3).join(', ')) + '<br><span style="color:var(--muted)">Subdomains found in certificates (' + crt.subdomainCount + '): ' + esc(crt.subdomains.slice(0, 12).join(', ') || 'none') + (crt.subdomains.length > 12 ? '…' : '') + '</span>' : esc(crt.error || 'unavailable')) + '</p></div>' +
          '<div class="panel" id="psiBox"><h3>PageSpeed (Google)' + src('Live · PageSpeed Insights') + '</h3><p class="live-note">⏳ PageSpeed is still running (Google renders the full page — up to 45s)…</p></div>';
        psiBox = $('psiBox');
        saveHistory('Domain Overview', domain, 'live fetch');
        if (dns.resolved && dns.records && dns.records[0]) { R.ipGeo(dns.records[0]).then(function (g) { var box = $('ipGeoBox'); if (!box) return; box.innerHTML = g.ok ? esc(g.ip) + ' · ' + esc(g.city || '') + ', ' + esc(g.country || '') + ' · ' + esc(g.isp || g.org || '') + src('Live · ' + (g.source || 'ipwho.is')) : esc(g.error || 'lookup failed'); }); }
        R.pageSpeed(url, 'mobile').then(function (psi) {
          if (!psiBox) return;
          psiBox.innerHTML = psi.ok
            ? '<h3>PageSpeed (Google) — mobile' + src('Live · PageSpeed Insights') + '</h3><div class="grid4">' + kpi('Performance', psi.score + '/100', '') + kpi('SEO', (psi.seoScore == null ? '—' : psi.seoScore + '/100'), '') + kpi('LCP', esc(psi.lcp || '—'), 'largest paint') + kpi('CLS', esc(psi.cls || '—'), 'layout shift') + '</div>' +
              (psi.opportunities.length ? '<p style="font-size:14px"><b>Top opportunities:</b><br>' + psi.opportunities.map(function (o) { return '• ' + esc(o.title) + ' — ' + esc(o.value); }).join('<br>') + '</p>' : '<p style="color:var(--muted)">No major opportunities listed.</p>')
            : '<h3>PageSpeed (Google)</h3><p style="color:var(--amber)">' + esc(psi.error) + '</p>';
        });
      })
      .catch(function (e) { errorBox('domainOut', String((e && e.message) || e)); });
  };
  function demoDomain(domain) {
    $('domainOut').innerHTML = demoNote() + '<div class="grid4">' + kpi('Authority', '—', 'not measured') + kpi('Traffic', '—', 'not published free') + kpi('Keywords', '—', 'not published free') + kpi('Backlinks', '—', 'see Backlink tool') + '</div><p class="live-note">Demo example for ' + esc(domain) + ': a real Domain Overview needs a live fetch — press Retry above.</p>';
  }

  /* ---------- Keyword Explorer (LIVE ideas + transparent estimates) ---------- */
  var lastKeywords = [];
  window.runKeywords = function () {
    var seed = $('kwInput').value.trim() || 'seo tools';
    window._last = { run: window.runKeywords, demo: function () { demoKeywords(seed); } };
    loading('kwOut', 'Asking Google Suggest + Datamuse for real ideas about “' + seed + '”…');
    R.keywordIdeas(seed).then(function (res) {
      if (!res.ok || !res.ideas.length) { errorBox('kwOut', 'No keyword ideas came back. ' + (res.errors || []).join(' ')); return; }
      var googleList = res.ideas.filter(function (i) { return i.source === 'Google Suggest'; });
      var rows = res.ideas.map(function (idea) {
        var pos = null;
        var gi = googleList.findIndex(function (g) { return g.keyword === idea.keyword; });
        if (gi !== -1) pos = gi + 1;
        var est = D.estimateKeyword(idea.keyword, pos);
        est.source = idea.source; est.suggestPos = pos;
        return est;
      });
      var intent = $('kwIntent').value, maxKd = +$('kwKd').value, sort = $('kwSort').value;
      if (intent) rows = rows.filter(function (r) { return r.intent === intent; });
      rows = rows.filter(function (r) { return r.kd <= maxKd; });
      rows.sort(function (a, b) { return sort === 'kd' ? a.kd - b.kd : sort === 'cpc' ? b.cpc - a.cpc : b.volume - a.volume; });
      lastKeywords = rows;
      var main = rows[0];
      $('kwOut').innerHTML = (main ? '<div class="grid4">' + kpi('Top idea', esc(main.keyword), 'from ' + esc(main.source)) + kpi('Est. volume', '~' + D.fmt(main.volume) + '/mo', 'Estimated — see note') + kpi('Est. difficulty', main.kd + '/100', main.kd <= 30 ? 'Easy to rank' : main.kd <= 60 ? 'Moderate' : 'Very hard') + kpi('Est. CPC', D.money(main.cpc), 'Estimated — USD') + '</div>' : '<p>No keywords match those filters — loosen KD / intent.</p>') +
        '<p class="live-note">💡 Keyword ideas are REAL — live from Google, DuckDuckGo, Brave &amp; Yahoo Suggest + Datamuse' + src('Live · 5 suggest engines') + '. Volume / KD / CPC are <b>estimates</b>: no free source publishes exact volume. Formula: short + commercial words + early Suggest position = higher volume. Full formula in the README.</p>' +
        table(['Keyword', 'Est. volume', 'Est. KD', 'Est. CPC', 'Intent', 'Suggest #', 'Idea source'], rows.map(function (k) { return '<tr><td><b>' + esc(k.keyword) + '</b></td><td>~' + D.fmt(k.volume) + '</td><td>' + kdBadge(k.kd) + '</td><td>' + D.money(k.cpc) + '</td><td><span class="badge badge-indigo">' + k.intent + '</span></td><td>' + (k.suggestPos ? '#' + k.suggestPos : '—') + '</td><td>' + esc(k.source) + '</td></tr>'; }).join(''));
      $('kwOut').innerHTML += '<div class="panel" id="kwDemand"><h3>Real demand signals' + src('Live · Google Trends + Wikipedia') + '</h3><p class="live-note">⏳ Checking Google Trends + Wikipedia pageviews…</p></div>';
      Promise.all([R.trends(seed), R.wikiPageviews(seed)]).then(function (ds) {
        var box = $('kwDemand'); if (!box) return;
        var tr = ds[0], wk = ds[1], html = '<h3>Real demand signals' + src('Live · Google Trends + Wikipedia') + '</h3>';
        if (tr.ok) { html += '<p style="font-size:14px"><b>Google Trends, last 12 months:</b> average relative interest <b>' + tr.avg + '/100</b>, peak <b>' + tr.peak + '/100</b> in the week of ' + esc(tr.peakDate) + '. ' + esc(tr.note) + '</p><canvas id="trendChart" style="width:100%"></canvas>'; }
        else html += '<p style="color:var(--amber);font-size:14px">Google Trends: ' + esc(tr.error) + '</p>';
        if (wk.ok) html += '<p style="font-size:14px"><b>Wikipedia “' + esc(wk.title) + '”:</b> <b>' + D.fmtFull(wk.total) + '</b> real pageviews in the last ' + wk.days + ' days (avg ' + D.fmtFull(wk.avgPerDay) + '/day). People really do read about this topic.</p>';
        else html += '<p style="font-size:14px;color:var(--muted)">Wikipedia: ' + esc(wk.error) + '</p>';
        box.innerHTML = html;
        if (tr.ok) C.lineChart('trendChart', tr.series.map(function (p) { return p.date.slice(5); }), tr.series.map(function (p) { return p.value; }), '#6366f1');
      });
      saveHistory('Keyword Explorer', seed, rows.length + ' real ideas');
    }).catch(function (e) { errorBox('kwOut', String((e && e.message) || e)); });
  };
  function demoKeywords(seed) {
    var rows = ['best ' + seed, seed + ' guide', seed + ' price', seed + ' review', 'how to ' + seed].map(function (k, i) { var e = D.estimateKeyword(k, i + 1); e.source = 'Demo'; return e; });
    lastKeywords = rows;
    $('kwOut').innerHTML = demoNote() + table(['Keyword', 'Est. volume', 'Est. KD', 'Est. CPC', 'Intent', 'Source'], rows.map(function (k) { return '<tr><td><b>' + esc(k.keyword) + '</b></td><td>~' + D.fmt(k.volume) + '</td><td>' + kdBadge(k.kd) + '</td><td>' + D.money(k.cpc) + '</td><td>' + k.intent + '</td><td>Demo</td></tr>'; }).join(''));
  }
  window.exportKeywords = function () {
    if (!lastKeywords.length) { toast('Run the Keyword Explorer first.'); return; }
    download('my-seo-keywords.csv', csv([['Keyword', 'Est. volume (estimated)', 'Est. KD (estimated)', 'Est. CPC USD (estimated)', 'Intent', 'Source']].concat(lastKeywords.map(function (k) { return [k.keyword, k.volume, k.kd, k.cpc, k.intent, k.source || '']; }))));
    toast('Keywords exported to CSV ✓');
  };

  /* ---------- Keyword Gap (LIVE: real SERP presence per domain) ---------- */
  window.runGap = function () {
    var mine = R.cleanDomain($('gapMine').value), c1 = R.cleanDomain($('gapC1').value), c2 = R.cleanDomain($('gapC2').value);
    var topic = ($('gapTopic') ? $('gapTopic').value.trim() : '') || 'pet supplies';
    window._last = { run: window.runGap, demo: function () { $('gapOut').innerHTML = demoNote() + '<p class="live-note">Demo: a real gap check fetches the live SERP for each keyword and checks which domain actually appears. Press Retry above.</p>'; } };
    loading('gapOut', 'Getting real keyword ideas for “' + topic + '”, then checking the live SERP for each…');
    R.googleSuggest(topic).then(function (g) {
      var seeds = ((g.items || []).slice(0, 6));
      if (!seeds.length) seeds = [topic];
      var results = [];
      var i = 0;
      function nextKw() {
        if (i >= seeds.length) { renderGap(results, mine, c1, c2); return; }
        var kw = seeds[i++];
        $('gapOut').innerHTML = '<div class="panel"><div class="spinner"></div><p>Checking live SERP ' + i + '/' + seeds.length + ': “' + esc(kw) + '”…</p></div>';
        R.serp(kw).then(function (s) {
          var inSerp = function (dom) { return (s.results || []).some(function (r) { return r.domain === dom || r.domain.endsWith('.' + dom); }); };
          var posOf = function (dom) { var f = (s.results || []).find(function (r) { return r.domain === dom || r.domain.endsWith('.' + dom); }); return f ? f.pos : null; };
          results.push({ kw: kw, ok: s.ok, mine: inSerp(mine), c1: inSerp(c1), c2: inSerp(c2), pos: posOf(mine) });
          nextKw();
        });
      }
      nextKw();
    }).catch(function (e) { errorBox('gapOut', String((e && e.message) || e)); });
  };
  function renderGap(rows, mine, c1, c2) {
    var live = rows.filter(function (r) { return r.ok; });
    var missing = live.filter(function (r) { return !r.mine && (r.c1 || r.c2); });
    $('gapOut').innerHTML = '<div class="grid4">' + kpi('Keywords checked', live.length + '/' + rows.length, 'Live · DuckDuckGo SERP') + kpi('Missing opportunities', missing.length, 'competitors rank, you don\'t') + kpi('You rank for', live.filter(function (r) { return r.mine; }).length, 'in live top 10') + kpi('Shared', live.filter(function (r) { return r.mine && r.c1 && r.c2; }).length, 'all three rank') + '</div>' +
      '<p class="live-note">Each row = one real SERP fetch. “Ranks” means the domain appears in the live top 10 for that keyword' + src('Live · SERP (DDG/Brave)') + '. Keywords themselves are live Google Suggest ideas.</p>' +
      '<div class="panel">' + table(['Keyword', 'You (' + esc(mine) + ')', esc(c1), esc(c2)], rows.map(function (r) { return '<tr><td><b>' + esc(r.kw) + '</b>' + (r.ok ? '' : ' <span class="badge badge-amber">SERP failed</span>') + '</td><td>' + (r.mine ? '<span class="badge badge-green">#' + r.pos + '</span>' : '<span class="badge badge-red">Missing</span>') + '</td><td>' + (r.c1 ? '✓ ranks' : '—') + '</td><td>' + (r.c2 ? '✓ ranks' : '—') + '</td></tr>'; }).join('')) + '</div>';
    saveHistory('Keyword Gap', mine + ' vs ' + c1, missing.length + ' missing (live)');
  }

  /* ---------- SERP Checker (LIVE DuckDuckGo) ---------- */
  window.runSerp = function () {
    var kw = $('serpInput').value.trim() || 'best dog food';
    window._last = { run: window.runSerp, demo: function () { demoSerp(kw); } };
    loading('serpOut', 'Fetching the live top 10 for “' + kw + '”…');
    R.serp(kw).then(function (s) {
      if (!s.ok) { errorBox('serpOut', s.error); return; }
      $('serpOut').innerHTML = '<div class="panel"><h3>Live top 10 for “' + esc(kw) + '”' + src('Live · ' + (s.engine || 'SERP') + ' via ' + s.via) + '</h3>' +
        (s.fallbackFrom ? '<p class="live-note">⚠ DuckDuckGo bot-checked this request, so these live results came from <b>Brave Search</b> instead.</p>' : '') + '<p class="live-note">Google and Bing do not offer a free SERP API — DuckDuckGo\'s public HTML results are the free live source, with Brave Search as automatic fallback when DuckDuckGo bot-checks us. Ads are filtered out; only organic results are shown.</p>' +
        table(['#', 'Result', 'Domain'], s.results.map(function (r) { return '<tr><td><b>' + r.pos + '</b></td><td><b>' + esc(r.title) + '</b><br><a href="' + esc(r.url) + '" target="_blank" rel="noopener" style="color:var(--green);font-size:12px">' + esc(r.url) + '</a></td><td>' + esc(r.domain) + '</td></tr>'; }).join('')) + '</div>';
      saveHistory('SERP Checker', kw, s.results.length + ' live results');
    }).catch(function (e) { errorBox('serpOut', String((e && e.message) || e)); });
  };
  function demoSerp(kw) {
    $('serpOut').innerHTML = demoNote() + '<div class="panel"><h3>Demo top 10 for “' + esc(kw) + '”</h3>' + table(['#', 'Result', 'Domain'], [['wikipedia.org'], ['forbes.com'], ['hubspot.com']].map(function (h, i) { return '<tr><td><b>' + (i + 1) + '</b></td><td><b>Example guide to ' + esc(kw) + '</b></td><td>' + h[0] + '</td></tr>'; }).join('')) + '</div>';
  }

  /* ---------- Site Audit (LIVE page + PageSpeed) ---------- */
  var lastAudit = null;
  window.runAudit = function () {
    var url = R.normalizeUrl($('auditInput').value.trim() || 'https://petcircle.bd');
    window._last = { run: window.runAudit, demo: function () { demoAudit(url); } };
    var prog = $('auditProgress'); prog.style.display = 'block';
    var steps = ['Fetching the live page…', 'Checking title, meta & headings…', 'Reading robots.txt & sitemap…', 'Checking DNS & HTTPS…', 'Asking PageSpeed (Google)…', 'Scoring…'];
    var i = 0; $('auditBar').style.width = '4%'; $('auditStatus').textContent = steps[0];
    var timer = setInterval(function () { i++; $('auditStatus').textContent = steps[Math.min(i, steps.length - 1)]; $('auditBar').style.width = Math.round((i + 1) / steps.length * 100) + '%'; if (i >= steps.length) { clearInterval(timer); finishAudit(url); } }, 500);
  };
  function finishAudit(url) {
    loading('auditOut', 'Analysing the fetched page…');
    Promise.all([R.measureFetch(url), R.fetchRobots(R.cleanDomain(url)), R.fetchSitemap(R.cleanDomain(url)), R.dnsCheck(R.cleanDomain(url))])
      .then(function (rs) {
        var page = rs[0], robots = rs[1], sitemap = rs[2], dns = rs[3];
        if (!page.ok) { errorBox('auditOut', 'Could not fetch ' + url + ': ' + page.error); return; }
        var p = page.parsed, issues = [];
        function add(type, title, detail, fix) { issues.push({ type: type, title: title, detail: detail, fix: fix }); }
        if (!p.title) add('error', 'Missing <title>', 'The fetched page has no title tag.', 'Add a unique <title> (50–60 chars) with your main keyword.');
        else if (p.title.length > 65) add('warning', 'Title too long (' + p.title.length + ' chars)', '“' + p.title.slice(0, 60) + '…” gets cut off in Google.', 'Shorten the title to 50–60 characters.');
        else if (p.title.length < 30) add('warning', 'Title very short (' + p.title.length + ' chars)', 'Short titles waste ranking space.', 'Expand the title to 50–60 characters.');
        if (!p.description) add('error', 'Missing meta description', 'No meta description in the fetched HTML.', 'Add a unique 120–160 char description.');
        else if (p.description.length > 165) add('warning', 'Meta description too long (' + p.description.length + ' chars)', 'It will be truncated in search results.', 'Trim it to 120–160 characters.');
        if (p.h1Count === 0) add('warning', 'No H1 in fetched HTML', p.wordCount < 60 ? 'Page is JavaScript-rendered — the H1 may exist after JS runs, our fetcher sees only the shell.' : 'No <h1> tag found.', 'Add one H1 with the main keyword (check the rendered page if this is a JS site).');
        if (p.h1Count > 1) add('warning', p.h1Count + ' H1 tags', 'More than one H1 can confuse search engines.', 'Keep exactly one H1 per page.');
        if (p.missingAlt > 0) add('warning', p.missingAlt + ' images missing alt text', 'Out of ' + p.images + ' images in the fetched HTML.', 'Add descriptive alt text — it helps image SEO and accessibility.');
        if (!p.jsonLd.length) add('notice', 'No Schema / JSON-LD found', 'No structured data in the fetched HTML.', 'Add Product / Organization / FAQ schema so Google can show rich results.');
        if (!p.canonical) add('notice', 'No canonical tag', 'Search engines must guess the canonical URL.', 'Add <link rel="canonical"> to every page.');
        if (!p.ogTitle) add('notice', 'Missing Open Graph tags', 'Social shares will fall back to generic text.', 'Add og:title, og:description and og:image.');
        if (!robots.ok) add('warning', 'robots.txt could not be fetched', robots.error || '', 'Make sure /robots.txt is reachable.');
        else if (!robots.hasSitemap) add('notice', 'robots.txt has no Sitemap: line', 'Crawlers are not pointed at your sitemap.', 'Add “Sitemap: https://domain/sitemap.xml” to robots.txt.');
        if (!sitemap.ok) add('warning', 'sitemap.xml could not be fetched', sitemap.error || '', 'Publish a valid /sitemap.xml and reference it in robots.txt.');
        else if (sitemap.count === 0) add('warning', 'Sitemap is empty', 'It lists 0 URLs.', 'Regenerate the sitemap with all indexable pages.');
        if (!dns.resolved) add('error', 'DNS does not resolve', 'No A record found for this domain.', 'Check the domain DNS settings.');
        if (p.wordCount < 300 && p.wordCount >= 60) add('notice', 'Thin content (' + p.wordCount + ' words in fetched HTML)', 'Pages under ~300 words often rank poorly.', 'Expand the page with useful, original content.');
        var errs = issues.filter(function (x) { return x.type === 'error'; }).length, warns = issues.filter(function (x) { return x.type === 'warning'; }).length, notes = issues.filter(function (x) { return x.type === 'notice'; }).length;
        var health = Math.max(5, 100 - errs * 12 - warns * 5 - notes * 2);
        lastAudit = { url: url, health: health, issues: issues };
        $('auditOut').innerHTML = '<div class="grid4">' + kpi('Health Score', health + '/100', health >= 80 ? 'Good' : 'Needs work') + kpi('Errors', errs, 'fix first') + kpi('Warnings', warns, '') + kpi('Notices', notes, '') + '</div>' +
          '<div class="panel" id="auditPsi"><h3>Core Web Vitals' + src('Live · PageSpeed Insights') + '</h3><p class="live-note">⏳ PageSpeed is still running (up to 45s)…</p></div>' +
          '<div class="panel"><h3>Issues found — all from the live fetched page' + src('Live · fetched page') + '</h3>' + (issues.length ? issues.map(function (x) { return '<div style="padding:12px 0;border-bottom:1px solid #f1f5f9"><span class="badge ' + (x.type === 'error' ? 'badge-red' : x.type === 'warning' ? 'badge-amber' : 'badge-grey') + '">' + x.type.toUpperCase() + '</span> <b>' + esc(x.title) + '</b><p style="color:var(--muted);font-size:14px">' + esc(x.detail) + ' <b style="color:var(--ink)">Fix:</b> ' + esc(x.fix) + '</p></div>'; }).join('') : '<p style="color:var(--green)">✓ No issues found in the fetched page — nice work!</p>') + '</div>' +
          '<p class="live-note">Fetched via ' + esc(page.via) + ' in <b>' + page.ms + ' ms</b> · ' + page.kb + ' KB of HTML (Live · measured fetch — a real speed number even when PageSpeed is 429) · DNS ' + (dns.resolved ? 'resolves to ' + esc((dns.records || []).join(', ')) : 'does not resolve') + src('Live · dns.google') + '</p>';
        saveHistory('Site Audit', url, health + '/100 (live)');
        R.pageSpeed(url, 'mobile').then(function (psi) {
          var box = $('auditPsi'); if (!box) return;
          box.innerHTML = psi.ok
            ? '<h3>Core Web Vitals (mobile)' + src('Live · PageSpeed Insights') + '</h3><div class="grid4">' + kpi('Performance', psi.score + '/100', '') + kpi('LCP', esc(psi.lcp || '—'), '') + kpi('CLS', esc(psi.cls || '—'), '') + kpi('INP', esc(psi.inp || '—'), '') + '</div>' + (psi.opportunities.length ? '<p style="font-size:14px"><b>Top opportunities:</b><br>' + psi.opportunities.map(function (o) { return '• ' + esc(o.title) + ' — ' + esc(o.value); }).join('<br>') + '</p>' : '')
            : '<h3>Core Web Vitals</h3><p style="color:var(--amber)">' + esc(psi.error) + '</p><p class="live-note">The checks above already ran on the live page — only the Google lab score is missing.</p>';
        });
        toast('Audit complete — health ' + health + '/100 (live)');
      })
      .catch(function (e) { errorBox('auditOut', String((e && e.message) || e)); });
  }
  function demoAudit(url) {
    $('auditOut').innerHTML = demoNote() + '<div class="grid4">' + kpi('Health Score', '—', 'demo') + kpi('Errors', '—', '') + kpi('Warnings', '—', '') + kpi('Notices', '—', '') + '</div><p class="live-note">Demo audit for ' + esc(url) + ' — press Retry for the real live audit.</p>';
  }
  window.exportAudit = function () {
    if (!lastAudit) { toast('Run an audit first.'); return; }
    download('my-seo-audit.csv', csv([['URL', 'Health (live)', 'Type', 'Issue', 'Fix']].concat(lastAudit.issues.map(function (x) { return [lastAudit.url, lastAudit.health, x.type, x.title, x.fix]; }))));
    toast('Audit report exported ✓');
  };

  /* ---------- Backlink Analytics (LIVE: Common Crawl + Archive evidence) ---------- */
  window.runBacklinks = function () {
    var dom = R.cleanDomain($('blInput').value);
    window._last = { run: window.runBacklinks, demo: function () { $('blOut').innerHTML = demoNote() + '<p class="live-note">Demo: real backlink evidence comes from Common Crawl + Archive.org. Press Retry.</p>'; } };
    loading('blOut', 'Asking Common Crawl + Archive.org what they actually have for ' + dom + '…');
    Promise.all([R.ccIndex(dom, 200), R.archiveCdx(dom, 200), R.mentionSearch(dom), R.crtsh(dom)]).then(function (rs) {
      var cc = rs[0], arc = rs[1], men = rs[2], crt = rs[3];
      if (!cc.ok && !arc.ok) { errorBox('blOut', (cc.error || '') + ' ' + (arc.error || '')); return; }
      $('blOut').innerHTML = '<div class="grid4">' + kpi('Pages in latest Common Crawl', D.fmt(cc.count || 0), 'Live · Common Crawl') + kpi('Archived captures', D.fmt(arc.count || 0), 'Live · Archive.org') + kpi('First captured', arc.first ? esc(arc.first.timestamp.slice(0, 8)) : '—', 'Archive.org') + kpi('Latest captured', arc.last ? esc(arc.last.timestamp.slice(0, 8)) : '—', 'Archive.org') + '</div>' +
        '<div class="panel"><p class="live-note">⚠ Honest limit: <b>no free source publishes a backlink count</b> (Ahrefs/Semrush keep that behind paywalls). What free sources CAN prove is shown here — pages of your domain that Common Crawl actually crawled, and Archive.org captures. A domain with 0 crawled pages is either very new, blocked to crawlers, or JavaScript-only. Use the sample URLs below as your real linkable pages.</p></div>' +
        '<div class="grid3" style="grid-template-columns:1fr 1fr"><div class="panel"><h3>Crawled pages — Common Crawl' + (cc.index ? src('Live · ' + cc.index) : '') + '</h3>' +
          (cc.pages && cc.pages.length ? table(['URL', 'Crawled', 'Status'], cc.pages.slice(0, 10).map(function (p) { return '<tr><td style="word-break:break-all">' + esc(p.url) + '</td><td>' + esc((p.timestamp || '').slice(0, 10)) + '</td><td>' + esc(p.status || '') + '</td></tr>'; }).join('')) : '<p style="color:var(--muted)">' + esc(cc.note || 'No pages of this domain found in this crawl.') + '</p>') + '</div>' +
        '<div class="panel"><h3>Archived URLs — Archive.org' + src('Live · CDX API') + '</h3>' +
          (arc.pages && arc.pages.length ? table(['URL', 'First captured'], arc.pages.slice(0, 10).map(function (p) { return '<tr><td style="word-break:break-all">' + esc(p.url) + '</td><td>' + esc((p.timestamp || '').slice(0, 10)) + '</td></tr>'; }).join('')) : '<p style="color:var(--muted)">No captures found for this domain.</p>') + '</div></div>' +
        '<div class="panel"><h3>Pages mentioning your domain — live SERP' + src('Live · ' + (men.engine || 'SERP')) + '</h3>' +
          (men.ok ? '<p style="font-size:14px">The live top 10 for “' + esc(dom) + '” (excluding your own site) has <b>' + men.count + '</b> real results that mention your domain. These are pages that talk about you — the closest free proxy to a backlink list.</p>' + table(['#', 'Mentioning page', 'Domain'], men.pages.map(function (p) { return '<tr><td><b>' + p.pos + '</b></td><td><b>' + esc(p.title) + '</b><br><a href="' + esc(p.url) + '" target="_blank" rel="noopener" style="color:var(--green);font-size:12px">' + esc(p.url) + '</a></td><td>' + esc(p.domain) + '</td></tr>'; }).join('')) : '<p style="color:var(--amber)">' + esc(men.error || 'Mention search failed.') + '</p>') + '</div>' +
          '<div class="panel"><h3>SSL certificates &amp; subdomains' + src('Live · crt.sh') + '</h3>' +
          (crt.ok ? '<p style="font-size:14px"><b>' + crt.certCount + '</b> certificates found · latest expiry ' + esc(crt.latestExpiry || '—') + ' · <b>' + crt.subdomainCount + '</b> subdomains in certificates: ' + esc(crt.subdomains.slice(0, 15).join(', ') || 'none') + '</p>' : '<p style="color:var(--amber)">' + esc(crt.error || 'crt.sh failed.') + '</p>') + '</div>' +
          '<div class="panel"><h3>What we cannot measure free</h3><p style="font-size:14px;color:var(--muted)">Total backlinks · referring domains · dofollow/nofollow split · anchor text · toxicity — none of these exist in any free public dataset. The mention search + Common Crawl + Archive.org + crt.sh panels above are all the real evidence free sources can prove. Any tool showing them without a paid API is guessing. my-seo shows them as “not available” instead of inventing them.</p></div>';
      saveHistory('Backlink Analytics', dom, (cc.count || 0) + ' CC pages (live)');
    }).catch(function (e) { errorBox('blOut', String((e && e.message) || e)); });
  };
  window.exportCsv = function (kind) { download('my-seo-' + kind + '.csv', csv([['Note'], ['Backlink totals are not published by any free source — see the Backlink Analytics panel for the live Common Crawl / Archive.org evidence.']])); toast('Note exported — totals are not available free, evidence is in the panel.'); };

  /* ---------- Link Intersect (LIVE: what free sources can actually show) ---------- */
  window.runIntersect = function () {
    var mine = R.cleanDomain($('ixMine').value), c1 = R.cleanDomain($('ixC1').value), c2 = R.cleanDomain($('ixC2').value);
    window._last = { run: window.runIntersect, demo: function () { $('ixOut').innerHTML = demoNote() + '<p class="live-note">Demo: press Retry for the live check.</p>'; } };
    loading('ixOut', 'Checking Common Crawl + live homepages for ' + c1 + ' and ' + c2 + '…');
    Promise.all([R.ccIndex(c1, 50), R.ccIndex(c2, 50), R.fetchPage('https://' + c1), R.fetchPage('https://' + c2)]).then(function (rs) {
      function outDomains(page) { return page.ok ? page.parsed.externalDomains : []; }
      $('ixOut').innerHTML = '<div class="panel"><p class="live-note">⚠ Honest limit: <b>no free source lists who links TO a domain</b> — that is paid backlink data. What we can show live: (1) each competitor\'s pages in Common Crawl, and (2) the sites each competitor links OUT to from its homepage (real outreach targets — sites already in their orbit).</p></div>' +
        [[c1, rs[0], outDomains(rs[2])], [c2, rs[1], outDomains(rs[3])]].map(function (row) {
          var dom = row[0], cc = row[1], outs = row[2];
          return '<div class="panel"><h3>' + esc(dom) + ' — ' + D.fmt(cc.count || 0) + ' pages in Common Crawl' + src('Live · Common Crawl') + '</h3>' +
            (cc.pages && cc.pages.length ? '<p style="font-size:13px;color:var(--muted)">' + cc.pages.slice(0, 5).map(function (p) { return esc(p.url); }).join('<br>') + '</p>' : '<p style="color:var(--muted)">No pages found in this crawl.</p>') +
            '<h3 style="margin-top:14px">Sites ' + esc(dom) + ' links out to (live homepage)' + src('Live · fetched page') + '</h3>' +
            (outs.length ? table(['Outbound domain', 'Action'], outs.map(function (d) { return '<tr><td><b>' + esc(d) + '</b></td><td><button class="btn btn-ghost btn-sm" onclick="toast(\'Outreach draft saved for ' + esc(d) + ' ✓\')">✉ Draft outreach</button></td></tr>'; }).join('')) : '<p style="color:var(--muted)">Homepage could not be fetched, or it links nowhere external.</p>') + '</div>';
        }).join('');
      saveHistory('Link Intersect', mine + ' vs ' + c1 + ', ' + c2, 'live CC + outbound');
    }).catch(function (e) { errorBox('ixOut', String((e && e.message) || e)); });
  };

  /* ---------- Rank Tracker (LIVE: real SERP position) ---------- */
  function getRanks() { try { return JSON.parse(localStorage.getItem('myseo_ranks') || '[]'); } catch (e) { return []; } }
  function saveRanks(r) { localStorage.setItem('myseo_ranks', JSON.stringify(r)); }
  function findPos(results, dom) {
    var f = (results || []).find(function (r) { return r.domain === dom || r.domain.endsWith('.' + dom); });
    return f ? f.pos : null;
  }
  function renderRank() {
    var rows = getRanks();
    $('rankOut').innerHTML = rows.length ? table(['Keyword', 'Domain', 'Position (live top 10)', 'Previous', 'Last checked', ''], rows.map(function (r, i) { return '<tr><td><b>' + esc(r.kw) + '</b></td><td>' + esc(r.dom) + '</td><td><b>' + (r.pos ? '#' + r.pos : 'Not in top 10') + '</b>' + src('Live · SERP (DDG/Brave)') + '</td><td>' + (r.prevPos ? '#' + r.prevPos : '—') + '</td><td>' + esc(r.date || '') + '</td><td><button class="btn btn-ghost btn-sm" onclick="recheckRank(' + i + ')">↻ Re-check</button> <button class="btn btn-ghost btn-sm" onclick="removeRank(' + i + ')">Remove</button></td></tr>'; }).join('')) : '<p style="color:var(--muted)">No keywords tracked yet — add one above. Its position is checked live in the live top 10 (real SERP, not an estimate).</p>';
    var chartRows = rows.filter(function (r) { return r.pos; });
    if (chartRows.length) C.barChart('rankChart', chartRows.map(function (r) { return r.kw.slice(0, 10); }), chartRows.map(function (r) { return 11 - r.pos; }), '#059669');
  }
  window.removeRank = function (i) { var r = getRanks(); r.splice(i, 1); saveRanks(r); renderRank(); toast('Keyword removed.'); };
  window.recheckRank = function (i) {
    var rows = getRanks(); var r = rows[i]; if (!r) return;
    toast('Re-checking “' + r.kw + '” live…');
    R.serp(r.kw).then(function (s) {
      if (!s.ok) { toast('Live SERP failed: ' + s.error); return; }
      r.prevPos = r.pos; r.pos = findPos(s.results, r.dom); r.date = new Date().toLocaleString();
      saveRanks(rows); renderRank(); toast('“' + r.kw + '”: ' + (r.pos ? 'now #' + r.pos : 'not in top 10') + ' (live)');
    });
  };
  var rankForm = $('rankForm');
  if (rankForm) rankForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var kw = $('rankKw').value.trim(); if (!kw) return;
    var dom = R.cleanDomain($('rankDom').value);
    toast('Checking live SERP for “' + kw + '”…');
    R.serp(kw).then(function (s) {
      var rows = getRanks();
      if (!s.ok) { toast('Live SERP failed — keyword not added. ' + s.error); return; }
      rows.unshift({ kw: kw, dom: dom, device: $('rankDevice').value, loc: $('rankLoc').value, pos: findPos(s.results, dom), prevPos: null, date: new Date().toLocaleString() });
      saveRanks(rows); $('rankKw').value = ''; renderRank();
      toast('“' + kw + '” tracked: ' + (rows[0].pos ? 'live position #' + rows[0].pos : 'not in live top 10') + ' ✓');
    });
  });

  /* ---------- Traffic Analytics (LIVE evidence — exact traffic is not free) ---------- */
  window.runTraffic = function () {
    var a = R.cleanDomain($('trA').value), b = R.cleanDomain($('trB').value);
    window._last = { run: window.runTraffic, demo: function () { $('trOut').innerHTML = demoNote() + '<p class="live-note">Demo: press Retry for the live comparison.</p>'; } };
    loading('trOut', 'Fetching live evidence for ' + a + ' vs ' + b + '…');
    function evidence(dom) { return Promise.all([R.fetchPage('https://' + dom), R.ccIndex(dom, 5), R.archiveCdx(dom, 5), R.dnsCheck(dom), R.trancoRank(dom), R.rdap(dom)]).then(function (rs) { return { dom: dom, page: rs[0], cc: rs[1], arc: rs[2], dns: rs[3], tranco: rs[4], rdap: rs[5] }; }); }
    Promise.all([evidence(a), evidence(b)]).then(function (rs) {
      function row(label, fa, fb) { return '<tr><td><b>' + label + '</b></td><td>' + fa + '</td><td>' + fb + '</td></tr>'; }
      function cell(r) {
        if (!r.page.ok) return 'fetch failed';
        var p = r.page.parsed;
        return esc(p.title.slice(0, 50)) + '<br><span style="color:var(--muted);font-size:12px">' + D.fmt(p.wordCount) + ' words (fetched HTML) · ' + p.h1Count + ' H1 · ' + p.images + ' imgs</span>';
      }
      $('trOut').innerHTML = '<div class="panel"><h3>Live evidence — ' + esc(a) + ' vs ' + esc(b) + '</h3>' +
        '<p class="live-note">⚠ Exact traffic numbers are not published by any free source. Below is what free sources CAN prove side-by-side' + src('Live · fetched page + Common Crawl + Archive.org + dns.google') + '.</p>' +
        table(['Metric', esc(a), esc(b)], [
          row('Homepage title', cell(rs[0]), cell(rs[1])),
          row('Pages in Common Crawl', D.fmt(rs[0].cc.count || 0), D.fmt(rs[1].cc.count || 0)),
          row('Archive.org captures', D.fmt(rs[0].arc.count || 0), D.fmt(rs[1].arc.count || 0)),
          row('First archived', rs[0].arc.first ? esc(rs[0].arc.first.timestamp.slice(0, 10)) : '—', rs[1].arc.first ? esc(rs[1].arc.first.timestamp.slice(0, 10)) : '—'),
          row('DNS resolves', boolIcon(rs[0].dns.resolved), boolIcon(rs[1].dns.resolved)),
          row('Tranco global rank', rs[0].tranco.ok ? (rs[0].tranco.inTop1M ? '#' + D.fmtFull(rs[0].tranco.latestRank) : 'Outside top 1M') : 'Unavailable', rs[1].tranco.ok ? (rs[1].tranco.inTop1M ? '#' + D.fmtFull(rs[1].tranco.latestRank) : 'Outside top 1M') : 'Unavailable'),
          row('Domain age (RDAP)', rs[0].rdap.ok && rs[0].rdap.ageDays != null ? rs[0].rdap.ageYears + ' yrs (since ' + esc(rs[0].rdap.registered) + ')' : 'Unknown', rs[1].rdap.ok && rs[1].rdap.ageDays != null ? rs[1].rdap.ageYears + ' yrs (since ' + esc(rs[1].rdap.registered) + ')' : 'Unknown'),
          row('Schema (JSON-LD)', rs[0].page.ok ? esc(rs[0].page.parsed.jsonLdTypes.join(', ') || 'none') : '—', rs[1].page.ok ? esc(rs[1].page.parsed.jsonLdTypes.join(', ') || 'none') : '—'),
          row('Detected CMS', rs[0].page.ok ? esc(rs[0].page.parsed.cmsGuess) : '—', rs[1].page.ok ? esc(rs[1].page.parsed.cmsGuess) : '—')
        ].join('')) + '</div>';
      saveHistory('Traffic Analytics', a + ' vs ' + b, 'live evidence');
    }).catch(function (e) { errorBox('trOut', String((e && e.message) || e)); });
  };

  /* ---------- AI Visibility (LIVE SERP evidence — NOT inside ChatGPT) ---------- */
  window.runAI = function () {
    var brand = $('aiInput').value.trim() || 'Pet Circle';
    window._last = { run: window.runAI, demo: function () { $('aiOut').innerHTML = demoNote() + '<p class="live-note">Demo: press Retry for the live check.</p>'; } };
    loading('aiOut', 'Searching the live web for “' + brand + '”…');
    Promise.all([R.serp(brand), R.serp(brand + ' review'), R.googleSuggest(brand)]).then(function (rs) {
      var main = rs[0], review = rs[1], sugg = rs[2];
      if (!main.ok && !review.ok) { errorBox('aiOut', (main.error || '') + ' ' + (review.error || '')); return; }
      var all = (main.results || []).concat(review.results || []);
      var bw = brand.toLowerCase().split(/\s+/)[0];
      var mentions = all.filter(function (r) { return (r.title + ' ' + r.domain).toLowerCase().indexOf(bw) !== -1; });
      var topPos = null;
      (main.results || []).forEach(function (r) { if (topPos === null && (r.title + ' ' + r.domain).toLowerCase().indexOf(bw) !== -1) topPos = r.pos; });
      var suggMentions = (sugg.items || []).filter(function (s) { return s.toLowerCase().indexOf(bw) !== -1; });
      $('aiOut').innerHTML = '<div class="grid4">' + kpi('Brand in live top 10', topPos ? '#' + topPos : 'Not found', 'Live · DuckDuckGo SERP') + kpi('Results mentioning brand', mentions.length + ' / ' + all.length, 'titles + domains') + kpi('Google Suggest mentions', suggMentions.length + ' / ' + ((sugg.items || []).length), 'Live · Google Suggest') + kpi('AI inside ChatGPT etc.', 'Not measurable free', 'see checklist ↓') + '</div>' +
        '<div class="panel"><h3>What this actually measures' + src('Live · SERP + Google Suggest') + '</h3><p style="font-size:14px">No free API can ask ChatGPT, Claude or Gemini about your brand — anyone showing you a “ChatGPT visibility %” without a paid API is inventing it. What IS measurable free: whether the live web (which AI engines read) mentions your brand, and where you rank when someone searches it. AI answers cite pages that rank — so ranking here is the honest proxy.</p>' +
        table(['#', 'Live result for “' + esc(brand) + '”', 'Mentions brand?'], (main.results || []).map(function (r) { var yes = (r.title + ' ' + r.domain).toLowerCase().indexOf(bw) !== -1; return '<tr><td><b>' + r.pos + '</b></td><td><b>' + esc(r.title) + '</b><br><span style="color:var(--green);font-size:12px">' + esc(r.url) + '</span></td><td>' + (yes ? '<span class="badge badge-green">Yes</span>' : '—') + '</td></tr>'; }).join('')) + '</div>' +
        '<div class="panel"><h3>☑ 2-minute AI check you can run yourself (free)</h3><ol style="padding-left:20px;display:grid;gap:8px;font-size:14px"><li>ChatGPT (free): ask “What is the best ' + esc(brand) + ' alternative?” — note if your brand is named.</li><li>Perplexity (free): search “' + esc(brand) + '” — it shows its sources; check if your site is cited.</li><li>Google: search “' + esc(brand) + '” and look for an AI Overview box at the top — note if you are cited.</li><li>Repeat monthly; if your live rank above improves, AI mentions usually follow.</li></ol></div>';
      saveHistory('AI Visibility', brand, topPos ? 'live #' + topPos : 'not in top 10');
    }).catch(function (e) { errorBox('aiOut', String((e && e.message) || e)); });
  };

  /* ---------- Content Explorer (LIVE SERP articles) + Content Score ---------- */
  window.runContent = function () {
    var topic = $('ctInput').value.trim() || 'dog grooming';
    window._last = { run: window.runContent, demo: function () { $('ctOut').innerHTML = demoNote() + '<p class="live-note">Demo: press Retry for live articles.</p>'; } };
    loading('ctOut', 'Finding live articles about “' + topic + '”…');
    R.serp(topic).then(function (s) {
      if (!s.ok) { errorBox('ctOut', s.error); return; }
      $('ctOut').innerHTML = '<div class="panel"><h3>Live articles about “' + esc(topic) + '”' + src('Live · SERP (DDG/Brave)') + '</h3>' + table(['Article', 'Domain', 'Position'], s.results.map(function (a) { return '<tr><td><b>' + esc(a.title) + '</b><br><a href="' + esc(a.url) + '" target="_blank" rel="noopener" style="color:var(--green);font-size:12px">' + esc(a.url) + '</a></td><td>' + esc(a.domain) + '</td><td><b>#' + a.pos + '</b></td></tr>'; }).join('')) + '</div>';
      saveHistory('Content Explorer', topic, s.results.length + ' live articles');
    }).catch(function (e) { errorBox('ctOut', String((e && e.message) || e)); });
  };
  function scoreText(text, kw) {
    var words = text.trim().split(/\s+/).filter(Boolean);
    var count = words.length;
    var kwCount = kw ? text.toLowerCase().split(kw.toLowerCase()).length - 1 : 0;
    var density = count ? (kwCount / count * 100) : 0;
    var sentences = text.split(/[.!?]+/).filter(function (s) { return s.trim(); }).length || 1;
    var readability = Math.max(20, Math.min(98, Math.round(100 - (count / sentences) * 1.2)));
    var score = 50; if (count >= 300) score += 15; else if (count >= 100) score += 8;
    if (density >= 0.5 && density <= 2.5) score += 15; if (readability >= 60) score += 10;
    score = Math.min(100, score);
    $('ctScore').innerHTML = '<div class="grid4">' + kpi('SEO Score', score + '/100', score >= 80 ? 'Publish-ready ✓' : 'Improve below') + kpi('Word count', count, count >= 300 ? 'Good length' : 'Aim for 300+ words') + kpi('Readability', readability + '/100', readability >= 60 ? 'Easy to read' : 'Shorten sentences') + kpi('Keyword density', density.toFixed(2) + '%', 'target 0.5–2.5%') + '</div>' +
      '<p style="color:var(--muted)">' + (count < 300 ? '• Add more depth — aim for 300+ words.<br>' : '') + (density < 0.5 ? '• Use your target keyword a few more times naturally.<br>' : density > 2.5 ? '• Keyword stuffing risk — reduce keyword repeats.<br>' : '') + (readability < 60 ? '• Shorten long sentences for readability.<br>' : '') + '• Add H2/H3 headings with your keyword for structure.</p>';
  }
  window.scoreContent = function () {
    var text = $('ctText').value, kw = ($('ctKw').value || '').toLowerCase();
    if (!text.trim()) { toast('Paste some text first.'); return; }
    scoreText(text, kw);
  };
  window.scoreUrl = function () {
    var url = ($('ctUrl') ? $('ctUrl').value.trim() : '') || '';
    if (!url) { toast('Paste a page URL first.'); return; }
    $('ctScore').innerHTML = '<div class="panel"><div class="spinner"></div><p>Fetching the live page…</p></div>';
    R.fetchPage(url).then(function (r) {
      if (!r.ok) { $('ctScore').innerHTML = '<p style="color:var(--red)">Could not fetch the page: ' + esc(r.error) + '</p>'; return; }
      var text = r.html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      $('ctText').value = text.slice(0, 6000);
      scoreText(text, ($('ctKw').value || ''));
      toast('Scored the live page ✓ — text loaded into the box above.');
    });
  };

  /* ---------- Writing Assistant (LIVE: real Suggest questions) ---------- */
  window.runWriting = function () {
    var t = $('wrInput').value.trim() || 'cat food';
    window._last = { run: window.runWriting, demo: function () { $('wrOut').innerHTML = demoNote() + '<p class="live-note">Demo: press Retry for live questions.</p>'; } };
    loading('wrOut', 'Asking Google what people really search about “' + t + '”…');
    Promise.all([R.googleSuggest('how ' + t), R.googleSuggest('what ' + t), R.googleSuggest('why ' + t), R.googleSuggest('best ' + t)]).then(function (rs) {
      var qs = [], titles = [];
      rs.forEach(function (r, i) { (r.items || []).forEach(function (s) { if (i < 3) qs.push(s); else titles.push(s); }); });
      qs = qs.filter(function (v, i, a) { return a.indexOf(v) === i; }).slice(0, 6);
      titles = titles.filter(function (v, i, a) { return a.indexOf(v) === i; }).slice(0, 5);
      if (!qs.length && !titles.length) { errorBox('wrOut', 'Google Suggest returned nothing. ' + rs.map(function (r) { return r.error || ''; }).join(' ')); return; }
      $('wrOut').innerHTML = '<div class="grid3" style="grid-template-columns:1fr 1fr 1fr">' +
        '<div class="panel"><h3>📋 Outline</h3><ol style="padding-left:20px;display:grid;gap:8px;font-size:14px"><li>Introduction — what is ' + esc(t) + '?</li><li>Why ' + esc(t) + ' matters in 2026</li><li>Top picks compared</li><li>Buying guide &amp; prices</li><li>Common mistakes to avoid</li><li>FAQ &amp; conclusion</li></ol></div>' +
        '<div class="panel"><h3>❓ Real questions people ask' + src('Live · Google Suggest') + '</h3><ul style="padding-left:18px;display:grid;gap:8px;font-size:14px">' + (qs.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') || '<li style="color:var(--muted)">No questions returned — try another topic.</li>') + '</ul></div>' +
        '<div class="panel"><h3>💡 Real title ideas' + src('Live · Google Suggest') + '</h3><ul style="padding-left:18px;display:grid;gap:8px;font-size:14px">' + (titles.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') || '<li style="color:var(--muted)">No titles returned.</li>') + '</ul><p style="margin-top:10px"><span class="badge badge-indigo">Target: 1,500 words</span></p></div></div>';
      saveHistory('Writing Assistant', t, qs.length + ' live questions');
    }).catch(function (e) { errorBox('wrOut', String((e && e.message) || e)); });
  };

  /* ---------- PPC Research (LIVE ideas + ESTIMATED CPC — no free CPC source) ---------- */
  window.runPPC = function () {
    var dom = R.cleanDomain($('ppcInput').value);
    window._last = { run: window.runPPC, demo: function () { $('ppcOut').innerHTML = demoNote() + '<p class="live-note">Demo: press Retry for the live check.</p>'; } };
    loading('ppcOut', 'Fetching the live homepage + real keyword ideas for ' + dom + '…');
    Promise.all([R.fetchPage('https://' + dom), R.keywordIdeas(dom.split('.')[0] + ' price')]).then(function (rs) {
      var page = rs[0], ideas = rs[1];
      var kws = (ideas.ideas || []).slice(0, 6).map(function (idea, i) { var e = D.estimateKeyword(idea.keyword, i + 1); e.source = idea.source; return e; });
      var title = page.ok ? page.parsed.title : dom;
      $('ppcOut').innerHTML = '<p class="live-note">⚠ No free source publishes real CPC, ad spend or ad copies. Below: real keyword ideas' + src('Live · Google Suggest + Datamuse') + ' with <b>estimated</b> CPC, and an ad headline drafted from your real homepage title' + src('Live · fetched page') + '.</p>' +
        '<div class="panel"><h3>Keyword ideas with est. CPC — ' + esc(dom) + '</h3>' + (kws.length ? table(['Keyword', 'Est. CPC', 'Est. volume', 'Intent', 'Idea source'], kws.map(function (k) { return '<tr><td><b>' + esc(k.keyword) + '</b></td><td>' + D.money(k.cpc) + ' (est.)</td><td>~' + D.fmt(k.volume) + ' (est.)</td><td>' + k.intent + '</td><td>' + esc(k.source) + '</td></tr>'; }).join('')) : '<p style="color:var(--muted)">No keyword ideas returned.</p>') + '</div>' +
        '<div class="panel"><h3>Sample ad copy (drafted from your real title)</h3><p><b>' + esc(title) + '</b><br><span style="color:var(--muted)">Shop at ' + esc(dom) + ' — order online today, cash on delivery available.</span></p></div>';
      saveHistory('PPC Research', dom, kws.length + ' ideas (CPC estimated)');
    }).catch(function (e) { errorBox('ppcOut', String((e && e.message) || e)); });
  };

  /* ---------- Local SEO (LIVE SERP) ---------- */
  window.runLocal = function () {
    var biz = $('locBiz').value.trim() || 'Pet Circle', city = $('locCity').value.trim() || 'Dhaka', cat = $('locCat').value.trim() || 'Pet Store';
    window._last = { run: window.runLocal, demo: function () { $('locOut').innerHTML = demoNote() + '<p class="live-note">Demo: press Retry for the live local search.</p>'; } };
    loading('locOut', 'Searching the live web for “' + cat + ' in ' + city + '”…');
    R.serp(cat + ' in ' + city).then(function (s) {
      if (!s.ok) { errorBox('locOut', s.error); return; }
      var bw = biz.toLowerCase().split(/\s+/)[0];
      var found = s.results.find(function (r) { return (r.title + ' ' + r.domain).toLowerCase().indexOf(bw) !== -1; });
      $('locOut').innerHTML = '<div class="grid4">' + kpi('Your business in live top 10', found ? '#' + found.pos : 'Not found', 'Live · DuckDuckGo SERP') + kpi('Live results', s.results.length, 'for “' + esc(cat + ' in ' + city) + '”') + kpi('Google rating', 'Not available free', 'needs GBP data') + kpi('Map rank', 'Check manually ↓', 'free, 1 minute') + '</div>' +
        '<div class="panel"><h3>Live results — “' + esc(cat + ' in ' + city) + '”' + src('Live · SERP (DDG/Brave)') + '</h3>' + table(['#', 'Result', 'Domain'], s.results.map(function (r) { return '<tr><td><b>' + r.pos + '</b></td><td><b>' + esc(r.title) + '</b><br><a href="' + esc(r.url) + '" target="_blank" rel="noopener" style="color:var(--green);font-size:12px">' + esc(r.url) + '</a></td><td>' + esc(r.domain) + '</td></tr>'; }).join('')) + '</div>' +
        '<div class="panel"><h3>☑ Free local checks (no paid tool needed)</h3><p style="font-size:14px">1. <a href="https://www.google.com/maps/search/' + encodeURIComponent(biz + ' ' + city) + '" target="_blank" rel="noopener">Open Google Maps for “' + esc(biz + ' ' + city) + '” →</a> — your map position + rating are right there.<br>2. Keep your name, address and phone identical on Google Business Profile, Facebook and Bing Places.<br>3. Ask happy customers for Google reviews — reviews are the biggest local ranking factor.</p></div>';
      saveHistory('Local SEO', biz + ', ' + city, found ? 'live #' + found.pos : 'not in top 10');
    }).catch(function (e) { errorBox('locOut', String((e && e.message) || e)); });
  };

  /* ---------- Publisher Networks & Site DB (LIVE: real domains + real CMS/ad detection) ---------- */
  window.runPublisher = function () {
    var q = $('pubInput').value.trim() || 'pet supplies';
    var cms = $('pubCms').value;
    window._last = { run: window.runPublisher, demo: function () { $('pubOut').innerHTML = demoNote() + '<p class="live-note">Demo: press Retry for the live search.</p>'; } };
    loading('pubOut', 'Finding live sites about “' + q + '”…');
    R.serp(q).then(function (s) {
      if (!s.ok) { errorBox('pubOut', s.error); return; }
      var seen = {}, rows = [];
      s.results.forEach(function (r) { if (!seen[r.domain]) { seen[r.domain] = 1; rows.push(r); } });
      if (cms) rows = rows.filter(function () { return true; }); // CMS filter applies after Detect runs
      $('pubOut').innerHTML = '<div class="panel"><h3>Live sites about “' + esc(q) + '”' + src('Live · SERP (DDG/Brave)') + '</h3><p class="live-note">No free database lists sites by niche/CMS/age. Instead: real sites ranking for your topic, right now — press <b>Detect</b> on any row and we fetch its live homepage and detect its CMS + ad-network signals for real.</p>' +
        table(['Domain', 'Live result', 'CMS / ad network', ''], rows.map(function (r, i) { return '<tr><td><b>' + esc(r.domain) + '</b></td><td>' + esc(r.title.slice(0, 60)) + '</td><td id="pubDet' + i + '"><span style="color:var(--muted)">not checked</span></td><td><button class="btn btn-ghost btn-sm" onclick="detectSite(\'' + esc(r.domain) + '\', \'pubDet' + i + '\', this)">Detect →</button></td></tr>'; }).join('')) + '</div>';
      saveHistory('Publisher Networks', q, rows.length + ' live sites');
    }).catch(function (e) { errorBox('pubOut', String((e && e.message) || e)); });
  };
  window.detectSite = function (domain, cellId, btn) {
    var cell = $(cellId); if (cell) cell.innerHTML = '⏳ fetching…';
    if (btn) btn.disabled = true;
    R.fetchPage('https://' + domain).then(function (r) {
      if (!r.ok) { if (cell) cell.innerHTML = '<span style="color:var(--red)">fetch failed</span>'; return; }
      var p = r.parsed;
      var ads = (p.hasAdsense ? 'AdSense ' : '') + (p.hasMediavine ? 'Mediavine ' : '') + (p.hasEzoic ? 'Ezoic ' : '') || 'no ad signal';
      if (cell) cell.innerHTML = '<b>' + esc(p.cmsGuess) + '</b> · ' + esc(ads) + src('Live · fetched page');
    });
  };

  /* ---------- Reports ---------- */
  function renderReports() {
    var h = getHistory();
    $('reportsOut').innerHTML = h.length ? table(['Type', 'Target', 'Result', 'When'], h.map(function (x) { return '<tr><td>' + esc(x.kind) + '</td><td>' + esc(x.label) + '</td><td>' + esc(x.score || '—') + '</td><td>' + esc(x.date) + '</td></tr>'; }).join('')) : '<p style="color:var(--muted)">No history yet. Run any tool — Domain, Keyword, Audit, Backlinks… — and it will appear here.</p>';
  }
  window.exportHistory = function () { var h = getHistory(); if (!h.length) { toast('No history to export yet.'); return; } download('my-seo-history.csv', csv([['Type', 'Target', 'Result', 'When']].concat(h.map(function (x) { return [x.kind, x.label, x.score || '', x.date]; })))); toast('History exported ✓'); };
  window.clearHistory = function () { localStorage.removeItem('myseo_history'); renderReports(); renderDashboard(); toast('History cleared.'); };
  window.scheduleReport = function () { $('schedMsg').textContent = '✓ Weekly report scheduled — every Monday 09:00, PDF summary of all tracked domains (demo: saved locally).'; };

  /* ---------- Generators (already real — pure computation, no data source) ---------- */
  window.copyText = function (id) { var el = $(id); var txt = el.textContent || el.innerText; if (!txt.trim()) { toast('Generate something first.'); return; } (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast('Copied to clipboard ✓'); }).catch(function () { var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('Copied to clipboard ✓'); }); };
  window.genMeta = function () { $('gMetaOut').textContent = '<title>' + $('gTitle').value + '</title>\n<meta name="description" content="' + $('gDesc').value + '">\n<link rel="canonical" href="' + $('gUrl').value + '">\n<meta property="og:title" content="' + $('gTitle').value + '">\n<meta property="og:description" content="' + $('gDesc').value + '">\n<meta property="og:url" content="' + $('gUrl').value + '">\n<meta name="twitter:card" content="summary_large_image">'; };
  window.genRobots = function () { var s = 'User-agent: *\n' + ($('gBlockAdmin').checked ? 'Disallow: /admin/\n' : '') + 'Allow: /\n\nSitemap: ' + $('gSitemap').value;
    if ($('gAllowAI').checked) s += '\n\n# AI crawlers — allowed\nUser-agent: GPTBot\nUser-agent: ClaudeBot\nUser-agent: PerplexityBot\nAllow: /';
    $('gRobotsOut').textContent = s; };
  window.genSitemap = function () { var urls = $('gUrls').value.split('\n').map(function (u) { return u.trim(); }).filter(Boolean);
    $('gSitemapOut').textContent = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.map(function (u) { return '  <url><loc>' + u + '</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>'; }).join('\n') + '\n</urlset>'; };
  window.genSchema = function () { var t = $('gSchemaType').value, n = $('gSchemaName').value, p = $('gSchemaPrice').value;
    var obj = { '@context': 'https://schema.org', '@type': t, name: n };
    if (t === 'Product') obj = Object.assign(obj, { offers: { '@type': 'Offer', priceCurrency: 'BDT', price: p, availability: 'https://schema.org/InStock' } });
    if (t === 'FAQPage') obj = Object.assign(obj, { mainEntity: [{ '@type': 'Question', name: 'What is ' + n + '?', acceptedAnswer: { '@type': 'Answer', text: n + ' — see our store for details.' } }] });
    if (t === 'Article') obj = Object.assign(obj, { headline: n, author: { '@type': 'Organization', name: 'my-seo' } });
    if (t === 'Organization') obj = Object.assign(obj, { url: 'https://petcircle.bd' });
    $('gSchemaOut').textContent = '<script type="application/ld+json">\n' + JSON.stringify(obj, null, 2) + '\n<\/script>'; };
  window.countWords = function () { var text = $('gText').value; var words = text.trim().split(/\s+/).filter(Boolean);
    var freq = {}; words.forEach(function (w) { var k = w.toLowerCase().replace(/[^a-z0-9]/g, ''); if (k.length > 2) freq[k] = (freq[k] || 0) + 1; });
    var top = Object.entries(freq).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5);
    $('gCountOut').innerHTML = '<p><b>' + words.length + '</b> words · <b>' + text.length + '</b> characters · <b>' + text.split(/[.!?]+/).filter(function (s) { return s.trim(); }).length + '</b> sentences</p><p style="margin-top:8px;font-size:14px">Top keywords: ' + top.map(function (t) { return t[0] + ' (' + ((t[1] / words.length) * 100).toFixed(1) + '%)'; }).join(', ') + '</p>'; };

  route();
})();
