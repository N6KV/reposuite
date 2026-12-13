/**
 * Smoke test: renders every widget with demo data across themes, widths and
 * widget options, and checks that each result is well-formed SVG.
 *   pnpm test
 */
import { JSDOM } from "jsdom"
import { WIDGETS, renderWidget, buildSamples, SAMPLE_REPO, renderError, allParams } from "../../shared/widgets/index.js"
import { DEFAULT_COMMON } from "../../shared/widgets/core/canvas.js"

const samples = buildSamples()
let checked = 0
const failures: string[] = []

const check = (label: string, svg: string) => {
    checked++
    try {
        const dom = new JSDOM(svg, { contentType: "image/svg+xml" })
        const root = dom.window.document.documentElement
        if (root.nodeName !== "svg") throw new Error(`root is <${root.nodeName}>`)
        if (root.querySelector("parsererror")) throw new Error("parser error")
        if (/NaN|undefined|Infinity/.test(svg.replace(/data:[^"]+/g, ""))) throw new Error("contains NaN/undefined/Infinity")
    } catch (e) {
        failures.push(`${label}: ${(e as Error).message}`)
    }
}

for (const w of WIDGETS) {
    const data = w.sample(samples)
    for (const theme of ["light", "dark", "auto"]) {
        for (const width of ["340", "600", "1000"]) {
            check(`${w.id} ${theme} ${width}`, renderWidget(w, SAMPLE_REPO, data, { theme, width }))
        }
    }
    // Exercise every enum option and boolean flag once.
    for (const spec of allParams(w)) {
        if (spec.type === "enum") spec.options!.forEach((o) => check(`${w.id} ${spec.key}=${o}`, renderWidget(w, SAMPLE_REPO, data, { [spec.key]: o })))
        if (spec.type === "boolean") check(`${w.id} ${spec.key}`, renderWidget(w, SAMPLE_REPO, data, { [spec.key]: "true" }))
    }
    check(`${w.id} empty-ish title`, renderWidget(w, `<script>&"x"`, data, { title: `<b>&</b>` }))
}
// Empty / brand-new repositories
const now = new Date().toISOString()
const empty: Record<string, unknown> = {
    stars: { points: [], total: 0 },
    forks: { points: [{ date: now, count: 0 }], total: 0 },
    repo: { ...samples.overview, description: null, language: null, license: null, topics: [] },
    contributors: { totalContributors: 0, totalContributions: 0, contributors: [] },
    "contributor-growth": { firstContributions: [], capped: false, totalContributors: 0 },
    "contributor-activity": { weeks: [] },
    issues: { open: 0, closed: 0, weekly: [], medianCloseHours: null, medianFirstResponseHours: null, sampleSize: 0 },
    languages: { languages: [] },
    releases: { total: 0, source: "tags", releases: [] },
    commits: { period: "week", buckets: [], allTime: null },
    health: { ...samples.health, commits90d: 0, commitsYear: 0, releaseDates: [], openIssues: 0, closedIssues: 0, firstResponseHours: [], authorCommits: {}, stars30: 0, stars: 0 },
}
for (const w of WIDGETS) {
    for (const mode of [{}, { mode: "new" }]) check(`${w.id} empty ${JSON.stringify(mode)}`, renderWidget(w, "new/repo", empty[w.id], mode))
}
check("error card", renderError("Oops", "Something & <broke>", { ...DEFAULT_COMMON }))

if (failures.length) {
    console.error(`✗ ${failures.length}/${checked} renders failed:\n  ${failures.join("\n  ")}`)
    process.exit(1)
}
console.log(`✓ ${checked} renders are well-formed SVG`)
