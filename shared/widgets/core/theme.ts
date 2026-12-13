/**
 * RepoSuite design tokens.
 *
 * The palette extends the original Star History colours (`shared/packages/types.tsx`)
 * so every widget keeps the same xkcd look. Colours are emitted as CSS custom
 * properties scoped to the widget root, which is what makes `theme=auto`
 * possible: a single SVG carries both palettes and switches with
 * `prefers-color-scheme` (GitHub honours this for README images).
 */
import { colors, darkColors } from "../../packages/types"

export type ThemeName = "light" | "dark" | "auto"

export interface Palette {
    bg: string
    ink: string // primary strokes + text
    muted: string // secondary text
    faint: string // gridlines, tracks, empty cells
    card: string // subtle fills inside the card
    series: string[]
    heat: string[] // 5-step ramp for heatmaps (0 = empty)
    good: string
    warn: string
    bad: string
}

export const LIGHT: Palette = {
    bg: "#ffffff",
    ink: "#000000",
    muted: "#666666",
    faint: "#e4e4e4",
    card: "#f6f6f6",
    series: colors.slice(0, 10),
    heat: ["#ebedf0", "#ffd9c7", "#f9a27f", "#ea6b45", "#dd4528"],
    good: "#4ab74e",
    warn: "#f19839",
    bad: "#dd4528",
}

export const DARK: Palette = {
    bg: "#0d1117",
    ink: "#ffffff",
    muted: "#9aa4af",
    faint: "#2b313a",
    card: "#161b22",
    series: darkColors.slice(0, 10),
    heat: ["#161b22", "#5a2a26", "#94402f", "#d65a3c", "#ff6b6b"],
    good: "#1dd1a1",
    warn: "#feca57",
    bad: "#ff6b6b",
}

/** Alternative heatmap ramps selectable with `?color=` */
export const HEAT_RAMPS: Record<string, { light: string[]; dark: string[] }> = {
    red: { light: LIGHT.heat, dark: DARK.heat },
    green: {
        light: ["#ebedf0", "#c6e48b", "#7bc96f", "#4ab74e", "#196127"],
        dark: ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"],
    },
    blue: {
        light: ["#ebedf0", "#c4e4f6", "#7cc4ea", "#28a3dd", "#1b6f99"],
        dark: ["#161b22", "#0b3954", "#14618c", "#2a8fd0", "#48dbfb"],
    },
    purple: {
        light: ["#ebedf0", "#ddd2f0", "#b9a4de", "#9179c0", "#5e4596"],
        dark: ["#161b22", "#3a2d5c", "#5b4590", "#8a6fd1", "#b388ff"],
    },
    yellow: {
        light: ["#ebedf0", "#fbf0b8", "#f6e27e", "#f3db52", "#c9a915"],
        dark: ["#161b22", "#4a3f12", "#7a661a", "#c9a915", "#feca57"],
    },
}

/** CSS variable references used by renderers. */
export const V = {
    bg: "var(--rs-bg)",
    ink: "var(--rs-ink)",
    muted: "var(--rs-muted)",
    faint: "var(--rs-faint)",
    card: "var(--rs-card)",
    good: "var(--rs-good)",
    warn: "var(--rs-warn)",
    bad: "var(--rs-bad)",
    accent: "var(--rs-accent)",
    s: (i: number) => `var(--rs-s${i % 10})`,
    heat: (i: number) => `var(--rs-h${i})`,
}

export interface ThemeOverrides {
    accent?: string // hex without '#'
    bg?: string
    ink?: string
    heat?: string
}

const hex = (v?: string) => (v && /^[0-9a-f]{3,8}$/i.test(v) ? `#${v}` : undefined)

const paletteVars = (p: Palette, o: ThemeOverrides, mode: "light" | "dark") => {
    const ramp = o.heat && HEAT_RAMPS[o.heat] ? HEAT_RAMPS[o.heat][mode] : p.heat
    const vars: Record<string, string> = {
        "--rs-bg": hex(o.bg) ?? p.bg,
        "--rs-ink": hex(o.ink) ?? p.ink,
        "--rs-muted": p.muted,
        "--rs-faint": p.faint,
        "--rs-card": p.card,
        "--rs-good": p.good,
        "--rs-warn": p.warn,
        "--rs-bad": p.bad,
        "--rs-accent": hex(o.accent) ?? p.series[0],
    }
    p.series.forEach((c, i) => (vars[`--rs-s${i}`] = i === 0 && hex(o.accent) ? (hex(o.accent) as string) : c))
    ramp.forEach((c, i) => (vars[`--rs-h${i}`] = c))
    return Object.entries(vars)
        .map(([k, v]) => `${k}:${v}`)
        .join(";")
}

/** Returns the CSS block that defines all tokens for the given root selector. */
export const themeCss = (rootSelector: string, theme: ThemeName, o: ThemeOverrides = {}): string => {
    if (theme === "dark") return `${rootSelector}{${paletteVars(DARK, o, "dark")}}`
    if (theme === "light") return `${rootSelector}{${paletteVars(LIGHT, o, "light")}}`
    return (
        `${rootSelector}{${paletteVars(LIGHT, o, "light")}}` +
        `@media (prefers-color-scheme: dark){${rootSelector}{${paletteVars(DARK, o, "dark")}}}`
    )
}

export const FONT_STACK = `xkcd, "Comic Neue", "Comic Sans MS", cursive`

/** Typography scale shared by every widget. */
export const TYPE = {
    title: 22,
    stat: 22,
    body: 14,
    label: 12,
    small: 11,
}

export const SPACE = {
    pad: 22,
    header: 58,
    footer: 30,
}
