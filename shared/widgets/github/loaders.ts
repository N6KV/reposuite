/**
 * Data loaders: one per widget. Each turns GitHub API responses into the
 * normalised data contracts from `../types`.
 *
 * Shared by the server (its own tokens) and the website (the visitor's browser):
 * `createLoaders` receives the transport and an avatar fetcher from the caller.
 */
import type { StarHistoryWeek } from "../../common/api"
import type {
    ActivityData,
    CommitsData,
    ContributorGrowthData,
    ContributorsData,
    HealthInput,
    HistoryData,
    IssuesData,
    LanguagesData,
    OverviewData,
    ReleasesData,
    ReleaseItem,
} from "../types"
import type { WidgetId } from "../registry"
import { median } from "../core/format"
import { GitHubError, lastPage, type GitHubHttp } from "./http"

export type Loader = (repo: string, params: Record<string, unknown>) => Promise<unknown>

export interface LoaderDeps {
    /** Fetch an image and return it as a data: URI ("" on failure). */
    avatar(url: string): Promise<string>
}

/** Pages of /forks sampled per repository (the original Star History strategy). */
const MAX_REQUEST_AMOUNT = 16

const STAR_HISTORY_MAX_PAGES = 100 // GitHub's own limit: 30 weeks each → ~57 years

const HOUR = 3600_000
const TTL = {
    short: 1 * HOUR,
    medium: 6 * HOUR,
    long: 24 * HOUR,
    avatar: 7 * 24 * HOUR,
}
const DAY = 24 * HOUR
const WEEK = 7 * DAY

const split = (repo: string) => {
    const [owner, name] = repo.split("/")
    return { owner, name }
}

const startOfWeekUTC = (t: number) => {
    const d = new Date(t)
    d.setUTCHours(0, 0, 0, 0)
    d.setUTCDate(d.getUTCDate() - d.getUTCDay())
    return d.getTime()
}

const isBot = (login: string, type?: string) => type === "Bot" || /\[bot\]$|-bot$|^dependabot|^renovate/i.test(login)

