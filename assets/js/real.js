/* my-seo v2 — REAL DATA layer.
   Every function below fetches a FREE public source. No API key, no account,
   no trial, no payment — anywhere. If a source fails, the function returns
   { ok:false, error } and the UI shows the error + Retry, never fake data.
   Sources: PageSpeed Insights (no-key, shared quota — often 429),
   Google Suggest, Datamuse, DuckDuckGo HTML SERP, Common Crawl Index,
   Archive.org CDX, dns.google, allorigins / cors.lol / codetabs proxies.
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
  function keywordIdeas(seed) {
    return Promise.all([googleSuggest(seed), bingSuggest(seed), datamuse(seed)]).then(function (rs) {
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
      return { ok: true, via: r.via, isIndex: isIndex, count: locs.length, sample: locs.slice(0, 8) };
    });
  }

  global.MySeoReal = {
    cleanDomain: cleanDomain, normalizeUrl: normalizeUrl, domainOf: domainOf,
    fetchText: fetchText, fetchPage: fetchPage, parseHtml: parseHtml, parseDDG: parseDDG,
    pageSpeed: pageSpeed, googleSuggest: googleSuggest, bingSuggest: bingSuggest,
    datamuse: datamuse, keywordIdeas: keywordIdeas, ddgSerp: ddgSerp,
    ccIndex: ccIndex, archiveCdx: archiveCdx, dnsCheck: dnsCheck,
    fetchRobots: fetchRobots, fetchSitemap: fetchSitemap
  };
})(typeof window !== 'undefined' ? window : globalThis);
