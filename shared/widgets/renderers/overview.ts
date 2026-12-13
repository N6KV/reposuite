import { Canvas, CommonOptions } from "../core/canvas"
import { stat, pill, sketchLine } from "../core/components"
import { V, TYPE } from "../core/theme"
import { compact, age, ago } from "../core/format"
import { text, wrap, g, el, css } from "../core/svg"
import { IconName } from "../core/icons"
import { OverviewData } from "../types"

export const renderOverview = (repo: string, d: OverviewData, o: CommonOptions, p: Record<string, unknown>) => {
    const W = o.width
    const cols = W >= 520 ? 4 : 2
    const showDescription = !p.hide_description && !!d.description
    const descLines = showDescription ? wrap(d.description as string, W - 44, TYPE.body, 2) : []
    const pills: { label: string; color: string }[] = []
    if (d.license && d.license !== "NOASSERTION") pills.push({ label: d.license, color: V.muted })
    if (d.isArchived) pills.push({ label: "archived", color: V.warn })
    if (!p.hide_topics) d.topics.slice(0, 4).forEach((t) => pills.push({ label: `#${t}`, color: V.s(1) }))

    const statsList: { icon: IconName; value: string; label: string; color?: string }[] = [
        { icon: "star", value: compact(d.stars), label: "stars", color: V.s(2) },
        { icon: "fork", value: compact(d.forks), label: "forks", color: V.s(1) },
        { icon: "eye", value: compact(d.watchers), label: "watchers", color: V.s(5) },
        { icon: "issue", value: compact(d.openIssues), label: `open issues`, color: V.s(4) },
        { icon: "pr", value: `${compact(d.openPullRequests)} / ${compact(d.mergedPullRequests)}`, label: "open / merged PRs", color: V.s(3) },
        { icon: "code", value: d.language?.name ?? "—", label: "primary language", color: d.language?.color ?? V.muted },
        { icon: "calendar", value: age(d.createdAt), label: "repository age", color: V.s(7) },
        { icon: "refresh", value: ago(d.pushedAt), label: "last push", color: V.s(0) },
    ]
    const rows = Math.ceil(statsList.length / cols)
    const rowH = 60
    const descH = descLines.length ? descLines.length * 20 + 6 : 0
    const pillH = pills.length ? 28 : 0
    const header = o.hideTitle ? 22 : 58
    const footer = o.hideAttribution ? 18 : 30
    const height = o.height ?? header + descH + pillH + 14 + rows * rowH + footer

    const c = new Canvas({
        widget: "repo",
        title: d.fullName || repo,
        icon: "code",
        label: "",
        width: W,
        height,
        options: o,
    })
    const { x, w } = c.content
    let y = c.content.y

    const parts: string[] = []
    descLines.forEach((line, i) => parts.push(text(line, { x, y: y + 12 + i * 20, "font-size": TYPE.body, class: "m" })))
    y += descH

    if (pills.length) {
        let px = x
        for (const pl of pills) {
            const built = pill(c, px, y + 22, pl.label, pl.color)
            if (px + built.width > x + w) break
            parts.push(built.svg)
            px += built.width + 6
        }
        y += pillH
    }

    parts.push(sketchLine(c, x, y + 10, x + w, y + 10, V.faint, 2))
    y += 14

    const cellW = w / cols
    statsList.forEach((s, i) => {
        const col = i % cols
        const row = Math.floor(i / cols)
        const sx = x + col * cellW + 2
        const sy = y + row * rowH + 34
        if (s.icon === "code" && d.language?.color) {
            parts.push(
                g({}, [
                    el("circle", {
                        cx: sx + 9,
                        cy: sy - 9,
                        r: 7,
                        filter: `url(#${c.softFilter})`,
                        style: css({ fill: d.language.color, stroke: V.ink, "stroke-width": 1.5 }),
                    }),
                    text(s.value, { x: sx + 25, y: sy, "font-size": TYPE.stat }),
                    text(s.label, { x: sx, y: sy + 18, "font-size": TYPE.label, class: "m" }),
                ])
            )
        } else {
            parts.push(stat(c, sx, sy, { ...s, maxWidth: cellW - 8 }))
        }
    })

    return c.render(parts)
}
