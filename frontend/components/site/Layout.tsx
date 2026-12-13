import Head from "next/head"
import Link from "next/link"
import { useRouter } from "next/router"
import React, { useState } from "react"
import { REPO_URL } from "../../helpers/consts"

/** Global SVG filters used by the `.sketch` CSS utility (same parameters as the widget xkcdify filter). */
export const SketchDefs = () => (
    <svg aria-hidden="true" width="0" height="0" style={{ position: "absolute" }}>
        <defs>
            <filter id="rs-sketch" x="-5%" y="-5%" width="110%" height="110%">
                <feTurbulence type="fractalNoise" baseFrequency="0.05" result="noise" />
                <feDisplacementMap scale="4" xChannelSelector="R" yChannelSelector="G" in="SourceGraphic" in2="noise" />
            </filter>
            <filter id="rs-sketch-soft" x="-5%" y="-5%" width="110%" height="110%">
                <feTurbulence type="fractalNoise" baseFrequency="0.05" result="noise" />
                <feDisplacementMap scale="2.5" xChannelSelector="R" yChannelSelector="G" in="SourceGraphic" in2="noise" />
            </filter>
        </defs>
    </svg>
)

export const LogoMark = ({ size = 28 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ filter: "url(#rs-sketch-soft)" }}>
        <rect x="1.5" y="1.5" width="21" height="21" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M7 17v-4M12 17V7M17 17v-7" fill="none" stroke="rgb(var(--accent))" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
)

const NAV = [
    { href: "/widgets", label: "Widgets" },
    { href: "/docs", label: "Docs" },
    { href: "/explore", label: "Star Explorer" },
]

const Header = () => {
    const router = useRouter()
    const [open, setOpen] = useState(false)
    return (
        <header className="w-full border-b border-line">
            <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
                <Link href="/" className="flex items-center gap-2 text-ink">
                    <LogoMark />
                    <span className="font-xkcd text-2xl">RepoSuite</span>
                </Link>
                <nav className="hidden md:flex items-center gap-6">
                    {NAV.map((n) => (
                        <Link
                            key={n.href}
                            href={n.href}
                            className={`font-xkcd text-lg hover:text-accent ${router.pathname.startsWith(n.href) ? "squiggle" : ""}`}
                        >
                            {n.label}
                        </Link>
                    ))}
                    <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="sketch-btn text-base py-1">
                        <i className="fab fa-github" /> GitHub
                    </a>
                </nav>
                <button className="md:hidden font-xkcd text-lg" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
                    {open ? "close" : "menu"}
                </button>
            </div>
            {open && (
                <nav className="md:hidden flex flex-col px-4 pb-3 gap-2">
                    {NAV.map((n) => (
                        <Link key={n.href} href={n.href} className="font-xkcd text-lg">
                            {n.label}
                        </Link>
                    ))}
                    <a href={REPO_URL} className="font-xkcd text-lg">
                        GitHub
                    </a>
                </nav>
            )}
        </header>
    )
}

const Footer = () => (
    <footer className="w-full border-t border-line mt-16">
        <div className="max-w-6xl mx-auto px-4 py-8 grid gap-6 md:grid-cols-3 text-sm">
            <div>
                <div className="flex items-center gap-2">
                    <LogoMark size={22} />
                    <span className="font-xkcd text-xl">RepoSuite</span>
                </div>
                <p className="rs-muted mt-2">Hand-drawn, data-driven widgets for your GitHub README.</p>
            </div>
            <div className="flex flex-col gap-1">
                <span className="font-xkcd text-lg">Product</span>
                <Link href="/widgets" className="rs-muted hover:text-accent">Widget gallery</Link>
                <Link href="/docs" className="rs-muted hover:text-accent">API documentation</Link>
                <Link href="/docs#self-hosting" className="rs-muted hover:text-accent">Self-hosting</Link>
                <Link href="/explore" className="rs-muted hover:text-accent">Star History Explorer</Link>
            </div>
            <div className="flex flex-col gap-1">
                <span className="font-xkcd text-lg">Credits</span>
                <span className="rs-muted">
                    Built on{" "}
                    <a className="underline hover:text-accent" href="https://github.com/star-history/star-history" target="_blank" rel="noopener noreferrer">
                        Star History
                    </a>{" "}
                    (MIT) by Bytebase &amp; @tim_qian.
                </span>
                <span className="rs-muted">
                    Font:{" "}
                    <a className="underline hover:text-accent" href="https://github.com/ipython/xkcd-font" target="_blank" rel="noopener noreferrer">
                        xkcd-font
                    </a>
                    . Not affiliated with GitHub.
                </span>
            </div>
        </div>
    </footer>
)

interface LayoutProps {
    title?: string
    description?: string
    children: React.ReactNode
    wide?: boolean
}

export const SiteLayout = ({ title, description, children, wide }: LayoutProps) => {
    const fullTitle = title ? `${title} · RepoSuite` : "RepoSuite – hand-drawn GitHub README widgets"
    const desc = description ?? "Beautiful, data-driven, xkcd-style SVG widgets for GitHub READMEs: star history, contributors, releases, health and more."
    return (
        <>
            <Head>
                <title>{fullTitle}</title>
                <meta name="description" content={desc} />
                <meta property="og:title" content={fullTitle} />
                <meta property="og:description" content={desc} />
                <meta name="twitter:card" content="summary_large_image" />
                <meta name="viewport" content="width=device-width, initial-scale=1" />
            </Head>
            <SketchDefs />
            <div className="min-h-screen flex flex-col">
                <Header />
                <main className={`w-full mx-auto px-4 grow ${wide ? "max-w-7xl" : "max-w-6xl"}`}>{children}</main>
                <Footer />
            </div>
        </>
    )
}
