/** Normalised data contracts between the GitHub loaders (API) and the renderers. */

export interface CountPoint {
    date: string // ISO date
    count: number
}

export interface HistoryData {
    points: CountPoint[]
    total: number
}

export interface OverviewData {
    fullName: string
    description: string | null
    stars: number
    forks: number
    watchers: number
    openIssues: number
    closedIssues: number
    openPullRequests: number
    mergedPullRequests: number
    language: { name: string; color: string | null } | null
    license: string | null
    createdAt: string
    pushedAt: string
    releases: number
    isArchived: boolean
    topics: string[]
}

export interface Contributor {
    login: string
    avatar: string // data URI ('' when unavailable)
    contributions: number
}

export interface ContributorsData {
    totalContributors: number
    totalContributions: number
    contributors: Contributor[]
}

export interface ContributorGrowthData {
    /** First-contribution week (ISO date) for every contributor we know about. */
    firstContributions: string[]
    /** True when GitHub's statistics only cover the top contributors, not all of them. */
    capped: boolean
    totalContributors: number
}

export interface ActivityWeek {
    week: string // ISO date of the week's Sunday
    days: number[] // Sun..Sat
}

export interface ActivityData {
    weeks: ActivityWeek[]
}

export interface IssuesData {
    open: number
    closed: number
    weekly: { week: string; opened: number; closed: number }[]
    medianCloseHours: number | null
    medianFirstResponseHours: number | null
    sampleSize: number
}

export interface LanguagesData {
    languages: { name: string; color: string | null; bytes: number }[]
}

export interface ReleaseItem {
    tag: string
    name: string | null
    publishedAt: string
    prerelease: boolean
    latest: boolean
}

export interface ReleasesData {
    total: number
    source: "releases" | "tags"
    releases: ReleaseItem[] // newest first
}

export interface CommitsData {
    period: "week" | "month"
    buckets: CountPoint[] // oldest first
    allTime: number | null
}

export interface HealthInput {
    createdAt: string
    pushedAt: string
    isArchived: boolean
    commits90d: number
    commitsYear: number
    releaseDates: string[]
    openIssues: number
    closedIssues: number
    hasIssues: boolean
    firstResponseHours: number[]
    /** Commits per author over the sampled recent history. */
    authorCommits: Record<string, number>
    stars: number
    forks: number
    /** New stars in the last 30 days (from the weekly star-history endpoint). */
    stars30: number
}
