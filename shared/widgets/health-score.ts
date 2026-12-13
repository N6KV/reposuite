/**
 * Repository health model. Pure functions so the scoring is identical in the
 * API, the website demo and tests. Each dimension is scored 0..1; the overall
 * score is their mean scaled to 0..100.
 */
import { HealthInput } from "./types"
import { ago, compact, duration, median, percent, DAY } from "./core/format"
import { IconName } from "./core/icons"

export interface HealthDimension {
    key: "maintenance" | "releases" | "issues" | "diversity" | "growth"
    label: string
    icon: IconName
    score: number
    detail: string
}

export interface HealthReport {
    score: number // 0..100
    grade: string
    dimensions: HealthDimension[]
}

const recency = (days: number, steps: number[]) => {
    const values = [1, 0.85, 0.6, 0.35, 0.15]
    for (let i = 0; i < steps.length; i++) if (days <= steps[i]) return values[i]
    return 0
}

const log = (v: number, full: number) => Math.min(1, Math.log10(v + 1) / Math.log10(full + 1))

export const gradeFor = (score: number) => (score >= 85 ? "A" : score >= 70 ? "B" : score >= 55 ? "C" : score >= 40 ? "D" : "E")

export const computeHealth = (h: HealthInput, now = Date.now()): HealthReport => {
    const daysSince = (iso: string) => Math.max(0, (now - Date.parse(iso)) / DAY)

    // 1. Maintenance activity
    const pushDays = daysSince(h.pushedAt)
    const maintenance = h.isArchived ? 0 : 0.55 * log(h.commits90d, 60) + 0.45 * recency(pushDays, [7, 30, 90, 180, 365])

    // 2. Release frequency
    const releaseTimes = h.releaseDates.map((d) => Date.parse(d)).sort((a, b) => b - a)
    const releasesYear = releaseTimes.filter((t) => t > now - 365 * DAY).length
    const releases = releaseTimes.length
        ? 0.6 * Math.min(1, releasesYear / 6) + 0.4 * recency((now - releaseTimes[0]) / DAY, [30, 90, 180, 365, 730])
        : 0

    // 3. Issue response
    const totalIssues = h.openIssues + h.closedIssues
    const firstResponse = median(h.firstResponseHours)
    const respScore = isNaN(firstResponse)
        ? 0.5
        : firstResponse <= 24
          ? 1
          : firstResponse <= 72
            ? 0.8
            : firstResponse <= 168
              ? 0.6
              : firstResponse <= 720
                ? 0.35
                : 0.15
    const closeRatio = totalIssues ? h.closedIssues / totalIssues : 0
    const issuesUsed = h.hasIssues && totalIssues > 0
    const issues = issuesUsed ? 0.65 * respScore + 0.35 * closeRatio : 0.5

    // 4. Contributor diversity (recent commit authors + bus factor)
    const counts = Object.values(h.authorCommits).sort((a, b) => b - a)
    const commitTotal = counts.reduce((a, v) => a + v, 0)
    let busFactor = 0
    for (let acc = 0; busFactor < counts.length && acc < commitTotal / 2; busFactor++) acc += counts[busFactor]
    const authors = counts.length
    const diversity = authors ? 0.5 * Math.min(1, Math.log2(authors + 1) / 4) + 0.5 * Math.min(1, Math.max(0, busFactor - 1) / 3) : 0

    // 5. Community growth (new stars in the last 30 days)
    const stars30 = h.stars30
    const growth = log(stars30, 300)

    const dims: HealthDimension[] = [
        {
            key: "maintenance",
            label: "Maintenance",
            icon: "refresh",
            score: maintenance,
            detail: h.isArchived ? "archived" : `${compact(h.commits90d)} commits / 90d · pushed ${ago(h.pushedAt, now)}`,
        },
        {
            key: "releases",
            label: "Releases",
            icon: "tag",
            score: releases,
            detail: releaseTimes.length ? `${releasesYear} in 12 months · last ${ago(releaseTimes[0], now)}` : "no releases yet",
        },
        {
            key: "issues",
            label: "Issue response",
            icon: "issue",
            score: issues,
            detail: issuesUsed
                ? `${isNaN(firstResponse) ? "no recent replies" : `first reply ~${duration(firstResponse)}`} · ${percent(closeRatio, 0)} closed`
                : "issues not in use",
        },
        {
            key: "diversity",
            label: "Contributors",
            icon: "people",
            score: diversity,
            detail: authors ? `${authors} recent authors · bus factor ${busFactor}` : "no recent commits",
        },
        {
            key: "growth",
            label: "Community",
            icon: "trend",
            score: growth,
            detail: `+${compact(stars30)} stars / 30d · ${compact(h.stars)} total`,
        },
    ]
    const score = Math.round((dims.reduce((a, d) => a + d.score, 0) / dims.length) * 100)
    return { score, grade: gradeFor(score), dimensions: dims }
}
