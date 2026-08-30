
the project is updated a lot. now review again and update "CLAUDE.md" file

I'll survey the current state of the repo before rewriting anything.


Ran 2 commands
Repo has grown substantially. Let me verify the documented bugs and map the new surface area.


Ran 2 commands
Now verifying each documented bug against current code.


Ran 26 commands
I have a full picture. Writing the updated guide.

Updated
CLAUDE.md
+387
-225
CLAUDE.md is rewritten against the current main (906f474). Every claim was verified in source; line numbers are current.

What changed structurally

Documented the 5 backend modules the old guide missed entirely: admin, cart, order, userDesign, plus Stripe checkout/webhooks and the pluggable media storage (local | imgbb | s3 | r2).
Added an API surface table with the auth guard on each route group.
Corrected the directory tree — components/admin-editor-v2/, checkout/, and home/ are empty directories, not component trees.
Added the real template→order data flow and updated dependency versions (Next 16.1.6, React 19.2.3, Fabric 7.1, pnpm 11.16.0).
8 of the 24 old issues were already fixed (delete key, undo checkpoints, bleed stale closure, SVG page overwrite, charSpacing, auth validation, unhandledRejection). Those are listed in a "verified fixed" table so they don't get re-reported.

New critical findings, all confirmed:

GET /api/v1/settings has no auth and no field masking — it returns s3Config.secretAccessKey, r2Config.secretAccessKey, and the imgbb API key to any anonymous caller. PATCH is equally open, so uploads can be repointed to an attacker's bucket. /media and /templates are also unguarded. If this has been deployed, those storage credentials should be rotated.
A working Stripe secret key is committed as a fallback literal at config/index.ts:32. It's a sk_test_ key, so test-mode only — but still a live credential in git.
The CORS allowlist at app.ts:32 is dead code — both branches call callback(null, true), so with credentials: true every origin is accepted.
JWT secrets silently fall back to 'dev-secret'.
Docker builds cannot succeed: both Dockerfiles run npm ci on a pnpm workspace with workspace:* deps and no package-lock.json, and compose's build context excludes packages/.
Two smaller ones worth noting: pnpm typecheck passes without type-checking anything (neither app declares the script), and the EDITOR role can be created by the admin module but no auth() guard accepts it, so those accounts are locked out of every route.


/create-pr

Prompt:
Review my entire project/codebase and create a complete deployment plan for deploying it to a Hostinger VPS/server.
Deployment Flow
I want the deployment process to work like this:
Local Project → GitHub → Hostinger Server → Docker → Nginx → Live Website/API
The goal is that after the initial server setup, deployment should be as automated as possible. Ideally:

1. I push code to GitHub.
2. GitHub automatically triggers the deployment.
3. The Hostinger server pulls the latest code.
4. Docker builds/rebuilds the application.
5. The application starts automatically.
6. Nginx handles the domain, reverse proxy, SSL, and routing.
7. The new version goes live without manually uploading files to the server.

What I Need You To Do
First, review the complete project carefully and identify:

* Frontend technology and framework
* Backend technology and framework
* Database
* Required environment variables
* Build and start commands
* Required Node.js/runtime versions
* Required ports
* File/folder structure
* Any dependencies that may cause deployment issues
* Whether the project is suitable for Docker
* Whether frontend and backend should use separate Docker containers
* Any production configuration that needs to be changed

Then create a detailed deployment architecture and implementation plan.
Docker Setup
Create/recommend the required Docker configuration, including:

* Dockerfile for the frontend
* Dockerfile for the backend if required
* docker-compose.yml / compose.yaml
* Production-ready Docker configuration
* Environment variable configuration
* Container networking
* Persistent volumes if required
* Database connection configuration
* Health checks
* Restart policies
* Production build optimization
* Proper handling of logs

Do not expose unnecessary container ports publicly.
Nginx Setup
Set up Nginx as the main reverse proxy.
The plan should include:

