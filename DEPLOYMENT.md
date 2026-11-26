# Deployment Runbook — Sydney Funeral Printing V2 → Hostinger VPS

> **Goal:** after the one-time setup in Phases 2–6, `git push origin main` is the
> entire deploy process. GitHub Actions builds both images, pushes them to GHCR,
> and releases them on the VPS behind Nginx — with a health gate and automatic
> rollback if the new release does not come up.

Replace `example.com` with your real domain throughout. It appears in exactly
four places: `deploy/nginx/sfp.conf` (`server_name` + the two certificate
paths), `/srv/sfp/.env`, the two GitHub repository variables, and the certbot
command.

---

## Production architecture

```
┌──────────┐   git push main
│ Local    │ ─────────────────────────► ┌────────────────────────────────────┐
│ dev      │                            │ GitHub                             │
└──────────┘                            │                                    │
                                        │  Actions: .github/workflows/       │
                                        │           deploy.yml               │
                                        │   ├─ build-backend  ──┐            │
                                        │   └─ build-frontend ──┤            │
                                        └───────────────────────┼────────────┘
                                                                ▼
                                              ghcr.io/<owner>/sfp-backend
                                              ghcr.io/<owner>/sfp-frontend
                                                tags: sha-<commit>, latest
                                                                │
                                        ssh deploy@vps ─────────┘
                                        /srv/sfp/deploy.sh sha-<commit>
                                                                │
┌───────────────────────────────────────────────────────────────▼─────────────┐
│  Hostinger VPS · Ubuntu 24.04 LTS                                           │
│                                                                             │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │ UFW: 22 / 80 / 443 inbound only                                       │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│  Nginx (host process, :80 → 301, :443 TLS via Let's Encrypt)                │
│    ├── /_next/static/  ─► 127.0.0.1:3000   (immutable, 1y cache)            │
│    ├── /uploads/       ─► 127.0.0.1:5001   (30d cache)                      │
│    ├── /api/           ─► 127.0.0.1:5001   backend                          │
│    ├── /socket.io/     ─► 127.0.0.1:5001   (Upgrade headers)                │
│    └── /               ─► 127.0.0.1:3000   frontend                         │
│                                                                             │
│  ┌─── docker network `sfp` (bridge, internal) ─────────────────────────────┐ │
│  │                                                                        │ │
│  │  sfp-frontend                        sfp-backend                       │ │
│  │  next standalone server              node dist/server.js               │ │
│  │  :3000 → 127.0.0.1 only              :5001 → 127.0.0.1 only            │ │
│  │  HEALTHCHECK GET /                   HEALTHCHECK GET /api/v1/health    │ │
│  │                                              │                        │ │
│  │                                      volume sfp_uploads                │ │
│  │                                      /repo/apps/backend/uploads        │ │
│  └────────────────────────────────────────────┬───────────────────────────┘ │
└───────────────────────────────────────────────┼─────────────────────────────┘
                                                │ mongodb+srv (TLS)
                                                ▼
                                   MongoDB Atlas  ·  VPS IP allowlisted
```

**Why this shape**

| Decision | Reason |
|---|---|
| Images built in CI, not on the VPS | The VPS never needs pnpm, a Node toolchain, or the source tree. A 1 vCPU box cannot comfortably run `next build`, and a failed build can't leave a half-updated checkout behind. |
| Single domain, `/api` path | Frontend and API are same-origin, so browser requests never trigger a CORS preflight and one certificate covers everything. |
| Two containers | Independent runtimes and restart cadences; the frontend keeps serving pages when the API is degraded. |
| Containers bound to `127.0.0.1` | Nginx is the only public listener. Note that UFW alone would *not* protect published ports — Docker inserts its own iptables rules ahead of UFW's chain, so the loopback bind is what actually keeps 3000/5001 off the internet. |
| Named volume for uploads | multer writes to `process.cwd()/uploads`. Without the volume every deploy would delete all customer media. |
| No database container | The app uses MongoDB Atlas (`mongodb+srv://`). Nothing to host; the VPS IP just needs allowlisting. |

---

## Phase 1 — Project review

Findings from reading the codebase, since everything below depends on them.

