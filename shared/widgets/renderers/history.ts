import { Canvas, CommonOptions } from "../core/canvas"
import { lineChart, caption, barChart } from "../core/components"
import { V } from "../core/theme"
import { compact, grouped, DAY } from "../core/format"

import { IconName } from "../core/icons"
import { ContributorGrowthData, HistoryData } from "../types"

interface HistoryRenderOptions {
    widget: string
    title: string
    icon: IconName
    yLabel: string
    unit: string
    color: string
    logscale?: boolean
    fill?: boolean
    showValue?: boolean
}

const heightFor = (o: CommonOptions) => o.height ?? Math.round(Math.max(260, Math.min(700, o.width * 0.6)))

/** Shared renderer for growth-over-time widgets (stars, forks). */
export const renderHistory = (repo: string, data: HistoryData, o: CommonOptions, h: HistoryRenderOptions) => {
    const c = new Canvas({ widget: h.widget, title: h.title, icon: h.icon, label: repo, width: o.width, height: heightFor(o), options: o })
    const box = { ...c.content, y: c.content.y + 18, h: c.content.h - 18 }
    const points = data.points.map((p) => ({ x: new Date(p.date), y: p.count }))
    const first = points[0]
    const gained30 = growthSince(points, 30)
    const summary = [
        `${grouped(data.total)} ${h.unit}`,
        gained30 !== null && gained30 > 0 ? `+${compact(gained30)} in 30 days` : null,
        first ? `since ${first.x.getUTCFullYear()}` : null,
    ]
        .filter(Boolean)
        .join("  ·  ")

    return c.render([
        caption(c.content.x, c.content.y + 4, summary, c.content.w),
        lineChart(c, box, [{ label: repo, color: h.color, points }], {
            yLabel: h.yLabel,
            logScale: h.logscale,
            fill: h.fill,
            annotateLast: h.showValue,
        }),
    ])
}

/** Approximate gain over the last `days` using linear interpolation on sampled points. */
const growthSince = (points: { x: Date; y: number }[], days: number): number | null => {
    if (points.length < 2) return null
    const last = points[points.length - 1]
    const target = +last.x - days * DAY
    for (let i = points.length - 1; i > 0; i--) {
        const a = points[i - 1]
        const b = points[i]
        if (+a.x <= target && +b.x >= target) {
            const t = (target - +a.x) / Math.max(1, +b.x - +a.x)
            return Math.round(last.y - (a.y + (b.y - a.y) * t))
        }
    }
    return +points[0].x > target ? last.y - points[0].y : null
}

export const renderStars = (repo: string, data: HistoryData, o: CommonOptions, p: Record<string, unknown>) =>
    renderHistory(repo, data, o, {
        widget: "stars",
        title: "Star History",
        icon: "star",
        yLabel: "GitHub Stars",
        unit: "stars",
        color: V.s(0),
        logscale: Boolean(p.logscale),
        fill: Boolean(p.fill),
        showValue: Boolean(p.show_value),
    })

export const renderForks = (repo: string, data: HistoryData, o: CommonOptions, p: Record<string, unknown>) =>
    renderHistory(repo, data, o, {
        widget: "forks",
        title: "Fork History",
        icon: "fork",
        yLabel: "Forks",
        unit: "forks",
        color: V.s(1),
        logscale: Boolean(p.logscale),
        fill: Boolean(p.fill),
        showValue: Boolean(p.show_value),
    })

export const renderContributorGrowth = (repo: string, data: ContributorGrowthData, o: CommonOptions, p: Record<string, unknown>) => {
    const c = new Canvas({
        widget: "contributor-growth",
        title: "Contributor Growth",
        icon: "people",
        label: repo,
        width: o.width,
        height: heightFor(o),
        options: o,
    })
    const box = { ...c.content, y: c.content.y + 18, h: c.content.h - 18 }
    const dates = data.firstContributions.map((d) => new Date(d)).sort((a, b) => +a - +b)
    const mode = p.mode === "new" ? "new" : "cumulative"

    const note = data.capped ? `${grouped(data.totalContributors)} contributors · curve covers top ${dates.length}` : `${grouped(data.totalContributors)} contributors`
    const firstYear = dates[0]?.getUTCFullYear()
    const year = new Date().getUTCFullYear()
    const thisYear = dates.filter((d) => d.getUTCFullYear() === year).length
    const summary = [note, thisYear ? `${thisYear} new in ${year}` : null, firstYear ? `since ${firstYear}` : null].filter(Boolean).join("  ·  ")

    let chart: string
    if (mode === "new") {
        // New contributors per month (last 24 months) or per quarter for long histories.
        const buckets = bucketNew(dates)
        chart = barChart(c, box, buckets, { colors: [V.s(4)], trend: true })
    } else {
        const points = dates.map((d, i) => ({ x: d, y: i + 1 }))
        if (points.length) points.push({ x: new Date(), y: points.length })
        chart = lineChart(c, box, [{ label: repo, color: V.s(4), points }], {
            yLabel: "Contributors",
            annotateLast: Boolean(p.show_value),
            fill: Boolean(p.fill),
        })
    }
    return c.render([caption(c.content.x, c.content.y + 4, summary, c.content.w), chart])
}

const bucketNew = (dates: Date[]) => {
    const now = new Date()
    const months = 24
    const buckets = Array.from({ length: months }, (_, i) => {
        const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1 - i), 1))
        return { date: d, values: [0] }
    })
    const start = +buckets[0].date
    for (const d of dates) {
        if (+d < start) continue
        const idx = (d.getUTCFullYear() - buckets[0].date.getUTCFullYear()) * 12 + d.getUTCMonth() - buckets[0].date.getUTCMonth()
        if (buckets[idx]) buckets[idx].values[0]++
    }
    return buckets
}