* Domain configuration
* Frontend routing
* Backend/API routing
* Reverse proxy configuration
* WebSocket support if required
* SSL/HTTPS
* HTTP → HTTPS redirect
* Proper headers
* Upload/file-size limits if required
* Security considerations
* Separate configuration for frontend and API if needed

For example:
https://example.com → Frontend container
https://example.com/api → Backend container
GitHub → Hostinger Deployment
I want automatic deployment whenever I push to the main branch.
Design the best approach using GitHub Actions or another reliable CI/CD method.
The workflow should:

1. Detect a push to the production branch.
2. Connect securely to the Hostinger VPS.
3. Pull the latest code.
4. Build the Docker images.
5. Stop/update the old containers safely.
6. Start the new containers.
7. Run required migrations or deployment commands.
8. Verify that the application is healthy.
9. Roll back or keep the previous version if deployment fails, if practical.
10. Clean up unused Docker images/containers without affecting persistent data.

Use SSH keys and GitHub Secrets, not passwords or hardcoded credentials.
Server Setup
Provide the exact Hostinger VPS setup steps, including:

* Required Ubuntu version
* Required server resources
* Docker installation
* Docker Compose installation
* Git installation
* Nginx installation
* Firewall configuration
* Required ports
* Domain DNS configuration
* SSL certificate setup
* Directory structure on the server
* Environment file setup
* GitHub SSH/deployment configuration
* File permissions
* Security hardening

Production Architecture
Show the final architecture clearly, for example:
Developer
↓ push
GitHub Repository
↓
GitHub Actions
↓
SSH
↓
Hostinger VPS
↓
Docker Compose
├── Frontend Container
├── Backend Container
└── Database Container / External Database
↓
Nginx
↓
Domain + HTTPS
Important Requirements
Please do not make assumptions about my project.
First inspect the actual codebase and determine what needs to be done.
Separate the plan into:
Phase 1 — Project Review
Phase 2 — Dockerization
Phase 3 — Hostinger VPS Setup
Phase 4 — Nginx Configuration
Phase 5 — GitHub CI/CD
Phase 6 — Domain & SSL
Phase 7 — Testing
Phase 8 — Production Security & Monitoring
For every phase, provide:

* What needs to be done
* Why it is needed
* Files that need to be created/modified
* Commands that need to be executed
* Any environment variables required
* Potential problems
* How to verify that it is working

At the end, provide a final deployment checklist and the recommended production architecture.
The main objective is:
After the initial setup, I should only need to push code to GitHub, and the application should automatically deploy to my Hostinger server through Docker and Nginx.

for you knolage you can update the process. but waht i want is push the code will deploy the server automicaly.

Understood — skipping the PR. Let me verify the deployment-critical details I haven't inspected yet.


Ran 4 commands
Two more things to confirm before I write the configs.

Checked dotenv loading and server bootstrap
Codebase review is complete. Now writing the deployment artifacts.


Created 2 files
+120
-19


Select any text to leave a comment for Claude
Deployment Plan — Sydney Funeral Printing V2 → Hostinger VPS
Context
The repo is a Turborepo + pnpm monorepo (@sfp/frontend Next 16, @sfp/backend Express 4, @sfp/shared-types) with no working deployment path today. The existing Docker setup cannot build at all, and several defects only become dangerous once a public domain points at the server. This plan takes it from "runs on localhost" to "git push → live site", and fixes the things that would otherwise break or leak on day one.

Confirmed decisions: images build in GitHub Actions → GHCR; single domain with /api path routing; deploy-blocking security defects fixed as part of this work; domain kept as a example.com placeholder driven by one DOMAIN variable.

