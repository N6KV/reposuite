import { Canvas, CommonOptions } from "../core/canvas"
import { ring, progressBar } from "../core/components"
import { V, TYPE } from "../core/theme"
import { text, truncate } from "../core/svg"
import { icon } from "../core/icons"
import { HealthInput } from "../types"
import { computeHealth } from "../health-score"

const scoreColor = (ratio: number) => (ratio >= 0.7 ? V.good : ratio >= 0.4 ? V.warn : V.bad)

export const renderHealth = (repo: string, input: HealthInput, o: CommonOptions, _p: Record<string, unknown>) => {
    const report = computeHealth(input)
    const W = o.width
    const stacked = W < 480
    const header = o.hideTitle ? 22 : 58
    const footer = o.hideAttribution ? 18 : 30
    const rowH = 42
    const r = 64
    const rowsH = report.dimensions.length * rowH
    const height = o.height ?? header + (stacked ? r * 2 + 30 : 0) + rowsH + 8 + footer

    const c = new Canvas({ widget: "health", title: "Repository Health", icon: "shield", label: repo, width: W, height, options: o })
    const { x, y, w } = c.content
    const parts: string[] = []

    const ringX = stacked ? x + w / 2 : x + r + 4
    const ringY = stacked ? y + r + 8 : y + rowsH / 2 + 2
    const ratio = report.score / 100
    parts.push(
        ring(c, ringX, ringY, r, ratio, scoreColor(ratio), 14),
        text(report.score, { x: ringX, y: ringY + 8, "font-size": 36, "text-anchor": "middle" }),
        text(`grade ${report.grade}`, { x: ringX, y: ringY + 28, "font-size": TYPE.label, "text-anchor": "middle", class: "m" })
    )

    const listX = stacked ? x : x + r * 2 + 34
    const listY = stacked ? y + r * 2 + 30 : y
    const listW = x + w - listX
    report.dimensions.forEach((dim, i) => {
        const ry = listY + i * rowH + 16
        const pct = Math.round(dim.score * 100)
        const labelW = 118
        parts.push(
            icon(dim.icon, listX, ry - 13, 16, V.accent, c.softFilter),
            text(dim.label, { x: listX + 22, y: ry, "font-size": TYPE.body }),
            progressBar(c, listX + labelW + 8, ry - 10, listW - labelW - 48, 11, dim.score, scoreColor(dim.score), dim.key),
            text(pct, { x: x + w, y: ry, "font-size": TYPE.body, "text-anchor": "end" }),
            text(truncate(dim.detail, listW - 22, TYPE.small), { x: listX + 22, y: ry + 16, "font-size": TYPE.small, class: "m" })
        )
    })
    return c.render(parts)
}
