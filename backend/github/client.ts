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
import { GitHubError, createGitHubHttp, isRateLimited, lastPage, type Bucket } from "../../shared/widgets/github/http.js"

export { GitHubError, lastPage }

const TIMEOUT_MS = 15_000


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

export const cacheStats = () => ({ entries: responseCache.size, bytes: responseCache.calculatedSize })

// ---------------------------------------------------------------------------
// REST + GraphQL
// ---------------------------------------------------------------------------

/** Sends a request with the next token that has budget left, failing over on rate limits. */
const send = async (bucket: Bucket, url: string, init: RequestInit): Promise<Response> => {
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
        if (isRateLimited(res)) {
            if (!token) throw new GitHubError("GitHub API rate limit exceeded (no token configured)", 503, "rate_limited")
            exhaust(token, bucket, res)
            tried.add(token)
            continue
        }
        return res
    }
    throw new GitHubError("GitHub API rate limit exceeded", 503, "rate_limited")
}

export const http = createGitHubHttp(send, responseCache, (msg) => logger.warn(msg))
export const { cached, rest, restStats, graphql } = http
