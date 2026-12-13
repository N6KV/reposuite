import axios from "axios"
import utils from "./utils"

const REQUEST_TIMEOUT_MS = 15000  // 15s timeout for GitHub API calls
const HISTORY_MAX_PAGES = 40  // 30 weeks per page → ~23 years, i.e. every repo since GitHub launched
const WEEK_MS = 7 * 24 * 3600 * 1000

// Only send Authorization when a token exists: an empty header makes GitHub answer 401.
const authHeader = (token?: string): Record<string, string> => (token ? { Authorization: `token ${token}` } : {})

/** One entry of GET /repos/{owner}/{repo}/stargazers/history (newest week first, 30 weeks per page). */
export interface StarHistoryWeek {
    week: number  // unix seconds, start of the week (UTC)
    total: number
    days: number[]
}

namespace api {
    /**
     * Since 2026 GitHub no longer lists individual stargazers to non-collaborators
     * (`/stargazers` answers 404). The privacy-safe replacement returns aggregate
     * weekly counts covering the repo's whole life; their sum equals stargazers_count.
     */
    export async function getRepoStargazersHistory(repo: string, token?: string, page = 1) {
        return axios.get<StarHistoryWeek[]>(`https://api.github.com/repos/${repo}/stargazers/history?page=${page}`, {
            headers: {
                Accept: "application/vnd.github+json",
                ...authHeader(token)
            },
            timeout: REQUEST_TIMEOUT_MS,
        })
    }

    export async function getRepoStargazersCount(repo: string, token?: string) {
        const { data } = await axios.get(`https://api.github.com/repos/${repo}`, {
            headers: {
                Accept: "application/vnd.github.v3.star+json",
                ...authHeader(token)
            },
            timeout: REQUEST_TIMEOUT_MS,
        })

        return data.stargazers_count
    }

    /** All weeks of star history, oldest first. */
    export async function getRepoStarWeeks(repo: string, token?: string): Promise<StarHistoryWeek[]> {
        const first = await getRepoStargazersHistory(repo, token, 1)
        const last = Number(/[?&]page=(\d+)>; rel="last"/.exec(first.headers["link"] || "")?.[1] ?? 1)
        const pages = utils.range(2, Math.min(last, HISTORY_MAX_PAGES))
        const rest = await Promise.all(pages.map((page) => getRepoStargazersHistory(repo, token, page)))
        return [first, ...rest].flatMap((res) => res.data ?? []).sort((a, b) => a.week - b.week)
    }

    /**
     * Cumulative star counts, one point per week from the first star until now.
     * `_maxRequestAmount` is kept for call-site compatibility; the history endpoint
     * is complete, so no sampling is needed.
     */
    export async function getRepoStarRecords(repo: string, token: string, _maxRequestAmount?: number) {
        const weeks = await getRepoStarWeeks(repo, token)
        const firstStar = weeks.findIndex((w) => w.total > 0)

        if (firstStar === -1) {
            throw {
                status: 200,
                data: []
            }
        }

        const now = Date.now()
        let count = 0
        const starRecords: { date: string; count: number }[] = [
            { date: utils.getDateString(weeks[firstStar].week * 1000), count: 0 }
        ]
        for (const w of weeks.slice(firstStar)) {
            count += w.total
            // A week's cumulative count belongs to its end; the current week ends "now".
            starRecords.push({ date: utils.getDateString(Math.min(w.week * 1000 + WEEK_MS - 1000, now)), count })
        }

        return starRecords
    }

    export async function getRepoLogoUrl(repo: string, token?: string): Promise<string> {
        const owner = repo.split("/")[0]
        const { data } = await axios.get(`https://api.github.com/users/${owner}`, {
            headers: {
                Accept: "application/vnd.github.v3.star+json",
                ...authHeader(token)
            },
            timeout: REQUEST_TIMEOUT_MS,
        })

        return data.avatar_url
    }
}

export default api
