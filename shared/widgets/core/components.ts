/**
 * Reusable sketch-style building blocks: axes, line & bar charts, stats,
 * progress bars, legends, donuts and badges. All return SVG strings.
 */
import { scaleLinear, scaleTime, scaleSymlog, scaleBand } from "d3-scale"
import { line, area, curveMonotoneX, arc } from "d3-shape"
import { el, g, text, css, textWidth, truncate } from "./svg"
import { V, TYPE } from "./theme"
import { compact, monthYear, shortDate } from "./format"
import { Canvas, Box } from "./canvas"
import { icon, IconName } from "./icons"

// ---------------------------------------------------------------------------
// Basic marks
// ---------------------------------------------------------------------------

export const sketchLine = (c: Canvas, x1: number, y1: number, x2: number, y2: number, color = V.ink, width = 2, dash?: string) =>
    el("path", {
        d: `M${x1},${y1}L${x2},${y2}`,
        filter: `url(#${c.filter})`,
        style: css({ fill: "none", stroke: color, "stroke-width": width, "stroke-linecap": "round", "stroke-dasharray": dash }),
    })

export const sketchRect = (
    c: Canvas,
    x: number,
    y: number,
    w: number,
    h: number,
    opts: { fill?: string; stroke?: string; strokeWidth?: number; rx?: number; soft?: boolean; opacity?: number } = {}
) =>
    el("rect", {
        x,
        y,
        width: Math.max(0, w),
        height: Math.max(0, h),
        rx: opts.rx ?? 3,
        filter: `url(#${opts.soft ? c.softFilter : c.filter})`,
        style: css({
            fill: opts.fill ?? "none",
            stroke: opts.stroke ?? "none",
            "stroke-width": opts.strokeWidth ?? 2,
            opacity: opts.opacity,
        }),
    })

export const dot = (c: Canvas, cx: number, cy: number, r: number, fill: string, stroke = V.bg) =>
    el("circle", { cx, cy, r, filter: `url(#${c.softFilter})`, style: css({ fill, stroke, "stroke-width": 2 }) })

/** Rounded pill badge, e.g. "latest" or a license name. */
export const pill = (c: Canvas, x: number, y: number, label: string, color: string, fontSize = TYPE.small, anchor: "start" | "end" = "start") => {
    const w = textWidth(label, fontSize) + 14
    const h = fontSize + 8
    const left = anchor === "end" ? x - w : x
    return {
        width: w,
        svg: g({}, [
            sketchRect(c, left, y - h + 4, w, h, { stroke: color, strokeWidth: 1.5, rx: h / 2, soft: true }),
            text(label, { x: left + w / 2, y: y - 1, "font-size": fontSize, "text-anchor": "middle", style: `fill:${color}` }),
        ]),
    }
}

/** Horizontal progress bar with a hatch fill. `ratio` 0..1 */
export const progressBar = (c: Canvas, x: number, y: number, w: number, h: number, ratio: number, color: string, key: string) => {
    const filled = Math.max(0, Math.min(1, ratio)) * w
    return g({}, [
        sketchRect(c, x, y, w, h, { fill: V.faint, rx: h / 2, soft: true }),
        filled > 1
            ? sketchRect(c, x, y, Math.max(filled, h), h, { fill: color, rx: h / 2, soft: true })
            : "",
        filled > h * 2 ? sketchRect(c, x, y, Math.max(filled, h), h, { fill: c.hatch(V.bg, `pb-${key}`, 6), rx: h / 2, soft: true, opacity: 0.35 }) : "",
    ])
}