| Aspect | Value |
|---|---|
| Monorepo | Turborepo 1.13.4 + pnpm 11.16.0, workspaces `apps/*` + `packages/*` |
| Frontend | Next.js 16.1.6, React 19.2.3, `output: 'standalone'` already set |
| Backend | Express 4.21 + Mongoose 8.7, TypeScript → `dist/`, entry `dist/server.js` |
| Shared | `@sfp/shared-types` (`USER_ROLES`, `ICategoryBase`, `ICategoryField`), `@sfp/config` |
| Database | MongoDB Atlas, external |
| Node | 22 (`fabric@7` requires `>=20`) |
| Build | `pnpm build` → turbo, `dependsOn: ["^build"]` |
| Ports | frontend 3000 in-container (5000 in dev), backend 5001 |
| Migrations | **None.** Mongoose is schemaless; `seedSuperAdmin()` runs idempotently at boot in `server.ts` |

### Why the previous Docker setup could not work

1. **`npm ci` in a pnpm workspace.** Both Dockerfiles ran `npm ci` against
   `package-lock.json*`, which does not exist — and npm cannot resolve the
   `workspace:*` protocol that both apps use for `@sfp/shared-types`.
2. **Build context excluded the shared package.** `docker-compose.yml` set
   `context: ./apps/backend`, putting `packages/shared-types` out of scope
   entirely. Both contexts are now the repo root.
3. **`shared-types` must be compiled first.** `USER_ROLES` is a TypeScript
   **enum** — a runtime value, not just a type — and the package declares
   `"main": "./dist/index.js"`. Without `pnpm --filter "@sfp/shared-types" build`,
   `require('@sfp/shared-types')` throws at backend boot.
4. **Alpine would compile native code from source.** `fabric@7.4.0` lists
   `canvas@3.2.3` and `jsdom` as optional dependencies. They ship prebuilt glibc
   binaries; on musl they need cairo/pango/giflib/librsvg headers and a long
   build. Hence `node:22-bookworm-slim`.
5. **Port mismatches.** The backend Dockerfile declared `EXPOSE 4000` while the
   service listens on 5001; compose mapped the frontend `3000:3000` while dev
   runs on 5000.

### Defects that only bite in production (all fixed — see Phase 5)

6. `media.controller.ts` builds `${req.protocol}://${req.get('host')}` and
   `media.service.ts` **persists that absolute URL into MongoDB**. With no
   `trust proxy`, `req.protocol` reads `http` behind Nginx, so every uploaded
   image is stored permanently as `http://…` and then blocked as mixed content on
   the HTTPS page. Not fixable after the fact without a data migration.
7. `next.config.ts` `images.remotePatterns` listed only dev hosts → `next/image`
   returns 400 for every production upload URL.
8. `lib/api-url.ts` hardcoded `binarybards.online` / `10.10.26.177` and derived
   the API host by string-replacing `5000`→`5001`.
9. `settings.route.ts`, `media.route.ts` and `template.route.ts` had **no
   `auth()`**, and `GET /api/v1/settings` returned the raw document —
   `s3Config.secretAccessKey`, `r2Config.secretAccessKey`, `imgbbConfig.apiKey` —
   to any anonymous caller.
10. `app.ts` built a careful CORS allowlist and then called
    `callback(null, true)` in **both** branches. With `credentials: true` that
    reflects any origin.
11. `config/index.ts` shipped a working `sk_test_` Stripe key as a fallback and
    `'dev-secret'` / `'dev-refresh-secret'` for JWT signing.
12. `mongoose.connect()` had no `serverSelectionTimeoutMS`, so an Atlas blip hung
    every request for the 30 s default.

---

## Phase 2 — Dockerization

### Files

| File | Status | Purpose |
|---|---|---|
| `.dockerignore` | new | Build context is the repo root, so this is what keeps `node_modules`, `.next`, `.env*`, `.git` and the committed scratch logs out of the context. |
| `apps/backend/Dockerfile` | rewritten | pnpm-aware 3-stage build. |
| `apps/frontend/Dockerfile` | rewritten | Same, plus `NEXT_PUBLIC_*` build args. |
| `docker-compose.yml` | rewritten | Production stack, GHCR images, no build. |
| `docker-compose.build.yml` | new | Override adding `build:` for local/fallback builds. |
| `.env.production.example` | new | Documented variable list. |
| `apps/{frontend,backend}/.dockerignore` | deleted | Superseded, and misleading now that the context is the root. |

### Key details, and why they matter

**pnpm symlink graph.** The backend runner stage does a single
`COPY --from=build /repo /repo` to the *identical* path. pnpm's `node_modules`
is a graph of symlinks into `.pnpm`; copying subdirectories, or copying to a
different path, breaks every one of them.

