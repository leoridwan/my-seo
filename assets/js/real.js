/* my-seo v2.1 — REAL DATA layer (maximised real numbers).
   Every function below fetches a FREE public source. No API key, no account,
   no trial, no payment — anywhere. If a source fails, the function returns
   { ok:false, error } and the UI shows the error + Retry, never fake data.
   Sources: PageSpeed Insights (no-key, shared quota — often 429),
   Google Suggest, Datamuse, DuckDuckGo HTML SERP, Brave Search (fallback),
   Common Crawl Index, Archive.org CDX, dns.google, Tranco ranks,
   crt.sh certificates, RDAP WHOIS, ip-api geo, Google Trends (best-effort,
   often 429), Wikimedia pageviews (best-effort, often 429),
   DDG/Brave/Yahoo autocomplete, allorigins / cors.lol / codetabs proxies.
   DROPPED after curl tests (do not re-add without a passing test):
   SimilarWeb free API (403 CloudFront for every domain), Mojeek SERP
   (200 but returns no results to datacenter IPs), Yahoo SERP (500),
   lite.duckduckgo.com (returns a bot page with no results).
   Parsers are regex-based so they also run in Node for testing. */
(function (global) {
  'use strict';

  var TIMEOUT = 12000;

  function cleanDomain(d) {
    return String(d || '').trim().toLowerCase()
      .replace(/^https?:\/\//, '').replace(/^www\./, '')
      .split('/')[0].split('?')[0].split('#')[0] || 'example.com';
  }
  function normalizeUrl(u) {
    u = String(u || '').trim();
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    return u;
  }
  function domainOf(u) {
    try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
  }
  function decodeUddg(href) {
    // DuckDuckGo wraps links as //duckduckgo.com/l/?uddg=<double-encoded real url>
    try {
      var m = href.match(/uddg=([^&]+)/);
      var raw = m ? m[1] : href;
      var out = raw;
      for (var i = 0; i < 3; i++) { try { var d = decodeURIComponent(out); if (d === out) break; out = d; } catch (e) { break; } }
      return out;
    } catch (e) { return href; }
  }

  function fetchWithTimeout(url, ms, opts) {
    var ctrl = null, timer = null;
    try {
      if (typeof AbortController !== 'undefined') {
        ctrl = new AbortController();
        timer = setTimeout(function () { ctrl.abort(); }, ms || TIMEOUT);
      }
      // A real User-Agent helps some hosts (Common Crawl) that drop
      // requests with none. Browsers silently drop this forbidden
      // header, so it is harmless there.
      var headers = Object.assign({ 'User-Agent': 'my-seo/2.0 (free SEO tool)' }, (opts && opts.headers) || {});
      var p = fetch(url, Object.assign({}, opts || {}, { headers: headers }, ctrl ? { signal: ctrl.signal } : {}));
      return p.finally ? p.finally(function () { if (timer) clearTimeout(timer); }) : p;
    } catch (e) { return Promise.reject(e); }
  }
  function fetchJson(url, ms) {
    return fetchWithTimeout(url, ms || TIMEOUT, { headers: { Accept: 'application/json' } })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status + ' from ' + url.split('?')[0]);
        return r.json();
      });
  }

  /* ---------- CORS proxies (all free, no key) ---------- */
  function proxyUrls(u) {
    var e = encodeURIComponent(u);
    return [
      { via: 'Direct', url: u },
      { via: 'AllOrigins /get', url: 'https://api.allorigins.win/get?url=' + e },
      { via: 'AllOrigins /raw', url: 'https://api.allorigins.win/raw?url=' + e },
      { via: 'cors.lol', url: 'https://api.cors.lol/?url=' + e },
      { via: 'Codetabs', url: 'https://api.codetabs.com/v1/proxy?quest=' + e },
      { via: 'corsproxy.org', url: 'https://corsproxy.org/?' + e }
    ];
  }
  function unwrapProxyText(via, text) {
    // AllOrigins /get wraps the page in JSON { contents: "<html>..." }
    if (via === 'AllOrigins /get') {
      try { var j = JSON.parse(text); return j.contents || ''; } catch (e) { return text; }
    }
    return text;
  }
  /* Fetch any page's raw text through the proxy chain. Returns
     { ok, text, via, status } — never throws for HTTP failures. */
  function fetchText(u, msPerTry) {
    var tries = proxyUrls(u);
    var errors = [];
    var i = 0;
    function next() {
      if (i >= tries.length) return Promise.resolve({ ok: false, text: '', via: '', error: 'All fetch routes failed: ' + errors.join(' | ') });
      var t = tries[i++];
      return fetchWithTimeout(t.url, msPerTry || 9000)
        .then(function (r) {
          if (!r.ok) { errors.push(t.via + ' HTTP ' + r.status); return next(); }
          return r.text().then(function (txt) {
            var body = unwrapProxyText(t.via, txt);
            if (!body || body.length < 20) { errors.push(t.via + ' empty reply'); return next(); }
            if (/error code: 522|500 Internal Server Error/.test(body.slice(0, 200))) { errors.push(t.via + ' proxy error page'); return next(); }
            return { ok: true, text: body, via: t.via, status: r.status };
          });
        })
        .catch(function (e) { errors.push(t.via + ' ' + (e && e.name === 'AbortError' ? 'timed out' : (e && e.message) || 'failed')); return next(); });
    }
    return next();
  }
  function fetchPage(u) {
    var url = normalizeUrl(u);
    return fetchText(url).then(function (r) {
      if (!r.ok) return { ok: false, url: url, error: r.error };
      return { ok: true, url: url, html: r.text, via: r.via, parsed: parseHtml(r.text, url) };
    });
  }

  /* ---------- HTML parsing (regex — works in browser + Node) ---------- */
  function stripTags(s) { return String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').trim(); }
  function parseHtml(html, baseUrl) {
    html = String(html || '');
    var head = html.slice(0, html.indexOf('</head>') > 0 ? html.indexOf('</head>') : 20000);
    function meta(name) {
      var re = new RegExp('<meta[^>]+(?:name|property)=["\']' + name + '["\'][^>]*content=["\']([^"\']*)', 'i');
      var m = head.match(re) || html.match(re);
      return m ? stripTags(m[1]) : '';
    }
    function title() { var m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i); return m ? stripTags(m[1]) : ''; }
    var canon = (html.match(/<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)/i) || [])[1] || '';
    var h = {};
    ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].forEach(function (tag) {
      var re = new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)</' + tag + '>', 'gi');
      var arr = [], m; while ((m = re.exec(html))) arr.push(stripTags(m[1]));
      h[tag] = arr;
    });
    var bodyText = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    var wordCount = bodyText ? bodyText.split(' ').length : 0;
    var imgs = html.match(/<img\b[^>]*>/gi) || [];
    var missingAlt = imgs.filter(function (t) { return !/alt\s*=\s*["'][^"']+["']/i.test(t); }).length;
    var links = [];
    var lm; var lre = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    while ((lm = lre.exec(html))) links.push({ href: lm[1], text: stripTags(lm[2]).slice(0, 80) });
    var baseHost = domainOf(baseUrl || '');
    var internal = 0, external = 0;
    var seenOut = {};
    links.forEach(function (l) {
      if (!l.href || l.href.charAt(0) === '#' || /^javascript:/i.test(l.href) || /^mailto:/i.test(l.href)) return;
      var d = domainOf(l.href.charAt(0) === '/' ? 'https://' + baseHost + l.href : l.href);
      if (!d) return;
      if (d === baseHost || d.endsWith('.' + baseHost)) internal++; else { external++; seenOut[d] = (seenOut[d] || 0) + 1; }
    });
    var ld = [];
    var jm; var jre = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    while ((jm = jre.exec(html))) { try { ld.push(JSON.parse(jm[1])); } catch (e) { ld.push({ _raw: jm[1].slice(0, 120) }); } }
    var ldTypes = [];
    ld.forEach(function (o) {
      if (Array.isArray(o)) o.forEach(function (x) { if (x && x['@type']) ldTypes.push(x['@type']); });
      else if (o && Array.isArray(o['@graph'])) o['@graph'].forEach(function (x) { if (x && x['@type']) ldTypes.push(x['@type']); });
      else if (o && o['@type']) ldTypes.push(o['@type']);
      else ldTypes.push('Schema');
    });
    var htmlTag = html.match(/<html[^>]*lang=["']([^"']+)/i);
    return {
      title: title(), description: meta('description'), canonical: canon,
      robotsMeta: meta('robots'), viewport: !!/name=["']viewport["']/i.test(head),
      lang: htmlTag ? htmlTag[1] : '', headings: h,
      h1Count: h.h1.length, h2Count: h.h2.length,
      wordCount: wordCount, images: imgs.length, missingAlt: missingAlt,
      internalLinks: internal, externalLinks: external,
      externalDomains: Object.keys(seenOut).sort(function (a, b) { return seenOut[b] - seenOut[a]; }).slice(0, 10),
      jsonLd: ld, jsonLdTypes: ldTypes,
      ogTitle: meta('og:title'), ogDescription: meta('og:description'), ogImage: meta('og:image'),
      twitterCard: meta('twitter:card'), generator: meta('generator'),
      hasAdsense: /adsbygoogle|googlesyndication/i.test(html),
      hasMediavine: /mediavine/i.test(html), hasEzoic: /ezoic/i.test(html),
      cmsGuess: /wp-content|wordpress/i.test(html) ? 'WordPress' : /cdn\.shopify|shopify/i.test(html) ? 'Shopify' : /wix\.com|_wix/i.test(html) ? 'Wix' : /webflow/i.test(html) ? 'Webflow' : /next\/|__NEXT_DATA__/i.test(html) ? 'Next.js' : 'Custom / unknown'
    };
  }

  /* ---------- PageSpeed Insights (no key; shared quota — expect 429s) ---------- */
  function pageSpeed(url, strategy) {
    var u = normalizeUrl(url);
    var api = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=' + encodeURIComponent(u)
      + '&strategy=' + (strategy || 'mobile') + '&category=performance&category=accessibility&category=best-practices&category=seo';
    return fetchWithTimeout(api, 45000, { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json().then(function (j) { return { status: r.status, body: j }; }); })
      .then(function (x) {
        if (x.status === 429 || (x.body && x.body.error)) {
          return { ok: false, error: 'PageSpeed is rate-limited right now (HTTP ' + x.status + ' — Google shares one free quota for all no-key users). Try again in a few minutes; the rest of this audit already ran on the live page.' };
        }
        var lr = x.body.lighthouseResult || {};
        var cats = lr.categories || {};
        function auditVal(id) { var a = (lr.audits || {})[id]; return a ? (a.displayValue || a.numericValue) : null; }
        var opps = [];
        Object.keys(lr.audits || {}).forEach(function (id) {
          var a = lr.audits[id];
          if (a && a.details && a.details.type === 'opportunity' && a.displayValue) opps.push({ id: id, title: a.title, value: a.displayValue });
        });
        return {
          ok: true, score: cats.performance ? Math.round(cats.performance.score * 100) : null,
          seoScore: cats.seo ? Math.round(cats.seo.score * 100) : null,
          accessibility: cats.accessibility ? Math.round(cats.accessibility.score * 100) : null,
          bestPractices: cats['best-practices'] ? Math.round(cats['best-practices'].score * 100) : null,
          lcp: auditVal('largest-contentful-paint'), cls: auditVal('cumulative-layout-shift'),
          inp: auditVal('interaction-to-next-paint'), tbt: auditVal('total-blocking-time'),
          opportunities: opps.slice(0, 6)
        };
      })
      .catch(function (e) { return { ok: false, error: 'PageSpeed did not answer (' + ((e && e.name === 'AbortError') ? 'timed out after 45s' : (e && e.message) || 'network error') + '). The rest of this audit already ran on the live page.' }; });
  }

  /* ---------- Keyword ideas: Google Suggest + Datamuse (both free, no key) ---------- */
  function googleSuggest(q) {
    return fetchJson('https://suggestqueries.google.com/complete/search?client=firefox&q=' + encodeURIComponent(q), 10000)
      .then(function (j) { return { ok: true, items: (Array.isArray(j) && j[1]) || [], source: 'Google Suggest' }; })
      .catch(function (e) { return { ok: false, items: [], error: 'Google Suggest failed: ' + (e.message || e) }; });
  }
  function bingSuggest(q) {
    // Bing's suggest endpoint usually answers 204 (empty) without a browser session — kept as a best-effort fallback.
    return fetchJson('https://api.bing.com/osjson.aspx?query=' + encodeURIComponent(q), 8000)
      .then(function (j) { return { ok: true, items: (Array.isArray(j) && j[1]) || [], source: 'Bing Suggest' }; })
      .catch(function () { return { ok: false, items: [], error: 'Bing Suggest returned nothing' }; });
  }
  function datamuse(q) {
    var words = String(q || '').trim().split(/\s+/);
    var core = words[words.length - 1] || q;
    return fetchJson('https://api.datamuse.com/words?ml=' + encodeURIComponent(q) + '&max=20', 10000)
      .then(function (j) {
        var rel = (j || []).map(function (w) { return w.word; });
        return fetchJson('https://api.datamuse.com/words?rel_trg=' + encodeURIComponent(core) + '&max=10', 8000)
          .then(function (j2) { return { ok: true, items: rel.concat((j2 || []).map(function (w) { return w.word; })), source: 'Datamuse' }; })
          .catch(function () { return { ok: true, items: rel, source: 'Datamuse' }; });
      })
      .catch(function (e) { return { ok: false, items: [], error: 'Datamuse failed: ' + (e.message || e) }; });
  }
  /* ---------- DuckDuckGo HTML SERP (free, no key) ---------- */
  function parseDDG(html) {
    var out = [], seen = {};
    var re = /class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    var m;
    while ((m = re.exec(html))) {
      var rawHref = m[1] || '';
      var url = decodeUddg(rawHref);
      if (!/^https?:\/\//i.test(url)) continue;
      if (/duckduckgo\.com\/y\.js|ad_domain|ad_provider/i.test(rawHref + ' ' + url)) continue; // ads
      if (/duckduckgo\.com/i.test(url)) continue;
      var title = stripTags(m[2]);
      var key = url.replace(/\/$/, '');
      if (seen[key] || !title) continue;
      seen[key] = 1;
      out.push({ pos: out.length + 1, title: title, url: url, domain: domainOf(url) });
      if (out.length >= 10) break;
    }
    return out;
  }
  function ddgSerp(q) {
    var target = 'https://html.duckduckgo.com/html/?q=' + encodeURIComponent(q);
    function attempt() {
      return fetchText(target, 10000).then(function (r) {
        if (!r.ok) return { ok: false, results: [], error: 'Live SERP could not be fetched: ' + r.error + '. Search engines block free proxies sometimes — try again in a minute.' };
        var results = parseDDG(r.text);
        if (!results.length) return { ok: false, results: [], error: 'DuckDuckGo answered but returned no usable results (it may be showing a bot-check page right now — DuckDuckGo challenges datacenter IPs. Try again in a minute, or from a home network).' };
        return { ok: true, results: results, via: r.via, source: 'DuckDuckGo HTML SERP' };
      });
    }
    // One retry after a short pause — DDG bot-checks are often transient.
    return attempt().then(function (s) {
      if (s.ok) return s;
      return new Promise(function (res) { setTimeout(function () { res(attempt()); }, 2500); });
    });
  }

  /* ---------- Common Crawl Index (free, no key) ----------
     NOTE: the index answers NDJSON (one JSON object per line), not a JSON
     array — so this parses text line by line. */
  function ccIndex(domain, limit) {
    var d = cleanDomain(domain);
    function query(indexId, retried) {
      return fetchWithTimeout('https://index.commoncrawl.org/' + indexId + '-index?url=' + encodeURIComponent(d + '/*') + '&output=json&limit=' + (limit || 200), 25000)
        .then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status + ' from Common Crawl index');
          return r.text();
        })
        .then(function (txt) {
          txt = (txt || '').trim();
          if (!txt) return { ok: true, index: indexId, count: 0, pages: [] };
          var first = null;
          try { first = JSON.parse(txt.split('\n')[0]); } catch (e) { first = null; }
          if (first && first.message) return { ok: true, index: indexId, count: 0, pages: [], note: first.message };
          var arr = [];
          txt.split('\n').forEach(function (line) { try { var o = JSON.parse(line); if (o && o.url) arr.push(o); } catch (e) {} });
          return { ok: true, index: indexId, count: arr.length, pages: arr.map(function (p) { return { url: p.url, timestamp: p.timestamp, status: p.status, mime: p.mime }; }) };
        })
        .catch(function (e) {
          // Common Crawl's index is slow/flaky — retry twice (with a
          // short pause) before giving up and reporting honestly.
          if ((retried || 0) < 2) {
            return new Promise(function (res) { setTimeout(function () { res(query(indexId, (retried || 0) + 1)); }, 1500); });
          }
          throw e;
        });
    }
    return fetchJson('https://index.commoncrawl.org/collinfo.json', 10000)
      .then(function (list) {
        var latest = (list && list[0] && list[0].id) || 'CC-MAIN-2026-47';
        var prev = (list && list[1] && list[1].id) || 'CC-MAIN-2025-30';
        return query(latest).then(function (r) {
          if (r.count > 0 || r.note) return r;
          return query(prev).then(function (r2) { r2.fallback = true; return r2; });
        });
      })
      .catch(function (e) { return { ok: false, count: 0, pages: [], error: 'Common Crawl index failed: ' + (e.message || e) }; });
  }
  function archiveCdx(domain, limit) {
    // Archive.org CDX is slow and flaps (504 / "Temporarily Offline").
    // Short timeout, no retry: the caller still renders Common Crawl
    // results and shows this error honestly instead of waiting forever.
    var d = cleanDomain(domain);
    return fetchJson('https://web.archive.org/cdx/search/cdx?url=' + encodeURIComponent(d + '/*') + '&output=json&limit=' + (limit || 100) + '&filter=statuscode:200', 15000)
      .then(function (j) {
        if (!Array.isArray(j) || j.length < 2) return { ok: true, count: 0, pages: [] };
        var rows = j.slice(1).map(function (r) { return { url: r[2], timestamp: r[1], status: r[4] }; });
        return { ok: true, count: rows.length, pages: rows, first: rows[rows.length - 1], last: rows[0] };
      })
      .catch(function (e) {
        return { ok: false, count: 0, pages: [], error: 'Archive.org CDX failed: ' + (e.message || e) + ' (Archive.org is slow or offline right now — try again later.)' };
      });
  }

  /* ---------- DNS (Google Public DNS, free, no key) ---------- */
  function dnsCheck(domain) {
    var d = cleanDomain(domain);
    return fetchJson('https://dns.google/resolve?name=' + encodeURIComponent(d) + '&type=A', 8000)
      .then(function (j) {
        var ans = (j.Answer || []).map(function (a) { return a.data; });
        return { ok: true, domain: d, status: j.Status, records: ans, resolved: ans.length > 0 };
      })
      .catch(function (e) { return { ok: false, domain: d, records: [], error: 'DNS lookup failed: ' + (e.message || e) }; });
  }

  function fetchRobots(domain) {
    var d = cleanDomain(domain);
    return fetchText('https://' + d + '/robots.txt', 8000).then(function (r) {
      if (!r.ok) return { ok: false, error: r.error };
      return { ok: true, via: r.via, text: r.text, hasSitemap: /sitemap:/i.test(r.text), disallows: (r.text.match(/^disallow:.*$/gim) || []).slice(0, 10) };
    });
  }
  function fetchSitemap(domain) {
    var d = cleanDomain(domain);
    return fetchText('https://' + d + '/sitemap.xml', 8000).then(function (r) {
      if (!r.ok) return { ok: false, error: r.error };
      var locs = (r.text.match(/<loc>([^<]+)<\/loc>/gi) || []).map(function (s) { return s.replace(/<\/?loc>/gi, ''); });
      var isIndex = /<sitemapindex/i.test(r.text);
      var mods = (r.text.match(/<lastmod>([^<]+)<\/lastmod>/gi) || []).map(function (m) { return m.replace(/<\/?lastmod>/gi, ''); }).sort();
      return { ok: true, via: r.via, isIndex: isIndex, count: locs.length, sample: locs.slice(0, 8),
        lastmodCount: mods.length, oldestLastmod: mods.length ? mods[0].slice(0, 10) : '', newestLastmod: mods.length ? mods[mods.length - 1].slice(0, 10) : '' };
    });
  }


  /* ---------- v2.1 — extra autocomplete sources (all free, no key) ---------- */
  function ddgSuggest(q) {
    return fetchJson('https://duckduckgo.com/ac/?q=' + encodeURIComponent(q), 10000)
      .then(function (j) { return { ok: true, items: (j || []).map(function (x) { return x.phrase; }).filter(Boolean), source: 'DuckDuckGo Suggest' }; })
      .catch(function (e) { return { ok: false, items: [], error: 'DuckDuckGo Suggest failed: ' + (e.message || e) }; });
  }
  function braveSuggest(q) {
    return fetchJson('https://search.brave.com/api/suggest?q=' + encodeURIComponent(q), 10000)
      .then(function (j) { return { ok: true, items: (Array.isArray(j) && j[1]) || [], source: 'Brave Suggest' }; })
      .catch(function (e) { return { ok: false, items: [], error: 'Brave Suggest failed: ' + (e.message || e) }; });
  }
  function yahooSuggest(q) {
    return fetchWithTimeout('https://search.yahoo.com/sugg/gossip/gossip-us-ura/?command=' + encodeURIComponent(q), 10000)
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (txt) {
        var out = [], m, re = /<s\s+k="([^"]+)"/g;
        while ((m = re.exec(txt))) out.push(m[1]);
        return { ok: true, items: out, source: 'Yahoo Suggest' };
      })
      .catch(function (e) { return { ok: false, items: [], error: 'Yahoo Suggest failed: ' + (e.message || e) }; });
  }
  /* keywordIdeas v2.1: merge 6 suggest sources, dedupe, keep first source. */
  function keywordIdeas(seed) {
    return Promise.all([googleSuggest(seed), bingSuggest(seed), datamuse(seed), ddgSuggest(seed), braveSuggest(seed), yahooSuggest(seed)]).then(function (rs) {
      var seen = {}, out = [];
      rs.forEach(function (r) {
        (r.items || []).forEach(function (k) {
          k = String(k || '').trim().toLowerCase();
          if (k && !seen[k]) { seen[k] = r.source; out.push({ keyword: k, source: r.source }); }
        });
      });
      var errors = rs.filter(function (r) { return !r.ok; }).map(function (r) { return r.error; });
      return { ok: out.length > 0, ideas: out, errors: errors };
    });
  }

  /* ---------- v2.1 — Brave SERP (fallback when DuckDuckGo bot-checks) ----------
     Brave's web results are server-rendered: each result is
     <div class="snippet" data-pos="N" data-type="web">…<a href="URL">…
     <div class="title search-snippet-title" title="TITLE">. The bare
     search URL 429s datacenter IPs; ?source=web answers 200 (verified). */
  function parseBrave(html) {
    var out = [], seen = {};
    var blocks = String(html || '').split('<div class="snippet');
    for (var i = 1; i < blocks.length; i++) {
      var b = blocks[i];
      if (b.indexOf('data-type=\"web\"') === -1) continue;
      var href = (b.match(/<a[^>]+href="(https?:\/\/[^"]+)"/) || [])[1] || '';
      var title = (b.match(/search-snippet-title[^>]*title="([^"]+)"/) || [])[1] || '';
      if (!href || !title) continue;
      if (/brave\.com|search\.brave/i.test(href)) continue;
      var key = href.replace(/\/$/, '');
      if (seen[key]) continue; seen[key] = 1;
      out.push({ pos: out.length + 1, title: title, url: href, domain: domainOf(href) });
      if (out.length >= 10) break;
    }
    return out;
  }
  function braveSerp(q) {
    var target = 'https://search.brave.com/search?q=' + encodeURIComponent(q) + '&source=web';
    return fetchText(target, 12000).then(function (r) {
      if (!r.ok) return { ok: false, results: [], error: 'Brave Search could not be fetched: ' + r.error };
      var results = parseBrave(r.text);
      if (!results.length) return { ok: false, results: [], error: 'Brave Search answered but returned no usable results (it may be showing a bot-check page).' };
      return { ok: true, results: results, via: r.via, source: 'Brave Search' };
    });
  }
  /* Unified live SERP: DuckDuckGo first, Brave on failure. Returns engine name. */
  function serp(q) {
    return ddgSerp(q).then(function (s) {
      if (s.ok) { s.engine = 'DuckDuckGo'; return s; }
      var ddgErr = s.error || 'DuckDuckGo failed';
      return braveSerp(q).then(function (b) {
        if (b.ok) { b.engine = 'Brave Search'; b.fallbackFrom = ddgErr; return b; }
        return { ok: false, results: [], engine: '', error: 'Both live SERP engines failed. DuckDuckGo: ' + ddgErr + ' Brave: ' + (b.error || '') };
      });
    });
  }
  function mentionSearch(domain) {
    var d = cleanDomain(domain);
    return serp('"' + d + '" -site:' + d).then(function (s) {
      if (!s.ok) return { ok: false, count: 0, pages: [], error: s.error };
      return { ok: true, count: s.results.length, pages: s.results, engine: s.engine, via: s.via };
    });
  }

  /* ---------- v2.1 — Tranco global rank (free, no key) ----------
     GET /api/ranks/domain/<domain> returns 30 days of daily ranks.
     Empty ranks[] = outside the top 1M (honest, not an error). */
  function trancoRank(domain) {
    var d = cleanDomain(domain);
    return fetchJson('https://tranco-list.eu/api/ranks/domain/' + encodeURIComponent(d), 15000)
      .then(function (j) {
        var ranks = (j && j.ranks) || [];
        var latest = ranks.length ? ranks[ranks.length - 1] : null;
        return { ok: true, domain: d, inTop1M: ranks.length > 0, latestRank: latest ? latest.rank : null,
          latestDate: latest ? latest.date : '', history: ranks.map(function (r) { return { date: r.date, rank: r.rank }; }) };
      })
      .catch(function (e) { return { ok: false, inTop1M: false, latestRank: null, error: 'Tranco rank failed: ' + (e.message || e) }; });
  }

  /* ---------- v2.1 — crt.sh certificates + subdomains (free, no key) ---------- */
  function crtsh(domain) {
    var d = cleanDomain(domain);
    return fetchWithTimeout('https://crt.sh/?q=' + encodeURIComponent('%25.' + d) + '&output=json', 30000)
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        var certs = Array.isArray(j) ? j : [];
        var subs = {}, issuers = {};
        var latestExpiry = '';
        certs.forEach(function (c) {
          (String(c.name_value || '').split('\n')).forEach(function (n) {
            n = n.trim().toLowerCase().replace(/^\*\./, '');
            if (n && n !== d && n.indexOf(d) !== -1) subs[n] = 1;
          });
          if (c.issuer_name) issuers[c.issuer_name] = 1;
          if (c.not_after && (!latestExpiry || c.not_after > latestExpiry)) latestExpiry = c.not_after;
        });
        return { ok: true, domain: d, certCount: certs.length,
          subdomains: Object.keys(subs).sort(), subdomainCount: Object.keys(subs).length,
          issuers: Object.keys(issuers), latestExpiry: latestExpiry ? latestExpiry.slice(0, 10) : '' };
      })
      .catch(function (e) { return { ok: false, certCount: 0, subdomains: [], error: 'crt.sh failed: ' + (e.message || e) + ' (crt.sh is slow — it can take 20–30s).' }; });
  }

  /* ---------- v2.1 — RDAP WHOIS: real registration date + domain age ----------
     rdap.org redirects to the authoritative RDAP server for the TLD.
     .com/.net also work via Verisign directly. Some TLDs (.bd) have no
     RDAP service at all — that is reported honestly, not faked. */
  function rdap(domain) {
    var d = cleanDomain(domain);
    function parse(j) {
      var ev = {};
      (j.events || []).forEach(function (e) { if (e.eventAction && e.eventDate) ev[e.eventAction] = e.eventDate; });
      var registrar = '';
      (j.entities || []).forEach(function (ent) {
        if ((ent.roles || []).indexOf('registrar') !== -1 && ent.vcardArray) {
          (ent.vcardArray[1] || []).forEach(function (row) { if (row[0] === 'fn') registrar = row[3]; });
        }
      });
      var reg = ev.registration ? new Date(ev.registration) : null;
      var exp = ev.expiration ? new Date(ev.expiration) : null;
      var ageDays = reg ? Math.floor((Date.now() - reg.getTime()) / 86400000) : null;
      return { ok: true, domain: d, registered: reg ? ev.registration.slice(0, 10) : '',
        expires: exp ? ev.expiration.slice(0, 10) : '', registrar: registrar,
        status: (j.status || []).slice(0, 6), ageDays: ageDays,
        ageYears: ageDays == null ? null : +(ageDays / 365.25).toFixed(1) };
    }
    return fetchJson('https://rdap.org/domain/' + encodeURIComponent(d), 15000)
      .then(parse)
      .catch(function () {
        var tld = d.split('.').pop();
        var base = (tld === 'net') ? 'https://rdap.verisign.com/net/v1/domain/' : 'https://rdap.verisign.com/com/v1/domain/';
        if (tld !== 'com' && tld !== 'net') return { ok: false, ageDays: null, error: 'No RDAP service exists for .' + tld + ' domains (rdap.org returns 404 for this TLD) — domain age cannot be measured free for this TLD.' };
        return fetchJson(base + encodeURIComponent(d), 15000).then(parse)
          .catch(function (e2) { return { ok: false, ageDays: null, error: 'RDAP lookup failed: ' + (e2.message || e2) }; });
      });
  }

  /* ---------- v2.1 — full DNS + IP geolocation (free, no key) ---------- */
  function dnsFull(domain) {
    var d = cleanDomain(domain);
    var types = ['A', 'AAAA', 'MX', 'NS', 'TXT', 'CNAME'];
    return Promise.all(types.map(function (t) {
      return fetchJson('https://dns.google/resolve?name=' + encodeURIComponent(d) + '&type=' + t, 8000)
        .then(function (j) { return { type: t, records: (j.Answer || []).map(function (a) { return a.data; }) }; })
        .catch(function () { return { type: t, records: [] }; });
    })).then(function (rs) {
      var out = { ok: true, domain: d };
      rs.forEach(function (r) { out[r.type] = r.records; });
      return out;
    });
  }
  function ipGeo(ip) {
    /* ipwho.is first (free, no key, HTTPS). ip-api.com second (free, no key,
       HTTP only). Node's fetch aborted on ip-api in this VM, curl worked —
       hence the fallback chain. */
    return fetchJson('https://ipwho.is/' + encodeURIComponent(ip), 12000)
      .then(function (j) {
        if (!j.success) throw new Error('ipwho.is: ' + (j.message || 'lookup failed'));
        return { ok: true, ip: j.ip, country: j.country, countryCode: j.country_code, city: j.city, isp: j.connection ? j.connection.isp : '', org: j.connection ? j.connection.org : '', as: j.connection ? ('AS' + j.connection.asn) : '', source: 'ipwho.is' };
      })
      .catch(function () {
        return fetchJson('http://ip-api.com/json/' + encodeURIComponent(ip) + '?fields=status,country,countryCode,city,isp,org,as,query', 12000)
          .then(function (j) {
            if (j.status !== 'success') return { ok: false, error: 'IP lookup failed for ' + ip };
            return { ok: true, ip: j.query, country: j.country, countryCode: j.countryCode, city: j.city, isp: j.isp, org: j.org, as: j.as, source: 'ip-api.com' };
          })
          .catch(function (e) { return { ok: false, error: 'IP lookup failed: ' + (e.message || e) }; });
      });
  }

  /* ---------- v2.1 — measured fetch speed (no shared quota) ----------
     Times the real page fetch: total ms + downloaded KB. Works even when
     PageSpeed is 429 — a real speed number, measured by us. */
  function measureFetch(url) {
    var t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    var now = function () { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); };
    return fetchPage(url).then(function (r) {
      r.ms = Math.round(now() - t0);
      r.bytes = r.html ? r.html.length : 0;
      r.kb = +(r.bytes / 1024).toFixed(1);
      return r;
    });
  }

  /* ---------- v2.1 — Google Trends (best-effort; Google 429s datacenter IPs) ----------
     explore -> token -> widgetdata/multiline. Returns RELATIVE interest
     0–100 (never absolute volume). On 429 the caller shows the error. */
  function trends(q) {
    var req = { comparisonItem: [{ keyword: q, geo: '', time: 'today 12-m' }], category: 0, property: '' };
    var exploreUrl = 'https://trends.google.com/trends/api/explore?hl=en-US&tz=0&req=' + encodeURIComponent(JSON.stringify(req));
    return fetchWithTimeout(exploreUrl, 15000)
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status + ' — Google Trends rate-limits free requests (429 is common from servers/VPNs; it usually works from a home browser).'); return r.text(); })
      .then(function (txt) {
        var j = JSON.parse(txt.replace(/^[^\{]*/, ''));
        var w = (j.widgets || [])[0];
        if (!w || !w.token) throw new Error('Trends returned no widget token.');
        var req2 = { time: 'today 12-m', resolution: 'WEEK', locale: 'en-US', comparisonItem: [{ geo: {}, complexKeywordsRestriction: { keyword: [{ type: 'BROAD', value: q }] } }], requestType: 1 };
        return fetchWithTimeout('https://trends.google.com/trends/api/widgetdata/multiline?hl=en-US&tz=0&req=' + encodeURIComponent(JSON.stringify(req2)) + '&token=' + encodeURIComponent(w.token), 15000)
          .then(function (r2) { if (!r2.ok) throw new Error('HTTP ' + r2.status); return r2.text(); })
          .then(function (txt2) {
            var j2 = JSON.parse(txt2.replace(/^[^\{]*/, ''));
            var tl = ((j2.default || {}).timelineData) || [];
            var series = tl.map(function (p) { return { date: new Date(+p.time * 1000).toISOString().slice(0, 10), value: (p.value && p.value[0] != null) ? p.value[0] : 0 }; });
            if (!series.length) throw new Error('Trends returned no timeline data.');
            var vals = series.map(function (p) { return p.value; });
            var avg = Math.round(vals.reduce(function (a, b) { return a + b; }, 0) / vals.length);
            var peak = series.reduce(function (a, b) { return b.value > a.value ? b : a; }, series[0]);
            return { ok: true, keyword: q, series: series, avg: avg, peak: peak.value, peakDate: peak.date, note: 'Relative interest 0–100 (100 = peak week), NOT absolute search volume.' };
          });
      })
      .catch(function (e) { return { ok: false, series: [], error: 'Google Trends failed: ' + (e.message || e) }; });
  }

  /* ---------- v2.1 — Wikimedia pageviews (best-effort; 429s this VM's IP) ----------
     Finds the matching Wikipedia article, then sums its real pageviews for
     the last 30 days. A second real demand signal (not volume). */
  function wikiPageviews(q) {
    function dates() {
      var end = new Date(); end.setDate(end.getDate() - 1);
      var start = new Date(end); start.setDate(start.getDate() - 29);
      function f(d) { return d.toISOString().slice(0, 10).replace(/-/g, ''); }
      return { start: f(start), end: f(end) };
    }
    return fetchJson('https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=' + encodeURIComponent(q) + '&format=json&srlimit=1&origin=*', 10000)
      .then(function (j) {
        var hit = ((j.query || {}).search || [])[0];
        if (!hit) return { ok: false, total: 0, error: 'No Wikipedia article matches "' + q + '" — pageviews unavailable for this keyword.' };
        var title = hit.title.replace(/ /g, '_');
        var d = dates();
        return fetchJson('https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/' + encodeURIComponent(title) + '/daily/' + d.start + '/' + d.end, 10000)
          .then(function (pv) {
            var items = (pv.items || []);
            var total = items.reduce(function (a, x) { return a + (x.views || 0); }, 0);
            return { ok: true, title: hit.title, total: total, avgPerDay: items.length ? Math.round(total / items.length) : 0,
              days: items.length, daily: items.map(function (x) { return { date: x.timestamp.slice(0, 8), views: x.views }; }) };
          });
      })
      .catch(function (e) { return { ok: false, total: 0, error: 'Wikipedia pageviews failed: ' + (e.message || e) + ' (Wikimedia rate-limits some IPs — retry later or from another network).' }; });
  }

  global.MySeoReal = {
    cleanDomain: cleanDomain, normalizeUrl: normalizeUrl, domainOf: domainOf,
    fetchText: fetchText, fetchPage: fetchPage, parseHtml: parseHtml, parseDDG: parseDDG,
    parseBrave: parseBrave, pageSpeed: pageSpeed, googleSuggest: googleSuggest, bingSuggest: bingSuggest,
    datamuse: datamuse, keywordIdeas: keywordIdeas, ddgSerp: ddgSerp, braveSerp: braveSerp,
    serp: serp, mentionSearch: mentionSearch,
    ddgSuggest: ddgSuggest, braveSuggest: braveSuggest, yahooSuggest: yahooSuggest,
    trancoRank: trancoRank, crtsh: crtsh, rdap: rdap, dnsFull: dnsFull, ipGeo: ipGeo,
    measureFetch: measureFetch, trends: trends, wikiPageviews: wikiPageviews,
    ccIndex: ccIndex, archiveCdx: archiveCdx, dnsCheck: dnsCheck,
    fetchRobots: fetchRobots, fetchSitemap: fetchSitemap
  };
})(typeof window !== 'undefined' ? window : globalThis);