/** Big number + label stat block with icon. */
export const stat = (
    c: Canvas,
    x: number,
    y: number,
    opts: { icon?: IconName; value: string; label: string; color?: string; maxWidth?: number; valueSize?: number }
) => {
    const iconSize = 18
    const ix = opts.icon ? iconSize + 7 : 0
    const maxW = (opts.maxWidth ?? 140) - ix
    // Shrink long values (e.g. "95 / 2.2k") to fit before truncating them.
    const base = opts.valueSize ?? TYPE.stat
    const fit = Math.floor((base * maxW) / Math.max(1, textWidth(opts.value, base)))
    const size = Math.max(Math.min(base, 15), Math.min(base, fit))
    return g({}, [
        opts.icon ? icon(opts.icon, x, y - size + 3, iconSize, opts.color ?? V.accent, c.softFilter) : "",
        text(truncate(opts.value, maxW, size), { x: x + ix, y, "font-size": size }),
        text(truncate(opts.label, maxW + ix, TYPE.label), { x, y: y + 18, "font-size": TYPE.label, class: "m" }),
    ])
}

export interface LegendItem {
    label: string
    color: string
}

/** Horizontal legend; returns its width so callers can right-align it. */
export const legend = (c: Canvas, x: number, y: number, items: LegendItem[], anchor: "start" | "end" = "start", fontSize = TYPE.label) => {
    const widths = items.map((i) => textWidth(i.label, fontSize) + 26)
    const total = widths.reduce((a, b) => a + b, 0)
    let cx = anchor === "end" ? x - total : x
    const parts = items.map((item, i) => {
        const part = g({}, [
            el("rect", {
                x: cx,
                y: y - 9,
                width: 10,
                height: 10,
                rx: 2,
                filter: `url(#${c.softFilter})`,
                style: css({ fill: item.color, stroke: V.ink, "stroke-width": 1.2 }),
            }),
            text(item.label, { x: cx + 15, y, "font-size": fontSize }),
        ])
        cx += widths[i]
        return part
    })
    return { width: total, svg: g({}, parts) }
}

// ---------------------------------------------------------------------------
// Line chart (Star History, Fork History, Contributor Growth)
// ---------------------------------------------------------------------------

export interface Point {
    x: Date
    y: number
}

export interface Series {
    label: string
    color: string
    points: Point[]
}

export interface LineChartOptions {
    yLabel?: string
    logScale?: boolean
    fill?: boolean
    annotateLast?: boolean
    valueFormat?: (v: number) => string
    showLegend?: boolean
    stepped?: boolean
}

const yTickLabels = (ticks: number[], fmt: (v: number) => string) => ticks.map((t) => fmt(t))

