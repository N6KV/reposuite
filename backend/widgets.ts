/**
 * RepoSuite widget endpoints.
 *
 *   GET /api/widgets                         → registry (names, params) as JSON
 *   GET /api/:widget/:owner/:repo.svg        → rendered widget
 *   GET /api/:widget/:owner/:repo.json       → the normalised data behind it
 *   GET /api/demo/:widget.svg                → widget rendered from demo data (no GitHub calls)
 */
import { Hono, Context } from "hono"
import LRUCache from "lru-cache"
import {
    WIDGETS,
    getWidget,
    allParams,
    parseWidgetParams,
    renderError,
    buildSamples,
    SAMPLE_REPO,
    COMMON_PARAMS,
} from "../shared/widgets/index.js"
import { toCommonOptions, parseParams } from "../shared/widgets/params.js"
import { LOADERS } from "./github/loaders.js"
import { GitHubError } from "./github/client.js"
import logger from "./logger.js"

const REPO_RE = /^[A-Za-z0-9_.-]{1,100}$/

const DEFAULT_CACHE_SECONDS = 4 * 3600
const MIN_CACHE_SECONDS = 1800
const MAX_CACHE_SECONDS = 86400

const svgCache = new LRUCache<string, string>({
    max: 5000,
    maxSize: 600 * 1024 * 1024,
    sizeCalculation: (v: string) => Buffer.byteLength(v),
    ttl: 30 * 60 * 1000,
})

let hits = 0
let misses = 0
export const widgetCacheStats = () => ({ entries: svgCache.size, bytes: svgCache.calculatedSize, hits, misses })

const svgResponse = (c: Context, svg: string, maxAge: number, extra: Record<string, string> = {}) =>
    c.body(svg, 200, {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": `public, max-age=${maxAge}, s-maxage=${maxAge}, stale-while-revalidate=86400`,
        ...extra,
    })

const errorSvg = (c: Context, raw: Record<string, string>, title: string, message: string, label?: string, status = "error") => {
    const options = toCommonOptions(parseParams(COMMON_PARAMS, raw), 600)
    // Errors are still served as 200 images so README embeds never show a broken-image icon.
    return svgResponse(c, renderError(title, message, options, label), 300, { "X-RepoSuite-Status": status })
}

const errorMessage = (err: unknown): { title: string; message: string; status: string } => {
    if (err instanceof GitHubError) {
        switch (err.kind) {
            case "not_found":
                return { title: "Repository not found", message: "Check the owner/repo spelling. Private repositories are not supported.", status: "not_found" }
            case "rate_limited":
                return { title: "Taking a breather", message: "GitHub's API rate limit was reached. This widget will be back shortly.", status: "rate_limited" }
            case "no_token":
                return { title: "Token required", message: "This widget needs an authenticated GitHub API. Set GITHUB_TOKEN on the RepoSuite server to enable it.", status: "no_token" }
            case "pending":
                return { title: "Crunching numbers", message: "GitHub is computing statistics for this repository. Refresh in a minute.", status: "pending" }
            default:
                return { title: "GitHub hiccup", message: err.message, status: "upstream" }
        }
    }
    return { title: "Something went wrong", message: (err as Error)?.message ?? "Unknown error", status: "error" }
}

export const createWidgetRoutes = () => {
    const app = new Hono()

    app.get("/widgets", (c) =>
        c.json({
            widgets: WIDGETS.map((w) => ({
                id: w.id,
                name: w.name,
                tagline: w.tagline,
                description: w.description,
                endpoint: `/api/${w.id}/{owner}/{repo}.svg`,
                params: allParams(w),
                dataSources: w.dataSources,
            })),
        })
    )

    // Demo renders, used by docs and for trying the API without hitting GitHub.
    app.get("/demo/:file", (c) => {
        const id = c.req.param("file").replace(/\.svg$/, "")
        const widget = getWidget(id)
        if (!widget) return c.text("Unknown widget", 404)
        const raw = c.req.query() as Record<string, string>
        const { parsed, options } = parseWidgetParams(widget, raw)
        return svgResponse(c, widget.render(SAMPLE_REPO, widget.sample(buildSamples()), options, parsed), 3600)
    })

    app.get("/:widget/:owner/:repo", async (c) => {
        const widget = getWidget(c.req.param("widget"))
        const raw = c.req.query() as Record<string, string>
        if (!widget) return c.text(`Unknown widget. Available: ${WIDGETS.map((w) => w.id).join(", ")}`, 404)

        const owner = c.req.param("owner")
        let name = c.req.param("repo")
        const format = name.endsWith(".json") ? "json" : "svg"
        name = name.replace(/\.(svg|json)$/, "")
        if (!REPO_RE.test(owner) || !REPO_RE.test(name)) {
            return format === "json" ? c.json({ error: "Invalid repository" }, 400) : errorSvg(c, raw, "Invalid repository", "Use /api/<widget>/<owner>/<repo>.svg", undefined, "invalid")
        }
        const repo = `${owner}/${name}`.toLowerCase()
        const { parsed, options, cacheKey } = parseWidgetParams(widget, raw)
        const maxAge = Math.min(MAX_CACHE_SECONDS, Math.max(MIN_CACHE_SECONDS, Number(raw.cache_seconds) || DEFAULT_CACHE_SECONDS))

        if (format === "svg") {
            const key = `${widget.id}|${repo}|${cacheKey}`
            const hit = svgCache.get(key)
            if (hit) {
                hits++
                return svgResponse(c, hit, maxAge, { "X-RepoSuite-Cache": "HIT" })
            }
            misses++
        }

        try {
            const data = await LOADERS[widget.id](repo, parsed)
            if (format === "json") return c.json({ widget: widget.id, repo, params: parsed, data })
            // Display the canonical name with the user's casing.
            const svg = widget.render(`${owner}/${name}`, data, options, parsed)
            svgCache.set(`${widget.id}|${repo}|${cacheKey}`, svg)
            return svgResponse(c, svg, maxAge, { "X-RepoSuite-Cache": "MISS" })
        } catch (err) {
            const e = errorMessage(err)
            if (e.status === "error" || e.status === "upstream") logger.error(`${widget.id} ${repo}: ${(err as Error)?.stack ?? err}`)
            if (format === "json") return c.json({ error: e.message, status: e.status }, err instanceof GitHubError ? (err.status as any) : 500)
            return errorSvg(c, raw, e.title, e.message, `${owner}/${name}`, e.status)
        }
    })

    return app
}
