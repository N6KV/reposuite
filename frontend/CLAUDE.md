# CLAUDE.md – frontend

Next.js 14 (Pages Router, `output: "export"`) website for RepoSuite.

- `pnpm dev` – :3000; `.env.development` points `NEXT_PUBLIC_API_BASE` at the local API (:8080)
- `pnpm build` – static export to `out/` (served by the backend, or any static host with `NEXT_PUBLIC_API_BASE` set)

## Pages
- `/` landing · `/widgets` gallery (`?repo=&theme=`) · `/widgets/[id]` configurator (state mirrored in the query string) · `/docs` API docs · `/explore` original Star History D3 explorer (store + `StarChartViewer`)

## Notes
- Widget metadata, params and demo renders come from `@shared/widgets` (see root CLAUDE.md). Do not duplicate widget lists here.
- Previews without a repo are rendered client-side from demo data (`demoDataUri`). With a repo they load like the original Star History site: data comes from GitHub in the visitor's browser (`helpers/github-browser.ts`, shared loaders from `@shared/widgets/github`) and is rendered locally; GraphQL widgets without a visitor token, a used-up browser limit (60/h) or any error fall back to `/api/...` from `apiBase()`. The visitor token lives in localStorage (`accessTokenCache`, shared with `/explore`).
- Styling: CSS-variable colours (`paper`, `ink`, `muted`, `line`, `accent`) + sketch utilities in `global.css`. Global SVG filters are injected by `SketchDefs` in `components/site/Layout.tsx`.