export const lineChart = (c: Canvas, box: Box, series: Series[], o: LineChartOptions = {}) => {
    const fmt = o.valueFormat ?? compact
    const all = series.flatMap((s) => s.points)
    if (!all.length) return emptyState(c, box, "No data yet")

    const minX = Math.min(...all.map((p) => +p.x))
    let maxX = Math.max(...all.map((p) => +p.x))
    if (maxX === minX) maxX = minX + 86_400_000
    const maxY = Math.max(1, ...all.map((p) => p.y))

    const yScale = o.logScale
        ? scaleSymlog().domain([0, maxY]).constant(10)
        : scaleLinear().domain([0, maxY]).nice(5)
    const yTicks = o.logScale ? logTicks(maxY) : (yScale as any).ticks(5).filter((t: number) => Number.isInteger(t))
    const labels = yTickLabels(yTicks, fmt)
    const yLabelPad = o.yLabel ? 20 : 0
    const left = box.x + yLabelPad + Math.max(...labels.map((l) => textWidth(l, TYPE.label))) + 12
    const bottom = box.y + box.h - 24
    // The end label sits above the last point, so reserve headroom for it.
    const top = box.y + (o.annotateLast ? 30 : 8)
    const right = box.x + box.w - (o.annotateLast ? 12 : 4)

    yScale.range([bottom, top])
    const xScale = scaleTime().domain([new Date(minX), new Date(maxX)]).range([left, right])
    const xTicks = xScale.ticks(Math.max(2, Math.min(6, Math.floor((right - left) / 95))))
    const spanDays = (maxX - minX) / 86_400_000
    const xFmt = (d: Date) => (spanDays > 400 ? monthYear(d) : spanDays > 60 ? monthYear(d) : shortDate(d).replace(/, \d{4}$/, ""))

    const axes = g({}, [
        sketchLine(c, left, bottom, right + 4, bottom),
        sketchLine(c, left, bottom, left, top - 4),
        ...yTicks.map((t: number, i: number) =>
            g({}, [
                text(labels[i], { x: left - 9, y: yScale(t) + 4, "font-size": TYPE.label, "text-anchor": "end" }),
                el("path", { d: `M${left - 4},${yScale(t)}H${left}`, style: css({ stroke: V.ink, "stroke-width": 1.5 }) }),
            ])
        ),
        ...xTicks.map((d) =>
            g({}, [
                text(xFmt(d), { x: xScale(d), y: bottom + 18, "font-size": TYPE.label, "text-anchor": "middle" }),
                el("path", { d: `M${xScale(d)},${bottom}V${bottom + 4}`, style: css({ stroke: V.ink, "stroke-width": 1.5 }) }),
            ])
        ),
        o.yLabel
            ? text(o.yLabel, {
                  x: 0,
                  y: 0,
                  "font-size": TYPE.label,
                  "text-anchor": "middle",
                  class: "m",
                  transform: `translate(${box.x + 6},${(top + bottom) / 2}) rotate(-90)`,
              })
            : "",
    ])

    const lineGen = line<Point>()
        .x((p) => xScale(p.x))
        .y((p) => yScale(p.y))
        .curve(curveMonotoneX)
    const areaGen = area<Point>()
        .x((p) => xScale(p.x))
        .y0(bottom)
        .y1((p) => yScale(p.y))
        .curve(curveMonotoneX)

    const paths = series.map((s, i) => {
        const pts = [...s.points].sort((a, b) => +a.x - +b.x)
        return g({}, [
            o.fill ? el("path", { d: areaGen(pts) ?? "", style: css({ fill: c.hatch(s.color, `area${i}`, 7), opacity: 0.55 }) }) : "",
            el("path", {
                d: lineGen(pts) ?? "",
                filter: `url(#${c.filter})`,
                style: css({ fill: "none", stroke: s.color, "stroke-width": 3, "stroke-linejoin": "round", "stroke-linecap": "round" }),
            }),
        ])
    })

    const annotations: string[] = []
    if (o.annotateLast) {
        series.forEach((s) => {
            const last = s.points.reduce((a, b) => (+b.x >= +a.x ? b : a))
            const x = xScale(last.x)
            const y = yScale(last.y)
            const label = fmt(last.y)
            const w = textWidth(label, 14)
            // Growth curves rise towards their last point, so the space above-left of it is free.
            // Keep a gap for the line's sketch wobble, and a background halo for anything that
            // still crosses (e.g. a flat or falling series).
            annotations.push(
                dot(c, x, y, 4.5, s.color),
                text(label, {
                    x: Math.max(left + w + 4, x - 4),
                    y: Math.max(box.y + 14, y - 14),
                    "font-size": 14,
                    "text-anchor": "end",
                    class: "b",
                    style: c.transparent ? undefined : css({ stroke: V.bg, "stroke-width": 4, "stroke-linejoin": "round", "paint-order": "stroke" }),
                })
            )
        })
    }

    const legendSvg =
        o.showLegend && series.length > 1 ? legend(c, left + 12, top + 14, series.map((s) => ({ label: s.label, color: s.color }))).svg : ""

    return g({ class: "rs-line-chart" }, [axes, ...paths, ...annotations, legendSvg])
}

const logTicks = (max: number) => {
    const ticks = [0]
    for (let v = 1; v <= max; v *= 10) ticks.push(v)
    return ticks.filter((t) => t <= max)
}

// ---------------------------------------------------------------------------
// Bar chart (Commit Activity, Issue Pulse, Contributor Growth "new")
// ---------------------------------------------------------------------------

export interface BarBucket {
    date: Date
    values: number[]
    label?: string
}

export interface BarChartOptions {
    colors: string[]
    mode?: "grouped" | "stacked"
    trend?: boolean
    trendColor?: string
    labelEvery?: number
    xFormat?: (d: Date) => string
    valueFormat?: (v: number) => string
}

