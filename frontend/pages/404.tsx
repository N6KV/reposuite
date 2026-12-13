import Link from "next/link"
import { useRouter } from "next/router"
import type { NextPage } from "next"
import { SiteLayout } from "../components/site/Layout"

const NotFound: NextPage = () => {
    const router = useRouter()
    const segments = router.asPath.split(/[?#]/)[0].split("/").filter(Boolean)
    const maybeRepo = segments.length === 2 && !segments[0].startsWith("_") ? segments.join("/") : null

    return (
        <SiteLayout title="Not found">
            <div className="py-24 flex flex-col items-center text-center">
                <svg width="160" height="110" viewBox="0 0 160 110" aria-hidden="true" style={{ filter: "url(#rs-sketch)" }}>
                    <path d="M10 95 L40 60 L65 75 L95 30 L120 50" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    <path d="M120 50 L150 100" fill="none" stroke="rgb(var(--accent))" strokeWidth="3" strokeDasharray="6 6" strokeLinecap="round" />
                    <circle cx="150" cy="100" r="5" fill="rgb(var(--accent))" />
                </svg>
                <h1 className="font-xkcd text-5xl mt-6">404 – the chart fell off a cliff</h1>
                {maybeRepo ? (
                    <p className="rs-muted mt-3">
                        Looking for <span className="font-mono">{maybeRepo}</span>?{" "}
                        <Link className="underline hover:text-accent" href={`/widgets?repo=${maybeRepo}`}>
                            Render its widgets
                        </Link>
                        .
                    </p>
                ) : (
                    <p className="rs-muted mt-3">This page doesn&apos;t exist (yet).</p>
                )}
                <div className="flex gap-4 mt-8">
                    <Link href="/" className="sketch-btn-primary">
                        Home
                    </Link>
                    <Link href="/widgets" className="sketch-btn">
                        Widget gallery
                    </Link>
                </div>
            </div>
        </SiteLayout>
    )
}

export default NotFound
