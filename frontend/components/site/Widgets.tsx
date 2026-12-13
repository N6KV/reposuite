/* eslint-disable @next/next/no-img-element */
import React, { useEffect, useMemo, useState } from "react"
import {
    WidgetDefinition,
    ParamSpec,
    ParamValues,
    widgetUrl,
    demoDataUri,
    normalizeRepo,
    copyText,
    buildSnippets,
    POPULAR_REPOS,
} from "../../helpers/reposuite"

// ---------------------------------------------------------------------------
// Preview
// ---------------------------------------------------------------------------

interface PreviewProps {
    widget: WidgetDefinition
    repo?: string | null
    values?: ParamValues
    className?: string
}

/** Live widget from the API when a repo is given, otherwise a locally rendered demo. */
export const WidgetPreview = ({ widget, repo, values = {}, className = "" }: PreviewProps) => {
    const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading")
    const [src, setSrc] = useState<string>("")
    const key = JSON.stringify(values)

    useEffect(() => {
        setStatus("loading")
        if (repo) {
            setSrc(widgetUrl(widget, repo, values))
        } else {
            setSrc(demoDataUri(widget, values))
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [widget.id, repo, key])

    return (
        <div className={`relative w-full ${className}`}>
            {status === "loading" && (
                <div className="absolute inset-0 flex items-center justify-center">
                    <span className="font-xkcd text-lg rs-muted animate-pulse">drawing…</span>
                </div>
            )}
            {status === "failed" && (
                <div className="rs-card p-6 text-center font-xkcd text-lg">Couldn&apos;t reach the RepoSuite API. Is the server running?</div>
            )}
            {src && (
                <img
                    src={src}
                    alt={`${widget.name}${repo ? ` for ${repo}` : " (demo data)"}`}
                    className={`w-full h-auto transition-opacity ${status === "ready" ? "opacity-100" : "opacity-0"} ${status === "failed" ? "hidden" : ""}`}
                    onLoad={() => setStatus("ready")}
                    onError={() => setStatus("failed")}
                    style={{ minHeight: status === "loading" ? 160 : undefined }}
                />
            )}
            {!repo && status === "ready" && (
                <span className="absolute top-3 right-4 text-[11px] font-mono rs-muted bg-paper/80 px-1 rounded">demo data</span>
            )}
        </div>
    )
}

// ---------------------------------------------------------------------------
// Buttons & inputs
// ---------------------------------------------------------------------------

export const CopyButton = ({ text, label = "Copy", className = "" }: { text: string; label?: string; className?: string }) => {
    const [copied, setCopied] = useState(false)
    return (
        <button
            type="button"
            className={`sketch-btn text-base py-1 px-3 ${className}`}
            onClick={async () => {
                if (await copyText(text)) {
                    setCopied(true)
                    setTimeout(() => setCopied(false), 1600)
                }
            }}
        >
            <i className={`fas ${copied ? "fa-check" : "fa-copy"}`} /> {copied ? "Copied!" : label}
        </button>
    )
}

interface RepoFormProps {
    initial?: string
    onSubmit: (repo: string) => void
    buttonLabel?: string
    showExamples?: boolean
}

export const RepoForm = ({ initial = "", onSubmit, buttonLabel = "Generate", showExamples = true }: RepoFormProps) => {
    const [value, setValue] = useState(initial)
    const [error, setError] = useState("")
    useEffect(() => setValue(initial), [initial])
    const submit = (v: string) => {
        const repo = normalizeRepo(v)
        if (!repo) {
            setError("Try owner/repo, e.g. facebook/react")
            return
        }
        setError("")
        setValue(repo)
        onSubmit(repo)
    }
    return (
        <div className="w-full">
            <form
                className="flex flex-col sm:flex-row gap-3"
                onSubmit={(e) => {
                    e.preventDefault()
                    submit(value)
                }}
            >
                <label className="rs-card flex items-center grow px-2">
                    <i className="fab fa-github text-xl rs-muted ml-1" />
                    <input
                        className="sketch-input"
                        placeholder="owner/repo or a GitHub URL"
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                        aria-label="GitHub repository"
                        spellCheck={false}
                    />
                </label>
                <button type="submit" className="sketch-btn-primary">
                    {buttonLabel} →
                </button>
            </form>
            {error && <p className="text-accent text-sm mt-2 font-xkcd">{error}</p>}
            {showExamples && (
                <div className="flex flex-wrap items-center gap-2 mt-3 text-sm">
                    <span className="rs-muted">Try:</span>
                    {POPULAR_REPOS.slice(0, 4).map((r) => (
                        <button key={r} type="button" className="rs-chip font-mono text-xs" onClick={() => submit(r)}>
                            {r}
                        </button>
                    ))}
                </div>
            )}
        </div>
    )
}

// ---------------------------------------------------------------------------
// Parameter controls
// ---------------------------------------------------------------------------

interface ParamControlProps {
    spec: ParamSpec
    value: string | undefined
    onChange: (value: string) => void
}

export const ParamControl = ({ spec, value, onChange }: ParamControlProps) => {
    const current = value ?? (spec.default !== undefined ? String(spec.default) : "")
    const label = (
        <span className="text-sm font-semibold" title={spec.description}>
            {spec.label}
            <code className="ml-2 text-[11px] font-mono rs-muted font-normal">{spec.key}</code>
        </span>
    )
    if (spec.type === "enum") {
        return (
            <div className="flex flex-col gap-1.5">
                {label}
                <div className="flex flex-wrap gap-2">
                    {spec.options!.map((o) => (
                        <button key={o} type="button" className="rs-chip" data-active={current === o} onClick={() => onChange(o)}>
                            {o}
                        </button>
                    ))}
                </div>
            </div>
        )
    }
    if (spec.type === "boolean") {
        const on = current === "true"
        return (
            <label className="flex items-center justify-between gap-3 cursor-pointer">
                {label}
                <button type="button" role="switch" aria-checked={on} className="rs-chip min-w-[56px] justify-center" data-active={on} onClick={() => onChange(on ? "false" : "true")}>
                    {on ? "on" : "off"}
                </button>
            </label>
        )
    }
    if (spec.type === "number") {
        return (
            <div className="flex flex-col gap-1.5">
                <div className="flex justify-between">
                    {label}
                    <span className="font-mono text-xs rs-muted">{current || "auto"}</span>
                </div>
                <input
                    type="range"
                    min={spec.min}
                    max={spec.max}
                    step={spec.step ?? 1}
                    value={current || String(spec.key === "width" ? 600 : spec.key === "height" ? 360 : spec.min)}
                    onChange={(e) => onChange(e.target.value)}
                    className="accent-[rgb(var(--accent))]"
                />
            </div>
        )
    }
    return (
        <div className="flex flex-col gap-1.5">
            {label}
            <label className="rs-card flex items-center px-1">
                {spec.type === "color" && <span className="w-4 h-4 rounded-full ml-2 border border-line" style={{ background: current ? `#${current}` : "transparent" }} />}
                <input
                    className="sketch-input"
                    value={current}
                    placeholder={spec.type === "color" ? "hex, e.g. 28a3dd" : "default"}
                    onChange={(e) => onChange(e.target.value.replace(/^#/, ""))}
                />
            </label>
        </div>
    )
}

// ---------------------------------------------------------------------------
// Snippets
// ---------------------------------------------------------------------------

const TABS = [
    { key: "markdown", label: "Markdown" },
    { key: "themed", label: "Light + dark" },
    { key: "html", label: "HTML" },
    { key: "url", label: "URL" },
] as const

export const SnippetPanel = ({ widget, repo, values }: { widget: WidgetDefinition; repo: string; values: ParamValues }) => {
    const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("markdown")
    // Snippets contain absolute URLs built from window.location, which doesn't exist in the
    // static export. Build them after mount so the first client render matches the HTML.
    const [mounted, setMounted] = useState(false)
    useEffect(() => setMounted(true), [])
    const snippets = useMemo(
        () => (mounted ? buildSnippets(widget, repo, values) : { markdown: "", themed: "", html: "", url: "" }),
        [mounted, widget, repo, values]
    )
    const help: Record<string, string> = {
        markdown: "Paste into your README.md. The image links back to this configurator.",
        themed: "Uses <picture> so GitHub shows the light or dark variant matching the reader's theme.",
        html: "For websites, docs or README files that prefer HTML.",
        url: "The raw SVG endpoint.",
    }
    return (
        <div className="rs-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                    {TABS.map((t) => (
                        <button key={t.key} type="button" className="rs-chip" data-active={tab === t.key} onClick={() => setTab(t.key)}>
                            {t.label}
                        </button>
                    ))}
                </div>
                <CopyButton text={snippets[tab]} label="Copy snippet" />
            </div>
            <p className="text-xs rs-muted mt-3">{help[tab]}</p>
            <pre className="rs-code mt-2">{snippets[tab]}</pre>
        </div>
    )
}