**`NEXT_PUBLIC_*` is build-time, not runtime.** `next build` inlines these into
the client bundle. Setting them only in `docker-compose.yml` has no effect on
already-compiled browser code, so they are `ARG`→`ENV` before the build and are
passed from CI as `build-args`.

**`BACKEND_INTERNAL_URL` is also build-time.** `rewrites()` is compiled into
`routes-manifest.json`. Verified:

```
$ node -e "console.log(require('./.next/routes-manifest.json').rewrites.afterFiles)"
[ { source: '/uploads/:path*', destination: 'http://backend:5001/uploads/:path*' } ]
```

It must not resolve to the site's own origin, or a request that did reach Next
would loop back into itself.

**Standalone entrypoint is nested.** Next detects the workspace root from
`pnpm-lock.yaml`, so `server.js` lands at
`.next/standalone/apps/frontend/server.js`, not at the root. Verified:

```
$ find .next/standalone -maxdepth 3 -name server.js
.next/standalone/apps/frontend/server.js
```

**Health checks.** Both images define a `HEALTHCHECK` using global `fetch`
(Node 22) rather than curl, which `bookworm-slim` does not ship. The backend
probes `/api/v1/health`, which returns 503 unless
`mongoose.connection.readyState === 1` — so a process that is up but cannot
reach Atlas correctly counts as a failed release.

**Log rotation.** `docker-compose.yml` sets `json-file` with
`max-size: 10m` / `max-file: "3"` per service; the bootstrap script also sets a
daemon-wide default for anything started by hand.

### Verify

```bash
docker build -f apps/backend/Dockerfile -t sfp-backend:test .
```

```bash
docker build -f apps/frontend/Dockerfile --build-arg NEXT_PUBLIC_API_URL=http://localhost:5001/api/v1 --build-arg NEXT_PUBLIC_SITE_URL=http://localhost:5000 -t sfp-frontend:test .
```

This third command is the real test of the `shared-types` problem — it must
print the enum object, not throw `MODULE_NOT_FOUND`:

```bash
docker run --rm sfp-backend:test node -e "console.log(require('@sfp/shared-types').USER_ROLES)"
```

Then the whole stack from source:

```bash
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```

> **Not yet verified in this environment.** The Docker daemon was not running
> locally, so neither image has actually been built. What *was* verified:
> `pnpm typecheck` passes for both apps, `next build` succeeds with production
> env values, the standalone entrypoint path and the baked rewrite are as the
> Dockerfiles assume, and `docker compose config` parses both compose files.
> Run the three commands above before relying on the CI pipeline.

### Watch for

- `next build` runs ESLint and type-checking, so a type error fails the image
  build. That is the intended gate — CI catches it before anything deploys.
- If `canvas` tries to compile despite the Debian base, add `--no-optional` to
  the frontend install step only (the backend does not use fabric).

---

## Phase 3 — Hostinger VPS setup

### Specification

**Ubuntu 24.04 LTS.** Because images build in CI, the VPS only runs two Node
processes plus Nginx.

| Plan | Verdict |
|---|---|
| KVM 1 — 1 vCPU / 4 GB / 50 GB | Sufficient |
| KVM 2 — 2 vCPU / 8 GB / 100 GB | Recommended for headroom |

Add 2 GB swap regardless — Node can spike, and OOM-killing a container
mid-deploy is a miserable failure mode.

### Run the bootstrap

```bash
scp deploy/scripts/server-bootstrap.sh root@<VPS_IP>:/tmp/
```

```bash
ssh root@<VPS_IP> 'bash /tmp/server-bootstrap.sh'
```

It is idempotent and safe to re-run. It installs Docker Engine + Compose v2
(from Docker's own apt repo — **not** `docker.io`, which ships the deprecated
`docker-compose` v1 that `deploy.sh` does not use), Nginx, certbot, fail2ban and
`unattended-upgrades`; creates 2 GB swap; creates the `deploy` user and
`/srv/sfp`; configures UFW for 22/80/443 only; hardens SSH via a drop-in
(`PasswordAuthentication no`, `PermitRootLogin no`); and generates a dedicated
ed25519 keypair for CI.

> `deploy` is in the `docker` group, which is effectively root. That is
> acceptable *because* this host runs nothing but these two containers. Do not
> add other workloads or users to it.

SSH is restarted **last**, after the CI key is in `authorized_keys` — restarting
before that, with password auth already disabled, would lock you out.

### Then, manually

1. **Add your own public key** so you can still log in:
   ```bash
   ssh root@<VPS_IP> "echo 'ssh-ed25519 AAAA... you@laptop' >> /home/deploy/.ssh/authorized_keys"
   ```
