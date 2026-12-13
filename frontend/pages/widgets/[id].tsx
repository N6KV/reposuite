import Link from "next/link"
import { useRouter } from "next/router"
import type { GetStaticPaths, GetStaticProps, NextPage } from "next"
import { useEffect, useMemo, useState } from "react"
import { SiteLayout } from "../../components/site/Layout"
import { WidgetPreview, RepoForm, BrowserTokenNotice, ParamControl, SnippetPanel } from "../../components/site/Widgets"
import { WIDGETS, getWidget, allParams, normalizeRepo, cleanParams, ParamValues } from "../../helpers/reposuite"
import { COMMON_PARAMS } from "@shared/widgets/params"

interface Props {
    id: string
}

const useDebounced = <T,>(value: T, ms: number) => {
    const [v, setV] = useState(value)
    useEffect(() => {
        const t = setTimeout(() => setV(value), ms)
        return () => clearTimeout(t)
    }, [value, ms])
    return v
}

const Configurator: NextPage<Props> = ({ id }) => {
    const widget = getWidget(id)!
    const router = useRouter()
    const [repo, setRepo] = useState<string | null>(null)
    const [values, setValues] = useState<ParamValues>({})
    const [systemDark, setSystemDark] = useState(false)

    useEffect(() => {
        const mq = window.matchMedia("(prefers-color-scheme: dark)")
        const sync = () => setSystemDark(mq.matches)
        sync()
        mq.addEventListener("change", sync)
        return () => mq.removeEventListener("change", sync)
    }, [])
    const debounced = useDebounced(values, 350)

    // Hydrate state from the URL (shareable configurations).
    useEffect(() => {
        if (!router.isReady) return
        const q = router.query
        setRepo(typeof q.repo === "string" ? normalizeRepo(q.repo) : null)
        const v: ParamValues = {}
        for (const spec of allParams(widget)) {
            const raw = q[spec.key]
            if (typeof raw === "string") v[spec.key] = raw
        }
        setValues(v)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [router.isReady, id])

    // Reflect state back into the URL.
    useEffect(() => {
        if (!router.isReady) return
        const query: Record<string, string> = { ...cleanParams(widget, debounced) }
        if (repo) query.repo = repo
        router.replace({ pathname: `/widgets/${id}`, query }, undefined, { shallow: true, scroll: false })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [debounced, repo])

    const set = (key: string, value: string) => setValues((prev) => ({ ...prev, [key]: value }))
    const index = WIDGETS.findIndex((w) => w.id === id)
    const prev = WIDGETS[(index - 1 + WIDGETS.length) % WIDGETS.length]
    const next = WIDGETS[(index + 1) % WIDGETS.length]
    const specific = widget.params
    const appearance = COMMON_PARAMS
    const shownRepo = repo ?? "owner/repo"
    const previewValues = useMemo(() => cleanParams(widget, debounced), [widget, debounced])

    return (
        <SiteLayout title={widget.name} description={widget.description} wide>
            <section className="pt-10 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <Link href="/widgets" className="text-sm rs-muted hover:text-accent">
                        ← All widgets
                    </Link>
                    <h1 className="font-xkcd text-5xl mt-2">{widget.name}</h1>
                    <p className="rs-muted mt-2 max-w-2xl">{widget.description}</p>
                </div>
                <div className="flex gap-2">
                    <Link href={`/widgets/${prev.id}${repo ? `?repo=${repo}` : ""}`} className="sketch-btn text-base py-1">
                        ← {prev.name}
                    </Link>
                    <Link href={`/widgets/${next.id}${repo ? `?repo=${repo}` : ""}`} className="sketch-btn text-base py-1">
                        {next.name} →
                    </Link>
                </div>
            </section>

            <section className="grid lg:grid-cols-[340px_1fr] gap-8 mt-8 items-start">
                <aside className="rs-card p-5 flex flex-col gap-5 lg:sticky lg:top-4">
                    <div>
                        <h2 className="font-xkcd text-xl mb-2">Repository</h2>
                        <RepoForm initial={repo ?? ""} buttonLabel="Go" showExamples={false} onSubmit={setRepo} />
                        {repo && <BrowserTokenNotice />}
                        {!repo && <p className="text-xs rs-muted mt-2">Showing demo data until you pick a repository.</p>}
                    </div>
                    {specific.length > 0 && (
                        <div className="flex flex-col gap-4">
                            <h2 className="font-xkcd text-xl">Options</h2>
                            {specific.map((spec) => (
                                <ParamControl key={spec.key} spec={spec} value={values[spec.key]} onChange={(v) => set(spec.key, v)} />
                            ))}
                        </div>
                    )}
                    <div className="flex flex-col gap-4">
                        <h2 className="font-xkcd text-xl">Appearance</h2>
                        {appearance.map((spec) => (
                            <ParamControl key={spec.key} spec={spec} value={values[spec.key]} onChange={(v) => set(spec.key, v)} />
                        ))}
                    </div>
                    <button type="button" className="text-sm underline rs-muted self-start hover:text-accent" onClick={() => setValues({})}>
                        Reset options
                    </button>
                </aside>

                <div className="flex flex-col gap-6 min-w-0">
                    {/* Preview on GitHub's own page colours, so transparent widgets look as they will in a README. */}
                    <div
                        className="rounded-lg p-4 md:p-8 flex justify-center border border-line"
                        style={{ background: (values.theme === "auto" ? (systemDark ? "dark" : "light") : values.theme) === "dark" ? "#0d1117" : "#ffffff" }}
                    >
                        <div style={{ width: "100%", maxWidth: Number(previewValues.width ?? widget.defaultWidth) }}>
                            <WidgetPreview widget={widget} repo={repo} values={previewValues} />
                        </div>
                    </div>
                    <SnippetPanel widget={widget} repo={shownRepo} values={previewValues} />
                    <div className="grid md:grid-cols-2 gap-6">
                        <div className="rs-card p-5">
                            <h3 className="font-xkcd text-xl">Endpoint</h3>
                            <pre className="rs-code mt-2">{`GET /api/${widget.id}/{owner}/{repo}.svg`}</pre>
                            <p className="text-sm rs-muted mt-3">
                                Raw data: swap <code className="font-mono">.svg</code> for <code className="font-mono">.json</code>. See the{" "}
                                <Link className="underline hover:text-accent" href={`/docs#${widget.id}`}>
                                    parameter reference
                                </Link>
                                .
                            </p>
                        </div>
                        <div className="rs-card p-5">
                            <h3 className="font-xkcd text-xl">Data sources</h3>
                            <ul className="mt-2 text-sm rs-muted list-disc pl-5 space-y-1">
                                {widget.dataSources.map((d) => (
                                    <li key={d} className="font-mono text-xs">
                                        {d}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>
            </section>
        </SiteLayout>
    )
}

export const getStaticPaths: GetStaticPaths = async () => ({
    paths: WIDGETS.map((w) => ({ params: { id: w.id } })),
    fallback: false,
})

export const getStaticProps: GetStaticProps<Props> = async ({ params }) => ({
    props: { id: String(params?.id) },
})

export default Configurator
