# my-seo v2 — All-in-One SEO Platform (REAL DATA, $0)

The advanced workflows of **Ahrefs + Semrush + UpperSearch.io**, rebuilt on
**free public data sources only. No API key, no account, no trial, no
payment — anywhere.** If a source needs a key, account, trial or payment,
my-seo does not use it.

## ✨ What's inside (18 tools)

| Area | Tools — what is REAL vs ESTIMATED |
|---|---|
| Research | Keyword Explorer (ideas live from Google Suggest + Datamuse; volume/KD/CPC **estimated**, formula below), Keyword Gap (live SERP presence per domain), SERP Checker (live DuckDuckGo top 10, ads filtered), Content Explorer (live SERP articles), Writing Assistant (real Suggest questions) |
| Technical | Site Audit (live fetched page + robots.txt + sitemap + DNS + Google PageSpeed), Backlink Analytics (live Common Crawl + Archive.org evidence), Link Intersect (live CC pages + outbound links) |
| Tracking | Rank Tracker (live DuckDuckGo position, re-check any time), Traffic Analytics (live side-by-side evidence), AI Visibility (live SERP evidence + free manual checklist — **no fake ChatGPT %**) |
| Marketing | PPC Research (real ideas, **estimated** CPC), Local SEO (live local SERP + free Maps checks), Publisher Networks (live ranking sites + real CMS/ad detection per site) |
| Account | Reports (history, CSV export, print-to-PDF), Free Generators: Meta Tags, Robots.txt, Sitemap, Schema JSON-LD, Word Counter & Keyword Density — all pure computation, all working |

Every measured number in the app carries a small source tag, e.g.
`Live · fetched page`, `Live · Google Suggest`, `Live · DuckDuckGo SERP`,
`Live · PageSpeed`, `Live · Common Crawl`, `Live · dns.google`.
Anything labelled `Estimated` is an estimate, never a measurement.

## 🔌 Free live sources (all no-key, no account)

| Source | Used for | Curl test from this VM (2026-12-03) |
|---|---|---|
| PageSpeed Insights (`pagespeedonline/v5/runPagespeed`, no key) | Audit + Domain: performance, LCP/CLS/INP, opportunities | **429 — shared no-key quota exhausted from this IP.** The app handles this gracefully and shows the message; it works when Google's shared quota allows. All other audit checks still run on the live page. |
| Google Suggest (`suggestqueries.google.com`, `client=firefox`) | Keyword ideas, questions, gap seeds | ✅ 200 — 10 real completions, e.g. "best dog food for allergies" |
| Bing Suggest (`api.bing.com/osjson.aspx`) | Keyword ideas (fallback) | ⚠️ 204 empty — kept as best-effort fallback only |
| Datamuse (`api.datamuse.com/words`) | Related-word ideas | ✅ 200 |
| DuckDuckGo HTML SERP (`html.duckduckgo.com/html/`) | SERP, Rank Tracker, Gap, AI, Content, Local, Publisher | ✅ 200 direct from VM earlier — 10 real organic results, ads filtered (dogfoodadvisor.com, petmd.com, chewy.com…). **Later the same day this VM's IP got a DDG bot-challenge page** ("Select all squares containing a duck") — DDG challenges datacenter IPs. In a real browser on a home network it usually works; the app retries once and otherwise shows the honest error + Retry + demo. SearXNG public instances (searx.be) and Marginalia were tested as alternatives — both are bot-protected too, so they were dropped. |
| Common Crawl Index (`index.commoncrawl.org`, latest `CC-MAIN-2026-47`) | Backlink evidence: crawled pages of a domain | ✅ 200 via curl and Node (NDJSON, parsed line-by-line) — flaky with occasional 504/fetch-failed; the app retries twice. `petcircle.bd` honestly returns **0 captures** in the latest crawl. |
| Archive.org CDX (`web.archive.org/cdx`) | Backlink evidence: archived captures | ⚠️ Flaky on test day — 503 "Temporarily Offline" / 504 / 44s responses. App uses a 15s timeout and shows the error honestly. |
| Google Public DNS (`dns.google/resolve`) | DNS A records | ✅ 200 — petcircle.bd → 104.21.21.122, 172.67.198.155 |
| Proxies: AllOrigins `/get` + `/raw`, cors.lol, Codetabs, corsproxy.org | Fetching arbitrary pages (CORS workaround) | AllOrigins `/get` ✅ for normal sites (petcircle.bd homepage, robots.txt, sitemap count 330). `/raw` 500/522, Codetabs 522, cors.lol 429, corsproxy.org needs a key (**not used** — 401). The app tries them in order. |
| ❌ NOT used | corsproxy.io (needs API key), Jina Reader (403 for DDG), any paid/trial API | Dropped deliberately. |

