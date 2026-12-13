/**
 * Tiny, dependency-free SVG string helpers.
 *
 * Every RepoSuite widget is rendered as a plain string so the exact same
 * renderer runs on the API server (Node) and in the website (browser) without
 * JSDOM or a virtual DOM.
 */

export type Attrs = Record<string, string | number | boolean | null | undefined>

export const escapeXml = (value: unknown): string =>
    String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;")

const round = (v: number) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100))

export const attrs = (a: Attrs): string =>
    Object.entries(a)
        .filter(([, v]) => v !== undefined && v !== null && v !== false)
        .map(([k, v]) => (v === true ? k : `${k}="${typeof v === "number" ? round(v) : escapeXml(v)}"`))
        .join(" ")

/** Build an element string. `children` is raw (already escaped) SVG. */
export const el = (tag: string, a: Attrs = {}, children?: string | string[]): string => {
    const at = attrs(a)
    const open = at ? `<${tag} ${at}` : `<${tag}`
    if (children === undefined || (Array.isArray(children) && children.length === 0)) return `${open}/>`
    return `${open}>${Array.isArray(children) ? children.join("") : children}</${tag}>`
}

export const g = (a: Attrs, children: string | string[]) => el("g", a, children)

/** Text element; content is escaped. */
export const text = (content: string | number, a: Attrs = {}) => el("text", a, escapeXml(content))

/** Compose an inline `style` attribute from CSS-ish declarations, skipping empty values. */
export const css = (decl: Record<string, string | number | undefined | null>): string =>
    Object.entries(decl)
        .filter(([, v]) => v !== undefined && v !== null && v !== "")
        .map(([k, v]) => `${k}:${v}`)
        .join(";")

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** Deterministic PRNG (mulberry32) so sketch jitter is stable between renders (good for caching). */
export const seededRandom = (seed: number) => {
    let a = seed >>> 0
    return () => {
        a = (a + 0x6d2b79f5) >>> 0
        let t = a
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

export const hashString = (s: string): number => {
    let h = 2166136261
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i)
        h = Math.imul(h, 16777619)
    }
    return h >>> 0
}

/**
 * Rough text width for the xkcd font. Good enough for layout decisions
 * (truncation, column sizing); the font averages ~0.56em per glyph.
 */
export const textWidth = (s: string, fontSize: number) => {
    let units = 0
    for (const ch of s) {
        if (/[il.,:;'|!]/.test(ch)) units += 0.3
        else if (/[mwMW@]/.test(ch)) units += 0.85
        else if (/[A-Z0-9]/.test(ch)) units += 0.62
        else if (ch === " ") units += 0.3
        else if (ch.charCodeAt(0) > 0x2e80) units += 1
        else units += 0.54
    }
    return units * fontSize
}

export const truncate = (s: string, maxWidth: number, fontSize: number): string => {
    if (textWidth(s, fontSize) <= maxWidth) return s
    let out = s
    while (out.length > 1 && textWidth(out + "…", fontSize) > maxWidth) out = out.slice(0, -1)
    return out.trimEnd() + "…"
}

/** Greedy word wrap into at most `maxLines` lines. */
export const wrap = (s: string, maxWidth: number, fontSize: number, maxLines = 2): string[] => {
    const words = s.split(/\s+/).filter(Boolean)
    const lines: string[] = []
    let current = ""
    for (const w of words) {
        const candidate = current ? `${current} ${w}` : w
        if (textWidth(candidate, fontSize) <= maxWidth || !current) {
            current = candidate
        } else {
            lines.push(current)
            current = w
            if (lines.length === maxLines) break
        }
    }
    if (lines.length < maxLines && current) lines.push(current)
    const consumed = lines.join(" ").length
    if (consumed < s.trim().length) {
        lines[lines.length - 1] = truncate(lines[lines.length - 1] + "…", maxWidth, fontSize)
    }
    return lines.map((l) => truncate(l, maxWidth, fontSize))
}
