const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const DAY_MS = 86_400_000

/** 1234 → "1.2k", 1_250_000 → "1.25M" */
export const compact = (n: number): string => {
    const abs = Math.abs(n)
    const sign = n < 0 ? "-" : ""
    const fmt = (v: number, suffix: string) => {
        const digits = v >= 100 ? 0 : v >= 10 ? 1 : 2
        return sign + String(Number(v.toFixed(digits))) + suffix
    }
    if (abs >= 1e9) return fmt(abs / 1e9, "B")
    if (abs >= 1e6) return fmt(abs / 1e6, "M")
    if (abs >= 1e4) return fmt(abs / 1e3, "k")
    if (abs >= 1e3) return fmt(abs / 1e3, "k")
    return sign + String(Math.round(abs))
}

/** 1234567 → "1,234,567" */
export const grouped = (n: number): string => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")

export const percent = (ratio: number, digits = 1): string => {
    const v = ratio * 100
    if (v > 0 && v < 0.1) return "<0.1%"
    return `${Number(v.toFixed(digits))}%`
}

export const shortDate = (d: Date | string | number): string => {
    const date = new Date(d)
    return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`
}

export const monthYear = (d: Date | string | number): string => {
    const date = new Date(d)
    return `${MONTHS[date.getUTCMonth()]} '${String(date.getUTCFullYear()).slice(2)}`
}

export const monthName = (monthIndex: number) => MONTHS[monthIndex]

export const daysBetween = (a: Date | string | number, b: Date | string | number = Date.now()) =>
    Math.max(0, (new Date(b).getTime() - new Date(a).getTime()) / DAY_MS)

/** Human friendly "3d ago" / "2mo ago" / "1y ago" */
export const ago = (d: Date | string | number, now: number = Date.now()): string => {
    const days = daysBetween(d, now)
    if (days < 1 / 24) return "just now"
    if (days < 1) return `${Math.max(1, Math.round(days * 24))}h ago`
    if (days < 30) return `${Math.round(days)}d ago`
    if (days < 365) return `${Math.round(days / 30.4)}mo ago`
    return `${Number((days / 365.25).toFixed(1))}y ago`
}

/** Age of something: "4y 2mo", "7mo", "12d" */
export const age = (d: Date | string | number, now: number = Date.now()): string => {
    const days = daysBetween(d, now)
    if (days < 31) return `${Math.max(1, Math.round(days))}d`
    const months = Math.floor(days / 30.44)
    const years = Math.floor(months / 12)
    const rest = months % 12
    if (years === 0) return `${months}mo`
    return rest ? `${years}y ${rest}mo` : `${years}y`
}

/** Duration given in hours: "45m", "6h", "3.5d", "2mo" */
export const duration = (hours: number): string => {
    if (!isFinite(hours)) return "–"
    if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m`
    if (hours < 48) return `${Number(hours.toFixed(hours < 10 ? 1 : 0))}h`
    const days = hours / 24
    if (days < 60) return `${Number(days.toFixed(days < 10 ? 1 : 0))}d`
    return `${Number((days / 30.4).toFixed(1))}mo`
}

export const median = (values: number[]): number => {
    if (!values.length) return NaN
    const s = [...values].sort((a, b) => a - b)
    const mid = Math.floor(s.length / 2)
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

export const DAY = DAY_MS