**Verified live with curl (2026-12-03):** petcircle.bd homepage fetched
(real title, meta description, canonical, JSON-LD Organization + WebSite,
sitemap.xml = 330 URLs); DDG "best dog food" top 10 parsed
(dogfoodadvisor.com, petmd.com, goodhousekeeping.com, chewy.com…);
Google Suggest + Datamuse + dns.google all 200.

**Known limits (shown honestly in the app, not hidden):**
- JavaScript sites (React/SPA like petcircle.bd): the fetched HTML is only
  the shell (~14 words, no H1) — the audit says so and leans on PageSpeed,
  which renders JS.
- PageSpeed's no-key endpoint shares one Google quota for all anonymous
  users, so it is often 429. The app never blocks on it.
- No free source publishes exact search volume, backlink totals, referring
  domains, exact traffic, real CPC, or what's inside ChatGPT/Claude/Gemini.
  my-seo labels volume/KD/CPC as estimates and refuses to invent the rest.

## 🧮 Estimate formula (volume / KD / CPC — transparent, reproducible)

`assets/js/data.js` — `estimateKeyword(keyword, suggestPos)`:
- **Volume:** base × Suggest-position boost × commercial-word boost ×
  length factor, plus a deterministic hash jitter so the same keyword always
  gets the same estimate. Rough order-of-magnitude only.
- **KD (0–100):** short head terms + commercial words score harder; long,
  specific keywords score easier.
- **CPC (USD):** commercial-intent words raise it ($0.60–$4.20); informational
  words lower it ($0.08–$0.98).
- **Intent:** word rules — buy/price/near me = Transactional;
  best/review/vs = Commercial; how/what/guide = Informational;
  login/official = Navigational.

## 🚀 Run it

```bash
# Option 1 — just open it
open index.html            # landing page
open app.html              # dashboard (or click "Open Dashboard")

# Option 2 — local server (recommended, avoids file:// fetch limits)
python3 -m http.server 8000
# then visit http://localhost:8000/
```

Note: live fetches need internet. On `file://` some browsers block fetch;
use the local server. If a live source is rate-limited, the tool shows the
exact error with **Retry** and a **Show demo data** button — demo data is
always labelled DEMO and is illustrative only.

## 🧠 How it works

- `assets/js/real.js` — the live data layer: proxy chain, page fetcher +
  HTML parser, PageSpeed, Suggest, Datamuse, DuckDuckGo SERP parser,
  Common Crawl, Archive.org CDX, Google DNS, robots/sitemap fetchers.
  All with timeouts and graceful errors. No keys anywhere.
- `assets/js/data.js` — transparent estimators ONLY (see formula above).
- `assets/js/app.js` — routing + all 18 tools, async with loading spinners,
  source tags, error + Retry + demo fallback. Results + rank history persist
  in `localStorage`; CSV exports contain the real results.
- `assets/js/charts.js` — dependency-free canvas charts.
- Google Fonts (Inter + Sora) load from CDN with a system-font fallback.

## 🗂 File tree

```
my-seo/
├── index.html              Landing page (hero, features, comparison, free-forever pricing, FAQ)
├── app.html                Dashboard app — all 18 tools, hash routing (#/keyword …)
├── assets/
│   ├── css/style.css       Custom design system (gradient hero, glass cards, responsive) + v2 source/loading/error styles
│   └── js/
│       ├── real.js         LIVE free-data layer (PageSpeed, Suggest, DDG SERP, Common Crawl, Archive, DNS, proxies)
│       ├── data.js         Transparent estimators ONLY (volume/KD/CPC)
│       ├── charts.js       Canvas line / bar / donut / ring / sparkline charts
│       └── app.js          Routing + all tool logic (async, source-tagged)
├── README.md
├── LICENSE                 MIT
└── .gitignore
```

## License

MIT — see `LICENSE`.
