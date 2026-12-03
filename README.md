# my-seo — All-in-One SEO Platform

The advanced features of **Ahrefs + Semrush + UpperSearch.io**, combined into one
beautiful, fast, working web app. No backend, no build step, no API keys.

## ✨ What's inside

| Area | Tools |
|---|---|
| Research | Keyword Explorer (24 keywords, volume / KD / CPC / intent / trend sparkline, CSV export), Keyword Gap (3 domains), SERP Checker (Google / Bing top 10), Content Explorer, Writing Assistant / Topic Research |
| Technical | Site Audit (animated crawl, health score, Core Web Vitals, fix list, CSV export), Backlink Analytics (new/lost chart, anchors, toxicity), Link Intersect |
| Tracking | Rank Tracker (localStorage, device / location), Traffic Analytics (domain compare), AI Visibility / Brand Radar (ChatGPT, Gemini, Claude, Perplexity, Google AI Overviews, Copilot) |
| Marketing | PPC / Ads Research, Local SEO (local pack, listings), Publisher Networks + Site DB (niche / CMS / language / age, AdSense / Mediavine / Ezoic) |
| Account | Reports (history, CSV export, print-to-PDF, scheduled report mock), Free Generators: Meta Tags, Robots.txt, Sitemap, Schema JSON-LD, Word Counter & Keyword Density, API Cost Log |

## 🚀 Run it

```bash
# Option 1 — just open it
open index.html            # landing page
open app.html              # dashboard (or click "Open Dashboard")

# Option 2 — local server (recommended)
python3 -m http.server 8000
# then visit http://localhost:8000/
```

## 🧠 How the data works

Everything runs client-side. `assets/js/data.js` is a **deterministic,
hash-seeded data generator**: the same domain or keyword always returns the
same numbers, so results feel real and are reproducible. Charts are plain
canvas (`assets/js/charts.js`) — no external JS dependency, works offline.
Google Fonts (Inter + Sora) load from CDN with a system-font fallback.

Rank Tracker keywords and audit/report history persist in `localStorage`.

## 🗂 File tree

```
my-seo/
├── index.html              Landing page (hero, features, comparison, pricing, FAQ)
├── app.html                Dashboard app — all 18 tools, hash routing (#/keyword …)
├── assets/
│   ├── css/style.css       Custom design system (gradient hero, glass cards, responsive)
│   └── js/
│       ├── data.js         Deterministic demo-data engine
│       ├── charts.js       Canvas line / bar / donut / ring / sparkline charts
│       └── app.js          Routing + all tool logic
├── README.md
├── LICENSE                 MIT
└── .gitignore
```

## 🔮 Going live later

Swap the `MySeoData.*` functions in `assets/js/data.js` for real API calls
(Ahrefs / Semrush / DataForSEO / SerpAPI) — every tool reads through that one
module, so the UI needs no changes.

## License

MIT — see `LICENSE`.