Phase 1 — Project review (done; findings drive everything below)
Aspect	Finding
Frontend	Next.js 16.1.6 / React 19.2.3, output: 'standalone' already set — good for Docker
Backend	Express 4.21 + Mongoose 8.7, TS → dist/, entry dist/server.js
Database	MongoDB Atlas (external) — mongodb+srv://. No DB container needed; Atlas needs the VPS IP allowlisted
Runtime	Node 22 (fabric@7 requires node >=20)
Ports	frontend 3000 in-container, backend 5001. config.port defaults to '1000' if PORT is unset — must set it explicitly
Build	pnpm build → turbo, dependsOn: ["^build"]
Suitable for Docker	Yes, two containers (independent runtimes, separate scaling, separate rebuild cadence)
Blockers found that make the current Docker setup unbuildable:

Both Dockerfiles run npm ci against package-lock.json*. This is a pnpm workspace — no such lockfile exists, and npm cannot resolve workspace:*.
docker-compose.yml sets context: ./apps/backend, which excludes packages/shared-types from the build context entirely.
USER_ROLES in packages/shared-types/src/index.ts is a TS enum — a runtime value. shared-types declares "main": "./dist/index.js", so the backend must build shared-types first or require('@sfp/shared-types') throws at boot.
fabric@7.4.0 pulls canvas@3.2.3 + jsdom as optional deps. On Alpine/musl these compile from source (cairo, pango, giflib, librsvg). → use node:22-bookworm-slim, which gets prebuilt glibc binaries.
Port mismatches: backend Dockerfile EXPOSE 4000 vs listening on 5001; compose maps frontend 3000:3000 while dev runs on 5000.
Blockers that only appear in production:

media.controller.ts:11 builds hostUrl = ${req.protocol}://${req.get('host')} and media.service.ts persists that absolute URL into MongoDB. With no app.set('trust proxy') anywhere in the backend, req.protocol behind Nginx is http → every uploaded image is permanently stored as http://example.com/uploads/… → blocked as mixed content on an HTTPS page. Must be fixed before the first production upload.
next.config.ts images.remotePatterns hardcodes only dev hosts. next/image returns 400 for production upload URLs until the real domain is listed.
lib/api-url.ts hardcodes binarybards.online / 10.10.26.177 and derives the API origin by string-replacing 5000→5001 in the hostname — breaks on any domain containing those digits.
apps/backend/uploads/ is written by multer and served by express.static('uploads'). Without a volume, every deploy deletes all uploaded media.
Security defects that go public the moment DNS resolves (fixing per your decision):

