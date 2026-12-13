/**
 * GitHub API client for RepoSuite.
 *
 * - Token rotation across every configured token (REST and GraphQL buckets are
 *   tracked separately from the `x-ratelimit-*` response headers).
 * - Automatic failover to the next token on 403/429 rate-limit responses.
 * - Response cache with stale-on-error: when GitHub fails or every token is
 *   exhausted we keep serving the last good response.
 * - In-flight de-duplication so a burst of README views triggers one request.
 * - Retry for the statistics endpoints that answer 202 while GitHub computes.
 */
import LRUCache from "lru-cache"
import logger from "../logger.js"
import { getTokens } from "./tokens.js"

const API = "https://api.github.com"
const TIMEOUT_MS = 15_000

export class GitHubError extends Error {
    constructor(
        message: string,
        public status: number,
        public kind: "not_found" | "rate_limited" | "no_token" | "pending" | "upstream" = "upstream"
    ) {
        super(message)
    }
}

type Bucket = "core" | "graphql"

interface TokenState {
    remaining: Record<Bucket, number>
    resetAt: Record<Bucket, number>
}

const tokenState = new Map<string, TokenState>()

const stateFor = (token: string): TokenState => {
    let s = tokenState.get(token)
    if (!s) {
        s = { remaining: { core: 5000, graphql: 5000 }, resetAt: { core: 0, graphql: 0 } }
        tokenState.set(token, s)
    }
    return s
}

let cursor = 0

/** Pick the token with budget left (round robin). `null` = unauthenticated. */
const pickToken = (bucket: Bucket, exclude: Set<string>): string | null | undefined => {
    const tokens = getTokens()
    if (!tokens.length) return null
    const now = Date.now()
    for (let i = 0; i < tokens.length; i++) {
        cursor = (cursor + 1) % tokens.length
        const t = tokens[cursor]
        if (exclude.has(t)) continue
        const s = stateFor(t)
        if (s.remaining[bucket] > 2 || now > s.resetAt[bucket]) return t
    }
    return undefined // all exhausted
}

const updateBudget = (token: string | null, bucket: Bucket, res: Response) => {
    if (!token) return
    const remaining = Number(res.headers.get("x-ratelimit-remaining"))
    const reset = Number(res.headers.get("x-ratelimit-reset"))
    const s = stateFor(token)
    if (Number.isFinite(remaining) && res.headers.has("x-ratelimit-remaining")) s.remaining[bucket] = remaining
    if (Number.isFinite(reset) && reset > 0) s.resetAt[bucket] = reset * 1000
}

const exhaust = (token: string | null, bucket: Bucket, res: Response) => {
    if (!token) return
    const s = stateFor(token)
    s.remaining[bucket] = 0
    const retryAfter = Number(res.headers.get("retry-after"))
    const reset = Number(res.headers.get("x-ratelimit-reset"))
    s.resetAt[bucket] = Number.isFinite(retryAfter) && retryAfter > 0 ? Date.now() + retryAfter * 1000 : reset > 0 ? reset * 1000 : Date.now() + 15 * 60_000
    logger.warn(`token ${token.slice(0, 8)}… exhausted for ${bucket}, resets ${new Date(s.resetAt[bucket]).toISOString()}`)
}

export const rateLimitSnapshot = () =>
    getTokens().map((t) => {
        const s = stateFor(t)
        return { token: `${t.slice(0, 6)}…`, core: s.remaining.core, graphql: s.remaining.graphql }
    })

// ---------------------------------------------------------------------------
// Cache
// ---------------------------------------------------------------------------

interface Entry {
    value: unknown
    fetchedAt: number
}

const responseCache = new LRUCache<string, Entry>({
    max: 20_000,
    maxSize: 512 * 1024 * 1024,
    sizeCalculation: (e: Entry) => Math.max(1, JSON.stringify(e.value)?.length ?? 1),
    ttl: 7 * 24 * 3600 * 1000, // keep stale copies for a week; freshness is checked separately
})

const inflight = new Map<string, Promise<unknown>>()

export const cacheStats = () => ({ entries: responseCache.size, bytes: responseCache.calculatedSize })

/**
 * Cached fetch wrapper: returns a fresh value when younger than `ttlMs`,
 * otherwise refetches, falling back to the stale value if GitHub fails.
 */
export const cached = async <T>(key: string, ttlMs: number, fetcher: () => Promise<T>): Promise<T> => {
    const hit = responseCache.get(key)
    if (hit && Date.now() - hit.fetchedAt < ttlMs) return hit.value as T
    const pending = inflight.get(key)
    if (pending) return pending as Promise<T>
    const p = (async () => {
        try {
            const value = await fetcher()
            responseCache.set(key, { value, fetchedAt: Date.now() })
            return value
        } catch (err) {
            if (hit && !(err instanceof GitHubError && err.kind === "not_found")) {
                logger.warn(`serving stale ${key}: ${(err as Error).message}`)
                return hit.value as T
            }
            throw err
        } finally {
            inflight.delete(key)
        }
    })()
    inflight.set(key, p)
    return p
}

