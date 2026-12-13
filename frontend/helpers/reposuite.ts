import { WIDGETS, WidgetDefinition, allParams, renderWidget, buildSamples, getWidget, ParamSpec, Samples } from "@shared/widgets/index"
import { API_URL } from "./consts"

export { WIDGETS, allParams, getWidget }
export type { WidgetDefinition, ParamSpec }

export type ParamValues = Record<string, string>

/** Base URL used for API calls and embed snippets. */
export const apiBase = () => {
    if (API_URL) return API_URL.replace(/\/$/, "")
    if (typeof window !== "undefined") return window.location.origin
    return ""
}

/** Accepts "owner/repo", "github.com/owner/repo", full URLs, trailing ".git" etc. */
export const normalizeRepo = (input: string): string | null => {
    let s = input.trim()
    if (!s) return null
    s = s.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/^github\.com\//, "")
    s = s.replace(/\.git$/, "").replace(/[?#].*$/, "")
    const parts = s.split("/").filter(Boolean)
    if (parts.length < 2) return null
    const [owner, repo] = parts
    if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) return null
    return `${owner}/${repo}`
}

/** Only keep params that differ from their defaults, in a stable order. */
export const cleanParams = (w: WidgetDefinition, values: ParamValues): ParamValues => {
    const out: ParamValues = {}
    for (const spec of allParams(w)) {
        const v = values[spec.key]
        if (v === undefined || v === "") continue
        if (String(spec.default) === v) continue
        if (spec.type === "boolean" && v === "false" && !spec.default) continue
        out[spec.key] = v
    }
    return out
}

const qs = (params: ParamValues) => {
    const s = new URLSearchParams(params).toString()
    return s ? `?${s}` : ""
}

export const widgetUrl = (w: WidgetDefinition, repo: string, values: ParamValues = {}) =>
    `${apiBase()}/api/${w.id}/${repo}.svg${qs(cleanParams(w, values))}`

export const configuratorUrl = (w: WidgetDefinition, repo: string) => {
    const base = typeof window !== "undefined" ? window.location.origin : ""
    return `${base}/widgets/${w.id}?repo=${encodeURIComponent(repo)}`
}

export interface Snippets {
    markdown: string
    html: string
    themed: string
    url: string
}

export const buildSnippets = (w: WidgetDefinition, repo: string, values: ParamValues): Snippets => {
    const url = widgetUrl(w, repo, values)
    const link = configuratorUrl(w, repo)
    const alt = `${w.name} for ${repo}`
    const light = widgetUrl(w, repo, { ...values, theme: "light" })
    const dark = widgetUrl(w, repo, { ...values, theme: "dark" })
    return {
        url,
        markdown: `[![${alt}](${url})](${link})`,
        html: `<a href="${link}">\n  <img src="${url}" alt="${alt}" />\n</a>`,
        themed:
            `<a href="${link}">\n` +
            ` <picture>\n` +
            `   <source media="(prefers-color-scheme: dark)" srcset="${dark}" />\n` +
            `   <source media="(prefers-color-scheme: light)" srcset="${light}" />\n` +
            `   <img alt="${alt}" src="${light}" />\n` +
            ` </picture>\n` +
            `</a>`,
    }
}

let samples: Samples | null = null

/** Render a widget locally from demo data and return a data: URI for an <img>. */
export const demoDataUri = (w: WidgetDefinition, values: ParamValues = {}) => {
    samples = samples ?? buildSamples()
    const svg = renderWidget(w, "acme/rocket", w.sample(samples), values)
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export const copyText = async (text: string) => {
    try {
        await navigator.clipboard.writeText(text)
        return true
    } catch {
        const ta = document.createElement("textarea")
        ta.value = text
        document.body.appendChild(ta)
        ta.select()
        const ok = document.execCommand("copy")
        ta.remove()
        return ok
    }
}

export const POPULAR_REPOS = ["facebook/react", "vercel/next.js", "denoland/deno", "microsoft/vscode", "star-history/star-history"]
