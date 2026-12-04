# my-seo v2.1 — All-in-One SEO Platform (REAL DATA, $0)

The advanced workflows of **Ahrefs + Semrush + UpperSearch.io**, rebuilt on
**free public data sources only. No API key, no account, no trial, no
payment — anywhere.** If a source needs a key, account, trial or payment,
my-seo does not use it. v2.1 maximises real numbers: every endpoint below
was curl-tested from this VM on 2026-12-03/04 — kept only if it returned
real HTTP 200 data, dropped otherwise (see the test table).

## ✨ What's inside (18 tools) — what is REAL in v2.1

| Area | Tools — what is REAL vs ESTIMATED |
|---|---|
| Research | Keyword Explorer (ideas live from **6** suggest engines; **NEW:** real Google Trends relative interest 0–100 + real Wikipedia pageviews for the topic; volume/KD/CPC **estimated**, formula below), Keyword Gap (live SERP presence per domain), SERP Checker (live top 10 — DuckDuckGo first, **Brave Search automatic fallback**), Content Explorer (live SERP articles), Writing Assistant (real Suggest questions) |
| Technical | Site Audit (live fetched page + robots.txt + sitemap **with real lastmod dates** + DNS + PageSpeed **+ NEW measured fetch time/size in ms/KB** — a real speed number even when PageSpeed is 429), Backlink Analytics (**NEW:** live SERP mention search + crt.sh certificates/subdomains, plus Common Crawl + Archive.org evidence), Link Intersect (live CC pages + outbound links) |
| Tracking | Rank Tracker (live SERP position via DDG→Brave fallback, re-check any time), Traffic Analytics (**NEW:** live Tranco rank + RDAP domain age side-by-side), AI Visibility (live SERP evidence + free manual checklist — **no fake ChatGPT %**) |
| Marketing | PPC Research (real ideas, **estimated** CPC), Local SEO (live local SERP + free Maps checks), Publisher Networks (live ranking sites + real CMS/ad detection per site) |
| Identity | **NEW in Domain Overview:** real Tranco global rank (30-day history), real domain age/registration/expiry/registrar (RDAP), real SSL certificate count + subdomain list (crt.sh), full DNS (A/AAAA/MX/NS/TXT/CNAME), real server country/city/ISP (IP geo) |
| Account | Reports (history, CSV export, print-to-PDF), Free Generators: Meta Tags, Robots.txt, Sitemap, Schema JSON-LD, Word Counter & Keyword Density — all pure computation, all working |

Every measured number in the app carries a small source tag, e.g.
`Live · Tranco`, `Live · RDAP WHOIS`, `Live · crt.sh`, `Live · measured fetch`,
`Live · Brave Search`, `Live · Google Trends`, `Live · Wikipedia`,
`Live · fetched page`, `Live · Google Suggest`, `Live · PageSpeed`,
`Live · Common Crawl`, `Live · dns.google`.
Anything labelled `Estimated` is an estimate, never a measurement.

## 🔌 Free live sources (all no-key, no account)