// ---------------------------------------------------------------------------
// REST + GraphQL
// ---------------------------------------------------------------------------

export interface RestResponse<T> {
    data: T
    status: number
    headers: Headers
}

const request = async (bucket: Bucket, url: string, init: RequestInit): Promise<{ res: Response; token: string | null }> => {
    const tried = new Set<string>()
    for (let attempt = 0; attempt < 6; attempt++) {
        const token = pickToken(bucket, tried)
        if (token === undefined) throw new GitHubError("All GitHub tokens are rate-limited, try again later", 503, "rate_limited")
        if (token === null && bucket === "graphql") {
            throw new GitHubError("This widget needs a GitHub token on the server (GraphQL API)", 503, "no_token")
        }
        const headers: Record<string, string> = {
            Accept: "application/vnd.github+json",
            "User-Agent": "RepoSuite",
            "X-GitHub-Api-Version": "2022-11-28",
            ...(init.headers as Record<string, string>),
        }
        if (token) headers.Authorization = `Bearer ${token}`
        const res = await fetch(url, { ...init, headers, signal: AbortSignal.timeout(TIMEOUT_MS) })
        updateBudget(token, bucket, res)
        const limited =
            res.status === 429 || (res.status === 403 && (res.headers.get("x-ratelimit-remaining") === "0" || res.headers.has("retry-after")))
        if (limited) {
            if (!token) throw new GitHubError("GitHub API rate limit exceeded (no token configured)", 503, "rate_limited")
            exhaust(token, bucket, res)
            tried.add(token)
            continue
        }
        return { res, token }
    }
    throw new GitHubError("GitHub API rate limit exceeded", 503, "rate_limited")
}

export const rest = async <T = any>(path: string, opts: { accept?: string } = {}): Promise<RestResponse<T>> => {
    const url = path.startsWith("http") ? path : `${API}${path}`
    const { res } = await request("core", url, { headers: opts.accept ? { Accept: opts.accept } : {} })
    if (res.status === 404) throw new GitHubError("Repository not found", 404, "not_found")
    if (res.status === 202) return { data: null as T, status: 202, headers: res.headers }
    if (res.status === 204) return { data: [] as unknown as T, status: 204, headers: res.headers }
    if (!res.ok) {
        const body = await res.text().catch(() => "")
        throw new GitHubError(`GitHub API ${res.status}: ${body.slice(0, 160)}`, res.status >= 500 ? 502 : res.status)
    }
    return { data: (await res.json()) as T, status: res.status, headers: res.headers }
}

/** Statistics endpoints answer 202 while computing: poll a few times. */
export const restStats = async <T = any>(path: string, attempts = 5): Promise<T> => {
    for (let i = 0; i < attempts; i++) {
        const r = await rest<T>(path)
        if (r.status !== 202) return r.data
        await new Promise((resolve) => setTimeout(resolve, 1200 + i * 800))
    }
    throw new GitHubError("GitHub is still computing statistics for this repository — try again in a minute", 503, "pending")
}

export const graphql = async <T = any>(query: string, variables: Record<string, unknown>): Promise<T> => {
    const { res } = await request("graphql", `${API}/graphql`, {
        method: "POST",
        body: JSON.stringify({ query, variables }),
        headers: { "Content-Type": "application/json" },
    })
    if (!res.ok) {
        const body = await res.text().catch(() => "")
        throw new GitHubError(`GitHub GraphQL ${res.status}: ${body.slice(0, 160)}`, res.status === 401 ? 401 : 502)
    }
    const json = (await res.json()) as { data?: T; errors?: { type?: string; message: string }[] }
    if (json.errors?.length) {
        if (json.errors.some((e) => e.type === "NOT_FOUND")) throw new GitHubError("Repository not found", 404, "not_found")
        if (json.errors.some((e) => e.type === "RATE_LIMITED")) throw new GitHubError("GitHub API rate limit exceeded", 503, "rate_limited")
        if (!json.data) throw new GitHubError(json.errors[0].message, 502)
        logger.warn(`graphql partial errors: ${json.errors.map((e) => e.message).join("; ")}`)
    }
    return json.data as T
}

/** Last page number from a Link header (1 when there is no pagination). */
export const lastPage = (headers: Headers): number => {
    const link = headers.get("link") ?? ""
    const m = /[?&]page=(\d+)[^>]*>;\s*rel="last"/.exec(link)
    return m ? Number(m[1]) : 1
}
