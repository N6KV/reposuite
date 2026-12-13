/**
 * Transport-agnostic GitHub helpers shared by the server and the browser.
 *
 * The caller injects how a request is actually sent (`send`): the server rotates
 * its own tokens, the website uses the visitor's browser and optional token.
 * Everything else — caching with stale-on-error, in-flight de-duplication,
 * 202 polling, GraphQL error mapping — is identical on both sides.
 */

export type ErrorKind = "not_found" | "rate_limited" | "no_token" | "pending" | "upstream"

export class GitHubError extends Error {
    constructor(
        message: string,
        public status: number,
        public kind: ErrorKind = "upstream"
    ) {
        super(message)
    }
}

export type Bucket = "core" | "graphql"

/** Sends one request; throws GitHubError("rate_limited" | "no_token") when it can't. */
export type Send = (bucket: Bucket, url: string, init: RequestInit) => Promise<Response>

export interface CacheStore {
    get(key: string): { value: unknown; fetchedAt: number } | undefined
    set(key: string, entry: { value: unknown; fetchedAt: number }): void
}

export interface RestResponse<T> {
    data: T
    status: number
    headers: Headers
}

export const API = "https://api.github.com"

/** Last page number from a Link header (1 when there is no pagination). */
export const lastPage = (headers: Headers): number => {
    const link = headers.get("link") ?? ""
    const m = /[?&]page=(\d+)[^>]*>;\s*rel="last"/.exec(link)
    return m ? Number(m[1]) : 1
}

/** True when GitHub answered with a primary or secondary rate limit. */
export const isRateLimited = (res: Response) =>
    res.status === 429 || (res.status === 403 && (res.headers.get("x-ratelimit-remaining") === "0" || res.headers.has("retry-after")))

export const createGitHubHttp = (send: Send, store: CacheStore, warn: (msg: string) => void = () => {}) => {
    const inflight = new Map<string, Promise<unknown>>()

    /**
     * Cached fetch wrapper: returns a fresh value when younger than `ttlMs`,
     * otherwise refetches, falling back to the stale value if GitHub fails.
     */
    const cached = async <T>(key: string, ttlMs: number, fetcher: () => Promise<T>): Promise<T> => {
        const hit = store.get(key)
        if (hit && Date.now() - hit.fetchedAt < ttlMs) return hit.value as T
        const pending = inflight.get(key)
        if (pending) return pending as Promise<T>
        const p = (async () => {
            try {
                const value = await fetcher()
                store.set(key, { value, fetchedAt: Date.now() })
                return value
            } catch (err) {
                if (hit && !(err instanceof GitHubError && err.kind === "not_found")) {
                    warn(`serving stale ${key}: ${(err as Error).message}`)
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

    const rest = async <T = any>(path: string, opts: { accept?: string } = {}): Promise<RestResponse<T>> => {
        const url = path.startsWith("http") ? path : `${API}${path}`
        const res = await send("core", url, { headers: opts.accept ? { Accept: opts.accept } : {} })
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
    const restStats = async <T = any>(path: string, attempts = 5): Promise<T> => {
        for (let i = 0; i < attempts; i++) {
            const r = await rest<T>(path)
            if (r.status !== 202) return r.data
            await new Promise((resolve) => setTimeout(resolve, 1200 + i * 800))
        }
        throw new GitHubError("GitHub is still computing statistics for this repository — try again in a minute", 503, "pending")
    }

    const graphql = async <T = any>(query: string, variables: Record<string, unknown>): Promise<T> => {
        const res = await send("graphql", `${API}/graphql`, {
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
            warn(`graphql partial errors: ${json.errors.map((e) => e.message).join("; ")}`)
        }
        return json.data as T
    }

    return { cached, rest, restStats, graphql }
}

export type GitHubHttp = ReturnType<typeof createGitHubHttp>
