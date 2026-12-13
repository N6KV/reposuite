# CLAUDE.md – backend

Hono server for RepoSuite: the widget API, the legacy Star History `/svg` chart + OG card, and static hosting of the website.

## Commands
- `pnpm dev` – watch mode on :8080 (`PORT` to change)
- `pnpm test` – widget smoke test (`scripts/smoke.ts`)
- `pnpm typecheck` – `tsc --noEmit` over backend + `../shared`
- `pnpm examples [--repo owner/repo]` – regenerate README images in `../assets`

## Tokens
`token.ts` collects tokens from `GITHUB_TOKENS`, `GITHUB_TOKEN` and the file at `ENVPATH` (default `./token.env`), validates them via `/rate_limit`, and starts unauthenticated (with a warning) if none work.

## Request flow
1. `widgets.ts` resolves `/api/:widget/:owner/:repo.svg`, parses params via `shared/widgets/registry.ts`, checks the SVG LRU cache.
2. `github/loaders.ts` loads normalised data through `github/client.ts` (`cached()` = TTL + stale-on-error + in-flight dedupe; `rest`, `restStats` (202 polling), `graphql`; token rotation from rate-limit headers).
3. The shared renderer returns an SVG string. Errors become SVG cards (HTTP 200 + `X-RepoSuite-Status`).

Star history comes from GitHub's aggregate `/stargazers/history` endpoint (30 weeks per page, sums to `stargazers_count`, works without a token). The old `/stargazers` listing answers 404 to non-collaborators since 2026 – don't use it. `loadStarWeeks` also feeds the Health widget's 30-day growth.
