import Link from "next/link"
import { useRouter } from "next/router"
import type { NextPage } from "next"
import { useEffect, useState } from "react"
import { SiteLayout } from "../../components/site/Layout"
import { WidgetPreview, RepoForm, BrowserTokenNotice, CopyButton } from "../../components/site/Widgets"
import { WIDGETS, buildSnippets, normalizeRepo } from "../../helpers/reposuite"

const THEMES = ["light", "dark", "auto"]

const Gallery: NextPage = () => {
    const router = useRouter()
    const [repo, setRepo] = useState<string | null>(null)
    const [theme, setTheme] = useState("light")
    const [transparent, setTransparent] = useState(false)

    useEffect(() => {
        if (!router.isReady) return
        setRepo(typeof router.query.repo === "string" ? normalizeRepo(router.query.repo) : null)
        if (typeof router.query.theme === "string" && THEMES.includes(router.query.theme)) setTheme(router.query.theme)
        setTransparent(router.query.transparent === "1")
    }, [router.isReady, router.query.repo, router.query.theme, router.query.transparent])

    const update = (next: { repo?: string | null; theme?: string; transparent?: boolean }) => {
        const query: Record<string, string> = {}
        const r = next.repo !== undefined ? next.repo : repo
        const t = next.theme ?? theme
        const tr = next.transparent ?? transparent
        if (r) query.repo = r
        if (t !== "light") query.theme = t
        if (tr) query.transparent = "1"
        router.replace({ pathname: "/widgets", query }, undefined, { shallow: true })
    }

    const values: Record<string, string> = {
        ...(theme === "light" ? {} : { theme }),
        ...(transparent ? { transparent: "true" } : {}),
    }

    return (
        <SiteLayout title="Widget gallery" description="All RepoSuite widgets with live previews for any public GitHub repository.">
            <section className="pt-12">
                <h1 className="font-xkcd text-5xl">Widget gallery</h1>
                <p className="rs-muted mt-2 max-w-2xl">
                    Enter a public repository to render every widget with live GitHub data. Without a repository you&apos;re looking at demo data.
                </p>
                <div className="grid lg:grid-cols-[1fr_auto] gap-6 items-start mt-8">
                    <RepoForm initial={repo ?? ""} buttonLabel="Render" onSubmit={(r) => update({ repo: r })} />
                    {repo && <BrowserTokenNotice />}
                    <div className="flex items-center gap-2 lg:pt-1">
                        <span className="text-sm rs-muted mr-1">Theme</span>
                        {THEMES.map((t) => (
                            <button key={t} className="rs-chip" data-active={theme === t} onClick={() => update({ theme: t })}>
                                {t}
                            </button>
                        ))}
                        <button className="rs-chip ml-2" data-active={transparent} onClick={() => update({ transparent: !transparent })} title="No background fill, blends into the page">
                            transparent
                        </button>
                    </div>
                </div>
                {repo && (
                    <p className="mt-4 text-sm">
                        Showing <span className="font-mono">{repo}</span> ·{" "}
                        <button className="underline rs-muted hover:text-accent" onClick={() => update({ repo: null })}>
                            back to demo data
                        </button>
                    </p>
                )}
            </section>

            <section className="grid md:grid-cols-2 gap-x-8 gap-y-12 mt-10">
                {WIDGETS.map((w) => {
                    const snippet = buildSnippets(w, repo ?? "owner/repo", values).markdown
                    return (
                        <article key={w.id} id={w.id} className="flex flex-col">
                            <div className="flex items-baseline justify-between gap-3 mb-3">
                                <div>
                                    <h2 className="font-xkcd text-2xl">{w.name}</h2>
                                    <p className="text-sm rs-muted">{w.tagline}</p>
                                </div>
                                <code className="text-xs font-mono rs-muted hidden sm:block">/api/{w.id}/…</code>
                            </div>
                            <WidgetPreview widget={w} repo={repo} values={values} />
                            <p className="text-sm rs-muted mt-3 grow">{w.description}</p>
                            <div className="flex flex-wrap gap-3 mt-4">
                                <Link href={`/widgets/${w.id}${repo ? `?repo=${encodeURIComponent(repo)}` : ""}`} className="sketch-btn-primary text-base py-1">
                                    Configure
                                </Link>
                                <CopyButton text={snippet} label="Copy Markdown" />
                            </div>
                        </article>
                    )
                })}
            </section>
        </SiteLayout>
    )
}

export default Gallery