export const barChart = (c: Canvas, box: Box, buckets: BarBucket[], o: BarChartOptions) => {
    if (!buckets.length) return emptyState(c, box, "No activity yet")
    const fmt = o.valueFormat ?? compact
    const mode = o.mode ?? "grouped"
    const n = buckets[0].values.length
    const maxY = Math.max(
        1,
        ...buckets.map((b) => (mode === "stacked" ? b.values.reduce((a, v) => a + v, 0) : Math.max(...b.values)))
    )
    const yScale = scaleLinear().domain([0, maxY]).nice(4)
    const yTicks = yScale.ticks(4).filter((t) => Number.isInteger(t))
    const labels = yTicks.map(fmt)
    const left = box.x + Math.max(...labels.map((l) => textWidth(l, TYPE.label))) + 12
    const bottom = box.y + box.h - 24
    const top = box.y + 6
    const right = box.x + box.w
    yScale.range([bottom, top])

    const x = scaleBand<number>()
        .domain(buckets.map((_, i) => i))
        .range([left + 4, right])
        .paddingInner(buckets.length > 30 ? 0.22 : 0.3)
        .paddingOuter(0.1)
    const bw = x.bandwidth()
    const wide = bw / (mode === "grouped" ? n : 1) >= 9

    const bars: string[] = []
    buckets.forEach((b, i) => {
        const x0 = x(i) ?? 0
        if (mode === "stacked") {
            let acc = 0
            b.values.forEach((v, si) => {
                if (v <= 0) return
                const y1 = yScale(acc + v)
                const y0 = yScale(acc)
                acc += v
                bars.push(barRect(c, x0, y1, bw, y0 - y1, o.colors[si], wide, `s${si}`))
            })
        } else {
            const sub = bw / n
            b.values.forEach((v, si) => {
                if (v <= 0) return
                const y1 = yScale(v)
                bars.push(barRect(c, x0 + si * sub + (n > 1 ? 1 : 0), y1, sub - (n > 1 ? 2 : 0), bottom - y1, o.colors[si], wide, `s${si}`))
            })
        }
    })

    // Moving-average trend (first series / totals)
    let trend = ""
    if (o.trend && buckets.length >= 6) {
        const totals = buckets.map((b) => (mode === "stacked" ? b.values.reduce((a, v) => a + v, 0) : b.values[0]))
        const win = Math.max(3, Math.round(buckets.length / 10))
        const pts = totals.map((_, i) => {
            const from = Math.max(0, i - win + 1)
            const slice = totals.slice(from, i + 1)
            return [(x(i) ?? 0) + bw / 2, yScale(slice.reduce((a, v) => a + v, 0) / slice.length)] as [number, number]
        })
        const gen = line<[number, number]>().curve(curveMonotoneX)
        trend = el("path", {
            d: gen(pts) ?? "",
            filter: `url(#${c.filter})`,
            style: css({ fill: "none", stroke: o.trendColor ?? V.ink, "stroke-width": 2.2, "stroke-dasharray": "6 5", opacity: 0.8 }),
        })
    }

    const every = o.labelEvery ?? Math.max(1, Math.ceil(buckets.length / Math.max(2, Math.floor((right - left) / 70))))
    const xFmt = o.xFormat ?? ((d: Date) => monthYear(d))
    const axes = g({}, [
        sketchLine(c, left, bottom, right + 2, bottom),
        sketchLine(c, left, bottom, left, top - 4),
        ...yTicks.map((t, i) =>
            text(labels[i], { x: left - 9, y: yScale(t) + 4, "font-size": TYPE.label, "text-anchor": "end" })
        ),
        ...buckets.map((b, i) =>
            i % every === 0
                ? text(b.label ?? xFmt(b.date), {
                      x: (x(i) ?? 0) + bw / 2,
                      y: bottom + 18,
                      "font-size": TYPE.label,
                      "text-anchor": "middle",
                  })
                : ""
        ),
    ])

    return g({ class: "rs-bar-chart" }, [axes, ...bars, trend])
}

