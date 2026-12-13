<div align="center">

<img src="assets/reposuite-banner.svg" alt="RepoSuite – hand-drawn GitHub README widgets" width="900" />

**Beautiful, data-driven, xkcd-style SVG widgets for your GitHub README.**<br/>
Star history, contributors, releases, issue pulse, project health and more – one URL per widget, one consistent hand-drawn style.

[Widgets](#-the-widgets) · [Quick start](#-quick-start) · [Integration](#-integration) · [Parameters](#%EF%B8%8F-parameters) · [API](#-api-reference) · [Self-hosting](#-self-hosting) · [Architecture](#%EF%B8%8F-architecture)

<img alt="License MIT" src="https://img.shields.io/badge/license-MIT-dd4528?style=flat-square" />
<img alt="11 widgets" src="https://img.shields.io/badge/widgets-11-28a3dd?style=flat-square" />
<img alt="Themes" src="https://img.shields.io/badge/themes-light%20%7C%20dark%20%7C%20auto-4ab74e?style=flat-square" />
<img alt="Built on Star History" src="https://img.shields.io/badge/built%20on-Star%20History-f3db52?style=flat-square" />

</div>

---

## ✨ What is RepoSuite?

RepoSuite grew out of [Star History](https://github.com/star-history/star-history) – the de facto GitHub star history chart – and turns its
distinctive **xkcd / sketch aesthetic** into a complete suite of README widgets. Every widget:

- 🖍️ **looks hand-drawn** – wobbly `xkcdify` strokes, hatched fills and the xkcd font, exactly like the original Star History charts
- 📊 **renders real data** from the GitHub REST and GraphQL APIs
- 🌗 **supports light, dark and `auto` themes** (both palettes in one SVG, switching with the reader's colour scheme)
- 🔗 **is a single SVG endpoint** – `/api/{widget}/{owner}/{repo}.svg` – that works anywhere an image works
- 🧰 **is configurable through URL parameters** – size, title, frame, colours and widget-specific options
- ⚡ **is cached and rate-limit aware** – response caching, token rotation and stale-on-error fallbacks

The project also ships a **website** with a gallery, a live configurator that generates Markdown/HTML snippets with one-click copy, the
original interactive Star History explorer, and full API docs.

> **Note** – the examples below are snapshots of live GitHub data for [`honojs/hono`](https://github.com/honojs/hono) (December 2026),
> regenerated with `pnpm --dir backend examples --repo honojs/hono`. Replace `https://your-host` in the
> snippets with your deployment (see [Self-hosting](#-self-hosting)).

## 🖼️ The widgets

<table>
<tr>
<td width="50%" valign="top">

### ⭐ Star History
Historical star growth with a 30-day summary.

<img src="assets/widgets/stars.svg" alt="Star History widget" />

```md
![Star History](https://your-host/api/stars/owner/repo.svg)
```
</td>
<td width="50%" valign="top">

### 🧾 Repository Overview
Stars, forks, watchers, issues, PRs, language, age, last push.

<img src="assets/widgets/repo.svg" alt="Repository Overview widget" />

```md
![Repository](https://your-host/api/repo/owner/repo.svg)
```
</td>
</tr>
<tr>
<td valign="top">

### 👥 Contributor Card
Top contributors with avatars, counts and share.

<img src="assets/widgets/contributors.svg" alt="Contributor Card widget" />

```md
![Contributors](https://your-host/api/contributors/owner/repo.svg?limit=8)
```
</td>
<td valign="top">

### 📈 Contributor Growth
Cumulative contributors (or new per month with `mode=new`).

<img src="assets/widgets/contributor-growth.svg" alt="Contributor Growth widget" />

```md
![Contributor Growth](https://your-host/api/contributor-growth/owner/repo.svg)
```
</td>
</tr>
<tr>
<td valign="top">

### 🟥 Contributor Activity
A year of daily commits as a heatmap.

<img src="assets/widgets/contributor-activity.svg" alt="Contributor Activity widget" />

```md
![Activity](https://your-host/api/contributor-activity/owner/repo.svg?color=green)
```
</td>
<td valign="top">

### 🍴 Fork History
Fork growth in the Star History chart language.

<img src="assets/widgets/forks.svg" alt="Fork History widget" />

```md
![Fork History](https://your-host/api/forks/owner/repo.svg)
```
</td>
</tr>
<tr>
<td valign="top">

### 💓 Issue Pulse
Open/closed, resolution rate, time to close, weekly activity.

<img src="assets/widgets/issues.svg" alt="Issue Pulse widget" />

```md
![Issue Pulse](https://your-host/api/issues/owner/repo.svg?weeks=12)
```
</td>
<td valign="top">

### 🥧 Language Breakdown
Language distribution with linguist colours.

<img src="assets/widgets/languages.svg" alt="Language Breakdown widget" />

```md
![Languages](https://your-host/api/languages/owner/repo.svg?layout=donut)
```
</td>
</tr>
<tr>
<td valign="top">

### 🏷️ Release Timeline
Versions, dates, cadence and a density strip.

<img src="assets/widgets/releases.svg" alt="Release Timeline widget" />

```md
![Releases](https://your-host/api/releases/owner/repo.svg?limit=6)
```
</td>
<td valign="top">

### 🔨 Commit Activity
Weekly or monthly commits with a trend line.

<img src="assets/widgets/commits.svg" alt="Commit Activity widget" />

```md
![Commits](https://your-host/api/commits/owner/repo.svg?range=52w)
```
</td>
</tr>
<tr>
<td valign="top">

### 🛡️ Repository Health
One 0–100 score from five signals.

<img src="assets/widgets/health.svg" alt="Repository Health widget" />

```md
![Health](https://your-host/api/health/owner/repo.svg)
```
</td>
<td valign="top">

### 🧭 …and the explorer
The original interactive **Star History Explorer** lives on at `/explore` – compare up to 20 repositories, export PNG/CSV.

**Health score model** – each dimension is scored 0–100 and averaged:

| Dimension | Signal |
|---|---|
| Maintenance | commits in 90 days, days since last push |
| Releases | releases in 12 months, recency of the last one |
| Issue response | median first reply, share of closed issues |
| Contributors | recent authors, bus factor |
| Community | stars gained in the last 30 days |

Grades: **A** ≥ 85 · **B** ≥ 70 · **C** ≥ 55 · **D** ≥ 40 · **E** below.
</td>
</tr>
</table>

## 🚀 Quick start

1. Open the website (your deployment, or `http://localhost:8080` locally) and pick a widget in the **gallery**.
2. Type a repository – `owner/repo` or a GitHub URL – and tune theme, size and options with the live preview.
3. Copy the generated snippet into your `README.md`:

```md
[![Star History for owner/repo](https://your-host/api/stars/owner/repo.svg?theme=auto)](https://your-host/widgets/stars?repo=owner/repo)
```

## 🔌 Integration

Every widget is a plain image URL, so it works anywhere an image works: repository READMEs, profile READMEs, GitHub Pages, docs
sites, blogs and wikis. The examples use `https://your-host` – replace it with your RepoSuite instance (see [Self-hosting](#-self-hosting)).

### Repository README

Wrap the image in a link to the configurator, so readers can click through and build their own:

```md
[![Star History for owner/repo](https://your-host/api/stars/owner/repo.svg?theme=auto)](https://your-host/widgets/stars?repo=owner/repo)
```

### Follow GitHub's light/dark setting

`theme=auto` follows the reader's *system* colour scheme. To follow the theme selected *on GitHub*, use `<picture>` (the configurator
generates this under **Light + dark**):

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://your-host/api/health/owner/repo.svg?theme=dark" />
  <source media="(prefers-color-scheme: light)" srcset="https://your-host/api/health/owner/repo.svg?theme=light" />
  <img alt="Repository health" src="https://your-host/api/health/owner/repo.svg" />
</picture>
```

### Blend into the page (transparent)

Add `transparent` and the card drops its background, so it sits directly on the README like the original Star History charts. The
theme colours match GitHub's own light (`#ffffff`) and dark (`#0d1117`) pages, so combine it with the `<picture>` snippet above:

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://your-host/api/stars/owner/repo.svg?theme=dark&transparent" />
  <img alt="Star History" src="https://your-host/api/stars/owner/repo.svg?theme=light&transparent" />
</picture>
```

Add `hide_border` as well for a frameless chart. The configurator previews widgets on GitHub's page colours, so what you see there is
what your README will show.

### Layouts

GitHub Markdown has no grid, but inline images and `width` go a long way:

```html
<!-- two cards side by side -->
<p>
  <img src="https://your-host/api/repo/owner/repo.svg?width=420" width="49%" />
  <img src="https://your-host/api/languages/owner/repo.svg?width=420" width="49%" />
</p>

<!-- one centred card -->
<p align="center">
  <img src="https://your-host/api/commits/owner/repo.svg?width=800" width="800" />
</p>
```

Render at roughly the size you display (`width=420` for half-width cards) – text stays crisp and the layout picks the right number of
columns.

### Profile README

A profile README (the `username/username` repository) can showcase your projects. Mix widgets from different repositories, for
example an overview of your two main projects:

```html
<p>
  <img src="https://your-host/api/repo/you/project-a.svg?width=420&theme=auto" width="49%" />
  <img src="https://your-host/api/repo/you/project-b.svg?width=420&theme=auto" width="49%" />
</p>
```

### Websites, docs and blogs

Any HTML page, static site generator (Docusaurus, MkDocs, VitePress, Hugo, Astro …) or wiki can embed the SVG directly:

```html
<img src="https://your-host/api/releases/owner/repo.svg?theme=auto&limit=5" alt="Release timeline" loading="lazy" />
```

Use `transparent` and `hide_border` to blend a widget into your own design, and `accent` / `bg` to match your brand colours.

### Your own UI: raw data

Every widget also has a JSON endpoint with the normalised data behind it, for dashboards or your own charts:

```bash
curl https://your-host/api/health/owner/repo.json
```

### Freshness and caching

- GitHub serves README images through its image proxy (camo), which respects the `Cache-Control` header RepoSuite sends.
  `cache_seconds` (1800–86400, default 14400) controls how often a widget refreshes.
- To force an immediate refresh after changing a widget, change its URL, e.g. append `&v=2`.

### Pin a snapshot instead of a live image

If you would rather not depend on a running server, download the SVG and commit it. The file is self-contained (font and avatars are
embedded), so it renders anywhere:

```bash
curl -o assets/stars.svg "https://your-host/api/stars/owner/repo.svg?theme=auto"
```

```md
![Star History](assets/stars.svg)
```

Re-run the command (by hand or in a scheduled CI job) whenever you want fresh numbers.

## 🎛️ Parameters

### Common (every widget)

| Parameter | Values | Default | Description |
|---|---|---|---|
| `theme` | `light` \| `dark` \| `auto` | `light` | Colour theme. `auto` follows `prefers-color-scheme`. |
| `transparent` | boolean | `false` | No background fill – blends into the page like the original Star History embeds. |
| `width` | 320–1200 | `600` | Width in px; layouts adapt (e.g. 2-column stats below 520 px). |
| `title` | text | widget name | Override the title. |
| `hide_title` | boolean | `false` | Hide the header row. |
| `hide_border` | boolean | `false` | Remove the sketchy frame. |
| `accent` | hex (no `#`) | theme | Accent / primary series colour, e.g. `accent=28a3dd`. |
| `bg` | hex (no `#`) | theme | Background colour. |
| `hide_attribution` | boolean | `false` | Hide the small RepoSuite mark. |
| `font` | boolean | `true` | Embed the xkcd font (~70 KB). `font=false` falls back to a cursive system font. |
| `cache_seconds` | 1800–86400 | `14400` | `Cache-Control` max-age of the response. |

Booleans accept `true`, `1` or just the key (`?logscale`).

`show_value` labels the end of a history line with the current total. It is off by default, like the original Star History
charts; the caption above the chart always shows the exact number.

### Widget-specific

| Widget | Endpoint | Parameters |
|---|---|---|
| Star History | `/api/stars/:owner/:repo.svg` | `height` (200–900), `logscale`, `fill`, `show_value` |
| Repository Overview | `/api/repo/:owner/:repo.svg` | `hide_description`, `hide_topics` |
| Contributor Card | `/api/contributors/:owner/:repo.svg` | `limit` (1–30, 8), `layout` (`list` \| `grid`), `include_bots` |
| Contributor Growth | `/api/contributor-growth/:owner/:repo.svg` | `height`, `mode` (`cumulative` \| `new`), `fill`, `show_value` |
| Contributor Activity | `/api/contributor-activity/:owner/:repo.svg` | `weeks` (8–53, 52), `color` (`red` \| `green` \| `blue` \| `purple` \| `yellow`) |
| Fork History | `/api/forks/:owner/:repo.svg` | `height`, `logscale`, `fill`, `show_value` |
| Issue Pulse | `/api/issues/:owner/:repo.svg` | `weeks` (4–26, 12) |
| Language Breakdown | `/api/languages/:owner/:repo.svg` | `layout` (`donut` \| `bar`), `limit` (2–12, 8) |
| Release Timeline | `/api/releases/:owner/:repo.svg` | `limit` (1–15, 6), `prereleases` (default `true`) |
| Commit Activity | `/api/commits/:owner/:repo.svg` | `height`, `range` (`12w` \| `26w` \| `52w` \| `12m` \| `24m` \| `36m`) |
| Repository Health | `/api/health/:owner/:repo.svg` | – |

The website's `/docs` page is generated from the same registry, so it is always in sync with the API.

## 📚 API reference

```text
GET /api/{widget}/{owner}/{repo}.svg    rendered widget (image/svg+xml)
GET /api/{widget}/{owner}/{repo}.json   normalised data behind the widget
GET /api/widgets                        widget registry: names, descriptions, parameters
GET /api/demo/{widget}.svg              widget rendered from demo data (no GitHub calls)
GET /healthz                            status, cache statistics, token budgets
GET /svg?repos=a/b,c/d                  legacy Star History multi-repo chart (kept for compatibility)
```

**Errors** are rendered as on-brand SVG cards with HTTP `200` (so README embeds never show a broken image), a 5-minute cache and an
`X-RepoSuite-Status` header: `not_found`, `rate_limited`, `no_token`, `pending` (GitHub is still computing statistics – retry in a minute),
`upstream`. The `.json` endpoints use real HTTP status codes.

**Caching & rate limits**

- GitHub responses are cached per repository: 1 h (overview), 6 h (histories, activity, issues, releases), 24 h (languages, contributor growth).
- Rendered SVGs are cached in memory and served with `Cache-Control: public, max-age=14400, stale-while-revalidate=86400`.
- Concurrent requests for the same data share one GitHub call; statistics endpoints that answer `202` are polled briefly.
- Multiple tokens are rotated; REST and GraphQL budgets are tracked from `x-ratelimit-*` headers and exhausted tokens are skipped until reset.
- When GitHub fails or all tokens are exhausted, the last good data is served (stale-on-error).
- Star history uses GitHub's aggregate `/stargazers/history` endpoint (weekly counts, complete and exact). GitHub stopped listing individual stargazers to non-collaborators in 2026, so the original page-sampling approach no longer works.
- Fork history samples at most 16 pages of `/forks` per repository – the same strategy the original Star History used for stars.

## 🏠 Self-hosting

### Docker (API + website in one container)

```bash
git clone https://github.com/N6KV/reposuite && cd reposuite
docker build -t reposuite -f backend/Dockerfile .
docker run -p 8080:8080 -e GITHUB_TOKEN=ghp_yourtoken reposuite
# or: GITHUB_TOKEN=ghp_yourtoken docker compose up -d
```

Open <http://localhost:8080> for the website and use `http://localhost:8080/api/...` for widgets. Put it behind any reverse proxy or
CDN – responses carry long-lived `Cache-Control` headers.

### Local development

Requires Node 20+ and [pnpm](https://pnpm.io).

```bash
pnpm install                                  # shared dependencies
pnpm --dir backend install
pnpm --dir frontend install

GITHUB_TOKEN=ghp_yourtoken pnpm --dir backend dev   # API on :8080 (watch mode)
pnpm --dir frontend dev                             # website on :3000, talks to :8080

pnpm --dir backend test        # renders every widget × theme × width and validates the SVG
pnpm --dir backend typecheck   # TypeScript checks for the API and shared code
pnpm --dir backend examples    # regenerate the README images in assets/ (demo data)
pnpm --dir frontend build      # static export to frontend/out (served by the API)
```

### Configuration

| Variable | Description |
|---|---|
| `GITHUB_TOKEN` | A GitHub token. Public read access is enough (classic without scopes, or fine-grained with public repositories). |
| `GITHUB_TOKENS` | Several tokens separated by commas – rotated automatically for higher throughput. |
| `ENVPATH` | Path to a token file with one token per line (default `./token.env`, see `backend/token.env.example`). |
| `PORT` | HTTP port (default `8080`). |
| `STATIC_DIR` | Directory of the exported website (default `../frontend/out`). |
| `NEXT_PUBLIC_API_BASE` | Build time: API origin for the website when it is hosted separately (e.g. on a static host). |
| `NEXT_PUBLIC_SITE_URL` | Build time: public site URL for the sitemap. |

Without a token RepoSuite still starts, but GitHub allows only 60 unauthenticated requests per hour, and star history plus the
GraphQL-based widgets (overview, issues, languages, releases, health, monthly commits) need authentication.

## 🏗️ Architecture

```text
reposuite/
├── shared/                     code shared by API and website
│   ├── widgets/
│   │   ├── core/               design system: tokens, canvas, sketch filters, icons, charts
│   │   │   ├── theme.ts        light/dark palettes → CSS variables (theme=auto)
│   │   │   ├── canvas.ts       root <svg>, xkcd font, xkcdify filters, frame, header, attribution
│   │   │   ├── components.ts   line & bar charts, donut, ring, stats, legends, progress bars
│   │   │   └── icons.ts        hand-drawn icon set + RepoSuite mark
│   │   ├── renderers/          one pure renderer per widget (data → SVG string)
│   │   ├── registry.ts         widget metadata, URL parameters, renderer wiring
│   │   ├── params.ts           parameter schema, parsing, validation, cache keys
│   │   ├── health-score.ts     repository health model
│   │   ├── samples.ts          deterministic demo data
│   │   └── types.ts            data contracts between loaders and renderers
│   ├── common/api.tsx          Star History GitHub client (weekly star history)
│   └── packages/               original D3 Star History chart (explorer + legacy /svg)
├── backend/                    Hono API server
│   ├── main.ts                 server, legacy /svg + OG card, mounts /api and the website
│   ├── widgets.ts              /api/{widget}/{owner}/{repo}.svg|json, SVG cache, error cards
│   ├── github/client.ts        REST/GraphQL client: token rotation, rate limits, cache, 202 polling
│   ├── github/loaders.ts       per-widget GitHub data loaders
│   ├── token.ts                token discovery & validation
│   └── scripts/                smoke test, README example generator
├── frontend/                   Next.js static website
│   ├── pages/                  landing, /widgets, /widgets/[id], /docs, /explore
│   └── components/site/        layout, previews, configurator controls, snippet panel
└── assets/                     README banner and example widgets
```

```text
README <img> ──▶ /api/stars/owner/repo.svg
                     │
          parse + validate params (registry)
                     │
        SVG cache ──hit──▶ 200 image/svg+xml
                     │ miss
        loader ──▶ GitHub client ──▶ response cache ──▶ GitHub REST / GraphQL
                     │                (stale-on-error, token rotation)
        renderer (shared, pure) ──▶ Canvas + components ──▶ SVG string
```

**Design decisions**

- **Pure string renderers.** Widgets are rendered to SVG strings with d3-scale/d3-shape maths but no DOM, so the exact same code runs in
  Node (API) and the browser (instant demo previews in the gallery) – no JSDOM, no headless browser.
- **One canvas, one style.** Every widget renders into the shared `Canvas`, which owns the frame, header, typography, filters, theme
  variables and attribution. Widgets only lay out their body, which keeps the suite visually consistent.
- **Themes as CSS variables.** Colours are tokens (`--rs-ink`, `--rs-s0…9`, `--rs-h0…4`) scoped to each SVG's unique class, so
  `theme=auto` is a media query rather than two images, and several widgets can be inlined on one page.
- **Self-contained SVGs.** Fonts and avatars are embedded as data URIs because GitHub's image proxy (and `<img>` in general) blocks
  external resources inside SVGs.
- **Registry-driven.** Endpoints, parameter validation, cache keys, the configurator controls and the docs are all generated from
  `shared/widgets/registry.ts`. Adding a widget means adding a renderer, a loader and a registry entry.

### Adding a widget

1. Define its data contract in `shared/widgets/types.ts` and demo data in `samples.ts`.
2. Write a renderer in `shared/widgets/renderers/` using `Canvas` and `core/components`.
3. Register it in `shared/widgets/registry.ts` (name, icon, params, renderer, sample).
4. Add a loader to `LOADERS` in `backend/github/loaders.ts`.
5. Run `pnpm --dir backend test` – the gallery, configurator and docs pick it up automatically.

## 🧱 Tech stack

| Layer | Technology |
|---|---|
| Rendering | TypeScript, d3-scale, d3-shape, hand-written SVG, xkcd font |
| API | Hono, @hono/node-server, lru-cache, GitHub REST + GraphQL |
| Website | Next.js 14 (static export), React 18, Tailwind CSS, Font Awesome |
| Explorer | The original Star History D3 chart (d3-selection, d3-axis) |
| Tooling | pnpm, tsx, TypeScript, JSDOM (SVG validation), Docker |

## 🤝 Contributing

Contributions are welcome – new widgets, options, themes and fixes alike.

1. Fork and create a branch: `git checkout -b feat/my-widget`.
2. Keep the visual language: use `Canvas`, the `V` colour tokens, `TYPE` sizes and the sketch filters instead of raw colours or
   straight borders (see `CLAUDE.md` for the style guide).
3. Run `pnpm --dir backend test` and `pnpm --dir backend typecheck`, and build the website with `pnpm --dir frontend build`.
4. If you change visuals, regenerate the README examples with `pnpm --dir backend examples`.
5. Open a pull request describing the change, ideally with a screenshot.

## 📄 License & attribution

RepoSuite is released under the [MIT License](LICENSE).

It is built on [**Star History**](https://github.com/star-history/star-history) (MIT) by [Bytebase](https://bytebase.com) and
[@tim_qian](https://x.com/tim_qian) – the chart style and the interactive explorer come from that project.
The xkcd font is from [ipython/xkcd-font](https://github.com/ipython/xkcd-font) (CC BY-NC 3.0). RepoSuite is not affiliated with
GitHub or xkcd.

<div align="center">
<br/>
<img src="assets/widgets/health.svg" alt="" width="420" /><br/>
<sub>Made with wobbly lines.</sub>
</div>
