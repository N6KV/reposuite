import { Canvas, CommonOptions } from "../core/canvas"
import { barChart, caption } from "../core/components"
import { V } from "../core/theme"
import { compact, grouped, shortDate, monthYear } from "../core/format"
import { CommitsData } from "../types"

export const renderCommits = (repo: string, d: CommitsData, o: CommonOptions, _p: Record<string, unknown>) => {
    const W = o.width
    const height = o.height ?? Math.round(Math.max(240, Math.min(560, W * 0.5)))
    const c = new Canvas({ widget: "commits", title: "Commit Activity", icon: "commit", label: repo, width: W, height, options: o })
    const { x, y, w, h } = c.content
    const unit = d.period === "week" ? "week" : "month"
    const total = d.buckets.reduce((a, b) => a + b.count, 0)
    const avg = d.buckets.length ? total / d.buckets.length : 0
    const peak = d.buckets.reduce((a, b) => (b.count > a.count ? b : a), { date: "", count: -1 })
    const span = `${d.buckets.length} ${unit}s`

    const summary = [
        `${grouped(total)} commits in ${span}`,
        `avg ${Number(avg.toFixed(avg < 10 ? 1 : 0))}/${unit}`,
        peak.count > 0 ? `peak ${compact(peak.count)} (${d.period === "week" ? shortDate(peak.date).replace(/, \d{4}$/, "") : monthYear(peak.date)})` : null,
        d.allTime ? `${compact(d.allTime)} all-time` : null,
    ]
        .filter(Boolean)
        .join("  ·  ")

    return c.render([
        caption(x, y + 4, summary, c.content.w),
        barChart(
            c,
            { x, y: y + 18, w, h: h - 18 },
            d.buckets.map((b) => ({ date: new Date(b.date), values: [b.count] })),
            { colors: [V.accent], trend: true, trendColor: V.ink }
        ),
    ])
}
