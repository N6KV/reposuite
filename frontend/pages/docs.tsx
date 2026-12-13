import Link from "next/link"
import type { NextPage } from "next"
import { SiteLayout } from "../components/site/Layout"
import { WIDGETS, ParamSpec } from "../helpers/reposuite"
import { COMMON_PARAMS } from "@shared/widgets/params"
import { CopyButton } from "../components/site/Widgets"

const ParamTable = ({ params }: { params: ParamSpec[] }) => (
    <div className="overflow-x-auto">
        <table className="rs-table">
            <thead>
                <tr>
                    <th>Parameter</th>
                    <th>Type</th>
                    <th>Default</th>
                    <th>Description</th>
                </tr>
            </thead>
            <tbody>
                {params.map((p) => (
                    <tr key={p.key}>
                        <td>
                            <code>{p.key}</code>
                        </td>
                        <td className="rs-muted whitespace-nowrap">
                            {p.type === "enum" ? p.options!.join(" | ") : p.type === "number" ? `number ${p.min}–${p.max}` : p.type}
                        </td>
                        <td className="whitespace-nowrap">{p.default === undefined ? <span className="rs-muted">auto</span> : <code>{String(p.default)}</code>}</td>
                        <td className="rs-muted">{p.description.replace(/`/g, "")}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    </div>
)

const Code = ({ children }: { children: string }) => (
    <div className="relative">
        <pre className="rs-code pr-28">{children}</pre>
        <div className="absolute top-2 right-2">
            <CopyButton text={children} />
        </div>
    </div>
)

const TOC = [
    ["quick-start", "Quick start"],
    ["urls", "URL structure"],
    ["common", "Common parameters"],
    ["widgets", "Widgets"],
    ["themes", "Themes & GitHub dark mode"],
    ["caching", "Caching & rate limits"],
    ["errors", "Errors"],
    ["json", "JSON & metadata API"],
    ["self-hosting", "Self-hosting"],
]

const Docs: NextPage = () => (
    <SiteLayout title="API documentation" description="RepoSuite widget API: endpoints, URL parameters, caching, self-hosting.">
        <div className="grid lg:grid-cols-[220px_1fr] gap-10 pt-12">
            <nav className="hidden lg:block">
                <div className="sticky top-6 flex flex-col gap-1 text-sm">
                    <span className="font-xkcd text-xl mb-2">On this page</span>
                    {TOC.map(([id, label]) => (
                        <a key={id} href={`#${id}`} className="rs-muted hover:text-accent">
                            {label}
                        </a>
                    ))}
                    <div className="mt-3 flex flex-col gap-1 pl-3 border-l border-line">
                        {WIDGETS.map((w) => (
                            <a key={w.id} href={`#${w.id}`} className="rs-muted hover:text-accent text-xs">
                                {w.name}
                            </a>
                        ))}
                    </div>
                </div>
            </nav>
            <article className="prose-rs min-w-0">
                <h1 className="font-xkcd text-5xl">API documentation</h1>
                <p className="rs-muted">
                    Every RepoSuite widget is a plain SVG served from a stable URL, so it works anywhere an image works: GitHub READMEs,
                    docs sites, wikis and blogs. Examples below use <code>https://your-host</code> – replace it with your deployment.
                </p>

                <h2 id="quick-start">Quick start</h2>
                <p>Drop this into your README and replace <code>owner/repo</code>:</p>
                <Code>{`[![Star History](https://your-host/api/stars/owner/repo.svg)](https://your-host/widgets/stars?repo=owner/repo)`}</Code>
                <p>
                    Or use the <Link className="underline hover:text-accent" href="/widgets">gallery</Link> to configure a widget visually and copy the generated snippet.
                </p>

                <h2 id="urls">URL structure</h2>
                <Code>{`GET /api/{widget}/{owner}/{repo}.svg?{parameters}`}</Code>
                <div className="overflow-x-auto mt-4">
                    <table className="rs-table">
                        <thead>
                            <tr>
                                <th>Widget</th>
                                <th>Endpoint</th>
                            </tr>
                        </thead>
                        <tbody>
                            {WIDGETS.map((w) => (
                                <tr key={w.id}>
                                    <td>
                                        <a href={`#${w.id}`} className="hover:text-accent">
                                            {w.name}
                                        </a>
                                    </td>
                                    <td>
                                        <code>/api/{w.id}/:owner/:repo.svg</code>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <p>Repository names are case-insensitive. Boolean parameters accept <code>true</code>, <code>1</code> or no value (<code>?logscale</code>).</p>

                <h2 id="common">Common parameters</h2>
                <p>Available on every widget:</p>
                <ParamTable params={COMMON_PARAMS} />
                <p>
                    <code>cache_seconds</code> (1800–86400, default 14400) sets the <code>Cache-Control</code> max-age of the response.
                </p>

                <h2 id="widgets">Widgets</h2>
                {WIDGETS.map((w) => (
                    <section key={w.id} id={w.id} className="scroll-mt-6">
                        <h3>{w.name}</h3>
                        <p className="rs-muted">{w.description}</p>
                        <Code>{`https://your-host/api/${w.id}/owner/repo.svg`}</Code>
                        {w.params.length > 0 ? (
                            <div className="mt-3">
                                <ParamTable params={w.params} />
                            </div>
                        ) : (
                            <p className="text-sm rs-muted">No widget-specific parameters – all common parameters apply.</p>
                        )}
                        <p className="text-sm">
                            <Link className="underline hover:text-accent" href={`/widgets/${w.id}`}>
                                Open the {w.name} configurator →
                            </Link>{" "}
                            <span className="rs-muted">· Data: {w.dataSources.join(", ")}</span>
                        </p>
                    </section>
                ))}

                <h2 id="themes">Themes &amp; GitHub dark mode</h2>
                <p>
                    <code>theme=light</code> and <code>theme=dark</code> are fixed palettes. <code>theme=auto</code> embeds both palettes in a single SVG and
                    switches with the <code>prefers-color-scheme</code> media query of the viewer&apos;s system. To follow the theme selected on GitHub itself,
                    use a <code>&lt;picture&gt;</code> element – the configurator generates it under &quot;Light + dark&quot;:
                </p>
                <Code>{`<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://your-host/api/health/owner/repo.svg?theme=dark" />
  <img alt="Repository health" src="https://your-host/api/health/owner/repo.svg" />
</picture>`}</Code>
                <p>
                    Brand it with <code>accent</code> (series &amp; highlight colour) and <code>bg</code>, or drop the frame with <code>hide_border</code> and{" "}
                    <code>transparent</code>.
                </p>

                <h2 id="caching">Caching &amp; rate limits</h2>
                <p>RepoSuite is designed to stay well inside GitHub&apos;s API limits:</p>
                <ul className="list-disc pl-6 space-y-1 rs-muted">
                    <li>GitHub responses are cached per repository (1 h for overview counts, 6 h for histories and activity, 24 h for languages and growth).</li>
                    <li>Rendered SVGs are cached in memory and served with <code>Cache-Control: public, max-age=14400, stale-while-revalidate=86400</code>.</li>
                    <li>Concurrent requests for the same data share one GitHub call.</li>
                    <li>Multiple tokens are rotated; REST and GraphQL budgets are tracked from GitHub&apos;s rate-limit headers and exhausted tokens are skipped until reset.</li>
                    <li>If GitHub fails or every token is exhausted, the last good data is served (stale-on-error).</li>
                    <li>Star history uses GitHub&apos;s aggregate weekly star-history endpoint, so it is complete and exact. Fork history samples at most 16 pages per repository.</li>
                </ul>

                <h2 id="errors">Errors</h2>
                <p>
                    So that embeds never show a broken image, errors are returned as on-brand SVG cards with HTTP 200, a short cache lifetime and an{" "}
                    <code>X-RepoSuite-Status</code> header: <code>not_found</code>, <code>rate_limited</code>, <code>no_token</code>, <code>pending</code> (GitHub is
                    still computing statistics) or <code>upstream</code>. The JSON endpoints use real HTTP status codes.
                </p>

                <h2 id="json">JSON &amp; metadata API</h2>
                <Code>{`GET /api/{widget}/{owner}/{repo}.json   # normalised data behind a widget
GET /api/widgets                        # every widget with its parameters
GET /api/demo/{widget}.svg              # rendered from demo data, no GitHub calls
GET /healthz                            # cache statistics and token budgets`}</Code>

                <h2 id="self-hosting">Self-hosting</h2>
                <p>One container serves both the API and this website.</p>
                <Code>{`git clone https://github.com/N6KV/star-history reposuite && cd reposuite
docker build -t reposuite -f backend/Dockerfile .
docker run -p 8080:8080 -e GITHUB_TOKEN=ghp_yourtoken reposuite`}</Code>
                <div className="overflow-x-auto mt-4">
                    <table className="rs-table">
                        <thead>
                            <tr>
                                <th>Variable</th>
                                <th>Description</th>
                            </tr>
                        </thead>
                        <tbody>
                            {[
                                ["GITHUB_TOKEN", "A GitHub token (classic or fine-grained, public read access is enough)."],
                                ["GITHUB_TOKENS", "Several tokens separated by commas, rotated automatically."],
                                ["ENVPATH", "Path to a token file with one token per line (default ./token.env)."],
                                ["PORT", "HTTP port (default 8080)."],
                                ["STATIC_DIR", "Directory of the exported website (default ../frontend/out)."],
                                ["NEXT_PUBLIC_API_BASE", "Build-time: API origin for the website when hosted separately."],
                            ].map(([k, v]) => (
                                <tr key={k}>
                                    <td>
                                        <code>{k}</code>
                                    </td>
                                    <td className="rs-muted">{v}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <p>
                    Without a token RepoSuite still starts, but GitHub only allows 60 unauthenticated requests per hour and the GraphQL-based widgets
                    (overview, issues, languages, releases, health, monthly commits) and star history require authentication.
                </p>
            </article>
        </div>
    </SiteLayout>
)

export default Docs
