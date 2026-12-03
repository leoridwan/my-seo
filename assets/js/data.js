/* my-seo v2 — TRANSPARENT ESTIMATORS ONLY.
   No free public source publishes exact search volume, keyword difficulty
   or CPC — so this file estimates them and NOTHING else. Every estimate is
   labelled "Estimated" in the UI, with the formula below and in the README.
   All measured numbers (titles, meta, H1s, SERP positions, DNS, PageSpeed,
   crawl counts) come from assets/js/real.js live fetches — never from here.

   ESTIMATE FORMULA (documented, reproducible):
   - Suggest rank: a keyword's position in Google Suggest completions.
     Earlier in the list = more people type it = higher volume.
   - Volume estimate: base 100–90,000 from (a) short keywords score higher,
     (b) commercial words (best/price/buy/review/near me) score higher,
     (c) suggest position boosts it. It is a rough order-of-magnitude only.
   - KD estimate: longer, more specific keywords (more words) score easier;
     short head terms + commercial words score harder. 0–100 scale.
   - CPC estimate: commercial intent words raise it ($0.10–$4.80 range);
     informational words lower it. Currency USD, rough only.
   - Intent: classified from words — buy/price/cost/near me = Transactional,
     best/review/vs/top = Commercial, how/what/why/guide = Informational,
     brand/login = Navigational, else Informational.

   DEMO: the dashboard's prefilled example (petcircle.bd) is labelled
   "Demo" until you run a live tool. Demo shows the SHAPE of a report,
   never a measured fact. */
(function (global) {
  'use strict';
  function hashStr(s) {
    s = String(s || '').toLowerCase().trim();
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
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
  var COMMERCIAL = ['best', 'price', 'buy', 'review', 'cheap', 'near me', 'cost', 'top', 'vs', 'discount', 'deal', 'shop', 'order', '2026'];
  var INTENT_WORDS = {
    Transactional: ['buy', 'price', 'cost', 'near me', 'order', 'cheap', 'discount', 'deal', 'shop', 'for sale'],
    Commercial: ['best', 'review', 'vs', 'top', 'compare', 'alternatives'],
    Navigational: ['login', 'official', 'website', 'app'],
    Informational: ['how', 'what', 'why', 'guide', 'tips', 'tutorial', 'meaning', 'examples']
  };
  function estimateIntent(kw) {
    kw = String(kw || '').toLowerCase();
    var order = ['Transactional', 'Commercial', 'Navigational', 'Informational'];
    for (var i = 0; i < order.length; i++) {
      var words = INTENT_WORDS[order[i]];
      for (var j = 0; j < words.length; j++) if (kw.indexOf(words[j]) !== -1) return order[i];
    }
    return 'Informational';
  }
  /* Deterministic jitter so the same keyword always gets the same
     estimate (reproducible), from the hash — NOT a measurement. */
  function estimateKeyword(keyword, suggestPos) {
    var kw = String(keyword || '').trim().toLowerCase();
    var words = kw.split(/\s+/).filter(Boolean);
    var h = hashStr(kw);
    var jitter = ((h % 1000) / 1000); // 0..1
    var commercial = COMMERCIAL.some(function (w) { return kw.indexOf(w) !== -1; });
    var posBoost = suggestPos ? Math.max(0.35, 1 - (suggestPos - 1) * 0.08) : 0.7;
    var volume = Math.round((commercial ? 9000 : 3500) * posBoost * (0.5 + jitter) * Math.max(0.25, 1.6 - words.length * 0.28) + 90);
    volume = Math.min(90000, Math.max(90, volume));
    var kd = Math.round(Math.min(96, Math.max(3,
      (commercial ? 58 : 34) + (words.length <= 2 ? 18 : -words.length * 6) + jitter * 22 - (suggestPos ? (10 - Math.min(10, suggestPos)) : 0))));
    var cpc = +(commercial ? (0.6 + jitter * 3.6) : (0.08 + jitter * 0.9)).toFixed(2);
    var intent = estimateIntent(kw);
    return { keyword: kw, volume: volume, kd: kd, cpc: cpc, intent: intent, suggestPos: suggestPos || null, estimated: true };
  }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  /* Demo example only — shown on the dashboard before any live run, always
     labelled "Demo". Values are illustrative, not measurements. */
  var DEMO_DOMAIN = 'petcircle.bd';
  global.MySeoData = { hashStr: hashStr, fmt: fmt, fmtFull: fmtFull, money: money, cleanDomain: cleanDomain, estimateKeyword: estimateKeyword, estimateIntent: estimateIntent, MONTHS: MONTHS, DEMO_DOMAIN: DEMO_DOMAIN };
})(typeof window !== 'undefined' ? window : globalThis);
