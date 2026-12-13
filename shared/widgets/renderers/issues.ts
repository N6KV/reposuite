import { Canvas, CommonOptions } from "../core/canvas"
import { stat, barChart, legend, caption, sketchLine } from "../core/components"
import { V } from "../core/theme"
import { compact, duration, percent, shortDate } from "../core/format"
import { IssuesData } from "../types"

export const renderIssues = (repo: string, d: IssuesData, o: CommonOptions, p: Record<string, unknown>) => {
    const W = o.width
    const header = o.hideTitle ? 22 : 58
    const footer = o.hideAttribution ? 18 : 30
    const cols = W >= 520 ? 4 : 2
    const statRows = Math.ceil(4 / cols)
    const chartH = Math.max(140, Math.round(W * 0.3))
    const height = o.height ?? header + statRows * 58 + 30 + chartH + footer

    const c = new Canvas({ widget: "issues", title: "Issue Pulse", icon: "pulse", label: repo, width: W, height, options: o })
    const { x, y, w } = c.content
    const total = d.open + d.closed
    const weekly = d.weekly.slice(-Number(p.weeks ?? 12))
    const opened = weekly.reduce((a, wk) => a + wk.opened, 0)
    const closed = weekly.reduce((a, wk) => a + wk.closed, 0)

    const stats = [
        { icon: "issue" as const, value: compact(d.open), label: "open issues", color: V.s(4) },
        { icon: "check" as const, value: compact(d.closed), label: "closed issues", color: V.s(5) },
        { icon: "pie" as const, value: total ? percent(d.closed / total, 0) : "—", label: "resolution rate", color: V.s(1) },
        {
            icon: "clock" as const,
            value: d.medianCloseHours !== null ? duration(d.medianCloseHours) : "—",
            label: "median time to close",
            color: V.s(2),
        },
    ]
    const cellW = w / cols
    const parts: string[] = []
    stats.forEach((s, i) => {
        const col = i % cols
        const row = Math.floor(i / cols)
        parts.push(stat(c, x + col * cellW + 2, y + 24 + row * 58, { ...s, maxWidth: cellW - 8 }))
    })

    let cy = y + statRows * 58 + 4
    parts.push(sketchLine(c, x, cy - 6, x + w, cy - 6, V.faint, 2))
    const net = opened - closed
    const response = d.medianFirstResponseHours !== null ? `first response ~${duration(d.medianFirstResponseHours)}` : null
    parts.push(
        caption(
            x,
            cy + 14,
            [`Last ${weekly.length} weeks: ${compact(opened)} opened`, `${compact(closed)} closed`, `net ${net > 0 ? "+" : ""}${compact(net)}`, response]
                .filter(Boolean)
                .join("  ·  "),
            c.content.w
        )
    )
    const lg = legend(c, x + w, cy + 40, [
        { label: "opened", color: V.s(4) },
        { label: "closed", color: V.s(5) },
    ], "end")
    parts.push(lg.svg)
    cy += 26
    parts.push(
        barChart(
            c,
            { x, y: cy + 24, w, h: chartH - 22 },
            weekly.map((wk) => ({ date: new Date(wk.week), values: [wk.opened, wk.closed] })),
            {
                colors: [V.s(4), V.s(5)],
                mode: "grouped",
                xFormat: (dt) => shortDate(dt).replace(/, \d{4}$/, ""),
            }
        )
    )
    return c.render(parts)
}
