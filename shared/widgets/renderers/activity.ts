import { Canvas, CommonOptions } from "../core/canvas"
import { caption } from "../core/components"
import { V, TYPE } from "../core/theme"
import { grouped, monthName, DAY } from "../core/format"
import { text, el, css } from "../core/svg"
import { ActivityData } from "../types"

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

const quantile = (sorted: number[], q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]

export const renderActivity = (repo: string, d: ActivityData, o: CommonOptions, p: Record<string, unknown>) => {
    const weeksWanted = Number(p.weeks ?? 52)
    const weeks = d.weeks.slice(-weeksWanted)
    const W = o.width
    const innerW = W - 44
    const labelW = 30
    const gap = 2
    const cell = Math.max(5, Math.min(16, (innerW - labelW) / Math.max(1, weeks.length) - gap))
    const gridH = 7 * (cell + gap)
    const header = o.hideTitle ? 22 : 58
    const footer = o.hideAttribution ? 18 : 30
    const height = o.height ?? header + 24 + 18 + gridH + 30 + footer

    const c = new Canvas({ widget: "contributor-activity", title: "Contribution Activity", icon: "grid", label: repo, width: W, height, options: o })
    const { x, y } = c.content
    const now = Date.now()

    const values = weeks.flatMap((wk) => wk.days)
    const nonZero = values.filter((v) => v > 0).sort((a, b) => a - b)
    const t1 = nonZero.length ? quantile(nonZero, 0.25) : 1
    const t2 = nonZero.length ? quantile(nonZero, 0.5) : 2
    const t3 = nonZero.length ? quantile(nonZero, 0.8) : 3
    const level = (v: number) => (v <= 0 ? 0 : v <= t1 ? 1 : v <= t2 ? 2 : v <= t3 ? 3 : 4)

    const total = values.reduce((a, v) => a + v, 0)
    const byDay = [0, 0, 0, 0, 0, 0, 0]
    weeks.forEach((wk) => wk.days.forEach((v, i) => (byDay[i] += v)))
    const busiest = byDay.indexOf(Math.max(...byDay))
    // Longest streak of consecutive active days
    let streak = 0
    let best = 0
    weeks.forEach((wk) =>
        wk.days.forEach((v, i) => {
            const t = Date.parse(wk.week) + i * DAY
            if (t > now) return
            streak = v > 0 ? streak + 1 : 0
            best = Math.max(best, streak)
        })
    )
    const activeDays = values.filter((v) => v > 0).length

    const parts: string[] = []
    const label = weeks.length >= 52 ? "the last year" : `the last ${weeks.length} weeks`
    parts.push(
        caption(
            x,
            y + 4,
            [`${grouped(total)} commits in ${label}`, total ? `busiest: ${DAY_NAMES[busiest]}` : null, best > 1 ? `longest streak: ${best} days` : null, `${activeDays} active days`]
                .filter(Boolean)
                .join("  ·  "),
            c.content.w
        )
    )

    const gridX = x + labelW
    const gridY = y + 24 + 18
    // Month labels
    let lastMonth = -1
    weeks.forEach((wk, i) => {
        const m = new Date(wk.week).getUTCMonth()
        if (m !== lastMonth && i < weeks.length - 1) {
            if (lastMonth !== -1 || new Date(wk.week).getUTCDate() <= 7) {
                parts.push(text(monthName(m), { x: gridX + i * (cell + gap), y: gridY - 6, "font-size": TYPE.small, class: "m" }))
            }
            lastMonth = m
        }
    })
    // Day labels
    ;[1, 3, 5].forEach((dIdx) =>
        parts.push(
            text(DAY_NAMES[dIdx].slice(0, 3), {
                x: x,
                y: gridY + dIdx * (cell + gap) + cell - 1,
                "font-size": Math.min(TYPE.small, cell + 1),
                class: "m",
            })
        )
    )
    // Cells
    weeks.forEach((wk, i) => {
        wk.days.forEach((v, dIdx) => {
            const t = Date.parse(wk.week) + dIdx * DAY
            if (t > now) return
            const lv = level(v)
            parts.push(
                el("rect", {
                    x: gridX + i * (cell + gap),
                    y: gridY + dIdx * (cell + gap),
                    width: cell,
                    height: cell,
                    rx: Math.max(1, cell / 5),
                    filter: `url(#${c.softFilter})`,
                    style: css({ fill: V.heat(lv), stroke: lv ? V.ink : "none", "stroke-width": lv ? 0.8 : 0, "stroke-opacity": 0.35 }),
                })
            )
        })
    })

    // Legend
    const ly = gridY + gridH + 18
    const lx = x + c.content.w
    const sw = Math.min(cell, 12)
    parts.push(text("More", { x: lx, y: ly, "font-size": TYPE.small, "text-anchor": "end", class: "m" }))
    for (let i = 4; i >= 0; i--) {
        parts.push(
            el("rect", {
                x: lx - 34 - (4 - i) * (sw + 3) - sw,
                y: ly - sw + 1,
                width: sw,
                height: sw,
                rx: 2,
                filter: `url(#${c.softFilter})`,
                style: css({ fill: V.heat(i) }),
            })
        )
    }
    parts.push(text("Less", { x: lx - 40 - 5 * (sw + 3), y: ly, "font-size": TYPE.small, "text-anchor": "end", class: "m" }))
    return c.render(parts)
}