2. **Copy the printed private key** into the GitHub secret `VPS_SSH_KEY` (the
   whole file, including the `BEGIN`/`END` lines).
3. **Create the env file:**
   ```bash
   scp .env.production.example deploy@<VPS_IP>:/srv/sfp/.env
   ```
   Then edit it in place and:
   ```bash
   ssh deploy@<VPS_IP> 'chmod 600 /srv/sfp/.env'
   ```
4. **Log in to GHCR** as `deploy`, using a fine-grained PAT with **`read:packages`
   only**. The workflow's own `GITHUB_TOKEN` is per-run and cannot be reused here:
   ```bash
   ssh deploy@<VPS_IP> 'echo <PAT> | docker login ghcr.io -u <github-user> --password-stdin'
   ```
5. **Atlas → Network Access → add the VPS IP.** Without this, connections hang
   until `serverSelectionTimeoutMS` fires and the health check never goes green.

### Environment variables

`/srv/sfp/.env`, from `.env.production.example`. `chmod 600`.

| Variable | Required | Notes |
|---|---|---|
| `DOMAIN` | — | Reference only; Nginx has its own `server_name`. |
| `NODE_ENV` | — | Also set in compose, which wins. |
| `DATABASE_URL` | **yes** | Boot throws without it. |
| `JWT_SECRET` | **yes** | Boot throws without it. `openssl rand -base64 48`. |
| `JWT_REFRESH_SECRET` | **yes** | Boot throws without it. Different value. |
| `JWT_EXPIRE_IN` | no | Defaults `1h`. |
| `JWT_REFRESH_EXPIRE_IN` | no | Defaults `7d`. |
| `BCRYPT_SALT_ROUNDS` | no | Defaults `10`; use `12`. |
| `CORS_ORIGINS` | no | Comma-separated exact origins. Same-origin needs no entry. |
| `EMAIL_FROM` / `_USER` / `_HOST` / `_PORT` / `_PASS` | no | Verification and reset emails fail silently at send time without them. |
| `SUPER_ADMIN_EMAIL` / `_PASSWORD` | no | `seedAdmin.ts` seeds on every boot. Never `Admin123!`. |
| `STRIPE_SECRET_KEY` | **in production** | Boot throws in production without it. |
| `STRIPE_WEBHOOK_SECRET` | **in production** | From the dashboard, Phase 6. |
| `NEXT_PUBLIC_API_URL` | yes | `https://example.com/api/v1`. Must match the GitHub variable. |
| `NEXT_PUBLIC_SITE_URL` | yes | `https://example.com`. Must match the GitHub variable. |
| `BACKEND_IMAGE` / `FRONTEND_IMAGE` | no | Override the GHCR names if your owner differs. |
| `IMAGE_TAG` | no | Supplied per-release by `deploy.sh`. Do not set it here. |

### Verify

```bash
ssh deploy@<VPS_IP> 'docker run --rm hello-world && docker compose version && ufw status verbose && systemctl is-active docker nginx'
```

---

## Phase 4 — Nginx

One file, `deploy/nginx/sfp.conf`. Replace `example.com`, then:

```bash
sudo cp deploy/nginx/sfp.conf /etc/nginx/sites-available/sfp.conf
```

```bash
sudo ln -sf /etc/nginx/sites-available/sfp.conf /etc/nginx/sites-enabled/sfp.conf && sudo rm -f /etc/nginx/sites-enabled/default && sudo nginx -t
```

> **Ordering trap.** The `:443` block references
> `/etc/letsencrypt/live/example.com/fullchain.pem`, which does not exist yet, so
> `nginx -t` fails on a fresh box. Either comment out the two `ssl_certificate`
> lines, reload, run certbot (Phase 6), then uncomment — or install only the `:80`
> block first and let certbot generate the TLS block itself.

### What each part does, and why

