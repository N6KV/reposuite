/**
 * The RepoSuite widget registry: one entry per widget with its metadata, URL
 * parameters and renderer. The API, the website (gallery, configurator, docs)
 * and the README generator are all driven from this single list.
 */
import { COMMON_PARAMS, ParamSpec, ParsedParams, parseParams, RawParams, toCommonOptions, canonicalQuery } from "./params"
import { IconName } from "./core/icons"
import { CommonOptions } from "./core/canvas"
import { renderStars, renderForks, renderContributorGrowth } from "./renderers/history"
import { renderOverview } from "./renderers/overview"
import { renderContributors } from "./renderers/contributors"
import { renderActivity } from "./renderers/activity"
import { renderIssues } from "./renderers/issues"
import { renderLanguages } from "./renderers/languages"
import { renderReleases } from "./renderers/releases"
import { renderCommits } from "./renderers/commits"
import { renderHealth } from "./renderers/health"
import { Samples } from "./samples"

export type WidgetId =
    | "stars"
    | "repo"
    | "contributors"
    | "contributor-growth"
    | "contributor-activity"
    | "forks"
    | "issues"
    | "languages"
    | "releases"
    | "commits"
    | "health"

export interface WidgetDefinition {
    id: WidgetId
    name: string
    tagline: string
    description: string
    icon: IconName
    defaultWidth: number
    /** Widget-specific URL parameters (common ones are added automatically). */
    params: ParamSpec[]
    /** Which GitHub data the widget needs (documentation + loader routing). */
    dataSources: string[]
    render: (repo: string, data: any, options: CommonOptions, params: ParsedParams) => string
    sample: (s: Samples) => unknown
}

const height: ParamSpec = { key: "height", type: "number", label: "Height", description: "Chart height in pixels (defaults to 60% of the width).", default: undefined, min: 200, max: 900, step: 10 }
const logscale: ParamSpec = { key: "logscale", type: "boolean", label: "Log scale", description: "Use a logarithmic y-axis.", default: false }
const fill: ParamSpec = { key: "fill", type: "boolean", label: "Hatched fill", description: "Fill the area under the line with a sketchy hatch.", default: false }
const showValue: ParamSpec = { key: "show_value", type: "boolean", label: "Show value", description: "Label the end of the line with the current total (off by default, like Star History).", default: false }

