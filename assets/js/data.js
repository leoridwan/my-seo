/* my-seo — deterministic demo data engine.
   Same input always yields same numbers (hash-seeded PRNG), so results
   feel real and are reproducible. No backend, no API keys. */
(function (global) {
  'use strict';
  function hashStr(s) {
    s = String(s || '').toLowerCase().trim();
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rngFor(seedStr) { return mulberry32(hashStr(seedStr)); }
  function int(rng, min, max) { return Math.floor(rng() * (max - min + 1)) + min; }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
  function fmt(n) {
    n = Math.round(n);
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    return String(n);
  }
  function fmtFull(n) { return Math.round(n).toLocaleString('en-US'); }
  function money(n) { return '$' + Number(n).toFixed(2); }
  function cleanDomain(d) {
    return String(d || 'example.com').trim().toLowerCase()
      .replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].split('?')[0] || 'example.com';
  }
  function series(rng, points, base, vol) {
    const out = []; let v = base;
    for (let i = 0; i < points; i++) { v = Math.max(1, v + (rng() - 0.45) * vol); out.push(Math.round(v)); }
    return out;
  }
  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const TLD = ['.com','.io','.net','.co','.org','.bd','.ai'];
  const INTENTS = ['Informational','Commercial','Transactional','Navigational'];
  const COUNTRIES = [['United States','US',0.34],['United Kingdom','GB',0.12],['India','IN',0.11],['Canada','CA',0.07],['Bangladesh','BD',0.06],['Australia','AU',0.05],['Germany','DE',0.05],['Brazil','BR',0.04]];
  const KW_SUFFIX = ['best','guide','review','price','near me','how to','vs','2026','for beginners','free','top 10','tips','examples','software','tools','alternatives','cost','buy','online','tutorial'];
  const KW_PREFIX = ['best ','top ','how to ','what is ','','free ','cheap ',''];
  const PLATFORMS = ['ChatGPT','Google AI Overviews','Perplexity','Gemini','Claude','Copilot'];
  const CMS = ['WordPress','Shopify','Custom','Wix','Webflow','Next.js'];
  const NICHES = ['Pet Supplies','Tech','Finance','Health','Travel','E-commerce','Education','Food'];

  function domainStats(domain) {
    domain = cleanDomain(domain);
    const rng = rngFor('domain:' + domain);
    const authority = int(rng, 18, 92);
    const traffic = int(rng, 8000, 2400000);
    const keywords = int(rng, 1200, 48000);
    const backlinks = int(rng, 5000, 890000);
    const refDomains = int(rng, 300, 42000);
    const health = int(rng, 62, 98);
    return { domain, authority, traffic, keywords, backlinks, refDomains, health,
      trafficSeries: series(rng, 12, traffic / 12, traffic / 18),
      months: MONTHS.slice(0, 12) };
  }
  function topPages(domain) {
    const rng = rngFor('pages:' + domain);
    const paths = ['/', '/blog/', '/pricing', '/features', '/blog/best-guide', '/about', '/shop', '/blog/how-to', '/contact', '/blog/review'];
    return paths.slice(0, 7).map((p, i) => ({
      url: (i === 0 ? 'https://' : 'https://' + cleanDomain(domain)) + p,
      path: p, traffic: int(rng, 800, 90000), keywords: int(rng, 5, 900), value: money(rng() * 900 + 20)
    })).sort((a, b) => b.traffic - a.traffic);
  }
  function keywordRow(seed, baseKw) {
    const rng = rngFor('kw:' + seed);
    const volume = int(rng, 90, 135000);
    const kd = int(rng, 3, 96);
    const cpc = +(rng() * 4.8 + 0.05).toFixed(2);
    const intent = pick(rng, INTENTS);
    const trend = series(rng, 12, volume / 12, volume / 20);
    const clicks = Math.round(volume * (0.35 + rng() * 0.4));
    return { keyword: seed, volume, kd, cpc, intent, trend, clicks, trafficPotential: Math.round(volume * (0.5 + rng())) };
  }
  function relatedKeywords(seed) {
    seed = String(seed || 'seo tools').trim().toLowerCase();
    const words = seed.split(/\s+/).filter(Boolean);
    const out = [keywordRow(seed, seed)];
    const seen = new Set([seed]);
    let i = 0;
    while (out.length < 24 && i < 80) {
      i++;
      const suf = KW_SUFFIX[i % KW_SUFFIX.length];
      const pre = KW_PREFIX[(i * 3) % KW_PREFIX.length];
      const core = words.length > 1 && i % 3 === 0 ? words.slice(0, -1).join(' ') : seed;
      const kw = (pre + core + ' ' + suf).replace(/\s+/g, ' ').trim();
      if (!seen.has(kw) && kw.length > 2) { seen.add(kw); out.push(keywordRow(kw, seed)); }
    }
    return out;
  }
  function serpResults(keyword, engine) {
    const rng = rngFor('serp:' + engine + ':' + keyword);
    const hosts = ['wikipedia.org','forbes.com','hubspot.com','neilpatel.com','backlinko.com','semrush.com','ahrefs.com','moz.com','searchengineland.com','wordstream.com'];
    return hosts.slice(0, 10).map((h, i) => ({
      pos: i + 1, url: 'https://www.' + h + '/' + String(keyword).trim().toLowerCase().replace(/\s+/g, '-') + (i ? '-' + (i + 1) : ''),
      domain: h, dr: int(rng, 55, 96), backlinks: int(rng, 200, 90000), traffic: int(rng, 500, 120000),
      title: (i === 0 ? 'The Complete Guide to ' : 'Best ') + keyword + ' — ' + h.split('.')[0]
    }));
  }
  function auditIssues(url) {
    const rng = rngFor('audit:' + url);
    const pool = [
      { type: 'error', title: 'Missing meta description', detail: '3 pages have no meta description.', fix: 'Add a unique 120–160 char description to each page.' },
      { type: 'error', title: 'Broken internal links (404)', detail: int(rng, 1, 9) + ' internal links return 404.', fix: 'Fix or redirect the broken URLs.' },
      { type: 'warning', title: 'Slow page (LCP > 2.5s)', detail: 'Largest Contentful Paint is ' + (2.6 + rng()).toFixed(1) + 's on mobile.', fix: 'Compress hero images and defer non-critical JS.' },
      { type: 'warning', title: 'Missing alt text', detail: int(rng, 4, 28) + ' images lack alt attributes.', fix: 'Add descriptive alt text for accessibility & image SEO.' },
      { type: 'warning', title: 'Duplicate title tags', detail: int(rng, 2, 12) + ' pages share the same <title>.', fix: 'Make every title unique and keyword-focused.' },
      { type: 'warning', title: 'No XML sitemap referenced', detail: 'robots.txt does not point to a sitemap.', fix: 'Add Sitemap: https://domain/sitemap.xml to robots.txt.' },
      { type: 'notice', title: 'Thin content pages', detail: int(rng, 2, 15) + ' pages under 300 words.', fix: 'Expand or consolidate thin pages.' },
      { type: 'notice', title: 'Missing Open Graph tags', detail: 'Social previews will fall back to generic text.', fix: 'Add og:title, og:description and og:image.' },
      { type: 'notice', title: 'HTTPS mixed content', detail: int(rng, 1, 5) + ' resources still load over HTTP.', fix: 'Update resource URLs to HTTPS.' }
    ];
    const n = 4 + int(rng, 0, 4);
    return pool.slice(0, n);
  }
  function backlinks(domain) {
    const rng = rngFor('bl:' + domain);
    const hosts = ['forbes.com','techcrunch.com','medium.com','reddit.com','github.com','wikipedia.org','hubspot.com','nytimes.com','bbc.com','shopify.com'];
    return {
      total: int(rng, 4000, 700000), refDomains: int(rng, 250, 30000),
      dofollow: 62 + int(rng, 0, 20), toxicity: int(rng, 2, 28),
      newLost: Array.from({ length: 12 }, () => ({ n: int(rng, 20, 900), l: int(rng, 5, 300) })),
      anchors: ['click here','brand name','best seo tools','homepage','read more','seo guide'].map(a => ({ anchor: a, count: int(rng, 40, 2400), pct: +(rng() * 18 + 2).toFixed(1) })),
      top: hosts.slice(0, 7).map(h => ({ domain: h, dr: int(rng, 60, 97), links: int(rng, 3, 1200), firstSeen: '20' + int(rng, 18, 25) + '-' + String(int(rng, 1, 12)).padStart(2, '0') }))
    };
  }
  function aiVisibility(brand) {
    const rng = rngFor('ai:' + brand);
    return PLATFORMS.map(p => ({
      platform: p, visibility: int(rng, 8, 94), citations: int(rng, 2, 180),
      sentiment: pick(rng, ['Positive', 'Positive', 'Neutral', 'Positive', 'Mixed']),
      prompt: 'What is the best ' + String(brand).toLowerCase() + ' alternative?'
    }));
  }
  function articles(topic) {
    const rng = rngFor('content:' + topic);
    const sites = ['backlinko.com','hubspot.com','neilpatel.com','ahrefs.com','moz.com','searchenginejournal.com','wordstream.com','semrush.com'];
    return sites.map((s, i) => ({
      title: (i % 2 ? 'How to Master ' : 'The Ultimate Guide to ') + topic + ' in 2026',
      url: 'https://' + s + '/' + String(topic).toLowerCase().replace(/\s+/g, '-'),
      domain: s, dr: int(rng, 60, 95), traffic: int(rng, 1000, 90000),
      shares: int(rng, 50, 12000), date: '2026-' + String(int(rng, 1, 12)).padStart(2, '0') + '-' + String(int(rng, 1, 28)).padStart(2, '0')
    }));
  }
  function siteDb(query) {
    const rng = rngFor('db:' + query);
    return Array.from({ length: 10 }, (_, i) => {
      const niche = pick(rng, NICHES), cms = pick(rng, CMS);
      const d = (niche.toLowerCase().replace(/\s+/g, '') + (i + 1) + pick(rng, TLD));
      return { domain: d, niche, cms, lang: pick(rng, ['English','English','Bangla','Spanish','German']),
        age: int(rng, 1, 18) + ' yrs', traffic: int(rng, 5000, 900000),
        network: pick(rng, ['AdSense','Mediavine','Ezoic','AdThrive','Monumetric','Direct']) };
    });
  }
  global.MySeoData = { hashStr, rngFor, int, pick, fmt, fmtFull, money, cleanDomain, series, MONTHS, COUNTRIES, PLATFORMS, domainStats, topPages, keywordRow, relatedKeywords, serpResults, auditIssues, backlinks, aiVisibility, articles, siteDb };
})(window);