const barRect = (c: Canvas, x: number, y: number, w: number, h: number, color: string, wide: boolean, key: string) => {
    if (h <= 0.5) return ""
    if (!wide) {
        return el("rect", { x, y, width: Math.max(1.5, w), height: h, rx: 1.5, filter: `url(#${c.softFilter})`, style: css({ fill: color }) })
    }
    return g({}, [
        el("rect", { x, y, width: w, height: h, rx: 2, filter: `url(#${c.softFilter})`, style: css({ fill: color, opacity: 0.35 }) }),
        el("rect", { x, y, width: w, height: h, rx: 2, style: css({ fill: c.hatch(color, key, 5) }) }),
        el("rect", {
            x,
            y,
            width: w,
            height: h,
            rx: 2,
            filter: `url(#${c.softFilter})`,
            style: css({ fill: "none", stroke: color, "stroke-width": 2 }),
        }),
    ])
}

// ---------------------------------------------------------------------------
// Donut
// ---------------------------------------------------------------------------

export interface Slice {
    label: string
    value: number
    color: string
}

export const donut = (c: Canvas, cx: number, cy: number, r: number, slices: Slice[], thickness = r * 0.42) => {
    const total = slices.reduce((a, s) => a + s.value, 0) || 1
    let angle = 0
    const gen = arc<{ startAngle: number; endAngle: number }>()
        .innerRadius(r - thickness)
        .outerRadius(r)
        .padAngle(slices.length > 1 ? 0.02 : 0)
        .cornerRadius(2)
    const paths = slices.map((s) => {
        const start = angle
        const end = angle + (s.value / total) * Math.PI * 2
        angle = end
        return el("path", {
            d: gen({ startAngle: start, endAngle: end }) ?? "",
            style: css({ fill: s.color, stroke: V.ink, "stroke-width": 1.6 }),
        })
    })
    // NB: the filter lives on an untransformed group so its userSpaceOnUse region matches the canvas.
    return g({ class: "rs-donut", filter: `url(#${c.softFilter})` }, g({ transform: `translate(${cx},${cy})` }, paths))
}

/** Gauge ring 0..1 drawn as a thick sketchy arc. */
export const ring = (c: Canvas, cx: number, cy: number, r: number, ratio: number, color: string, thickness = 12) => {
    const gen = arc<{ startAngle: number; endAngle: number }>()
        .innerRadius(r - thickness)
        .outerRadius(r)
        .cornerRadius(thickness / 2)
    const at = (inner: string) => g({ transform: `translate(${cx},${cy})` }, inner)
    return g({}, [
        g({ filter: `url(#${c.softFilter})` }, at(el("path", { d: gen({ startAngle: 0, endAngle: Math.PI * 2 }) ?? "", style: css({ fill: V.faint }) }))),
        ratio > 0
            ? g(
                  { filter: `url(#${c.filter})` },
                  at(
                      el("path", {
                          d: gen({ startAngle: 0, endAngle: Math.PI * 2 * Math.min(1, ratio) }) ?? "",
                          style: css({ fill: color, stroke: V.ink, "stroke-width": 1.5 }),
                      })
                  )
              )
            : "",
    ])
}

// ---------------------------------------------------------------------------
// Misc
// ---------------------------------------------------------------------------

export const emptyState = (c: Canvas, box: Box, message: string) =>
    g({}, [
        sketchRect(c, box.x + 2, box.y + 2, box.w - 4, box.h - 4, { stroke: V.faint, strokeWidth: 2, rx: 8 }),
        text(message, { x: box.x + box.w / 2, y: box.y + box.h / 2 + 5, "font-size": 16, "text-anchor": "middle", class: "m" }),
    ])

/** Section caption, small muted text. */
export const caption = (x: number, y: number, s: string, maxWidth = Infinity, anchor: "start" | "middle" | "end" = "start") =>
    text(truncate(s, maxWidth, TYPE.label), { x, y, "font-size": TYPE.label, "text-anchor": anchor, class: "m" })
