/**
 * Generates the README visuals in `assets/widgets/` and the header banner.
 *
 *   pnpm examples                      # demo data (no GitHub calls)
 *   GITHUB_TOKEN=… pnpm examples --repo owner/repo   # live data for one repo
 *
 * Every example uses theme=auto so it follows the reader's colour scheme.
 */
import fs from "fs"
import path from "path"
import { WIDGETS, renderWidget, buildSamples, SAMPLE_REPO } from "../../shared/widgets/index.js"
import { Canvas, DEFAULT_COMMON } from "../../shared/widgets/core/canvas.js"
import { lineChart } from "../../shared/widgets/core/components.js"
import { V } from "../../shared/widgets/core/theme.js"
import { text, g } from "../../shared/widgets/core/svg.js"
import { icon, IconName, logoMark } from "../../shared/widgets/core/icons.js"

const outDir = path.resolve(process.cwd(), "../assets/widgets")
fs.mkdirSync(outDir, { recursive: true })

const args = process.argv.slice(2)
const repoArg = args.includes("--repo") ? args[args.indexOf("--repo") + 1] : null

const main = async () => {
    let load: (id: string) => Promise<unknown>
    let repo = SAMPLE_REPO
    if (repoArg) {
        const { initTokenFromEnv } = await import("../token.js")
        const { LOADERS } = await import("../github/loaders.js")
        await initTokenFromEnv()
        repo = repoArg
        load = (id) => (LOADERS as any)[id](repoArg.toLowerCase(), { limit: 8 })
    } else {
        const samples = buildSamples()
        load = async (id) => WIDGETS.find((w) => w.id === id)!.sample(samples)
    }

    for (const w of WIDGETS) {
        try {
            const data = await load(w.id)
            fs.writeFileSync(path.join(outDir, `${w.id}.svg`), renderWidget(w, repo, data, { theme: "auto" }))
            console.log(`✓ ${w.id}`)
        } catch (e) {
            console.error(`✗ ${w.id}: ${(e as Error).message}`)
        }
    }

    fs.writeFileSync(path.resolve(outDir, "../reposuite-banner.svg"), banner())
    console.log("✓ banner")
}

/** The README header: logo, tagline and a little doodle of the suite. */
const banner = () => {
    const W = 900
    const H = 260
    const c = new Canvas({
        widget: "banner",
        title: "",
        icon: "star",
        width: W,
        height: H,
        options: { ...DEFAULT_COMMON, theme: "auto", width: W, hideTitle: true, hideAttribution: true },
    })
    const samples = buildSamples()
    const pts = samples.stars.points.map((p) => ({ x: new Date(p.date), y: p.count }))
    const icons: IconName[] = ["star", "code", "people", "trend", "grid", "fork", "pulse", "pie", "tag", "commit", "shield"]
    return c.render([
        // mark
        g({}, [
            g({ filter: `url(#${c.softFilter})` }, logoMark(40, 58, 60, V.ink, V.accent)),
            text("RepoSuite", { x: 114, y: 110, "font-size": 64 }),
            text("hand-drawn GitHub README widgets", { x: 44, y: 156, "font-size": 22, class: "m" }),
        ]),
        ...icons.map((name, i) => icon(name, 44 + i * 36, 178, 24, V.s(i), c.softFilter)),
        text("11 widgets · light, dark & auto themes · one URL each", { x: 44, y: 236, "font-size": 15, class: "m" }),
        lineChart(c, { x: 540, y: 40, w: 330, h: 190 }, [{ label: "stars", color: V.s(0), points: pts }], { annotateLast: true }),
    ])
}

main()