settings.route.ts has no auth(), and settings.service.ts does a plain findOne() with no field masking → GET /api/v1/settings anonymously returns s3Config.secretAccessKey, r2Config.secretAccessKey, imgbbConfig.apiKey. PATCH lets anyone repoint all uploads to their own bucket.
media.route.ts and template.route.ts have no auth() → anonymous upload (10 MB/file to disk), delete, and full template CRUD.
app.ts:32-43 — the CORS allowlist is dead code; both branches call callback(null, true). With credentials: true this reflects any origin.
config/index.ts:32 — a working sk_test_ Stripe key is committed as a fallback. Lines 16/18 fall back to 'dev-secret' / 'dev-refresh-secret' for JWT signing, so a missing env var boots with publicly-known signing keys.
server.ts:19 — mongoose.connect() with no serverSelectionTimeoutMS, so an Atlas blip hangs requests for the 30 s default.
Target architecture
Developer ── git push main
                 │
         GitHub Actions
         ├── build @sfp/backend  image ──┐
         └── build @sfp/frontend image ──┤  (NEXT_PUBLIC_API_URL baked in)
                                          ▼
                        ghcr.io/adnanmahmud0/sfp-{backend,frontend}
                                 tags: sha-<commit> + latest
                 │
                 └── ssh deploy@vps → /srv/sfp/deploy.sh sha-<commit>
                                 │
                    docker compose pull && up -d
                                 │
   ┌─────────────────────────────┴───────────────────────────┐
   │  Hostinger VPS · Ubuntu 24.04                            │
   │                                                          │
   │  Nginx (host, :80/:443, Let's Encrypt)                   │
   │    ├── /            → 127.0.0.1:3000  frontend container │
   │    ├── /api/        → 127.0.0.1:5001  backend container  │
   │    ├── /uploads/    → 127.0.0.1:5001  backend container  │
   │    └── /socket.io/  → 127.0.0.1:5001  (upgrade headers)  │
   │                                                          │
   │  docker network `sfp` (internal)                         │
   │  volume  sfp_uploads → /repo/apps/backend/uploads        │
   └──────────────────────────┬───────────────────────────────┘
                              │ mongodb+srv (IP allowlisted)
                        MongoDB Atlas
Container ports bind to 127.0.0.1 only — never 0.0.0.0. Only 22/80/443 are open on the firewall.

Phase 2 — Dockerization
Already written before planning started (review these first):

.dockerignore (root) — build context is now the repo root, so this is what keeps node_modules, .env, .git, and the committed scratch logs out.
apps/backend/Dockerfile — rewritten: node:22-bookworm-slim, all four workspace manifests copied for --frozen-lockfile, pnpm --filter "@sfp/shared-types" build before the backend build, dev-dep prune, single COPY --from=build /repo /repo to an identical path so pnpm's .pnpm symlinks still resolve, non-root node user, HEALTHCHECK via global fetch.
To write:

File	What / why
apps/frontend/Dockerfile	Rewrite mirroring the backend. Build context = repo root. NEXT_PUBLIC_API_URL + NEXT_PUBLIC_SITE_URL as ARG→ENV before next build (client env is inlined at build time). Runner copies only .next/standalone, .next/static, public → small image. CMD ["node","apps/frontend/server.js"] — note the monorepo nesting, confirmed by start-standalone.js.
docker-compose.yml	Replace wholesale. Drop obsolete version:. GHCR images tagged ${IMAGE_TAG:-latest}. ports: "127.0.0.1:3000:3000" / "127.0.0.1:5001:5001". Named volume sfp_uploads → /repo/apps/backend/uploads. restart: unless-stopped. healthcheck per service. logging: json-file with max-size: 10m, max-file: "3" so logs can't fill the disk. env_file: ./.env, explicit PORT/NODE_ENV.
docker-compose.build.yml	Small override adding build: blocks, for building locally or on-server as a fallback.
.env.production.example	Full documented var list (see Phase 3).
apps/frontend/.dockerignore, apps/backend/.dockerignore	Delete — superseded by the root file, and misleading now that context is the root.
Verify

docker build -f apps/backend/Dockerfile -t sfp-backend:test .
docker build -f apps/frontend/Dockerfile --build-arg NEXT_PUBLIC_API_URL=http://localhost:5001/api/v1 -t sfp-frontend:test .
docker run --rm sfp-backend:test node -e "console.log(require('@sfp/shared-types').USER_ROLES)"
The third command is the real test of blocker #3 — it must print the enum, not throw.

Watch for: Next 16 runs ESLint + type-checking during next build, so a type error fails the image build (good — CI catches it before deploy). If canvas still tries to compile, add --no-optional to the frontend install only.

Phase 3 — Hostinger VPS setup
Spec: Ubuntu 24.04 LTS. Because images build in CI, the VPS only runs two Node processes + Nginx — KVM 1 (1 vCPU / 4 GB / 50 GB) is enough; KVM 2 recommended for headroom. Add 2 GB swap regardless.

Steps, as a deploy/scripts/server-bootstrap.sh to be run once as root:

apt update && apt upgrade -y; enable unattended-upgrades.
Create 2 GB swap (fallocate → mkswap → swapon → /etc/fstab).
Docker Engine + Compose v2 from the official apt repo (not docker.io; we need docker compose, not docker-compose).
apt install -y git nginx fail2ban certbot python3-certbot-nginx.
Non-root deploy user, added to the docker group. (Note: docker group membership is root-equivalent — acceptable for a single-purpose host, and why nothing else runs here.)
UFW: allow 22,80,443 → enable. Nothing else.
Harden SSH: PasswordAuthentication no, PermitRootLogin no.
/srv/sfp/ owned by deploy — holds only docker-compose.yml, .env, deploy.sh, .image_tag. No source code on the server.
chmod 600 /srv/sfp/.env.
Generate an ed25519 keypair for CI; public key → ~deploy/.ssh/authorized_keys, private key → GitHub secret VPS_SSH_KEY.
docker login ghcr.io once as deploy using a fine-grained PAT with read:packages only (persists to ~/.docker/config.json).
Atlas → Network Access → add the VPS IP.
Env vars for /srv/sfp/.env (from config/index.ts + .env.example):

DOMAIN, NODE_ENV=production, PORT=5001, DATABASE_URL, BCRYPT_SALT_ROUNDS, JWT_SECRET, JWT_EXPIRE_IN, JWT_REFRESH_SECRET, JWT_REFRESH_EXPIRE_IN, EMAIL_FROM, EMAIL_USER, EMAIL_PORT, EMAIL_HOST, EMAIL_PASS, SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, CORS_ORIGINS, NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SITE_URL.

Generate secrets with openssl rand -base64 48 — do not reuse the .env.example values.

Verify: docker run --rm hello-world; ufw status; systemctl is-active nginx docker; docker pull ghcr.io/adnanmahmud0/sfp-backend:latest as deploy.

Phase 4 — Nginx
One file, deploy/nginx/sfp.conf → symlinked into sites-enabled. Single server block per your decision, so frontend and API are same-origin and CORS preflight never happens in normal use.

server_name example.com www.example.com; — the one place the domain appears (plus the certbot command).
location /api/ → proxy_pass http://127.0.0.1:5001;
location /uploads/ → same backend, plus expires 30d and Cache-Control: public, immutable. This location is matched before Next's own /uploads rewrite in next.config.ts, so Nginx serves media without a double proxy hop.
location /socket.io/ → backend with Upgrade / Connection $connection_upgrade and proxy_read_timeout 7d. (socketHelper.ts is currently a no-op and no frontend client connects — included so it works if that's implemented, at zero cost.)
location /_next/static/ → frontend, expires 1y, immutable.
location / → proxy_pass http://127.0.0.1:3000;
client_max_body_size 50m — must match express.json({ limit: '50mb' }) in app.ts, or large multi-page canvas payloads 413 at the proxy.
proxy_set_header X-Forwarded-Proto $scheme; on every location — this is what makes the Phase 5 trust proxy fix work and stops http:// URLs being written to the database (blocker #6).
Also forward Host, X-Real-IP, X-Forwarded-For.
map $http_upgrade $connection_upgrade in the http context (top of the file, outside server).
Security headers: HSTS (add only after SSL is confirmed working), X-Content-Type-Options: nosniff, Referrer-Policy: strict-origin-when-cross-origin, X-Frame-Options: SAMEORIGIN.
gzip on for text/JSON/JS/CSS/SVG.
Port 80 → 301 to HTTPS, except /.well-known/acme-challenge/.
Stripe webhook note: /api/v1/orders/webhook passes through the generic /api/ proxy. app.ts captures req.rawBody via the express.json({ verify }) hook for any URL containing /webhook, and Nginx does not alter the body, so signature verification in order.controller.ts:31 keeps working. No special location needed.

Verify: nginx -t; then curl -I https://example.com, curl https://example.com/api/v1/health, curl -I http://example.com (expect 301).

Phase 5 — Production code changes
These are prerequisites for a correct deploy, not optional polish.

Backend

File	Change
apps/backend/src/app.ts	app.set('trust proxy', 1) — fixes blocker #6. Make the CORS negative branch actually reject (callback(new Error(...))), and drive allowedOrigins from a CORS_ORIGINS env var, dropping the hardcoded binarybards.online / 10.10.26.177 / trycloudflare.com entries and the NODE_ENV === 'development' catch-all.
apps/backend/src/config/index.ts	Delete the Stripe key literal and the 'dev-secret' / 'dev-refresh-secret' JWT fallbacks; throw at boot when JWT_SECRET, JWT_REFRESH_SECRET, DATABASE_URL, or STRIPE_SECRET_KEY are missing. Rotate the exposed Stripe key in the dashboard — it is in git history.
apps/backend/src/server.ts	mongoose.connect(url, { maxPoolSize: 10, minPoolSize: 2, serverSelectionTimeoutMS: 5000 }).
apps/backend/src/app/modules/health/health.route.ts (new)	GET /api/v1/health → 200 {status:'ok'} when mongoose.connection.readyState === 1, else 503. Follows the existing *.route.ts module convention; registered in routes/index.ts. This is what Docker HEALTHCHECK and the CI deploy gate both probe.
settings.route.ts	auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN) on both GET and PATCH.
settings.service.ts	Return a masked view on read (hasS3Credentials: boolean + last-4), never raw secrets. Paired change, easy to miss: settings/storage/page.tsx does setSettings(data) from GET and posts the whole object back on save — so updateSettings must ignore empty/masked secret fields and keep the stored value, or the first save after masking wipes the credentials.
media.route.ts	auth(SUPER_ADMIN, ADMIN) on POST /upload and DELETE /:id.
template.route.ts	auth(SUPER_ADMIN, ADMIN) on POST/PATCH/DELETE; leave both GETs public (the storefront reads them).
Frontend

File	Change
src/lib/api-url.ts	Collapse to: explicit NEXT_PUBLIC_API_URL wins → else localhost keeps the :5001 hop for dev → else same-origin /api/v1. Removes every hardcoded host and the 5000→5001 string replace, and makes the production image domain-agnostic.
next.config.ts	Drive images.remotePatterns from NEXT_PUBLIC_SITE_URL (fixes blocker #7 — otherwise next/image 400s on all uploaded media); drop dangerouslyAllowLocalIP; trim allowedDevOrigins to localhost.
Also rotate SUPER_ADMIN_PASSWORD — DB/seedAdmin.ts seeds that account on every boot and .env.example ships Admin123!.

Not in scope (documented in CLAUDE.md, no deploy impact): rate limiting on auth routes, the EDITOR role dead end, editor refactors.

Phase 6 — GitHub CI/CD
.github/workflows/deploy.yml, on: push: branches: [main], two jobs:

build — permissions: {contents: read, packages: write}; docker/login-action with the built-in GITHUB_TOKEN; docker/build-push-action per app with context: ., GHA layer cache, tags sha-<commit> and latest. NEXT_PUBLIC_API_URL / NEXT_PUBLIC_SITE_URL passed as build-args from repo variables (not secrets — they're public by definition).

deploy — needs: build; appleboy/ssh-action → /srv/sfp/deploy.sh sha-<commit>.

deploy/scripts/deploy.sh (lives on the server, set -Eeuo pipefail):

Read current tag from /srv/sfp/.image_tag → PREV.
IMAGE_TAG=$NEW docker compose pull
docker compose up -d --remove-orphans
Poll docker inspect --format '{{.State.Health.Status}}' on both services until healthy, 90 s timeout.
Healthy → write $NEW to .image_tag, docker image prune -f.
Unhealthy → IMAGE_TAG=$PREV docker compose up -d, log, exit 1 so the Actions run goes red.
Migrations: none. Mongoose is schemaless and there is no migration framework; seedSuperAdmin() runs on every boot in server.ts:23 and is idempotent.

Cleanup safety: only docker image prune -f (dangling images). Never --volumes / -v — that would destroy sfp_uploads.

Secrets: VPS_HOST, VPS_USER, VPS_SSH_KEY, VPS_PORT. Variables: NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SITE_URL. No passwords, no credentials in the repo.

Watch for: the server pulls from a private GHCR package, so the read:packages PAT login from Phase 3 step 11 must be in place or pull 401s. The workflow's own GITHUB_TOKEN is per-run and cannot be reused on the server.

Phase 7 — Domain, SSL & testing
DNS: A @ → <VPS_IP>, A www → <VPS_IP>. Wait for propagation (dig +short example.com).
certbot --nginx -d example.com -d www.example.com → then add HSTS.
systemctl list-timers | grep certbot to confirm auto-renewal; certbot renew --dry-run.
Stripe dashboard → webhook endpoint https://example.com/api/v1/orders/webhook; copy the signing secret into STRIPE_WEBHOOK_SECRET and restart.
End-to-end checks

curl https://example.com/api/v1/health → 200
curl -s -o /dev/null -w '%{http_code}' https://example.com/api/v1/settings → 401 (was 200 with secrets)
Register → verify email → login
Admin login → author a template in /admin/admin-editor-v2 → save
Upload an image in the gallery → confirm the stored URL is https://, and that it renders through next/image
/editor → personalise → save design → cart → Stripe test checkout → order appears in /admin/orders
docker compose down && docker compose up -d → uploaded media survives (volume check)
Push a trivial commit → confirm Actions builds, deploys, and the health gate passes
Phase 8 — Production security & monitoring
Rotate everything that has ever been in git or .env.example: Stripe secret key, JWT secrets, super-admin password, and any S3/R2/imgbb credentials already in the Atlas settings document (assume compromised — they were world-readable).
Atlas: IP allowlist only the VPS, dedicated DB user with least privilege, enable automated backups.
Nightly cron: docker run --rm -v sfp_uploads:/data -v /srv/backups:/b alpine tar czf /b/uploads-$(date +%F).tar.gz -C /data ., keep 14 days.
Docker log rotation is handled by the compose logging block; logrotate already covers Nginx.
Uptime monitoring against /api/v1/health (Uptime Kuma on the VPS, or any external checker).
Follow-ups worth doing soon, tracked in CLAUDE.md: express-rate-limit on /login + /forget-password + /resend-verify-email; add SUPER_ADMIN to the change-password guard; resolve the EDITOR role.
Final deliverables
New: apps/frontend/Dockerfile (rewrite), docker-compose.yml (rewrite), docker-compose.build.yml, .env.production.example, .github/workflows/deploy.yml, deploy/nginx/sfp.conf, deploy/scripts/deploy.sh, deploy/scripts/server-bootstrap.sh, apps/backend/src/app/modules/health/health.route.ts, DEPLOYMENT.md (the runbook: all 8 phases with copy-paste commands).

Modified: apps/backend/src/{app.ts, server.ts, config/index.ts, routes/index.ts}, settings.{route,service}.ts, media.route.ts, template.route.ts, apps/frontend/src/lib/api-url.ts, apps/frontend/next.config.ts, CLAUDE.md (ISSUE 13 and BUGs 1–3 resolved by this work).

Deleted: apps/frontend/.dockerignore, apps/backend/.dockerignore.

Done already: root .dockerignore, apps/backend/Dockerfile.

Deployment checklist
not done
docker build succeeds for both images locally
not done
require('@sfp/shared-types').USER_ROLES resolves inside the backend image
not done
VPS bootstrapped; UFW allows only 22/80/443; containers bound to 127.0.0.1
not done
/srv/sfp/.env populated with freshly generated secrets, chmod 600
not done
Atlas IP allowlist includes the VPS
not done
read:packages PAT logged in on the server
not done
GitHub secrets + variables set
not done
DNS resolves; certbot issued; HTTP redirects to HTTPS
not done
/api/v1/health 200; /api/v1/settings 401
not done
Uploaded media survives docker compose down/up and is served over https://
not done
Stripe webhook verified against the live endpoint
not done
Push to main deploys automatically and rolls back on an unhealthy release
