/**
 * Loads widget data straight from GitHub in the visitor's browser, like the
 * original Star History website: requests count against the visitor's own
 * rate limit (60/h anonymous, 5,000/h with their token), not the server's.
 *
 * GraphQL needs a token, so without one those widgets fall back to the server.
 */
import { createGitHubHttp, GitHubError, isRateLimited, type Send } from "@shared/widgets/github/http"
import { createLoaders } from "@shared/widgets/github/loaders"
import { parseWidgetParams, renderWidget, type WidgetDefinition } from "@shared/widgets"
import storage from "./storage"
import type { ParamValues } from "./reposuite"

// ---------------------------------------------------------------------------
// Visitor token (shared with the Star History explorer: same localStorage key)
// ---------------------------------------------------------------------------

export const getVisitorToken = (): string => {
    if (typeof window === "undefined") return ""
    return (storage.get(["accessTokenCache"]).accessTokenCache ?? "").trim()
}

export const setVisitorToken = (token: string) => {
    storage.set({ accessTokenCache: token.trim() })
    notify({ limited: false, rejected: false })
}

// ---------------------------------------------------------------------------
// Browser quota state, for the "use your own token" notice
// ---------------------------------------------------------------------------

export interface BrowserQuota {
    /** The browser hit GitHub's rate limit; previews now come from the server. */
    limited: boolean
    /** GitHub rejected the visitor's token. */
    rejected: boolean
    /** Remaining REST requests, as last reported by GitHub. */
    remaining?: number
    limit?: number
}

let quota: BrowserQuota = { limited: false, rejected: false }
const listeners = new Set<(q: BrowserQuota) => void>()

const notify = (patch: Partial<BrowserQuota>) => {
    quota = { ...quota, ...patch }
    listeners.forEach((l) => l(quota))
}

export const getBrowserQuota = () => quota
export const onBrowserQuota = (listener: (q: BrowserQuota) => void) => {
    listeners.add(listener)
    return () => {
        listeners.delete(listener)
    }
}

// ---------------------------------------------------------------------------
// Transport
// ---------------------------------------------------------------------------

const send: Send = async (bucket, url, init) => {
    const token = getVisitorToken()
    if (bucket === "graphql" && !token) throw new GitHubError("GraphQL needs a GitHub token", 401, "no_token")
    if (quota.limited && !token) throw new GitHubError("Browser rate limit reached", 429, "rate_limited")

    const headers: Record<string, string> = { Accept: "application/vnd.github+json", ...(init.headers as Record<string, string>) }
    if (token) headers.Authorization = `Bearer ${token}`
    const res = await fetch(url, { ...init, headers })

    if (bucket === "core") {
        const remaining = Number(res.headers.get("x-ratelimit-remaining"))
        const limit = Number(res.headers.get("x-ratelimit-limit"))
        if (Number.isFinite(remaining) && res.headers.has("x-ratelimit-remaining")) notify({ remaining, limit })
    }
    if (res.status === 401 && token) {
        notify({ rejected: true })
        throw new GitHubError("GitHub rejected your token", 401, "no_token")
    }
    if (isRateLimited(res)) {
        notify({ limited: true })
        throw new GitHubError("Browser rate limit reached", 429, "rate_limited")
    }
    return res
}

const store = new Map<string, { value: unknown; fetchedAt: number }>()

/** Fetch an image and return it as a data: URI, so it survives inside an <img> SVG. */
const avatar = async (url: string): Promise<string> => {
    const res = await fetch(url)
    if (!res.ok) return ""
    const blob = await res.blob()
    return new Promise((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result ?? ""))
        reader.onerror = () => resolve("")
        reader.readAsDataURL(blob)
    })
}

const LOADERS = createLoaders(createGitHubHttp(send, store), { avatar })

/** GraphQL widgets can only load in the browser with the visitor's token. */
export const usesGraphQL = (w: WidgetDefinition) => w.dataSources.some((d) => d.startsWith("GraphQL"))

/** Whether this preview should try the visitor's browser before the server. */
export const canRenderInBrowser = (w: WidgetDefinition) => {
    const token = getVisitorToken()
    if (quota.rejected) return false
    if (usesGraphQL(w)) return Boolean(token)
    return Boolean(token) || !quota.limited
}

/**
 * Render a widget with data loaded in this browser. Resolves to a data: URI,
 * or rejects with a GitHubError so the caller can fall back to the server.
 */
export const renderInBrowser = async (w: WidgetDefinition, repo: string, values: ParamValues): Promise<string> => {
    const { parsed } = parseWidgetParams(w, values)
    const data = await LOADERS[w.id as keyof typeof LOADERS](repo, parsed)
    const svg = renderWidget(w, repo, data, values)
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}
