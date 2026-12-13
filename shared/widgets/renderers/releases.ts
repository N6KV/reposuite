import { scaleTime } from "d3-scale"
import { Canvas, CommonOptions } from "../core/canvas"
import { stat, sketchLine, pill, dot, emptyState } from "../core/components"
import { V, TYPE } from "../core/theme"
import { ago, shortDate, median, compact, DAY } from "../core/format"
import { text, truncate, el, css, textWidth } from "../core/svg"
import { ReleasesData } from "../types"

export const renderReleases = (repo: string, d: ReleasesData, o: CommonOptions, p: Record<string, unknown>) => {
    const limit = Number(p.limit ?? 6)
    const includePre = p.prereleases !== false
    const all = d.releases.filter((r) => includePre || !r.prerelease)
    const shown = all.slice(0, limit)
    const W = o.width
    const header = o.hideTitle ? 22 : 58
    const footer = o.hideAttribution ? 18 : 30
    const cols = W >= 520 ? 4 : 2
    const statRows = Math.ceil(4 / cols)
    const rowH = 34
    const height = o.height ?? header + statRows * 58 + 52 + Math.max(1, shown.length) * rowH + footer

    const c = new Canvas({ widget: "releases", title: "Release Timeline", icon: "tag", label: repo, width: W, height, options: o })
    const { x, y, w } = c.content
    const parts: string[] = []

    const dates = all.map((r) => Date.parse(r.publishedAt)).sort((a, b) => a - b)
    // Monorepos publish several packages at once: releases within 24h count as one release day.
    const days = dates.filter((t, i) => i === 0 || t - dates[i - 1] >= DAY)
    const gaps = days.slice(1).map((t, i) => (t - days[i]) / DAY)
    const cadence = gaps.length ? median(gaps.slice(-12)) : NaN
    const lastYear = dates.filter((t) => t > Date.now() - 365 * DAY).length
    const latest = all.find((r) => r.latest && !r.prerelease) ?? all.find((r) => !r.prerelease) ?? all[0]

    const stats = [
        { icon: "tag" as const, value: compact(d.total), label: d.source === "tags" ? "tags" : "releases", color: V.s(1) },
        { icon: "rocket" as const, value: latest ? latest.tag : "—", label: latest ? `latest · ${ago(latest.publishedAt)}` : "no releases yet", color: V.s(0) },
        { icon: "calendar" as const, value: String(lastYear), label: "in the last 12 months", color: V.s(4) },
        {
            icon: "clock" as const,
            value: isFinite(cadence) ? (cadence < 1 ? "<1d" : `${Math.round(cadence)}d`) : "—",
            label: "typical gap between",
            color: V.s(5),
        },
    ]
    const cellW = w / cols
    stats.forEach((s, i) => {
        parts.push(stat(c, x + (i % cols) * cellW + 2, y + 24 + Math.floor(i / cols) * 58, { ...s, maxWidth: cellW - 8 }))
    })

    // Density strip: every fetched release on a time axis
    const sy = y + statRows * 58 + 18
    if (dates.length) {
        const xs = scaleTime()
            .domain([new Date(dates[0]), new Date(Math.max(Date.now(), dates[dates.length - 1]))])
            .range([x + 4, x + w - 4])
        parts.push(sketchLine(c, x, sy, x + w, sy, V.ink, 2))
        all.forEach((r) => {
            const px = xs(new Date(r.publishedAt))
            parts.push(
                el("path", {
                    d: `M${px},${sy - 7}V${sy + 7}`,
                    filter: `url(#${c.softFilter})`,
                    style: css({ stroke: r.prerelease ? V.muted : V.accent, "stroke-width": r.prerelease ? 1.5 : 2.5, opacity: r.prerelease ? 0.7 : 1 }),
                })
            )
        })
        parts.push(
            text(new Date(dates[0]).getUTCFullYear(), { x, y: sy + 22, "font-size": TYPE.small, class: "m" }),
            text("today", { x: x + w, y: sy + 22, "font-size": TYPE.small, "text-anchor": "end", class: "m" })
        )
    }

    // Vertical list of the most recent releases
    const ly = sy + 40
    if (!shown.length) {
        parts.push(emptyState(c, { x, y: ly, w, h: rowH }, "No releases or tags published yet"))
        return c.render(parts)
    }
    parts.push(sketchLine(c, x + 8, ly + 4, x + 8, ly + (shown.length - 1) * rowH + 16, V.faint, 3))
    shown.forEach((r, i) => {
        const ry = ly + i * rowH + 14
        const isLatest = latest && r.tag === latest.tag
        parts.push(dot(c, x + 8, ry - 4, isLatest ? 7 : 5, isLatest ? V.accent : r.prerelease ? V.muted : V.s(1), V.ink))
        const dateLabel = `${shortDate(r.publishedAt)} · ${ago(r.publishedAt)}`
        const dateW = textWidth(dateLabel, TYPE.label)
        const tagMax = w - 30 - dateW - 110
        const tag = truncate(r.tag, Math.max(60, tagMax * 0.55), 15)
        parts.push(text(tag, { x: x + 26, y: ry, "font-size": 15, class: "b" }))
        let bx = x + 26 + textWidth(tag, 15) + 10
        if (r.name && r.name !== r.tag && !r.name.includes(r.tag)) {
            const nameMax = x + w - dateW - 20 - bx - (isLatest || r.prerelease ? 80 : 0)
            if (nameMax > 40) {
                const name = truncate(r.name, nameMax, TYPE.label)
                parts.push(text(name, { x: bx, y: ry, "font-size": TYPE.label, class: "m" }))
                bx += textWidth(name, TYPE.label) + 10
            }
        }
        if (isLatest) parts.push(pill(c, bx, ry + 1, "latest", V.s(4), 10).svg)
        else if (r.prerelease) parts.push(pill(c, bx, ry + 1, "pre-release", V.warn, 10).svg)
        parts.push(text(dateLabel, { x: x + w, y: ry, "font-size": TYPE.label, "text-anchor": "end", class: "m" }))
    })
    return c.render(parts)
}
