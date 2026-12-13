/* eslint-disable @next/next/no-img-element */
import Link from "next/link"
import { useRouter } from "next/router"
import type { NextPage } from "next"
import { SiteLayout } from "../components/site/Layout"
import { WidgetPreview, RepoForm, CopyButton } from "../components/site/Widgets"
import { WIDGETS, getWidget } from "../helpers/reposuite"

const FEATURES = [
    {
        icon: "fa-pen-nib",
        title: "Hand-drawn, on purpose",
        text: "Every widget shares the xkcd look of the original Star History charts: wobbly strokes, sketchy hatches and the xkcd font.",
    },
    {
        icon: "fa-circle-half-stroke",
        title: "Light, dark & auto",
        text: "theme=auto ships both palettes in one SVG and follows the reader's colour scheme. Override accent and background colours too.",
    },
    {
        icon: "fa-database",
        title: "Real data, cached",
        text: "Live GitHub REST and GraphQL data with response caching, token rotation and stale-on-error fallbacks that respect rate limits.",
    },
    {
        icon: "fa-server",
        title: "Self-host in a minute",
        text: "One Docker container serves the API and this website. Bring a GitHub token, run it anywhere.",
    },
]

const Home: NextPage = () => {
    const router = useRouter()
    const stars = getWidget("stars")!
    const health = getWidget("health")!
    const example = "[![Star History](https://your-host/api/stars/owner/repo.svg?theme=auto)](https://your-host/widgets/stars)"

    return (
        <SiteLayout>
            {/* Hero */}
            <section className="grid lg:grid-cols-[1.05fr_1fr] gap-10 items-center pt-14 pb-10">
                <div>
                    <span className="rs-chip font-xkcd text-base" data-active="true">
                        11 widgets · 1 sketchbook
                    </span>
                    <h1 className="font-xkcd text-5xl md:text-6xl leading-tight mt-5">
                        GitHub README widgets, <span className="squiggle">drawn by hand</span>.
                    </h1>
                    <p className="text-lg rs-muted mt-5 max-w-xl">
                        RepoSuite turns live repository data into charming, embeddable SVGs: star history, contributors, releases, issue pulse,
                        project health and more. One URL per widget, one consistent style.
                    </p>
                    <div className="mt-8 max-w-xl">
                        <RepoForm buttonLabel="Preview all widgets" onSubmit={(repo) => router.push(`/widgets?repo=${encodeURIComponent(repo)}`)} />
                    </div>
                </div>
                <div className="relative">
                    <div className="rotate-[-1.5deg] drop-shadow-sm">
                        <WidgetPreview widget={stars} />
                    </div>
                    <div className="w-[78%] ml-auto -mt-16 rotate-[1.5deg] relative">
                        <WidgetPreview widget={health} values={{ theme: "dark" }} />
                    </div>
                </div>
            </section>

            {/* Gallery teaser */}
            <section className="pt-10">
                <div className="flex items-end justify-between flex-wrap gap-3">
                    <div>
                        <h2 className="font-xkcd text-4xl">The whole collection</h2>
                        <p className="rs-muted mt-1">Each widget is its own SVG endpoint. Click one to configure it.</p>
                    </div>
                    <Link href="/widgets" className="sketch-btn">
                        Open gallery →
                    </Link>
                </div>
                <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-6 mt-8">
                    {WIDGETS.map((w) => (
                        <Link key={w.id} href={`/widgets/${w.id}`} className="group block">
                            <div className="transition-transform group-hover:-rotate-1 group-hover:-translate-y-1">
                                <WidgetPreview widget={w} values={{ theme: "auto" }} />
                            </div>
                            <div className="mt-2 px-1">
                                <span className="font-xkcd text-xl group-hover:text-accent">{w.name}</span>
                                <span className="rs-muted text-sm ml-2">{w.tagline}</span>
                            </div>
                        </Link>
                    ))}
                </div>
            </section>

            {/* How it works */}
            <section className="pt-20">
                <h2 className="font-xkcd text-4xl text-center">Three steps to a nicer README</h2>
                <div className="grid md:grid-cols-3 gap-6 mt-10">
                    {[
                        ["1", "Pick a widget", "Browse the gallery and choose what you want to show off."],
                        ["2", "Point it at a repo", "Type owner/repo, tweak the theme, size and options with a live preview."],
                        ["3", "Paste the snippet", "Copy the generated Markdown into your README. Done – it updates itself."],
                    ].map(([n, title, text]) => (
                        <div key={n} className="rs-card p-6">
                            <div className="font-xkcd text-5xl text-accent">{n}</div>
                            <div className="font-xkcd text-2xl mt-2">{title}</div>
                            <p className="rs-muted mt-2">{text}</p>
                        </div>
                    ))}
                </div>
                <div className="rs-card p-4 mt-6 flex flex-col md:flex-row md:items-center gap-3">
                    <pre className="rs-code grow">{example}</pre>
                    <CopyButton text={example} />
                </div>
            </section>

            {/* Features */}
            <section className="pt-20">
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {FEATURES.map((f) => (
                        <div key={f.title} className="p-2">
                            <i className={`fas ${f.icon} text-2xl text-accent`} />
                            <h3 className="font-xkcd text-2xl mt-3">{f.title}</h3>
                            <p className="rs-muted mt-2 text-sm leading-6">{f.text}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* CTA */}
            <section className="pt-20">
                <div className="rs-card sketch-accent p-10 text-center">
                    <h2 className="font-xkcd text-4xl">Ready to doodle your README?</h2>
                    <p className="rs-muted mt-3">Start with the classic Star History chart or explore the full API.</p>
                    <div className="flex flex-wrap justify-center gap-4 mt-6">
                        <Link href="/widgets/stars" className="sketch-btn-primary">
                            Configure Star History
                        </Link>
                        <Link href="/docs" className="sketch-btn">
                            Read the docs
                        </Link>
                    </div>
                </div>
            </section>
        </SiteLayout>
    )
}

export default Home
