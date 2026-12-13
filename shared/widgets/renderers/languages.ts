import { Canvas, CommonOptions } from "../core/canvas"
import { donut, progressBar, caption } from "../core/components"
import { V, TYPE } from "../core/theme"
import { percent, compact } from "../core/format"
import { text, truncate, el, css, g } from "../core/svg"
import { LanguagesData } from "../types"

const OTHER_COLOR = "#949494"

const formatBytes = (b: number) => {
    if (b >= 1024 * 1024) return `${Number((b / 1024 / 1024).toFixed(1))} MB`
    if (b >= 1024) return `${Math.round(b / 1024)} KB`
    return `${b} B`
}

export const renderLanguages = (repo: string, d: LanguagesData, o: CommonOptions, p: Record<string, unknown>) => {
    const limit = Number(p.limit ?? 8)
    const layout = p.layout === "bar" ? "bar" : "donut"
    const sorted = [...d.languages].sort((a, b) => b.bytes - a.bytes)
    const total = sorted.reduce((a, l) => a + l.bytes, 0) || 1
    let items = sorted.slice(0, limit).map((l, i) => ({ name: l.name, color: l.color ?? V.s(i), bytes: l.bytes }))
    const rest = sorted.slice(limit).reduce((a, l) => a + l.bytes, 0)
    if (rest > 0) items.push({ name: "Other", color: OTHER_COLOR, bytes: rest })
    if (!items.length) items = [{ name: "No code detected", color: OTHER_COLOR, bytes: 1 }]

    const W = o.width
    const header = o.hideTitle ? 22 : 58
    const footer = o.hideAttribution ? 18 : 30
    const summary = `${sorted.length} language${sorted.length === 1 ? "" : "s"}  ·  ${formatBytes(total)} of code`

    if (layout === "bar") {
        const cols = W >= 560 ? 3 : 2
        const rows = Math.ceil(items.length / cols)
        const height = o.height ?? header + 24 + 34 + rows * 26 + 8 + footer
        const c = new Canvas({ widget: "languages", title: "Languages", icon: "code", label: repo, width: W, height, options: o })
        const { x, y, w } = c.content
        const parts = [caption(x, y + 4, summary, c.content.w)]
        let bx = x
        const by = y + 18
        items.forEach((l, i) => {
            const bw = (l.bytes / total) * w
            if (bw < 0.5) return
            parts.push(
                el("rect", {
                    x: bx,
                    y: by,
                    width: bw,
                    height: 18,
                    filter: `url(#${c.softFilter})`,
                    style: css({ fill: l.color }),
                }),
                bw > 12 ? el("rect", { x: bx, y: by, width: bw, height: 18, style: css({ fill: c.hatch(V.bg, `lb${i}`, 6), opacity: 0.3 }) }) : ""
            )
            bx += bw
        })
        parts.push(el("rect", { x, y: by, width: w, height: 18, rx: 4, filter: `url(#${c.filter})`, style: css({ fill: "none", stroke: V.ink, "stroke-width": 2 }) }))
        const colW = w / cols
        items.forEach((l, i) => {
            const col = i % cols
            const row = Math.floor(i / cols)
            const lx = x + col * colW
            const ly = by + 48 + row * 26
            parts.push(
                el("circle", { cx: lx + 6, cy: ly - 5, r: 6, filter: `url(#${c.softFilter})`, style: css({ fill: l.color, stroke: V.ink, "stroke-width": 1.2 }) }),
                text(truncate(l.name, colW - 70, TYPE.body), { x: lx + 18, y: ly, "font-size": TYPE.body }),
                text(percent(l.bytes / total), { x: lx + colW - 10, y: ly, "font-size": TYPE.label, "text-anchor": "end", class: "m" })
            )
        })
        return c.render(parts)
    }

    // Donut layout
    const rowH = 25
    const r = Math.min(84, Math.max(56, W * 0.14))
    const listH = items.length * rowH
    const bodyH = Math.max(r * 2 + 16, listH + 6)
    const height = o.height ?? header + 22 + bodyH + footer
    const c = new Canvas({ widget: "languages", title: "Languages", icon: "code", label: repo, width: W, height, options: o })
    const { x, y, w } = c.content
    const cx = x + r + 6
    const cy = y + 22 + bodyH / 2
    const parts = [caption(x, y + 4, summary, c.content.w)]
    parts.push(donut(c, cx, cy, r, items.map((l) => ({ label: l.name, value: l.bytes, color: l.color }))))
    parts.push(
        g({}, [
            text(compact(sorted.length), { x: cx, y: cy + 4, "font-size": 24, "text-anchor": "middle" }),
            text(sorted.length === 1 ? "language" : "languages", { x: cx, y: cy + 20, "font-size": TYPE.small, "text-anchor": "middle", class: "m" }),
        ])
    )

    const lx = cx + r + 30
    const lw = x + w - lx
    const listTop = cy - listH / 2
    items.forEach((l, i) => {
        const ly = listTop + i * rowH + 17
        const nameW = Math.min(130, lw * 0.38)
        parts.push(
            el("circle", { cx: lx + 6, cy: ly - 5, r: 6, filter: `url(#${c.softFilter})`, style: css({ fill: l.color, stroke: V.ink, "stroke-width": 1.2 }) }),
            text(truncate(l.name, nameW, TYPE.body), { x: lx + 18, y: ly, "font-size": TYPE.body })
        )
        const barX = lx + 22 + nameW
        const barW = lw - (barX - lx) - 54
        if (barW > 30) parts.push(progressBar(c, barX, ly - 10, barW, 9, l.bytes / items[0].bytes, l.color, `l${i}`))
        parts.push(text(percent(l.bytes / total), { x: x + w, y: ly, "font-size": TYPE.label, "text-anchor": "end" }))
    })
    return c.render(parts)
}