export const createLoaders = (http: GitHubHttp, deps: LoaderDeps): Record<WidgetId, Loader> => {
    const { cached, rest, restStats, graphql } = http

    // ---------------------------------------------------------------------------
    // Star History – reuses the original Star History sampling algorithm
    // ---------------------------------------------------------------------------

    /**
     * Weekly star counts for the repo's whole life, oldest first.
     * GitHub stopped listing individual stargazers in 2026; /stargazers/history is the
     * privacy-safe replacement (30 weeks per page, newest first, sums to stargazers_count).
     */
    const loadStarWeeks = (repo: string): Promise<StarHistoryWeek[]> =>
        cached(`starweeks:${repo}`, TTL.medium, async () => {
            const path = `/repos/${repo}/stargazers/history`
            const first = await rest<StarHistoryWeek[]>(`${path}?page=1`)
            const pages = Math.min(lastPage(first.headers), STAR_HISTORY_MAX_PAGES)
            const rest_ = await Promise.all(
                Array.from({ length: pages - 1 }, (_, i) => rest<StarHistoryWeek[]>(`${path}?page=${i + 2}`))
            )
            return [first, ...rest_].flatMap((r) => r.data ?? []).sort((a, b) => a.week - b.week)
        })

    const loadStars = async (repo: string): Promise<HistoryData> => {
        const weeks = await loadStarWeeks(repo)
        const firstStar = weeks.findIndex((w) => w.total > 0)
        if (firstStar === -1) return { points: [], total: 0 }
        const now = Date.now()
        let count = 0
        const points = [{ date: new Date(weeks[firstStar].week * 1000).toISOString(), count: 0 }]
        for (const w of weeks.slice(firstStar)) {
            count += w.total
            points.push({ date: new Date(Math.min((w.week + 7 * 86400) * 1000 - 1000, now)).toISOString(), count })
        }
        return { points, total: count }
    }

    /** New stars in the last 30 days, from the daily breakdown of the newest weeks. */
    const loadStarsLast30 = async (repo: string, now: number): Promise<number> => {
        const weeks = await loadStarWeeks(repo)
        let n = 0
        for (const w of weeks.slice(-6))
            w.days.forEach((c, i) => {
                const t = (w.week + i * 86400) * 1000
                if (t > now - 30 * DAY && t <= now) n += c
            })
        return n
    }

    // ---------------------------------------------------------------------------
    // Fork History – same page-sampling idea applied to /forks?sort=oldest
    // ---------------------------------------------------------------------------

    const loadForks = (repo: string): Promise<HistoryData> =>
        cached(`forks:${repo}`, TTL.medium, async () => {
            const meta = await rest<{ forks_count: number; created_at: string }>(`/repos/${repo}`)
            const total = meta.data.forks_count
            if (!total) return { points: [{ date: meta.data.created_at, count: 0 }, { date: new Date().toISOString(), count: 0 }], total: 0 }

            const first = await rest<{ created_at: string }[]>(`/repos/${repo}/forks?sort=oldest&per_page=100&page=1`)
            const pages = lastPage(first.headers)
            const sample: number[] = []
            if (pages <= MAX_REQUEST_AMOUNT) for (let p = 2; p <= pages; p++) sample.push(p)
            else for (let i = 1; i < MAX_REQUEST_AMOUNT; i++) sample.push(Math.max(2, Math.round(1 + (i * (pages - 1)) / (MAX_REQUEST_AMOUNT - 1))))

            const results = await Promise.all(
                Array.from(new Set(sample)).map(async (page) => ({ page, data: (await rest<{ created_at: string }[]>(`/repos/${repo}/forks?sort=oldest&per_page=100&page=${page}`)).data }))
            )
            const pts: { date: string; count: number }[] = []
            const pushPage = (page: number, items: { created_at: string }[]) => {
                if (!items?.length) return
                if (pages <= MAX_REQUEST_AMOUNT) {
                    // Small repos: we have every fork, emit several points per page.
                    const step = Math.max(1, Math.floor(items.length / 10))
                    for (let i = 0; i < items.length; i += step) pts.push({ date: items[i].created_at, count: (page - 1) * 100 + i + 1 })
                    const lastIdx = items.length - 1
                    pts.push({ date: items[lastIdx].created_at, count: (page - 1) * 100 + lastIdx + 1 })
                } else {
                    pts.push({ date: items[0].created_at, count: (page - 1) * 100 + 1 })
                }
            }
            pushPage(1, first.data)
            results.forEach((r) => pushPage(r.page, r.data))
            pts.sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
            // Keep it monotonic (the list excludes deleted/private forks, the total does not).
            for (let i = 1; i < pts.length; i++) pts[i].count = Math.max(pts[i].count, pts[i - 1].count)
            // The fork list can be longer than forks_count (e.g. ~56k listed vs 51.9k for react).
            // Scale the sampled curve so it ends at the official total shown in the caption.
            const sampled = pts[pts.length - 1]?.count ?? 0
            if (sampled > total && total > 0) for (const p of pts) p.count = Math.round((p.count * total) / sampled)
            pts.push({ date: new Date().toISOString(), count: total })
            return { points: pts, total }
        })

    // ---------------------------------------------------------------------------
    // Repository Overview
    // ---------------------------------------------------------------------------

    const OVERVIEW_QUERY = `query($owner:String!,$name:String!){repository(owner:$owner,name:$name){
      nameWithOwner description stargazerCount forkCount isArchived createdAt pushedAt
      watchers{totalCount}
      openIssues:issues(states:OPEN){totalCount} closedIssues:issues(states:CLOSED){totalCount}
      openPRs:pullRequests(states:OPEN){totalCount} mergedPRs:pullRequests(states:MERGED){totalCount}
      primaryLanguage{name color} licenseInfo{spdxId name} releases{totalCount}
      repositoryTopics(first:6){nodes{topic{name}}}
    }}`

    const loadOverview = (repo: string): Promise<OverviewData> =>
        cached(`overview:${repo}`, TTL.short, async () => {
            const { repository: r } = await graphql<any>(OVERVIEW_QUERY, split(repo))
            if (!r) throw new GitHubError("Repository not found", 404, "not_found")
            return {
                fullName: r.nameWithOwner,
                description: r.description,
                stars: r.stargazerCount,
                forks: r.forkCount,
                watchers: r.watchers.totalCount,
                openIssues: r.openIssues.totalCount,
                closedIssues: r.closedIssues.totalCount,
                openPullRequests: r.openPRs.totalCount,
                mergedPullRequests: r.mergedPRs.totalCount,
                language: r.primaryLanguage,
                license: r.licenseInfo?.spdxId && r.licenseInfo.spdxId !== "NOASSERTION" ? r.licenseInfo.spdxId : r.licenseInfo?.name ?? null,
                createdAt: r.createdAt,
                pushedAt: r.pushedAt,
                releases: r.releases.totalCount,
                isArchived: r.isArchived,
                topics: r.repositoryTopics.nodes.map((n: any) => n.topic.name),
            }
        })

    // ---------------------------------------------------------------------------
    // Contributors
    // ---------------------------------------------------------------------------

    interface RawContributor {
        login: string
        avatar_url: string
        contributions: number
        type: string
    }

    // anon=1 counts commit authors without a linked GitHub account too; without it
    // GitHub stops at roughly the top 500 author emails, which undercounts big repos.
    const contributorCount = (repo: string) =>
        cached(`contributor-count:${repo}`, TTL.medium, async () => {
            const r = await rest<RawContributor[]>(`/repos/${repo}/contributors?per_page=1&anon=1`)
            return r.data?.length ? lastPage(r.headers) : 0
        })

    const avatar = (url: string) => cached(`avatar:${url}`, TTL.avatar, () => deps.avatar(`${url}${url.includes("?") ? "&" : "?"}s=64`).catch(() => ""))

    const loadContributors = async (repo: string, params: Record<string, unknown>): Promise<ContributorsData> => {
        const list = await cached(`contributors:${repo}`, TTL.medium, async () => {
            const pages = await Promise.all(
                [1, 2, 3].map((p) =>
                    rest<RawContributor[]>(`/repos/${repo}/contributors?per_page=100&page=${p}`)
                        .then((r) => r.data ?? [])
                        .catch((e) => {
                            if (p === 1) throw e
                            return [] as RawContributor[]
                        })
                )
            )
            return pages.flat().map((c) => ({ login: c.login, avatarUrl: c.avatar_url, contributions: c.contributions, type: c.type }))
        })
        const total = await contributorCount(repo)
        const filtered = params.include_bots ? list : list.filter((c) => !isBot(c.login, c.type))
        const limit = Number(params.limit ?? 8)
        const shown = await Promise.all(
            filtered.slice(0, limit).map(async (c) => ({ login: c.login, contributions: c.contributions, avatar: await avatar(c.avatarUrl) }))
        )
        return {
            totalContributors: Math.max(total, filtered.length),
            totalContributions: filtered.reduce((a, c) => a + c.contributions, 0),
            contributors: shown,
        }
    }

    // ---------------------------------------------------------------------------
    // Contributor Growth
    // ---------------------------------------------------------------------------

    const loadContributorGrowth = (repo: string): Promise<ContributorGrowthData> =>
        cached(`contributor-growth:${repo}`, TTL.long, async () => {
            const stats = (await restStats<{ author: { login: string } | null; weeks: { w: number; c: number }[] }[]>(`/repos/${repo}/stats/contributors`)) ?? []
            const firstContributions = stats
                .map((s) => s.weeks.find((w) => w.c > 0))
                .filter((w): w is { w: number; c: number } => !!w)
                .map((w) => new Date(w.w * 1000).toISOString())
            const total = await contributorCount(repo).catch(() => firstContributions.length)
            return {
                firstContributions,
                // /stats/contributors only covers the top contributors (currently 500).
                // Only a real cut-off: small repos also differ by authors without a GitHub account.
                capped: stats.length >= 100 && total > firstContributions.length,
                totalContributors: Math.max(total, firstContributions.length),
            }
        })

    // ---------------------------------------------------------------------------
    // Contributor Activity (heatmap) + weekly commits
    // ---------------------------------------------------------------------------

    const commitActivity = (repo: string) =>
        cached(`commit-activity:${repo}`, TTL.medium, async () => {
            const data = (await restStats<{ days: number[]; total: number; week: number }[]>(`/repos/${repo}/stats/commit_activity`)) ?? []
            return data.map((w) => ({ week: new Date(w.week * 1000).toISOString(), days: w.days, total: w.total }))
        })

    const loadActivity = async (repo: string): Promise<ActivityData> => {
        const weeks = await commitActivity(repo)
        if (!weeks.length) {
            // Empty repo or no commits in a year: show an empty calendar.
            const now = startOfWeekUTC(Date.now())
            return { weeks: Array.from({ length: 52 }, (_, i) => ({ week: new Date(now - (51 - i) * WEEK).toISOString(), days: [0, 0, 0, 0, 0, 0, 0] })) }
        }
        return { weeks: weeks.map(({ week, days }) => ({ week, days })) }
    }

    // ---------------------------------------------------------------------------
    // Commit Activity
    // ---------------------------------------------------------------------------

    const allTimeCommits = (repo: string) =>
        cached(`commits-total:${repo}`, TTL.medium, async () => {
            const q = `query($owner:String!,$name:String!){repository(owner:$owner,name:$name){defaultBranchRef{target{...on Commit{history{totalCount}}}}}}`
            const d = await graphql<any>(q, split(repo))
            return (d.repository?.defaultBranchRef?.target?.history?.totalCount as number) ?? null
        })

    const loadCommits = async (repo: string, params: Record<string, unknown>): Promise<CommitsData> => {
        const range = String(params.range ?? "52w")
        const count = parseInt(range, 10)
        const allTime = await allTimeCommits(repo).catch(() => null)
        if (range.endsWith("w")) {
            const weeks = await commitActivity(repo)
            return { period: "week", allTime, buckets: weeks.slice(-count).map((w) => ({ date: w.week, count: w.total })) }
        }
        const buckets = await cached(`commits-monthly:${repo}:${count}`, TTL.medium, async () => {
            const now = new Date()
            const months = Array.from({ length: count }, (_, i) => {
                const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (count - 1 - i), 1))
                const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1))
                return { start, end }
            })
            const fields = months.map((m, i) => `m${i}:history(since:"${m.start.toISOString()}",until:"${m.end.toISOString()}"){totalCount}`).join(" ")
            const q = `query($owner:String!,$name:String!){repository(owner:$owner,name:$name){defaultBranchRef{target{...on Commit{${fields}}}}}}`
            const d = await graphql<any>(q, split(repo))
            const target = d.repository?.defaultBranchRef?.target
            if (!d.repository) throw new GitHubError("Repository not found", 404, "not_found")
            return months.map((m, i) => ({ date: m.start.toISOString(), count: target?.[`m${i}`]?.totalCount ?? 0 }))
        })
        return { period: "month", allTime, buckets }
    }

    // ---------------------------------------------------------------------------
    // Issue Pulse
    // ---------------------------------------------------------------------------

    const ISSUE_WEEKS = 26

    /** Median hours until the first comment from someone other than the author (bots ignored). */
    const firstResponseHours = (issues: any[]): number[] =>
        issues
            .map((i) => {
                const author = i.author?.login
                const reply = (i.comments?.nodes ?? []).find((c: any) => c.author?.login && c.author.login !== author && !isBot(c.author.login))
                return reply ? (Date.parse(reply.createdAt) - Date.parse(i.createdAt)) / HOUR : null
            })
            .filter((v): v is number => v !== null && v >= 0)

    const loadIssues = (repo: string): Promise<IssuesData> =>
        cached(`issues:${repo}`, TTL.medium, async () => {
            const now = Date.now()
            const thisWeek = startOfWeekUTC(now)
            const weeks = Array.from({ length: ISSUE_WEEKS }, (_, i) => {
                const start = new Date(thisWeek - (ISSUE_WEEKS - 1 - i) * WEEK)
                const end = new Date(+start + WEEK - 1000)
                return { start, range: `${start.toISOString().slice(0, 10)}..${end.toISOString().slice(0, 10)}` }
            })
            // Weekly opened/closed counts come from search, which only matches a repo's
            // current name — GraphQL resolves renamed repos, search does not.
            const searches = (name: string) =>
                weeks
                    .map(
                        (w, i) =>
                            `o${i}:search(query:${JSON.stringify(`repo:${name} is:issue created:${w.range}`)},type:ISSUE,first:1){issueCount} ` +
                            `c${i}:search(query:${JSON.stringify(`repo:${name} is:issue closed:${w.range}`)},type:ISSUE,first:1){issueCount}`
                    )
                    .join(" ")
            const query = `query($owner:String!,$name:String!){
              repository(owner:$owner,name:$name){
                nameWithOwner hasIssuesEnabled
                open:issues(states:OPEN){totalCount} closed:issues(states:CLOSED){totalCount}
                recentClosed:issues(states:CLOSED,first:60,orderBy:{field:UPDATED_AT,direction:DESC}){nodes{createdAt closedAt}}
                recent:issues(first:40,orderBy:{field:CREATED_AT,direction:DESC}){nodes{createdAt author{login} comments(first:5){nodes{createdAt author{login}}}}}
              }
              ${searches(repo)}
            }`
            const d = await graphql<any>(query, split(repo))
            const r = d.repository
            if (!r) throw new GitHubError("Repository not found", 404, "not_found")
            const counts =
                r.nameWithOwner.toLowerCase() === repo.toLowerCase() ? d : await graphql<any>(`query{ ${searches(r.nameWithOwner)} }`, {})
            const closeHours = (r.recentClosed.nodes as any[])
                .filter((n) => n.closedAt)
                .map((n) => (Date.parse(n.closedAt) - Date.parse(n.createdAt)) / HOUR)
            const responses = firstResponseHours(r.recent.nodes)
            return {
                open: r.open.totalCount,
                closed: r.closed.totalCount,
                weekly: weeks.map((w, i) => ({ week: w.start.toISOString(), opened: counts[`o${i}`]?.issueCount ?? 0, closed: counts[`c${i}`]?.issueCount ?? 0 })),
                medianCloseHours: closeHours.length ? median(closeHours) : null,
                medianFirstResponseHours: responses.length ? median(responses) : null,
                sampleSize: closeHours.length,
            }
        })

    // ---------------------------------------------------------------------------
    // Languages
    // ---------------------------------------------------------------------------

    const loadLanguages = (repo: string): Promise<LanguagesData> =>
        cached(`languages:${repo}`, TTL.long, async () => {
            const q = `query($owner:String!,$name:String!){repository(owner:$owner,name:$name){languages(first:40,orderBy:{field:SIZE,direction:DESC}){edges{size node{name color}}}}}`
            const d = await graphql<any>(q, split(repo))
            if (!d.repository) throw new GitHubError("Repository not found", 404, "not_found")
            return { languages: d.repository.languages.edges.map((e: any) => ({ name: e.node.name, color: e.node.color, bytes: e.size })) }
        })

    // ---------------------------------------------------------------------------
    // Releases
    // ---------------------------------------------------------------------------

    const loadReleases = (repo: string): Promise<ReleasesData> =>
        cached(`releases:${repo}`, TTL.medium, async () => {
            const q = `query($owner:String!,$name:String!){repository(owner:$owner,name:$name){
              releases(first:100,orderBy:{field:CREATED_AT,direction:DESC}){totalCount nodes{tagName name publishedAt createdAt isPrerelease isLatest isDraft}}
            }}`
            const d = await graphql<any>(q, split(repo))
            if (!d.repository) throw new GitHubError("Repository not found", 404, "not_found")
            const rel = d.repository.releases
            if (rel.totalCount > 0) {
                const releases: ReleaseItem[] = (rel.nodes as any[])
                    .filter((n) => !n.isDraft)
                    .map((n) => ({ tag: n.tagName, name: n.name, publishedAt: n.publishedAt ?? n.createdAt, prerelease: n.isPrerelease, latest: n.isLatest }))
                    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
                return { total: rel.totalCount, source: "releases" as const, releases }
            }
            // Fallback: tags
            const tq = `query($owner:String!,$name:String!){repository(owner:$owner,name:$name){
              refs(refPrefix:"refs/tags/",first:100,orderBy:{field:TAG_COMMIT_DATE,direction:DESC}){totalCount nodes{name target{
                ...on Commit{committedDate} ...on Tag{tagger{date} target{...on Commit{committedDate}}}}}}
            }}`
            const t = await graphql<any>(tq, split(repo))
            const refs = t.repository.refs
            const releases: ReleaseItem[] = (refs.nodes as any[])
                .map((n) => ({
                    tag: n.name,
                    name: null,
                    publishedAt: n.target?.committedDate ?? n.target?.tagger?.date ?? n.target?.target?.committedDate,
                    prerelease: /-(rc|alpha|beta|pre|next|canary)/i.test(n.name),
                    latest: false,
                }))
                .filter((r) => r.publishedAt)
                .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
            const firstStable = releases.find((r) => !r.prerelease)
            if (firstStable) firstStable.latest = true
            return { total: refs.totalCount, source: "tags" as const, releases }
        })

    // ---------------------------------------------------------------------------
    // Repository Health
    // ---------------------------------------------------------------------------

    const loadHealth = (repo: string): Promise<HealthInput> =>
        cached(`health:${repo}`, TTL.medium, async () => {
            const now = Date.now()
            const q = `query($owner:String!,$name:String!,$since90:GitTimestamp!,$since365:GitTimestamp!){repository(owner:$owner,name:$name){
              createdAt pushedAt isArchived hasIssuesEnabled stargazerCount forkCount
              open:issues(states:OPEN){totalCount} closed:issues(states:CLOSED){totalCount}
              releases(first:40,orderBy:{field:CREATED_AT,direction:DESC}){nodes{publishedAt createdAt isDraft}}
              recent:issues(first:40,orderBy:{field:CREATED_AT,direction:DESC}){nodes{createdAt author{login} comments(first:5){nodes{createdAt author{login}}}}}
              defaultBranchRef{target{...on Commit{
                h90:history(since:$since90){totalCount}
                hy:history(since:$since365,first:100){totalCount nodes{author{email user{login}}}}
              }}}
            }}`
            const [d, stars30] = await Promise.all([graphql<any>(q, {
                ...split(repo),
                since90: new Date(now - 90 * DAY).toISOString(),
                since365: new Date(now - 365 * DAY).toISOString(),
            }), loadStarsLast30(repo, now)])
            const r = d.repository
            if (!r) throw new GitHubError("Repository not found", 404, "not_found")
            const target = r.defaultBranchRef?.target
            const authorCommits: Record<string, number> = {}
            for (const n of target?.hy?.nodes ?? []) {
                const login = n.author?.user?.login ?? n.author?.email ?? "unknown"
                if (isBot(login)) continue
                authorCommits[login] = (authorCommits[login] ?? 0) + 1
            }
            return {
                createdAt: r.createdAt,
                pushedAt: r.pushedAt,
                isArchived: r.isArchived,
                commits90d: target?.h90?.totalCount ?? 0,
                commitsYear: target?.hy?.totalCount ?? 0,
                releaseDates: (r.releases.nodes as any[]).filter((n) => !n.isDraft).map((n) => n.publishedAt ?? n.createdAt),
                openIssues: r.open.totalCount,
                closedIssues: r.closed.totalCount,
                hasIssues: r.hasIssuesEnabled,
                firstResponseHours: firstResponseHours(r.recent.nodes),
                authorCommits,
                stars: r.stargazerCount,
                forks: r.forkCount,
                stars30,
            }
        })

    const LOADERS: Record<WidgetId, Loader> = {
        stars: (repo) => loadStars(repo),
        repo: (repo) => loadOverview(repo),
        contributors: loadContributors,
        "contributor-growth": (repo) => loadContributorGrowth(repo),
        "contributor-activity": (repo) => loadActivity(repo),
        forks: (repo) => loadForks(repo),
        issues: (repo) => loadIssues(repo),
        languages: (repo) => loadLanguages(repo),
        releases: (repo) => loadReleases(repo),
        commits: loadCommits,
        health: (repo) => loadHealth(repo),
    }

    return LOADERS
}
