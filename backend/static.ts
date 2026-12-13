import fs from "fs"
import path from "path"
import type { Context } from "hono"

const MIME: Record<string, string> = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".ico": "image/x-icon",
    ".ttf": "font/ttf",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".txt": "text/plain; charset=utf-8",
    ".xml": "application/xml",
}

/**
 * Serves the statically exported Next.js website (frontend/out) so one
 * process hosts both the website and the API. Resolves `/widgets` to
 * `widgets.html` or `widgets/index.html` like a static host would.
 */
export const staticSite = (root = process.env.STATIC_DIR || path.resolve(process.cwd(), "../frontend/out")) => {
    return async (c: Context) => {
        if (!fs.existsSync(root)) {
            return c.text("RepoSuite API is running. Build the website with `pnpm --dir frontend build` to serve it here.", 404)
        }
        let rel: string
        try {
            rel = decodeURIComponent(new URL(c.req.url).pathname)
        } catch {
            return c.text("Bad request", 400)
        }
        const candidates = [rel, `${rel}.html`, path.posix.join(rel, "index.html")]
        for (const cand of candidates) {
            const file = path.resolve(root, `.${cand}`)
            if (!file.startsWith(root)) return c.text("Forbidden", 403)
            if (fs.existsSync(file) && fs.statSync(file).isFile()) {
                const ext = path.extname(file).toLowerCase()
                const immutable = rel.startsWith("/_next/static/")
                return c.body(new Uint8Array(fs.readFileSync(file)), 200, {
                    "Content-Type": MIME[ext] ?? "application/octet-stream",
                    "Cache-Control": immutable ? "public, max-age=31536000, immutable" : ext === ".html" ? "no-cache" : "public, max-age=3600",
                })
            }
        }
        const notFound = path.join(root, "404.html")
        return c.body(fs.existsSync(notFound) ? new Uint8Array(fs.readFileSync(notFound)) : "Not found", 404, { "Content-Type": "text/html; charset=utf-8" })
    }
}
