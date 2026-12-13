# CLAUDE.md – frontend

Next.js 14 (Pages Router, `output: "export"`) website for RepoSuite.

- `pnpm dev` – :3000; `.env.development` points `NEXT_PUBLIC_API_BASE` at the local API (:8080)
- `pnpm build` – static export to `out/` (served by the backend, or any static host with `NEXT_PUBLIC_API_BASE` set)

## Pages
- `/` landing · `/widgets` gallery (`?repo=&theme=`) · `/widgets/[id]` configurator (state mirrored in the query string) · `/docs` API docs · `/explore` original Star History D3 explorer (store + `StarChartViewer`)

## Notes
- Widget metadata, params and demo renders come from `@shared/widgets` (see root CLAUDE.md). Do not duplicate widget lists here.
- Previews without a repo are rendered client-side from demo data (`demoDataUri`); with a repo they load `/api/...` from `apiBase()`.
- Styling: CSS-variable colours (`paper`, `ink`, `muted`, `line`, `accent`) + sketch utilities in `global.css`. Global SVG filters are injected by `SketchDefs` in `components/site/Layout.tsx`.