| Directive | Reason |
|---|---|
| `proxy_set_header X-Forwarded-Proto $scheme` | **Load-bearing, not boilerplate.** Paired with `app.set('trust proxy', 1)`, this is what makes `req.protocol` read `https`, so uploaded media is stored with `https://` URLs instead of being permanently poisoned with `http://`. |
| `client_max_body_size 55m` | Must be ≥ `express.json({ limit: '50mb' })` in `app.ts`. A multi-page booklet serialises to several MB of canvas JSON. If lower, Nginx returns 413 before the request reaches Node and the error is hard to trace. |
| `location /api/` | `proxy_pass http://127.0.0.1:5001` with `proxy_buffering off` and a 120 s read timeout for PDF generation and large design saves. |
| `location /uploads/` | Declared before the catch-all so media never goes through Next's own `/uploads` rewrite — that would add a pointless second hop through the Node process. `expires 30d`, `Cache-Control: public, immutable`. |
| `location /socket.io/` | `Upgrade` / `Connection $connection_upgrade`, `proxy_read_timeout 7d`. Inert today — `socketHelper.ts` registers empty handlers and no frontend client connects — but free, and easy to forget later. |
| `location /_next/static/` | Content-hashed filenames, so `expires 1y` immutable is safe. |
| `map $http_upgrade $connection_upgrade` | Required for WebSocket upgrades and must live in the `http` context, so it sits outside every `server` block. |
| Security headers | `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`. HSTS is **commented out** deliberately — enable it only once HTTPS is confirmed, because browsers cache it and a broken certificate then locks users out. |
| Port 80 block | 301 to HTTPS, except `/.well-known/acme-challenge/`, which must stay reachable over plain HTTP or renewal fails. |

**Stripe webhook needs no special location.** `/api/v1/orders/webhook` passes
through the generic `/api/` proxy. Nginx does not alter the body, and `app.ts`
captures `req.rawBody` via the `express.json({ verify })` hook for any URL
containing `/webhook`, so signature verification in `order.controller.ts` keeps
working.

### Verify

```bash
sudo nginx -t && sudo systemctl reload nginx
```

```bash
curl -I http://example.com          # expect 301 → https
curl -sS https://example.com/api/v1/health
curl -I https://example.com
```

---

## Phase 5 — Production code changes

Prerequisites for a correct deploy, not optional polish.

### Backend

