# RepoSuite: one image serving the widget API and the static website.
# Build from the repository root:  docker build -t reposuite -f backend/Dockerfile .

# ---- website (Next.js static export) ----
FROM node:20-alpine AS web
RUN corepack enable && corepack prepare pnpm@9 --activate
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm i --frozen-lockfile
COPY frontend/package.json frontend/pnpm-lock.yaml ./frontend/
RUN cd frontend && pnpm i --frozen-lockfile
COPY shared/ ./shared/
COPY frontend/ ./frontend/
ARG NEXT_PUBLIC_SITE_URL=""
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL} NEXT_TELEMETRY_DISABLED=1
RUN cd frontend && pnpm build

# ---- api ----
FROM node:20-alpine
ARG GIT_COMMIT
LABEL org.opencontainers.image.revision=${GIT_COMMIT} \
      org.opencontainers.image.title="RepoSuite"
ENV GIT_COMMIT=${GIT_COMMIT} NODE_ENV=production PORT=8080
RUN corepack enable && corepack prepare pnpm@9 --activate
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm i --frozen-lockfile --prod
COPY backend/package.json backend/pnpm-lock.yaml ./backend/
RUN cd backend && pnpm i --frozen-lockfile
COPY shared/ ./shared/
COPY backend/ ./backend/
COPY --from=web /app/frontend/out ./frontend/out
EXPOSE 8080
WORKDIR /app/backend
USER node
CMD ["./node_modules/.bin/tsx", "main.ts"]
