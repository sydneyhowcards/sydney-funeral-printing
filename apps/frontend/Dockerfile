# ─────────────────────────────────────────────────────────────────────────────
# @sfp/frontend — production image
#
# BUILD CONTEXT MUST BE THE REPO ROOT:
#   docker build -f apps/frontend/Dockerfile .
#
# Why: this is a pnpm workspace. The old Dockerfile ran `npm ci` against a
# package-lock.json that does not exist, from a context that excluded
# packages/shared-types.
#
# Debian slim, not Alpine: fabric@7 declares canvas@3 + jsdom as optional deps.
# They ship prebuilt glibc binaries; on musl they compile from source and need
# cairo/pango/giflib/librsvg headers.
# ─────────────────────────────────────────────────────────────────────────────
FROM node:22-bookworm-slim AS base
ENV PNPM_HOME="/pnpm" \
    PATH="/pnpm:$PATH" \
    NEXT_TELEMETRY_DISABLED=1 \
    CI=true
RUN corepack enable
WORKDIR /repo


# ── Stage 1: install ─────────────────────────────────────────────────────────
# Every workspace manifest is copied so --frozen-lockfile can validate the
# lockfile against all importers, and so this layer only busts when a
# package.json changes.
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/frontend/package.json         apps/frontend/
COPY apps/backend/package.json          apps/backend/
COPY packages/config/package.json       packages/config/
COPY packages/shared-types/package.json packages/shared-types/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter "@sfp/frontend..."


# ── Stage 2: build ───────────────────────────────────────────────────────────
FROM deps AS build

# NEXT_PUBLIC_* is inlined into the client bundle at build time, so it must be
# present BEFORE `next build` — setting it only at runtime has no effect on
# already-compiled browser code.
#
# Both are optional: src/lib/api-url.ts falls back to a same-origin /api/v1
# path in the browser, so an image built without them still works on any
# single-domain deployment. Passing them makes the behaviour explicit and
# enables next/image for absolute upload URLs.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_SITE_URL

# Destination for the /uploads/:path* rewrite in next.config.ts. Rewrites are
# compiled into routes-manifest.json at build time, so this is a build arg too.
# Must NOT be the site's own origin or the rewrite would loop; on the compose
# network the backend service is reachable as http://backend:5001.
ARG BACKEND_INTERNAL_URL=http://backend:5001

ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    BACKEND_INTERNAL_URL=$BACKEND_INTERNAL_URL \
    NODE_ENV=production

COPY packages/      packages/
COPY apps/frontend/ apps/frontend/

# shared-types resolves to ./dist/index.js via its "main" field. Only types are
# imported today (categories-store.ts), which TS elides — but build it anyway so
# importing the USER_ROLES enum later doesn't silently break the bundle.
RUN pnpm --filter "@sfp/shared-types" build

# `output: 'standalone'` in next.config.ts emits a self-contained server plus a
# traced node_modules. Next detects the workspace root from pnpm-lock.yaml, so
# the entrypoint lands at .next/standalone/apps/frontend/server.js.
RUN pnpm --filter "@sfp/frontend" build


# ── Stage 3: runtime ─────────────────────────────────────────────────────────
# Only the standalone bundle is carried over, so pnpm, the store, and all dev
# dependencies are left behind.
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
WORKDIR /app

COPY --from=build --chown=node:node /repo/apps/frontend/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/frontend/.next/static      ./apps/frontend/.next/static
COPY --from=build --chown=node:node /repo/apps/frontend/public            ./apps/frontend/public

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "apps/frontend/server.js"]