| File | Change |
|---|---|
| `src/config/index.ts` | Added a `required()` helper that throws at boot. `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET` are always required; `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in production only, so local dev still runs without Stripe credentials. Removed the committed `sk_test_` key and the `'dev-secret'` fallbacks. Added `is_production`, `cors_origins`, and changed the `PORT` default from `'1000'` to `'5001'`. |
| `src/app.ts` | `app.set('trust proxy', 1)`. Replaced the dead CORS allowlist with a delegate that receives `req` and actually rejects: allows no-Origin requests (curl, Stripe webhook, health probe), `CORS_ORIGINS` entries, same-origin (`new URL(origin).host === req.headers.host`), and localhost outside production. |
| `src/server.ts` | `mongoose.connect(url, { maxPoolSize: 10, minPoolSize: 2, serverSelectionTimeoutMS: 5000 })`. |
| `src/app/modules/health/health.route.ts` *(new)* | `GET /api/v1/health` → 200 when `mongoose.connection.readyState === 1`, else 503. Registered first in `routes/index.ts`. Probed by both the Docker `HEALTHCHECK` and `deploy.sh`. |
| `settings.route.ts` | `auth(SUPER_ADMIN, ADMIN)` on **both** GET and PATCH. |
| `settings.interface.ts` | Added `ISettingsPublic` — the masked shape the HTTP layer is allowed to return. |
| `settings.service.ts` | `getSettings()` stays raw for **internal** callers (`media`, `template`, `userDesign` services all need live credentials to configure the upload provider). Added `getPublicSettings()`, which the controller now uses: secrets become `has*` booleans plus the last 4 characters of the key id. `updateSettings()` writes **dotted paths** so a partial payload no longer wipes sibling fields, and skips secret fields that arrive blank. |
| `media.route.ts` | `auth(SUPER_ADMIN, ADMIN, USER)` on `POST /upload` and `GET /`; `auth(SUPER_ADMIN, ADMIN)` on `DELETE /:id`. |
| `template.route.ts` | `auth(SUPER_ADMIN, ADMIN)` on POST/PATCH/DELETE; both GETs stay public. |

Two of those deserve explanation.

**Media is `USER`-accessible, not admin-only.** The obvious fix is
`auth(SUPER_ADMIN, ADMIN)` on the whole router — that breaks `/editor`
completely. `components/user-editor/ImageGalleryModal.tsx` calls both
`uploadMedia` and `getMedia(designId)`, so customers upload and list their own
photos. The vulnerability was *anonymous* writes, so the correct guard is
"authenticated", not "admin". `DELETE` stays admin-only because `Media` has no
owner field — a `USER`-facing delete would let any signed-in customer remove
anyone else's media by id.

**Masking has a paired write-side change.** `settings/storage/page.tsx` loads
settings into React state and posts the whole object back on save. Once GET
returns secrets masked, those fields come back empty on *every* save — so
`updateSettings` treating empty as a value would wipe the stored credentials the
first time an admin changed anything unrelated, such as switching provider. Hence
skip-on-blank, plus placeholders in the UI (`Saved (…AB12) — leave blank to
keep`) so an empty box does not read as lost data.

### Frontend

| File | Change |
|---|---|
| `src/lib/api-url.ts` | Rewritten to three rules: explicit `NEXT_PUBLIC_API_URL` wins → else localhost keeps the `:5001` dev hop → else same-origin `/api/v1`. Every hardcoded host and the `5000`→`5001` string replace are gone. |
| `next.config.ts` | `images.remotePatterns` derived from `NEXT_PUBLIC_SITE_URL`; dropped `dangerouslyAllowLocalIP`; trimmed `allowedDevOrigins` to localhost; `/uploads` rewrite target driven by `BACKEND_INTERNAL_URL`. |
| `src/lib/media-client.ts` | **Paired with the backend guards.** Every call was a bare `fetch` with no `Authorization` header, so adding `auth()` alone would have 401'd every request including admins'. Now attaches `Bearer` from `localStorage.getItem("sfp-access-token")`. The upload sets *only* `Authorization` — adding `Content-Type` would override the multipart boundary the browser generates for `FormData` and multer would reject the body. |
| `src/lib/template-storage.ts` | Auth header on `saveTemplate` / `deleteTemplate`; GETs left anonymous. |
| `settings/storage/page.tsx` | Placeholders reflecting the `has*` flags; adopts the masked response after save so plaintext secrets leave React state. |
| `apps/*/package.json` | Added `"typecheck": "tsc --noEmit"`. `turbo.json` already had the pipeline and the root already exposed `pnpm typecheck`, but neither app declared the script — so the command completed green without checking anything. |

### Verify

```bash
pnpm typecheck
```

Both apps pass. After deploy, the security fix is observable:

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://example.com/api/v1/settings   # expect 401 (was 200, with S3 secrets)
```

---

## Phase 6 — GitHub CI/CD, domain & SSL

### Secrets and variables

Settings → Secrets and variables → Actions.

**Secrets:**

| Name | Value |
|---|---|
| `VPS_HOST` | Server IP or hostname |
| `VPS_USER` | `deploy` |
| `VPS_SSH_KEY` | Private key printed by the bootstrap script, whole file |
| `VPS_PORT` | `22` unless changed |

**Variables** (not secrets — they ship in the client bundle by definition, so
marking them secret only makes them harder to debug):

| Name | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | `https://example.com/api/v1` |
| `NEXT_PUBLIC_SITE_URL` | `https://example.com` |

No passwords and no credentials live in the repository.

### Pipeline

`.github/workflows/deploy.yml`, on `push` to `main` (plus manual
`workflow_dispatch`), with `concurrency: deploy-production` so two releases
cannot race on `.image_tag`.

1. **`prepare`** — derives `tag=sha-<7-char-sha>` and a lowercased owner (GHCR
   requires a lowercase namespace; GitHub usernames need not be).
2. **`build-backend`** / **`build-frontend`** — run in parallel. `context: .`,
   GHA layer cache scoped per app, push `sha-<commit>` **and** `latest`. The
   frontend job first asserts both repository variables are non-empty: an image
   built with an empty `NEXT_PUBLIC_API_URL` only fails later, as broken fetches
   in the browser.
3. **`deploy`** — scp's `docker-compose.yml` and `deploy.sh` so the server's copies
   stay in step with the repo, then runs `/srv/sfp/deploy.sh sha-<commit>`, then
   curls the public endpoints. That last check goes through DNS, TLS and Nginx, so
   it catches proxy and certificate problems the in-container probe cannot see.

There is deliberately **no separate typecheck job**: the backend image runs `tsc`
and the frontend image runs `next build`, which type-checks and lints. A type
error fails the image build before anything is pushed.

### The release script

`deploy/scripts/deploy.sh`, `set -Eeuo pipefail`:

1. Read the currently-live tag from `/srv/sfp/.image_tag` → `PREV`.
2. `IMAGE_TAG=$NEW docker compose pull --quiet`
3. `IMAGE_TAG=$NEW docker compose up -d --remove-orphans`
4. Poll `docker inspect` health status for both services, 120 s each. It reads
   Docker's own `HEALTHCHECK` result rather than curling from the host, so the
   check matches what Docker will act on — and it bails immediately if a container
   has exited rather than burning the whole timeout.
5. **Healthy** → write `$NEW` to `.image_tag`, then `docker image prune -f`.
6. **Unhealthy** → dump the last 60 log lines, `IMAGE_TAG=$PREV docker compose up -d`,
   and `exit 1` so the Actions run goes red.

**Migrations: none needed.** Mongoose is schemaless, there is no migration
framework in the repo, and `seedSuperAdmin()` already runs idempotently on every
boot in `server.ts`.

**Cleanup safety.** Only `docker image prune -f` — dangling images. Never
`--volumes` or `-v`, which would destroy `sfp_uploads` and every piece of
customer-uploaded media.

Manual rollback, any time:

```bash
ssh deploy@<VPS_IP> '/srv/sfp/deploy.sh sha-<older-commit>'
```

### DNS and SSL

1. DNS: `A @ → <VPS_IP>` and `A www → <VPS_IP>`. Wait for propagation:
   ```bash
   dig +short example.com
   ```
2. Issue the certificate:
   ```bash
   sudo certbot --nginx -d example.com -d www.example.com --agree-tos -m you@example.com --redirect
   ```
3. Confirm auto-renewal:
   ```bash
   sudo certbot renew --dry-run && systemctl list-timers | grep certbot
   ```
4. Now uncomment the HSTS header in `sfp.conf` and reload.
5. Stripe dashboard → Developers → Webhooks → add endpoint
   `https://example.com/api/v1/orders/webhook`. Copy the signing secret into
   `STRIPE_WEBHOOK_SECRET` in `/srv/sfp/.env`, then:
   ```bash
   ssh deploy@<VPS_IP> 'cd /srv/sfp && docker compose up -d --force-recreate backend'
   ```

### First release

The workflow needs images in GHCR before the server can pull, so let CI run
first — push to `main`, watch Actions, then confirm on the box:

```bash
ssh deploy@<VPS_IP> 'cd /srv/sfp && docker compose ps && cat .image_tag'
```

If the pull 401s, the `read:packages` login from Phase 3 step 4 is missing or
expired.

---

## Phase 7 — Testing

### Smoke

```bash
curl -sS https://example.com/api/v1/health                                      # {"status":"ok","database":"connected",...}
curl -s -o /dev/null -w '%{http_code}\n' https://example.com/api/v1/settings    # 401
curl -I http://example.com                                                      # 301 → https
curl -s -o /dev/null -w '%{http_code}\n' https://example.com/                   # 200
```

### Functional

- Register → receive verification email → verify → log in.
- Admin log in at `/admin/login` → author a template in `/admin/admin-editor-v2`
  → save → confirm it appears under `/admin/add-design/<categoryId>`.
- `/admin/gallery` → upload an image. **Check the stored URL is `https://`**, not
  `http://` — this is the `trust proxy` fix, and getting it wrong is only fixable
  with a data migration. Confirm it renders through `next/image` (a 400 here means
  `remotePatterns` is missing the domain).
- `/admin/settings/storage` → confirm secret fields show `Saved — leave blank to
  keep`, change the provider, save, and confirm the credentials survive.
- `/editor` → personalise a template → upload a photo through the image gallery
  modal (this is the `USER`-role media path) → save the design.
- `/cart` → `/checkout` → Stripe test card `4242 4242 4242 4242` → order appears
  in `/admin/orders`, and the webhook shows a 200 in the Stripe dashboard.

### Infrastructure

Uploaded media must survive a full stack restart:

```bash
ssh deploy@<VPS_IP> 'cd /srv/sfp && docker compose down && docker compose up -d' && sleep 20 && curl -I https://example.com/uploads/<known-file>
```

Ports must not be publicly reachable:

```bash
curl -m 5 http://<VPS_IP>:3000 ; curl -m 5 http://<VPS_IP>:5001   # both must fail
```

Rollback must actually work — point at a deliberately broken tag and confirm the
run goes red while the site stays up:

```bash
ssh deploy@<VPS_IP> '/srv/sfp/deploy.sh sha-doesnotexist'
```

Then the real thing: push a trivial commit to `main` and confirm Actions builds,
deploys, and the health gate passes.

---

## Phase 8 — Production security & monitoring

### Rotate everything that has ever been in git or `.env.example`

These are burned. The repository's committed `config/index.ts` contained a
working Stripe key, and the local `.env` in this working tree contains
`JWT_SECRET=secret`, `JWT_REFRESH_SECRET=refresh-secret`,
`SUPER_ADMIN_PASSWORD=Admin123!`, a live Atlas connection string, and a Gmail app
password. Do not carry any of them to production.

- [ ] Stripe secret key — rotate in the dashboard (it is in git history)
- [ ] `JWT_SECRET` and `JWT_REFRESH_SECRET` — `openssl rand -base64 48`, different values
- [ ] `SUPER_ADMIN_PASSWORD` — strong and unique; change again after first login
- [ ] Atlas database user password; create a dedicated least-privilege user
- [ ] Gmail app password
- [ ] **Any S3/R2/imgbb credentials already in the Atlas `settings` document** —
      assume compromised. `GET /api/v1/settings` was world-readable and returned
      them in plaintext.

### Atlas

Allowlist only the VPS IP, use a dedicated least-privilege database user, and
enable automated backups.

### Uploads backup

The named volume is the only copy of customer media. Nightly cron as `deploy`:

```bash
0 3 * * * docker run --rm -v sfp_uploads:/data -v /srv/backups:/b alpine tar czf /b/uploads-$(date +\%F).tar.gz -C /data . && find /srv/backups -name 'uploads-*.tar.gz' -mtime +14 -delete
```

### Monitoring

Point an uptime checker at `https://example.com/api/v1/health` — it returns 503
on database loss, so it catches a degraded backend, not just a dead process.
Uptime Kuma on the same VPS works, though an external checker also catches the
host being down.

Docker log rotation is handled by the compose `logging` block and the daemon
default; `logrotate` already covers Nginx.

### Known follow-ups (no deploy impact, tracked in `CLAUDE.md`)

- **No rate limiting on auth routes.** `express-rate-limit` is not a dependency.
  `/login`, `/forget-password`, `/verify-email` and `/resend-verify-email` accept
  unlimited attempts, permitting brute force, account enumeration and
  email-send abuse. Worth doing soon.
- `change-password` is guarded `auth(ADMIN, USER)`, so a `SUPER_ADMIN` cannot
  change their own password.
- The `EDITOR` role can be created but no `auth()` call anywhere accepts it, so
  such an account gets 403 on every protected route.
- Socket.IO is wired up but registers empty handlers and has no client.
- No password complexity requirements on registration, reset or change-password.

---

## Final checklist

**Build**
- [ ] `pnpm typecheck` passes for both apps
- [ ] `docker build` succeeds for both images
- [ ] `docker run --rm sfp-backend:test node -e "require('@sfp/shared-types').USER_ROLES"` prints the enum
- [ ] `docker compose -f docker-compose.yml -f docker-compose.build.yml up -d` brings both containers healthy

**Server**
- [ ] Ubuntu 24.04, bootstrap script run, 2 GB swap active
- [ ] Docker Engine + **Compose v2** installed
- [ ] UFW allows only 22/80/443
- [ ] SSH: password auth disabled, root login disabled, your key present
- [ ] `/srv/sfp/.env` populated with freshly generated secrets, `chmod 600`
- [ ] `read:packages` PAT logged in to GHCR as `deploy`
- [ ] Atlas Network Access includes the VPS IP

**CI/CD**
- [ ] Secrets `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`, `VPS_PORT` set
- [ ] Variables `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL` set and matching `/srv/sfp/.env`
- [ ] Push to `main` builds, pushes to GHCR, and releases
- [ ] `/srv/sfp/.image_tag` matches the deployed commit
- [ ] A deliberately bad tag rolls back and fails the run red

**Domain & TLS**
- [ ] DNS `A` records for apex and `www` resolve to the VPS
- [ ] Certificate issued; `certbot renew --dry-run` passes; timer active
- [ ] `http://` 301s to `https://`
- [ ] HSTS enabled *after* HTTPS was confirmed working

**Application**
- [ ] `/api/v1/health` returns 200 with `"database":"connected"`
- [ ] `/api/v1/settings` returns **401**
- [ ] `http://<VPS_IP>:3000` and `:5001` are **not** reachable from outside
- [ ] Uploaded media is stored with an `https://` URL and renders via `next/image`
- [ ] Media survives `docker compose down && up`
- [ ] Customer editor can upload a photo (the `USER`-role media path)
- [ ] Storage settings save without wiping stored credentials
- [ ] Stripe test checkout completes and the webhook returns 200

**Security**
- [ ] Every credential in the *Rotate everything* list above has been rotated
- [ ] Atlas backups enabled
- [ ] Nightly uploads backup cron installed
- [ ] Uptime monitor pointed at `/api/v1/health`
