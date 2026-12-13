import { Canvas, CommonOptions } from "../core/canvas"
import { caption, progressBar } from "../core/components"
import { V, TYPE } from "../core/theme"
import { compact, grouped, percent } from "../core/format"
import { text, truncate, g, el, css, hashString } from "../core/svg"
import { Contributor, ContributorsData } from "../types"

const avatar = (c: Canvas, person: Contributor, cx: number, cy: number, r: number, key: string) => {
    const color = V.s(hashString(person.login) % 10)
    const inner = person.avatar
        ? el("image", {
              href: person.avatar,
              x: cx - r,
              y: cy - r,
              width: r * 2,
              height: r * 2,
              "clip-path": `url(#${c.circleClip(key, cx, cy, r)})`,
              preserveAspectRatio: "xMidYMid slice",
          })
        : g({}, [
              el("circle", { cx, cy, r, style: css({ fill: color, opacity: 0.85 }) }),
              text(person.login.slice(0, 1).toUpperCase(), {
                  x: cx,
                  y: cy + r * 0.38,
                  "font-size": r,
                  "text-anchor": "middle",
                  style: `fill:${V.bg}`,
              }),
          ])
    return g({}, [
        inner,
        el("circle", {
            cx,
            cy,
            r: r + 1,
            filter: `url(#${c.softFilter})`,
            style: css({ fill: "none", stroke: V.ink, "stroke-width": 2 }),
        }),
    ])
}

export const renderContributors = (repo: string, d: ContributorsData, o: CommonOptions, p: Record<string, unknown>) => {
    const limit = Number(p.limit ?? 8)
    const layout = p.layout === "grid" ? "grid" : "list"
    const people = d.contributors.slice(0, limit)
    const W = o.width
    const header = o.hideTitle ? 22 : 58
    const footer = o.hideAttribution ? 18 : 30
    const total = Math.max(1, d.totalContributions)
    const summary = `Top ${people.length} of ${grouped(d.totalContributors)} contributors  ·  ${compact(d.totalContributions)} contributions`

    if (layout === "grid") {
        const innerW = W - 44
        const cell = 78
        const cols = Math.max(1, Math.floor(innerW / cell))
        const rows = Math.max(1, Math.ceil(people.length / cols))
        const height = o.height ?? header + 22 + rows * 92 + footer
        const c = new Canvas({ widget: "contributors", title: "Contributors", icon: "people", label: repo, width: W, height, options: o })
        const { x, y } = c.content
        const spacing = innerW / cols
        const parts = [caption(x, y + 4, summary, c.content.w)]
        people.forEach((person, i) => {
            const col = i % cols
            const row = Math.floor(i / cols)
            const cx = x + col * spacing + spacing / 2
            const cy = y + 22 + row * 92 + 28
            parts.push(
                avatar(c, person, cx, cy, 24, `g${i}`),
                text(truncate(person.login, spacing - 6, TYPE.label), { x: cx, y: cy + 44, "font-size": TYPE.label, "text-anchor": "middle" }),
                text(`${compact(person.contributions)} · ${percent(person.contributions / total, 0)}`, {
                    x: cx,
                    y: cy + 58,
                    "font-size": TYPE.small,
                    "text-anchor": "middle",
                    class: "m",
                })
            )
        })
        return c.render(parts)
    }

    const rowH = 40
    const height = o.height ?? header + 22 + Math.max(1, people.length) * rowH + footer
    const c = new Canvas({ widget: "contributors", title: "Top Contributors", icon: "people", label: repo, width: W, height, options: o })
    const { x, y, w } = c.content
    const parts = [caption(x, y + 4, summary, c.content.w)]
    const nameW = Math.min(170, w * 0.32)
    const valueW = 110
    const showBar = w - nameW - valueW - 40 > 60
    const barX = x + 36 + nameW
    const barW = w - (barX - x) - valueW
    const maxShare = Math.max(...people.map((pp) => pp.contributions), 1) / total

    people.forEach((person, i) => {
        const cy = y + 22 + i * rowH + rowH / 2
        const share = person.contributions / total
        parts.push(
            avatar(c, person, x + 14, cy, 14, `l${i}`),
            text(truncate(person.login, nameW, TYPE.body), { x: x + 36, y: cy + 5, "font-size": TYPE.body }),
            showBar ? progressBar(c, barX, cy - 6, barW, 12, share / maxShare, V.s(i % 10), `c${i}`) : "",
            text(`${grouped(person.contributions)}`, { x: x + w - 46, y: cy + 5, "font-size": TYPE.body, "text-anchor": "end" }),
            text(percent(share), { x: x + w, y: cy + 5, "font-size": TYPE.label, "text-anchor": "end", class: "m" })
        )
    })
    if (!people.length) parts.push(text("No contributors yet", { x: x + w / 2, y: y + 50, "text-anchor": "middle", class: "m" }))
    return c.render(parts)
}