export const WIDGETS: WidgetDefinition[] = [
    {
        id: "stars",
        name: "Star History",
        tagline: "The classic: stars over time.",
        description: "Historical GitHub star growth, rendered in the original Star History xkcd style with a 30-day growth summary.",
        icon: "star",
        defaultWidth: 600,
        params: [height, logscale, fill, showValue],
        dataSources: ["REST /repos/{repo}/stargazers/history (weekly counts)"],
        render: renderStars,
        sample: (s) => s.stars,
    },
    {
        id: "repo",
        name: "Repository Overview",
        tagline: "Everything at a glance.",
        description: "Stars, forks, watchers, open issues and pull requests, primary language, license, repository age and last update.",
        icon: "code",
        defaultWidth: 600,
        params: [
            { key: "hide_description", type: "boolean", label: "Hide description", description: "Hide the repository description.", default: false },
            { key: "hide_topics", type: "boolean", label: "Hide topics", description: "Hide topic and license badges.", default: false },
        ],
        dataSources: ["GraphQL repository (counts, language, license, topics)"],
        render: renderOverview,
        sample: (s) => s.overview,
    },
    {
        id: "contributors",
        name: "Contributor Card",
        tagline: "The people behind the code.",
        description: "Top contributors with avatars, usernames, contribution counts and share of all contributions.",
        icon: "people",
        defaultWidth: 600,
        params: [
            { key: "limit", type: "number", label: "Contributors", description: "How many contributors to show (1–30).", default: 8, min: 1, max: 30 },
            { key: "layout", type: "enum", label: "Layout", description: "`list` with share bars or a compact avatar `grid`.", default: "list", options: ["list", "grid"] },
            { key: "include_bots", type: "boolean", label: "Include bots", description: "Include bot accounts such as dependabot.", default: false },
        ],
        dataSources: ["REST /repos/{repo}/contributors", "avatars.githubusercontent.com (embedded)"],
        render: renderContributors,
        sample: (s) => s.contributors,
    },
    {
        id: "contributor-growth",
        name: "Contributor Growth",
        tagline: "How the community grew.",
        description: "Cumulative number of contributors over time, based on each contributor's first commit week. Switch to monthly new contributors with `mode=new`.",
        icon: "people",
        defaultWidth: 600,
        params: [
            height,
            { key: "mode", type: "enum", label: "Mode", description: "`cumulative` growth curve or `new` contributors per month.", default: "cumulative", options: ["cumulative", "new"] },
            fill,
            showValue,
        ],
        dataSources: ["REST /repos/{repo}/stats/contributors", "REST /repos/{repo}/contributors (count)"],
        render: renderContributorGrowth,
        sample: (s) => s.growth,
    },
    {
        id: "contributor-activity",
        name: "Contributor Activity",
        tagline: "A year of commits as a heatmap.",
        description: "Daily commit activity heatmap for the last year, with busiest weekday, longest streak and active days.",
        icon: "grid",
        defaultWidth: 600,
        params: [
            { key: "weeks", type: "number", label: "Weeks", description: "Number of weeks to show (8–53).", default: 52, min: 8, max: 53 },
            { key: "color", type: "enum", label: "Colour ramp", description: "Heatmap colour ramp.", default: "red", options: ["red", "green", "blue", "purple", "yellow"] },
        ],
        dataSources: ["REST /repos/{repo}/stats/commit_activity"],
        render: renderActivity,
        sample: (s) => s.activity,
    },
    {
        id: "forks",
        name: "Fork History",
        tagline: "Forks over time.",
        description: "Historical fork growth using the same chart language as Star History.",
        icon: "fork",
        defaultWidth: 600,
        params: [height, logscale, fill, showValue],
        dataSources: ["REST /repos/{repo}/forks?sort=oldest (sampled pages)", "REST /repos/{repo}"],
        render: renderForks,
        sample: (s) => s.forks,
    },
    {
        id: "issues",
        name: "Issue Pulse",
        tagline: "Opened vs. closed, week by week.",
        description: "Open and closed issues, resolution rate, median time to close, first response time and weekly opened/closed activity.",
        icon: "pulse",
        defaultWidth: 600,
        params: [{ key: "weeks", type: "number", label: "Weeks", description: "Weeks of activity to chart (4–26).", default: 12, min: 4, max: 26 }],
        dataSources: ["GraphQL issue counts", "GraphQL search (weekly opened / closed)", "GraphQL recently closed issues"],
        render: renderIssues,
        sample: (s) => s.issues,
    },
    {
        id: "languages",
        name: "Language Breakdown",
        tagline: "What the repo is made of.",
        description: "Programming language distribution with GitHub's linguist colours, as a donut or a stacked bar.",
        icon: "pie",
        defaultWidth: 600,
        params: [
            { key: "layout", type: "enum", label: "Layout", description: "`donut` chart or stacked `bar`.", default: "donut", options: ["donut", "bar"] },
            { key: "limit", type: "number", label: "Languages", description: "Languages to show before grouping the rest as Other (2–12).", default: 8, min: 2, max: 12 },
        ],
        dataSources: ["GraphQL repository.languages"],
        render: renderLanguages,
        sample: (s) => s.languages,
    },
    {
        id: "releases",
        name: "Release Timeline",
        tagline: "Every version, in order.",
        description: "Release history with versions and publication dates, release cadence and a density strip of every release. Falls back to tags when a repo has no releases.",
        icon: "tag",
        defaultWidth: 600,
        params: [
            { key: "limit", type: "number", label: "Releases", description: "Releases listed in the timeline (1–15).", default: 6, min: 1, max: 15 },
            { key: "prereleases", type: "boolean", label: "Pre-releases", description: "Include pre-releases.", default: true },
        ],
        dataSources: ["GraphQL repository.releases", "GraphQL repository.refs (tags fallback)"],
        render: renderReleases,
        sample: (s) => s.releases,
    },
    {
        id: "commits",
        name: "Commit Activity",
        tagline: "Commit frequency over time.",
        description: "Weekly or monthly commit counts on the default branch with a moving-average trend line.",
        icon: "commit",
        defaultWidth: 600,
        params: [
            height,
            {
                key: "range",
                type: "enum",
                label: "Range",
                description: "Weekly (`12w`, `26w`, `52w`) or monthly (`12m`, `24m`, `36m`) buckets.",
                default: "52w",
                options: ["12w", "26w", "52w", "12m", "24m", "36m"],
            },
        ],
        dataSources: ["REST /repos/{repo}/stats/commit_activity (weekly)", "GraphQL commit history counts (monthly)"],
        render: renderCommits,
        sample: (s) => s.commits,
    },
    {
        id: "health",
        name: "Repository Health",
        tagline: "One score, five signals.",
        description: "A 0–100 health score from maintenance activity, release frequency, issue response, contributor diversity and community growth.",
        icon: "shield",
        defaultWidth: 600,
        params: [],
        dataSources: ["GraphQL repository, history, releases and issues", "REST /repos/{repo}/stargazers/history"],
        render: renderHealth,
        sample: (s) => s.health,
    },
]

export const WIDGET_MAP = new Map(WIDGETS.map((w) => [w.id, w]))

export const getWidget = (id: string) => WIDGET_MAP.get(id as WidgetId)

export const allParams = (w: WidgetDefinition): ParamSpec[] => [...w.params, ...COMMON_PARAMS]

export const parseWidgetParams = (w: WidgetDefinition, raw: RawParams) => {
    const specs = allParams(w)
    const parsed = parseParams(specs, raw)
    return {
        parsed,
        options: toCommonOptions(parsed, w.defaultWidth),
        cacheKey: canonicalQuery(specs, parsed),
    }
}

/** Render a widget from already-loaded data. */
export const renderWidget = (w: WidgetDefinition, repo: string, data: unknown, raw: RawParams) => {
    const { parsed, options } = parseWidgetParams(w, raw)
    return w.render(repo, data, options, parsed)
}

export { COMMON_PARAMS }
export type { ParamSpec }
