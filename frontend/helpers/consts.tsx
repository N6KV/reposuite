export const GITHUB_REPO_URL_REG = /github.com\/(\S*?\/\S*)/

export const ANIMATION_DURATION = 1000

export const MIN_CHART_WIDTH = 600

export const EASTER_EGG_REPOS = new Set(["openclaw/openclaw"])

/**
 * Where the RepoSuite API lives. Empty = same origin (the backend serves the
 * static site). During `next dev` this is set in `.env.development`.
 */
export const API_URL = process.env.NEXT_PUBLIC_API_BASE ?? ""

/** Public URL of the website (used for metadata and embed links). */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? ""

export const REPO_URL = "https://github.com/N6KV/star-history"
