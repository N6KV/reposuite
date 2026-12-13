/**
 * Hand-drawn style icons on a 24×24 grid. They are stroked (not filled) so the
 * xkcdify filter gives them the same wobbly pen look as the charts.
 */
import { el, g } from "./svg"

export type IconName =
    | "star"
    | "fork"
    | "eye"
    | "issue"
    | "pr"
    | "code"
    | "clock"
    | "refresh"
    | "tag"
    | "commit"
    | "people"
    | "pulse"
    | "pie"
    | "calendar"
    | "shield"
    | "grid"
    | "trend"
    | "scale"
    | "check"
    | "rocket"

const P: Record<IconName, string[]> = {
    star: ["M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"],
    fork: [
        "M6 3.5a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z",
        "M18 3.5a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z",
        "M12 16.1a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z",
        "M6 8v1.5c0 1.6 1.2 2.6 2.8 2.6h6.4c1.6 0 2.8-1 2.8-2.6V8M12 12.1v4",
    ],
    eye: ["M1.8 12S5.6 5 12 5s10.2 7 10.2 7-3.8 7-10.2 7S1.8 12 1.8 12z", "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"],
    issue: ["M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19z", "M12 10.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8z"],
    pr: [
        "M6 3a2.2 2.2 0 1 0 0 4.4A2.2 2.2 0 0 0 6 3zM6 16.6A2.2 2.2 0 1 0 6 21a2.2 2.2 0 0 0 0-4.4zM18 16.6a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z",
        "M6 7.4v9.2M18 16.6V9c0-1.6-1-2.6-2.6-2.6H11M13.5 4l-2.6 2.4 2.6 2.4",
    ],
    code: ["M8.5 6.5L3 12l5.5 5.5M15.5 6.5L21 12l-5.5 5.5M13.6 4.5l-3.2 15"],
    clock: ["M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19z", "M12 6.5V12l3.8 2.4"],
    refresh: ["M20 11a8 8 0 0 0-14.6-4.3M4 13a8 8 0 0 0 14.6 4.3", "M5 3v4h4M19 21v-4h-4"],
    tag: ["M3 3h8.5L21 12.5 12.5 21 3 11.5z", "M7.6 6.2a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8z"],
    commit: ["M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6z", "M1.5 12h6.7M15.8 12h6.7"],
    people: [
        "M9 4a3.6 3.6 0 1 0 0 7.2A3.6 3.6 0 0 0 9 4z",
        "M2.5 20.5c0-3.6 2.9-6.4 6.5-6.4s6.5 2.8 6.5 6.4",
        "M16 4.4a3.3 3.3 0 0 1 0 6.4M18 14.4c2.2.7 3.6 3 3.6 5.8",
    ],
    pulse: ["M2 12.5h4.5l2.5-6.5 4 13 3-9 1.6 2.5H22"],
    pie: ["M12 2.5v9.5h9.5", "M21.5 12A9.5 9.5 0 1 1 12 2.5"],
    calendar: ["M3.5 5.5h17v15h-17z", "M3.5 10h17M8 3v4M16 3v4"],
    shield: ["M12 2.5l8 3.2v5.8c0 5-3.4 8.8-8 10-4.6-1.2-8-5-8-10V5.7z", "M8.3 12.2l2.6 2.6 4.9-5.2"],
    grid: ["M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"],
    trend: ["M2.5 18.5l6-6 4 4 9-9", "M15.5 7.5h6v6"],
    scale: ["M12 3v18M5 21h14M4 7h16", "M4 7l-2.5 6a3 3 0 0 0 5 0zM20 7l-2.5 6a3 3 0 0 0 5 0z"],
    check: ["M4 12.5l5 5L20 6.5"],
    rocket: [
        "M12 2.5c3.5 2.2 5.2 6 4.6 10.4L14 16h-4l-2.6-3.1C6.8 8.5 8.5 4.7 12 2.5z",
        "M10 16l-1.6 4.5L12 19l3.6 1.5L14 16M12 7.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z",
    ],
}

/**
 * Draw an icon at (x, y) with the given box size.
 * `color` is any CSS colour (usually a var(--rs-*) token).
 */
export const icon = (name: IconName, x: number, y: number, size: number, color: string, filterId?: string): string => {
    const s = size / 24
    const strokeWidth = Math.max(1.4, 1.8 / Math.max(s, 0.6))
    // The filter sits on an untransformed wrapper so its userSpaceOnUse region is the whole canvas.
    return g(
        { filter: filterId ? `url(#${filterId})` : undefined },
        g(
            {
                transform: `translate(${x},${y}) scale(${Number(s.toFixed(3))})`,
                style: `fill:none;stroke:${color};stroke-width:${strokeWidth};stroke-linecap:round;stroke-linejoin:round`,
            },
            P[name].map((d) => el("path", { d }))
        )
    )
}

/** The RepoSuite mark: a tiny sketched bar chart in a rounded square. */
export const logoMark = (x: number, y: number, size: number, ink: string, accent: string) => {
    const s = size / 24
    return g({ transform: `translate(${x},${y}) scale(${Number(s.toFixed(3))})` }, [
        el("rect", { x: 1.5, y: 1.5, width: 21, height: 21, rx: 5, style: `fill:none;stroke:${ink};stroke-width:2` }),
        el("path", { d: "M7 17v-4M12 17V7M17 17v-7", style: `fill:none;stroke:${accent};stroke-width:2.6;stroke-linecap:round` }),
    ])
}
