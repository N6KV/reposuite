/**
 * The shared widget "canvas": root <svg>, design tokens, embedded xkcd font,
 * the sketch (xkcdify) filters from the original Star History charts, the card
 * frame, header and the RepoSuite attribution footer.
 *
 * Every widget renders its body into a Canvas, which guarantees an identical
 * frame, typography and theme handling across the whole suite.
 */
import { xkcdFontUrl } from "../../packages/utils/fontData"
import { el, g, text, escapeXml, hashString, truncate, css } from "./svg"
import { themeCss, V, FONT_STACK, TYPE, SPACE, ThemeName, ThemeOverrides } from "./theme"
import { icon, IconName, logoMark } from "./icons"

export interface CommonOptions extends ThemeOverrides {
    theme: ThemeName
    width: number
    height?: number
    title?: string
    hideTitle: boolean
    hideBorder: boolean
    transparent: boolean
    hideAttribution: boolean
    /** Embed the xkcd web font (default). Disable for smaller SVGs. */
    font: boolean
}

export const DEFAULT_COMMON: CommonOptions = {
    theme: "light",
    width: 600,
    hideTitle: false,
    hideBorder: false,
    transparent: false,
    hideAttribution: false,
    font: true,
}

export interface Box {
    x: number
    y: number
    w: number
    h: number
}

export interface CanvasSpec {
    widget: string
    title: string
    icon: IconName
    /** Right-aligned label in the header, usually "owner/repo". */
    label?: string
    width: number
    height: number
    options: CommonOptions
}

export class Canvas {
    readonly id: string
    readonly width: number
    readonly height: number
    readonly filter: string
    readonly softFilter: string
    readonly content: Box
    /** True when the card has no background fill (the page shows through). */
    readonly transparent: boolean
    private defs: string[] = []
    private registered = new Set<string>()

    constructor(private spec: CanvasSpec) {
        const { options } = spec
        this.transparent = options.transparent
        this.width = Math.round(spec.width)
        this.height = Math.round(spec.height)
        // Deterministic id → stable output for caching, unique enough to inline many widgets on one page.
        this.id = `rs${hashString(`${spec.widget}|${spec.label}|${this.width}x${this.height}|${options.theme}`).toString(36)}`
        this.filter = `${this.id}-x`
        this.softFilter = `${this.id}-xs`
        const top = options.hideTitle ? SPACE.pad : SPACE.header
        const bottom = options.hideAttribution ? SPACE.pad - 4 : SPACE.footer
        this.content = {
            x: SPACE.pad,
            y: top,
            w: this.width - SPACE.pad * 2,
            h: this.height - top - bottom,
        }
    }

    /** Diagonal hatch pattern in the given colour, returns a `url(#…)` reference. */
    hatch(color: string, key: string, spacing = 5, angle = 45): string {
        const pid = `${this.id}-h-${key}`
        if (!this.registered.has(pid)) {
            this.registered.add(pid)
            this.defs.push(
                el(
                    "pattern",
                    {
                        id: pid,
                        patternUnits: "userSpaceOnUse",
                        width: spacing,
                        height: spacing,
                        patternTransform: `rotate(${angle})`,
                    },
                    el("line", { x1: 0, y1: 0, x2: 0, y2: spacing, style: `stroke:${color};stroke-width:1.6;opacity:.75` })
                )
            )
        }
        return `url(#${pid})`
    }

    /** Circular clip path (for avatars), returns the id. */
    circleClip(key: string, cx: number, cy: number, r: number): string {
        const cid = `${this.id}-c-${key}`
        if (!this.registered.has(cid)) {
            this.registered.add(cid)
            this.defs.push(el("clipPath", { id: cid }, el("circle", { cx, cy, r })))
        }
        return cid
    }

    addDef(raw: string) {
        this.defs.push(raw)
    }

    render(body: string | string[]): string {
        const { spec, width: W, height: H, id } = this
        const { options } = spec
        const root = `.${id}`

        const style = [
            themeCss(root, options.theme, options),
            options.font ? `@font-face{font-family:"xkcd";src:url(${xkcdFontUrl}) format("woff")}` : "",
            `${root}{font-family:${FONT_STACK}}`,
            `${root} text{fill:${V.ink}}`,
            `${root} .m{fill:${V.muted}}`,
            `${root} .b{font-weight:bold}`,
        ].join("")

        const sketch = (fid: string, scale: number, freq: number) =>
            el(
                "filter",
                { id: fid, filterUnits: "userSpaceOnUse", x: -10, y: -10, width: W + 20, height: H + 20 },
                [
                    el("feTurbulence", { type: "fractalNoise", baseFrequency: freq, result: "noise" }),
                    el("feDisplacementMap", {
                        scale,
                        xChannelSelector: "R",
                        yChannelSelector: "G",
                        in: "SourceGraphic",
                        in2: "noise",
                    }),
                ]
            )

        const defs = el("defs", {}, [
            el("style", {}, style),
            // Same parameters as the original Star History `xkcdify` filter.
            sketch(this.filter, 5, 0.05),
            sketch(this.softFilter, 2.5, 0.05),
            ...this.defs,
        ])

        // --- Card background + sketchy frame ---
        const inset = 4
        let card = ""
        if (!options.hideBorder || !options.transparent) {
            card = el("rect", {
                x: inset,
                y: inset,
                width: W - inset * 2,
                height: H - inset * 2,
                rx: 6,
                ry: 6,
                filter: options.hideBorder ? undefined : `url(#${this.filter})`,
                style: css({
                    fill: options.transparent ? "none" : V.bg,
                    stroke: options.hideBorder ? "none" : V.ink,
                    "stroke-width": 2,
                }),
            })
        }

        // --- Header ---
        let header = ""
        if (!options.hideTitle) {
            const title = options.title ?? spec.title
            const labelMax = W - SPACE.pad * 2 - 40 - Math.min(260, title.length * 12)
            const label = spec.label ? truncate(spec.label, Math.max(80, labelMax), 13) : ""
            header = g({ class: "rs-header" }, [
                icon(spec.icon, SPACE.pad, 17, 24, V.accent, this.softFilter),
                text(truncate(title, W - SPACE.pad * 2 - 40 - (label ? label.length * 7 : 0), TYPE.title), {
                    x: SPACE.pad + 34,
                    y: 37,
                    "font-size": TYPE.title,
                }),
                label ? text(label, { x: W - SPACE.pad, y: 36, "font-size": 13, "text-anchor": "end", class: "m" }) : "",
            ])
        }

        // --- Attribution ---
        let footer = ""
        if (!options.hideAttribution) {
            footer = g({ class: "rs-attribution", opacity: 0.85 }, [
                logoMark(W - SPACE.pad - 74, H - 23, 13, V.muted, V.accent),
                text("RepoSuite", { x: W - SPACE.pad, y: H - 12.5, "font-size": TYPE.small, "text-anchor": "end", class: "m" }),
            ])
        }

        return (
            `<svg xmlns="http://www.w3.org/2000/svg" ` +
            `width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" class="${id}" role="img" ` +
            `aria-label="${escapeXml(`${options.title ?? spec.title}${spec.label ? ` – ${spec.label}` : ""}`)}">` +
            `<title>${escapeXml(`${options.title ?? spec.title}${spec.label ? ` · ${spec.label}` : ""} · RepoSuite`)}</title>` +
            defs +
            card +
            header +
            (Array.isArray(body) ? body.join("") : body) +
            footer +
            `</svg>`
        )
    }
}