| Source | Used for | Curl test from this VM (2026-12-03/04) |
|---|---|---|
| PageSpeed Insights (`pagespeedonline/v5/runPagespeed`, no key) | Audit + Domain: performance, LCP/CLS/INP, opportunities | **429 — shared no-key quota exhausted from this IP.** App handles it gracefully; measured-fetch now gives a real speed number anyway. |
| Google Suggest (`suggestqueries.google.com`, `client=firefox`) | Keyword ideas, questions, gap seeds | ✅ 200 — 10 real completions |
| DuckDuckGo Suggest (`duckduckgo.com/ac/`) | Keyword ideas | ✅ 200 — 8 real completions, e.g. "dog food brands" |
| Brave Suggest (`search.brave.com/api/suggest`) | Keyword ideas | ✅ 200 — 9 real completions |
| Yahoo Suggest (`search.yahoo.com/sugg/...`) | Keyword ideas | ✅ 200 — XML, 10 real completions |
| Bing Suggest (`api.bing.com/osjson.aspx`) | Keyword ideas (fallback) | ⚠️ 204 empty — kept as best-effort only |
| Datamuse (`api.datamuse.com/words`) | Related-word ideas | ✅ 200 |
| DuckDuckGo HTML SERP (`html.duckduckgo.com/html/`) | SERP, Rank, Gap, AI, Content, Local, Publisher | ✅ 200 earlier — **but this VM's IP now gets the DDG bot-challenge page**, so the app auto-falls through to Brave (verified in Node: DDG fails → Brave returns 5 real results). |
| Brave Search (`search.brave.com/search?q=…&source=web`) | SERP fallback engine | ✅ 200 with `&source=web` (bare URL 429s datacenter IPs). Server-rendered snippets parsed by regex; verified on a saved fixture — 5 real web results (Amazon, PetSmart, Tractor Supply…). |
| Tranco (`tranco-list.eu/api/ranks/domain/<domain>`) | Global rank, 30-day history | ✅ 200 — google.com rank #1 every day; petcircle.bd `{ranks: []}` = honestly outside top 1M. ⚠️ 1 query/sec rate limit — a second quick query 429s; app shows the error and retries later. (Wrong paths `/api/rank/…` and `/api/last_30_days` are 404 — the correct path is `/api/ranks/domain/`.) |
| RDAP WHOIS (`rdap.org/domain/<domain>`, Verisign fallback for .com/.net) | Registration date, expiry, registrar, domain age | ✅ 200 — google.com registered 1997-09-15, expires 2028-09-14, registrar MarkMonitor Inc. ⚠️ `.bd` has **no RDAP service** (rdap.org 404) — app says so honestly; age unmeasurable free for .bd. |
| crt.sh (`crt.sh/?q=%.domain&output=json`) | Certificate count, subdomains, issuers, latest expiry | ✅ 200 (curl) — petcircle.bd: 3 certs, subdomains `*.petcircle.bd` + `petcircle.bd`, issuers Google Trust Services / Cloudflare. ⚠️ Slow (15s) and flaky — once returned a non-JSON error page in Node; app uses a 30s timeout and shows the error honestly. |
| Google Public DNS (`dns.google/resolve`, types A/AAAA/MX/NS/TXT/CNAME) | Full DNS records | ✅ 200 — petcircle.bd A → 104.21.21.122 + 172.67.198.155; MX → Cloudflare routes; NS → gordon/jean.ns.cloudflare.com; TXT → SPF + facebook-domain-verification. |
| IP geo (`ipwho.is/<ip>`, fallback `ip-api.com/json/<ip>`) | Server country/city/ISP | ✅ 200 — 104.21.21.122 → San Francisco, US, Cloudflare, Inc. / AS13335 (ipwho.is; ip-api also 200 via curl but Node's fetch aborted on it in this VM, hence the fallback order). |
| Google Trends (`trends.google.com/trends/api/explore` → `widgetdata/multiline`) | Relative interest 0–100, 12-mo weekly trend | ⚠️ **429 from this VM** (Google rate-limits datacenter IPs). Wired as best-effort: works from a home browser, shows the exact 429 + Retry when blocked. Returns relative interest only, never absolute volume. |
| Wikimedia pageviews (`wikimedia.org/api/rest_v1/metrics/pageviews/...`) | Real 30-day pageviews for the matching Wikipedia article | ✅ 200 in Node test — "Dog food": **4,117 views / 30 days, avg 137/day**. ⚠️ Flaky: direct curl got 429 twice the same day (Wikimedia rate-limits this IP); app shows the error honestly when blocked. |
| Common Crawl Index (`index.commoncrawl.org`, latest `CC-MAIN-2026-47`) | Backlink evidence: crawled pages of a domain | ✅ 200 (NDJSON) — `petcircle.bd` honestly returns **0 captures** in the latest crawl. |
| Archive.org CDX (`web.archive.org/cdx`) | Backlink evidence: archived captures | ⚠️ Flaky — 503 "Temporarily Offline" / 504 / 44s. App uses a 15s timeout and shows the error honestly. |
| Proxies: AllOrigins `/get` + `/raw`, cors.lol, Codetabs, corsproxy.org | Fetching arbitrary pages (CORS workaround) | AllOrigins `/get` ✅ for normal sites (petcircle.bd homepage, robots.txt, sitemap count 330). `/raw` 500/522, Codetabs 522, cors.lol 429. |
| ❌ NOT used (tested, failed) | — | **SimilarWeb free API** — 403 CloudFront for google.com, amazon.com, petcircle.bd, direct AND via proxy. **Not wired.** **Mojeek SERP** — 200 but returns no results to datacenter IPs. **Yahoo SERP** — HTTP 500. **lite.duckduckgo.com** — returns a bot page with no results. **CC columnar/inbound-link endpoint** — no free endpoint lists inbound links; README + app say so. corsproxy.io (needs API key), Jina Reader (403 for DDG), any paid/trial API — dropped deliberately. |

**Verified live (2026-12-03/04):** petcircle.bd homepage fetched
(real title, meta, canonical, JSON-LD Organization + WebSite,
sitemap.xml = 330 URLs, measured fetch 487 ms / 2.5 KB); Tranco google.com
#1; RDAP google.com 1997-09-15; DNS + IP geo above; 56 keyword ideas from
5 suggest engines for "dog food"; SERP chain DDG→Brave returning 5 real
results; Wikipedia "Dog food" 4,117 views/30d.

**Known limits (shown honestly in the app, not hidden):**
- JavaScript sites (React/SPA like petcircle.bd): the fetched HTML is only
  the shell (~14 words, no H1) — the audit says so and leans on PageSpeed,
  which renders JS.
- PageSpeed's no-key endpoint shares one Google quota for all anonymous
  users, so it is often 429. Measured fetch time/size now covers speed
  even then.
- No free source publishes exact search volume, backlink totals, referring
  domains, exact traffic, real CPC, or what's inside ChatGPT/Claude/Gemini.
  my-seo labels volume/KD/CPC as estimates and refuses to invent the rest.
- Tranco (1 query/sec), Trends (429), Wikipedia (429), crt.sh (slow),
  Archive.org (flaky) and DuckDuckGo (bot-checks datacenter IPs) all fail
  sometimes — the app retries/falls back and shows the exact error, never
  a made-up number.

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
  HTML parser, PageSpeed, 6 suggest engines, DuckDuckGo + Brave SERP chain,
  Common Crawl, Archive.org CDX, Google DNS (full), Tranco, crt.sh, RDAP,
  IP geo, measured fetch timing, Google Trends, Wikipedia pageviews.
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
│   ├── css/style.css       Custom design system (gradient hero, glass cards, responsive) + source/loading/error styles
│   └── js/
│       ├── real.js         LIVE free-data layer (v2.1: + Tranco, RDAP, crt.sh, full DNS, IP geo, Brave SERP, Trends, Wiki, 6 suggest engines, measured fetch)
│       ├── data.js         Transparent estimators ONLY (volume/KD/CPC)
│       ├── charts.js       Canvas line / bar / donut / ring / sparkline charts
│       └── app.js          Routing + all tool logic (async, source-tagged)
├── README.md
├── LICENSE                 MIT
└── .gitignore
```

## License

MIT — see `LICENSE`.
