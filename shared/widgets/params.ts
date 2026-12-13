/**
 * URL parameter schema shared by the API (parsing / validation / cache keys)
 * and the website (configurator controls, docs tables).
 */
import { CommonOptions, DEFAULT_COMMON } from "./core/canvas"

export type ParamType = "enum" | "number" | "boolean" | "string" | "color"

export interface ParamSpec {
    key: string
    type: ParamType
    label: string
    description: string
    default: string | number | boolean | undefined
    options?: string[]
    min?: number
    max?: number
    step?: number
}

export type RawParams = Record<string, string | undefined>
export type ParsedParams = Record<string, string | number | boolean | undefined>

export const COMMON_PARAMS: ParamSpec[] = [
    { key: "theme", type: "enum", label: "Theme", description: "Colour theme. `auto` follows the viewer's light/dark preference.", default: "light", options: ["light", "dark", "auto"] },
    { key: "transparent", type: "boolean", label: "Transparent", description: "No background fill, so the widget blends into the page like the original Star History embeds. Pair it with `theme=auto` or the light/dark `<picture>` snippet.", default: false },
    { key: "hide_border", type: "boolean", label: "Hide border", description: "Remove the sketchy frame around the card.", default: false },
    { key: "width", type: "number", label: "Width", description: "Widget width in pixels. Layouts adapt to the width.", default: undefined, min: 320, max: 1200, step: 10 },
    { key: "title", type: "string", label: "Title", description: "Override the widget title.", default: undefined },
    { key: "hide_title", type: "boolean", label: "Hide title", description: "Hide the header row (title + repository).", default: false },
    { key: "accent", type: "color", label: "Accent", description: "Accent colour as hex without `#` (e.g. `dd4528`).", default: undefined },
    { key: "bg", type: "color", label: "Background", description: "Background colour as hex without `#`.", default: undefined },
    { key: "hide_attribution", type: "boolean", label: "Hide attribution", description: "Hide the small RepoSuite mark.", default: false },
    { key: "font", type: "boolean", label: "Embed font", description: "Embed the xkcd font (≈70 KB). Disable for a lighter SVG that falls back to a cursive system font.", default: true },
]

const truthy = (v: string) => v === "" || v === "1" || v.toLowerCase() === "true" || v.toLowerCase() === "yes"

export const parseParam = (spec: ParamSpec, raw: string | undefined): string | number | boolean | undefined => {
    if (raw === undefined || raw === null) return spec.default
    switch (spec.type) {
        case "boolean":
            return truthy(String(raw))
        case "number": {
            const n = Number(raw)
            if (!isFinite(n)) return spec.default
            const clamped = Math.min(spec.max ?? Infinity, Math.max(spec.min ?? -Infinity, n))
            return Math.round(clamped)
        }
        case "enum": {
            const v = String(raw).toLowerCase()
            return spec.options?.includes(v) ? v : spec.default
        }
        case "color": {
            const v = String(raw).replace(/^#/, "")
            return /^[0-9a-f]{3,8}$/i.test(v) ? v.toLowerCase() : spec.default
        }
        default: {
            const v = String(raw).trim().slice(0, 60)
            return v || spec.default
        }
    }
}

export const parseParams = (specs: ParamSpec[], raw: RawParams): ParsedParams => {
    const out: ParsedParams = {}
    for (const spec of specs) out[spec.key] = parseParam(spec, raw[spec.key])
    return out
}

/** Canonical, order-independent key of the non-default params (for caching). */
export const canonicalQuery = (specs: ParamSpec[], parsed: ParsedParams): string =>
    specs
        .filter((s) => parsed[s.key] !== undefined && parsed[s.key] !== s.default)
        .map((s) => `${s.key}=${encodeURIComponent(String(parsed[s.key]))}`)
        .sort()
        .join("&")

export const toCommonOptions = (p: ParsedParams, defaultWidth: number): CommonOptions => ({
    ...DEFAULT_COMMON,
    theme: (p.theme as CommonOptions["theme"]) ?? "light",
    width: (p.width as number | undefined) ?? defaultWidth,
    height: p.height as number | undefined,
    title: p.title as string | undefined,
    hideTitle: Boolean(p.hide_title),
    hideBorder: Boolean(p.hide_border),
    transparent: Boolean(p.transparent),
    hideAttribution: Boolean(p.hide_attribution),
    font: p.font !== false,
    accent: p.accent as string | undefined,
    bg: p.bg as string | undefined,
    heat: p.color as string | undefined,
})
