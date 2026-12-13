/**
 * Deterministic demo data. Used by the website gallery (instant previews with
 * no API round-trip) and by `pnpm examples --demo` in the backend.
 */
import { seededRandom, DAY_MS } from "./sample-utils"
import {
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
} from "./types"

export const SAMPLE_REPO = "acme/rocket"

const iso = (t: number) => new Date(t).toISOString()
const startOfWeek = (t: number) => {
    const d = new Date(t)
    d.setUTCHours(0, 0, 0, 0)
    d.setUTCDate(d.getUTCDate() - d.getUTCDay())
    return d.getTime()
}

const logistic = (now: number, start: number, total: number, points: number, rand: () => number) => {
    const out: { date: string; count: number }[] = []
    for (let i = 0; i <= points; i++) {
        const t = start + ((now - start) * i) / points
        const k = i / points
        const v = total / (1 + Math.exp(-9 * (k - 0.55)))
        out.push({ date: iso(t), count: Math.round(v * (0.98 + rand() * 0.02)) })
    }
    // monotonic + exact final value
    for (let i = 1; i < out.length; i++) out[i].count = Math.max(out[i].count, out[i - 1].count)
    out[out.length - 1].count = total
    out[0].count = Math.min(out[0].count, 1)
    return out
}

export const buildSamples = (now = Date.now()) => {
    const rand = seededRandom(42)
    const created = now - 4.3 * 365 * DAY_MS

    const stars: HistoryData = { total: 18432, points: logistic(now, created, 18432, 40, rand) }
    const forks: HistoryData = { total: 1964, points: logistic(now, created + 20 * DAY_MS, 1964, 32, rand) }

    const overview: OverviewData = {
        fullName: SAMPLE_REPO,
        description: "A blazing fast, hand-crafted toolkit for launching side projects into orbit. Batteries, fuel and snacks included.",
        stars: 18432,
        forks: 1964,
        watchers: 211,
        openIssues: 143,
        closedIssues: 2871,
        openPullRequests: 37,
        mergedPullRequests: 3120,
        language: { name: "TypeScript", color: "#3178c6" },
        license: "MIT",
        createdAt: iso(created),
        pushedAt: iso(now - 5 * 3600 * 1000),
        releases: 86,
        isArchived: false,
        topics: ["cli", "rockets", "devtools"],
    }

    const names = ["ada-lovelace", "grace-h", "linus-t", "margaret-ham", "dennis-r", "ken-thompson", "barbara-l", "alan-turing", "radia-p", "guido-vr", "yukihiro", "anders-h"]
    let remaining = 6420
    const contributors: ContributorsData = {
        totalContributors: 248,
        totalContributions: 9876,
        contributors: names.map((login, i) => {
            const c = Math.round(remaining * (i === 0 ? 0.32 : 0.22))
            remaining -= c
            return { login, avatar: "", contributions: c }
        }),
    }

    const firstContributions: string[] = []
    for (let i = 0; i < 248; i++) {
        const k = Math.pow(rand(), 0.7)
        firstContributions.push(iso(created + k * (now - created)))
    }
    const growth: ContributorGrowthData = { firstContributions, capped: false, totalContributors: 248 }

    const thisWeek = startOfWeek(now)
    const activity: ActivityData = {
        weeks: Array.from({ length: 53 }, (_, w) => {
            const week = thisWeek - (52 - w) * 7 * DAY_MS
            const season = 0.6 + 0.4 * Math.sin((w / 52) * Math.PI * 2)
            return {
                week: iso(week),
                days: Array.from({ length: 7 }, (_, d) => {
                    const weekend = d === 0 || d === 6
                    const base = weekend ? 1.2 : 6
                    return rand() < (weekend ? 0.55 : 0.12) ? 0 : Math.round(base * season * (0.3 + rand() * 1.4))
                }),
            }
        }),
    }

    const issues: IssuesData = {
        open: 143,
        closed: 2871,
        medianCloseHours: 61,
        medianFirstResponseHours: 5.5,
        sampleSize: 100,
        weekly: Array.from({ length: 26 }, (_, w) => {
            const week = thisWeek - (25 - w) * 7 * DAY_MS
            const opened = Math.round(18 + rand() * 22)
            return { week: iso(week), opened, closed: Math.round(opened * (0.75 + rand() * 0.45)) }
        }),
    }

    const languages: LanguagesData = {
        languages: [
            { name: "TypeScript", color: "#3178c6", bytes: 1_840_221 },
            { name: "Rust", color: "#dea584", bytes: 612_404 },
            { name: "CSS", color: "#563d7c", bytes: 141_090 },
            { name: "JavaScript", color: "#f1e05a", bytes: 98_302 },
            { name: "Shell", color: "#89e051", bytes: 41_877 },
            { name: "HTML", color: "#e34c26", bytes: 22_310 },
            { name: "Dockerfile", color: "#384d54", bytes: 3_120 },
        ],
    }

    const releaseList = []
    let t = now - 9 * DAY_MS
    let [major, minor, patch] = [3, 4, 2]
    for (let i = 0; i < 40; i++) {
        const pre = i % 7 === 3
        releaseList.push({
            tag: pre ? `v${major}.${minor + 1}.0-rc.1` : `v${major}.${minor}.${patch}`,
            name: i === 0 ? "Liftoff" : i % 5 === 0 ? "Bug squash" : null,
            publishedAt: iso(t),
            prerelease: pre,
            latest: i === 0,
        })
        t -= (12 + rand() * 30) * DAY_MS
        if (patch > 0) patch--
        else if (minor > 0) {
            minor--
            patch = 3
        } else {
            major--
            minor = 9
            patch = 2
        }
    }
    const releases: ReleasesData = { total: 86, source: "releases", releases: releaseList }

    const commits: CommitsData = {
        period: "week",
        allTime: 12873,
        buckets: activity.weeks.slice(-52).map((wk) => ({ date: wk.week, count: wk.days.reduce((a, v) => a + v, 0) })),
    }

    const authorCommits: Record<string, number> = {}
    names.forEach((n, i) => (authorCommits[n] = Math.round(40 / (i + 1)) + 1))
    const health: HealthInput = {
        createdAt: overview.createdAt,
        pushedAt: overview.pushedAt,
        isArchived: false,
        commits90d: 214,
        commitsYear: 980,
        releaseDates: releaseList.map((r) => r.publishedAt),
        openIssues: 143,
        closedIssues: 2871,
        hasIssues: true,
        firstResponseHours: [2, 5, 7, 3, 30, 12, 5.5, 1, 48, 6],
        authorCommits,
        stars: 18432,
        forks: 1964,
        stars30: 143,
    }

    return { stars, forks, overview, contributors, growth, activity, issues, languages, releases, commits, health }
}

export type Samples = ReturnType<typeof buildSamples>
