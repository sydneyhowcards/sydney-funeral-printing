# ─────────────────────────────────────────────────────────────────────────────
# @sfp/backend — production image
#
# BUILD CONTEXT MUST BE THE REPO ROOT:
#   docker build -f apps/backend/Dockerfile .
#
# Why: the backend imports `@sfp/shared-types` (workspace:*), and USER_ROLES is
# a TypeScript *enum* — a runtime value. `packages/shared-types/dist/index.js`
# must exist or `require('@sfp/shared-types')` throws at boot. The old
# Dockerfile ran `npm ci` against a non-existent package-lock.json in a pnpm
# workspace and could never have worked.
#
# Base is Debian slim, NOT Alpine: fabric@7 pulls canvas@3 + jsdom as optional
# deps which have prebuilt glibc binaries. On Alpine (musl) they compile from
# source and need cairo/pango/giflib/librsvg headers.
# ─────────────────────────────────────────────────────────────────────────────
FROM node:22-bookworm-slim AS base
ENV PNPM_HOME="/pnpm" \
    PATH="/pnpm:$PATH" \
    CI=true
RUN corepack enable
WORKDIR /repo


# ── Stage 1: install ─────────────────────────────────────────────────────────
# All workspace manifests are copied first so `--frozen-lockfile` can validate
# the lockfile against every importer, and so this layer caches on manifest
# changes only (not on source edits).
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/backend/package.json        apps/backend/
COPY apps/frontend/package.json       apps/frontend/
COPY packages/config/package.json     packages/config/
COPY packages/shared-types/package.json packages/shared-types/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter "@sfp/backend..."


# ── Stage 2: compile TypeScript ──────────────────────────────────────────────
FROM deps AS build
COPY packages/     packages/
COPY apps/backend/ apps/backend/
# shared-types MUST build first — the backend's emitted JS requires its dist.
RUN pnpm --filter "@sfp/shared-types" build \
 && pnpm --filter "@sfp/backend" build

# Prune dev dependencies in place. Done here (not by re-installing in the
# runner) so the pnpm symlink graph under node_modules/.pnpm stays internally
# consistent and can be copied verbatim below.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --prod --filter "@sfp/backend..."


# ── Stage 3: runtime ─────────────────────────────────────────────────────────
FROM base AS runner
ENV NODE_ENV=production \
    PORT=5001

# Single COPY of the whole tree to the identical path (/repo) so pnpm's
# relative symlinks into node_modules/.pnpm still resolve.
COPY --from=build /repo /repo

WORKDIR /repo/apps/backend

# `media.route.ts` does mkdir(process.cwd()/uploads) and `app.ts` serves
# express.static('uploads'), both relative to cwd. Create it up front and hand
# ownership to the unprivileged user so the bind/volume mount is writable.
RUN mkdir -p /repo/apps/backend/uploads \
 && chown -R node:node /repo/apps/backend/uploads

USER node

EXPOSE 5001

# Node 22 has global fetch. No curl in slim images, so probe with node itself.
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||5001)+'/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/server.js"]
