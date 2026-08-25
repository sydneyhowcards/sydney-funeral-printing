# Sydney Funeral Printing V2 — Project Guide & Problem Analysis

> Last reviewed against `main` @ `906f474`. Line numbers below were verified at that commit.

## Project Overview

A funeral stationery (booklets / memorial cards / bookmarks) design-and-order platform with three editing surfaces:

- **Admin Editor** (`/admin/admin-editor`): advanced Fabric.js canvas editor for authoring reusable templates.
- **Admin Editor V2** (`/admin/admin-editor-v2`): newer template authoring page that composes the same `admin-editor` components but wires template save/load through `template-storage` + `user-designs-api`.
- **User Editor** (`/editor`): simplified, modal-driven editor for personalising a pre-made template, gated by per-category rules.

The platform also covers the full commerce path: instant quote → design → review → cart → Stripe checkout → order tracking → admin order management.

### Tech Stack

- **Monorepo**: Turborepo 1.13.4 + pnpm 11.16.0 workspaces
- **Frontend** (`@sfp/frontend`): Next.js 16.1.6, React 19.2.3, TypeScript 5, Fabric.js 7.1, Tailwind CSS 4, jsPDF 4, radix-ui, shadcn, `@dnd-kit`, `react-image-crop`, recharts, zod 4, react-hot-toast + sonner
- **Backend** (`@sfp/backend`): Node 22, Express 4.21, TypeScript 5.6, Mongoose 8.7, JWT, bcryptjs, Nodemailer, Multer, Stripe 22.5, `@aws-sdk/client-s3`, Socket.IO 4.8, Winston, zod 3
- **Shared Types** (`@sfp/shared-types`): `ICategoryBase`, `ICategoryField`, `USER_ROLES`
- **Shared Config** (`@sfp/config`): base `tsconfig` for all packages
- **Database**: MongoDB (Atlas)
- **Media storage**: pluggable — `local` | `imgbb` | `s3` | `r2`, selected at runtime from the `Settings` document
- **Client storage**: IndexedDB (`EditorDB`) for editor/template state, `localStorage` for auth tokens, `sessionStorage` for quote/review-mode

### Ports

| Service | Dev port | Notes |
|---|---|---|
| Frontend | 5000 | `next dev -p 5000` |
| Backend | 5001 | from `PORT` env; `config.port` defaults to `1000` if unset |

---

## Directory Structure

```
/
├── apps/
│   ├── backend/                        # @sfp/backend — Express API server
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── builder/QueryBuilder.ts
│   │   │   │   ├── middlewares/         # auth.ts, validateRequest.ts,
│   │   │   │   │                        # fileUploadHandler.ts, globalErrorHandler.ts
│   │   │   │   └── modules/             # admin, auth, cart, category, media,
│   │   │   │                            # order, resetToken, settings, template,
│   │   │   │                            # user, userDesign
│   │   │   ├── config/index.ts          # env loader
│   │   │   ├── DB/seedAdmin.ts          # seeds SUPER_ADMIN on boot
│   │   │   ├── errors/                  # ApiError, handleZodError, handleValidationError
│   │   │   ├── helpers/                 # emailHelper, jwtHelper, paginationHelper, socketHelper
│   │   │   ├── routes/index.ts          # mounts all modules under /api/v1
│   │   │   ├── shared/                  # catchAsync, sendResponse, debug, emailTemplate,
│   │   │   │                            # getFilePath, pick, unlinkFile, constrant.ts
│   │   │   ├── types/                   # auth, email, emailTamplate(sic), errors, pagination
│   │   │   ├── util/                    # cryptoToken, generateOTP
│   │   │   ├── app.ts                   # express app (CORS allowlist, 50mb json, webhook rawBody)
│   │   │   └── server.ts                # entry: mongoose.connect, seed, listen, Socket.IO
│   │   ├── migrate-thumbnails.ts        # one-off script (see ISSUE 19)
│   │   ├── test_stripe.js               # scratch script (see ISSUE 19)
│   │   ├── update_db.js                 # scratch script (see ISSUE 19)
│   │   └── update_booklets_config.js    # scratch script (see ISSUE 19)
│   │
│   └── frontend/                        # @sfp/frontend — Next.js app
│       ├── src/
│       │   ├── app/
│       │   │   ├── (auth)/              # login, register, forgot-password, otp,
│       │   │   │                        # reset-password, admin/login
│       │   │   ├── (main)/              # home, pricing, categories via select-design,
│       │   │   │                        # instant-quote, help-with-text, editor,
│       │   │   │                        # select-design/[id], cart, checkout,
│       │   │   │                        # my-designs, profile
│       │   │   └── admin/
│       │   │       ├── (admin)/         # dashboard, categories, orders, gallery,
│       │   │       │                    # add-admin, add-design/[categoryId],
│       │   │       │                    # settings, settings/storage, admin-editor-v2
│       │   │       └── admin-editor/    # v1 admin canvas editor page
│       │   ├── components/
│       │   │   ├── admin-editor/        # Canvas, FabricCanvas, PropertiesPanel,
│       │   │   │                        # ToolPalette, TopMenuBar, LayersPanel
│       │   │   ├── admin-sidebar/       # dashboard shell, nav, data-table, charts
│       │   │   ├── user-editor/         # InvitationEditor, PageCanvas, typs.ts,
│       │   │   │                        # Text/Image/Shape/Crop/Gallery/ColorPalette modals
│       │   │   ├── ui/                  # shadcn primitives
│       │   │   ├── admin-editor-v2/     # EMPTY dir (page lives under app/, no components)
│       │   │   ├── checkout/            # EMPTY dir
│       │   │   ├── home/                # EMPTY dir
│       │   │   └── *.tsx                # navbar, auth forms, FloatingActions
│       │   ├── context/                 # EditorContext.tsx, AuthContext.tsx
│       │   ├── hooks/                   # use-draggable.ts, use-mobile.ts
│       │   ├── lib/                     # api-client, api-url, template-storage, storage,
│       │   │                            # categories-store, categoriesData, category-config,
│       │   │                            # cart-api, orders-api, orders-store, user-designs-api,
│       │   │                            # profile-api, admins-store, media-client, colors, utils
│       │   └── utils/cropImage.ts
│       ├── public/                      # logo, home imagery, project/*.json (see ISSUE 20)
│       ├── build_output.txt              # committed build log (see ISSUE 19)
│       ├── dev_output.txt                # committed dev log (see ISSUE 19)
│       └── lint_errors.txt               # committed empty log (see ISSUE 19)
│
├── packages/
│   ├── shared-types/src/index.ts        # ICategoryBase, ICategoryField, USER_ROLES
│   └── config/tsconfig.base.json        # shared compiler options
│
├── turbo.json                           # pipeline: dev, build, lint, typecheck, start
├── pnpm-workspace.yaml                  # apps/*, packages/* + allowBuilds
├── .npmrc                               # only-built-dependencies allowlist
├── docker-compose.yml                   # frontend + backend (see ISSUE 13)
├── .env.example                         # template for root .env
└── Sydney_Funeral_Printing_API.postman_collection.json
```

### Workspace Packages

| Package | Name | Description |
|---------|------|-------------|
| `apps/backend` | `@sfp/backend` | Express API server (port 5001) |
| `apps/frontend` | `@sfp/frontend` | Next.js application (port 5000) |
| `packages/shared-types` | `@sfp/shared-types` | Shared TypeScript interfaces & enums |
| `packages/config` | `@sfp/config` | Shared tsconfig base configuration |

---

## API Surface

All routes mount under `/api/v1` (`apps/backend/src/routes/index.ts`).

| Path | Module | Auth guard |
|---|---|---|
| `/auth` | login, refresh, forget/reset/change-password, verify-email, resend-verify-email | public except `change-password` (`ADMIN`, `USER`) |
| `/user` | profile get/update | `SUPER_ADMIN`, `ADMIN`, `USER` |
| `/admins` | admin CRUD | `SUPER_ADMIN`, `ADMIN` |
| `/categories` | category CRUD + pricing | mutations: `SUPER_ADMIN`, `ADMIN`; reads public |
| `/templates` | template CRUD | **none** — see BUG 1 |
| `/settings` | storage-provider config | **none** — see BUG 1 |
| `/media` | upload / list / delete | **none** — see BUG 1 |
| `/user-designs` | saved user designs | `SUPER_ADMIN`, `ADMIN`, `USER` |
| `/cart` | cart CRUD | `SUPER_ADMIN`, `ADMIN`, `USER` |
| `/orders` | create/list/get + admin status updates | user routes: all three roles; admin routes: `SUPER_ADMIN`, `ADMIN` |
| `/orders/webhook` | Stripe webhook | public by design (signature-verified) |

`app.ts` captures `req.rawBody` via the `express.json({ verify })` hook for any URL containing `/webhook`, which is what `order.controller.ts:31` reads for Stripe signature verification.

---

## CRITICAL BUGS

### BUG 1: Unauthenticated Admin Endpoints Leak Storage Credentials
**Files**: `apps/backend/src/app/modules/settings/settings.route.ts`, `media/media.route.ts`, `template/template.route.ts`

None of these routers apply the `auth()` middleware:

```typescript
// settings.route.ts — entire file
router.get('/', SettingsController.getSettings);
router.patch('/', SettingsController.updateSettings);
```

**Problem**: `GET /api/v1/settings` returns the raw `Settings` document with **no auth and no field masking** (`settings.service.ts` does a plain `findOne()`; the model declares no `select: false`). That document holds `s3Config.secretAccessKey`, `r2Config.secretAccessKey`, and `imgbbConfig.apiKey` (`settings.interface.ts`). Any anonymous caller can read the project's object-storage credentials, and `PATCH /api/v1/settings` lets them repoint all uploads to a bucket they control.

The same gap lets anonymous callers upload files (`POST /api/v1/media/upload`, 10 MB each, written to disk), delete any media record, and create/patch/delete every template.

**Solution**:
1. Add `auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN)` to all `settings` and `media` mutation routes, and to `template` create/patch/delete. Keep `GET /templates` public if the storefront needs it.
2. Never return secrets: mark credential fields `select: false` in `settings.model.ts`, and have `getSettings` return a masked view (e.g. `hasS3Credentials: boolean` plus last-4 of the key id) for the admin UI.
3. Rotate any S3/R2/imgbb credentials already stored in the deployed database — assume they are compromised.

---

### BUG 2: Live Stripe Secret Key Hardcoded as a Fallback
**File**: `apps/backend/src/config/index.ts`
**Line**: 32

```typescript
stripe_secret_key: process.env.STRIPE_SECRET_KEY || 'sk_test_51U22uy…3j7e6idq',
```

**Problem**: A real Stripe secret key is committed to the repository as a default value. It is a `sk_test_` key rather than a live one, so the blast radius is test-mode data — but it is still a working credential in version control, and the pattern means a missing env var silently charges the wrong account instead of failing loudly.

**Solution**: Remove the literal. Fail fast at boot if the key is absent:
```typescript
stripe_secret_key: process.env.STRIPE_SECRET_KEY,
```
and throw during startup when `!config.stripe_secret_key`. Then rotate the exposed key in the Stripe dashboard. Note the same file falls back to `'dev-secret'` / `'dev-refresh-secret'` for JWT signing (lines 16, 18) — apply the same fail-fast treatment there (see ISSUE 8).

---

### BUG 3: CORS Allowlist Is Dead Code — Every Origin Is Accepted
**File**: `apps/backend/src/app.ts`
**Lines**: 32–43

```typescript
origin: (origin, callback) => {
  if (isOriginAllowed(origin)) {
    callback(null, true);
  } else {
    callback(null, true);   // ← rejected origins are also allowed
  }
},
```

**Problem**: `isOriginAllowed` builds a careful allowlist (`binarybards.online`, localhost, LAN ranges, cloudflare tunnels) and then both branches return `true`. Combined with `credentials: true`, this reflects any requesting origin, so any website can make credentialed cross-origin calls to the API. The allowlist gives a false impression of protection during review.

**Solution**: Make the negative branch actually reject:
```typescript
callback(new Error(`Origin not allowed: ${origin}`));
```
Also drop the `return process.env.NODE_ENV === 'development'` catch-all inside `isOriginAllowed` in favour of an explicit env-driven list, and prefer `config.node_env` over reading `process.env` directly here.

---

### BUG 4: Shadow Units Incorrectly Converted
**File**: `apps/frontend/src/components/admin-editor/PropertiesPanel.tsx`
**Lines**: 1027–1070 (UI), 318–324 (`updateProperty`)

```typescript
value={parseFloat(toUser(props.shadowBlur).toFixed(1))}
onChange={(e) => updateProperty("shadowBlur", fromUser(parseFloat(e.target.value)))}
```

**Problem**: `shadowBlur`, `shadowOffsetX`, and `shadowOffsetY` are round-tripped through the unit system, but Fabric.js shadow properties are always pixels regardless of the editor's `unit` setting. With `unit = 'mm'` (the default in `EditorContext`), a blur the user sets to `4` is stored as ~11.3 px, and reads back wrong.

**Solution**: Bypass conversion for all three. Bind the inputs directly to `props.shadowBlur` / `shadowOffsetX` / `shadowOffsetY` and label the controls `px` explicitly rather than using the active unit label.

---

### BUG 5: Bleed Guides Never Render
**File**: `apps/frontend/src/components/admin-editor/Canvas.tsx`
**Lines**: 519–546

**Problem**: `updateBleedSystem` still removes any object whose id starts with `bleed-`, computes `horizontalBleed` / `verticalBleed`, and checks `showBleedGuides` — then both the guard branch and the fall-through do nothing but set `backgroundColor = "#ffffff"` and re-render. No guide objects are ever added, so the bleed toggle is inert and the computed bleed values are discarded. Templates authored with a non-zero bleed give no visual trim indication.

The earlier stale-closure concern here is resolved: the function now reads fresh page data via `pages.find(p => p.id === targetPageId)` (line 527) instead of capturing a single page object.

**Solution**: Either draw the guides (four `fabric.Rect`/`Line` objects at the trim boundary, `selectable: false`, `evented: false`, `excludeFromExport: true`, tagged `bleed-*`), or remove the function, the `showBleedGuides` state, and the `refreshBleed` hook (`Canvas.tsx:212`, `556`) so the dead path stops implying a working feature.

---

## HIGH-PRIORITY ISSUES

### ISSUE 6: `EDITOR` Role Can Be Created but Is Locked Out Everywhere
**Files**: `apps/backend/src/app/modules/admin/admin.service.ts` (lines 11, 19, 41), all `*.route.ts`

**Problem**: `admin.service.ts` accepts `USER_ROLES.EDITOR` when creating and updating admins, and lists editors in the admin table. But no `auth()` call anywhere passes `USER_ROLES.EDITOR`, so an editor account can authenticate and then receives `403` on every protected route. The role is half-implemented.

Related gap on the same axis: `auth.route.ts:48` guards `change-password` with `auth(USER_ROLES.ADMIN, USER_ROLES.USER)` only, so a `SUPER_ADMIN` cannot change their own password.

**Solution**: Decide whether `EDITOR` is real. If yes, add it to the guards it should reach (templates, media, categories read/write) and document the permission matrix. If no, remove it from `USER_ROLES` and `admin.service.ts`. Either way, add `SUPER_ADMIN` to the `change-password` guard.

---

### ISSUE 7: No Rate Limiting on Auth Routes
**File**: `apps/backend/src/app/modules/auth/auth.route.ts`

**Problem**: `express-rate-limit` is not a dependency and no limiter middleware exists anywhere in the backend. `/login`, `/forget-password`, `/verify-email`, and `/resend-verify-email` accept unlimited attempts, permitting brute force, account enumeration, and email-send abuse through the Nodemailer path.

**Solution**: Add `express-rate-limit`; apply a strict limiter (e.g. 5 requests / minute / IP) to `/login`, `/forget-password`, and `/resend-verify-email`, and a looser global limiter in `app.ts`.

---

### ISSUE 8: Insecure Default Secrets
**File**: `apps/backend/src/config/index.ts` (lines 16–19), `.env.example`

**Problem**: `jwt_secret` falls back to `'dev-secret'` and `jwt_refresh_secret` to `'dev-refresh-secret'`. A deployment missing those env vars boots successfully with publicly-known signing keys, letting anyone forge a `SUPER_ADMIN` token. `.env.example` also ships `SUPER_ADMIN_PASSWORD=Admin123!`, and `seedAdmin.ts` creates that account on every boot.

**Solution**: Remove the fallbacks and throw at startup when either secret is missing. Have `seedSuperAdmin` skip creation (with a loud warning) unless both `SUPER_ADMIN_EMAIL` and a `SUPER_ADMIN_PASSWORD` of sufficient strength are provided, and force a password change on first login.

---

### ISSUE 9: Duplicated Pattern Transform Logic (3 Files, 4 Sites)
**Files**:
- `apps/frontend/src/components/admin-editor/Canvas.tsx` (lines 663–668)
- `apps/frontend/src/components/admin-editor/PropertiesPanel.tsx` (lines 211–216)
- `apps/frontend/src/components/user-editor/PageCanvas.tsx` (lines 856–860 and 1009–1013)

**Problem**: The same `coverScale` / `psx` / `psy` / `tx` / `ty` pattern-fill maths is copy-pasted at four sites. `PageCanvas.tsx` alone contains two near-identical copies. Any fix must be replicated four times, and they have already drifted in surrounding context.

**Solution**: Extract to `apps/frontend/src/lib/patternUtils.ts` (the file does not exist yet):
```typescript
export function computePatternTransform(
  obj: { width?: number; height?: number; scaleX?: number; scaleY?: number },
  imgSource: HTMLImageElement,
  patternZoom = 1,
  patternOffsetX = 0,
  patternOffsetY = 0
): { scaleX: number; scaleY: number; translateX: number; translateY: number }
```
Replace all four call sites.

---

### ISSUE 10: `InvitationEditor.tsx` Is 3,965 Lines
**File**: `apps/frontend/src/components/user-editor/InvitationEditor.tsx`

**Problem**: The user editor is a single ~4k-line client component holding canvas wiring, keyboard shortcuts, history, page management, category rules, PDF export, cart/order integration, and modal orchestration. `Canvas.tsx` (1,546), `PageCanvas.tsx` (1,147), and `PropertiesPanel.tsx` (1,081) are similarly large. This is the main reason bugs here recur: the `object:modified` handler alone spans ~80 lines inside a nested `setPages` updater inside `handleCanvasReady`.

**Solution**: Extract in low-risk slices, starting with the pieces that have no JSX: history management (`useEditorHistory`), keyboard shortcuts (`useEditorShortcuts`), PDF export (`lib/pdf-export.ts`), and element↔fabric serialisation (`lib/element-sync.ts`). Do this before adding features to these files.

---

### ISSUE 11: Inconsistent Page Type Definitions
**Files**: `apps/frontend/src/components/admin-editor/Canvas.tsx:136` (local `interface Page`), `apps/frontend/src/components/user-editor/typs.ts:67` (exported `Page`)

**Problem**: Two independent `Page` shapes describe the same data as it flows admin → template → user editor. They can diverge silently, and `EditorContext` sidesteps the problem entirely by typing `pages` as `any[]`, so nothing type-checks the boundary.

**Solution**: Move a single canonical `Page` (and `PageElement`) into `packages/shared-types`, import it in both editors, and type `EditorContext.pages` as `Page[]`. Also rename the misspelled `typs.ts` → `types.ts` while touching it.

---

### ISSUE 12: Admin Alignment Collapses Multi-Selections
**File**: `apps/frontend/src/components/admin-editor/PropertiesPanel.tsx`
**Lines**: 344–375

```typescript
const bound = obj.getBoundingRect();
case "left":  obj.set("left", obj.left! - bound.left);
```

**Problem**: Alignment is computed per-object relative to that object's own bounding rect, so "align left" moves every selected object to `left = 0` independently. A multi-selection stacks all objects on top of each other at the canvas edge instead of aligning them as a group.

**Solution**: Branch on selection size. For a single object keep the current maths; for an `ActiveSelection`, compute the group's combined bounds once and offset each member by the group delta.

---

### ISSUE 13: Docker Build Is Broken for the Monorepo
**Files**: `apps/frontend/Dockerfile`, `apps/backend/Dockerfile`, `docker-compose.yml`

**Problem**: Three independent failures:
1. Both Dockerfiles run `npm ci` against `package-lock.json*`. This is a pnpm workspace — there is no `package-lock.json`, and `npm` cannot resolve the `workspace:*` protocol used by `@sfp/shared-types` in both apps. The builds cannot succeed as written.
2. `docker-compose.yml` sets `context: ./apps/backend` (and `./apps/frontend`), which excludes `packages/shared-types` from the build context entirely.
3. Port mismatches: the backend Dockerfile declares `EXPOSE 4000` while the service listens on 5001; compose maps the frontend `3000:3000` while `package.json` starts Next on 5000 (the Dockerfile's `ENV PORT 3000` overrides it, so compose works by accident and diverges from local dev).

**Solution**: Set `context: .` in compose, use a pnpm-aware multi-stage build (`corepack enable` + `pnpm install --frozen-lockfile --filter @sfp/backend...`), copy `pnpm-lock.yaml` / `pnpm-workspace.yaml` / `packages/`, and align `EXPOSE`/`PORT` with the real ports. Until then, treat `pnpm docker:up` as non-functional.

---

## MEDIUM-PRIORITY ISSUES

### ISSUE 14: Global Object Caching Disabled
**File**: `apps/frontend/src/components/admin-editor/FabricCanvas.tsx`
**Line**: 40

```typescript
fabric.Object.prototype.objectCaching = false;
```

**Problem**: Caching is disabled on the Fabric prototype for "maximum quality during zoom", so every object re-renders from scratch on every frame. Cost grows linearly with object count and is felt on multi-page booklets.

**Solution**: Remove the prototype override. Disable caching selectively on the objects that actually need it (scaled text), or invalidate caches on zoom change only (`obj.dirty = true` after `setZoom`).

---

### ISSUE 15: `typecheck` Script Does Nothing
**Files**: root `package.json`, `apps/frontend/package.json`, `apps/backend/package.json`, `turbo.json`

**Problem**: `turbo.json` defines a `typecheck` pipeline and the root exposes `pnpm typecheck`, but neither app declares a `typecheck` script. The command completes successfully without type-checking anything, which is worse than not having it — CI and contributors read a green result as verified types.

**Solution**: Add `"typecheck": "tsc --noEmit"` to both apps (`next build` already type-checks the frontend, but `tsc --noEmit` is what makes the pipeline honest).

---

### ISSUE 16: Hardcoded Page Sizes Only in Admin Editor
**File**: `apps/frontend/src/components/admin-editor/Canvas.tsx`
**Line**: 1065

**Problem**: The `pageSizes` preset array lives inside the `Canvas` component. The user editor gets its dimensions from `lib/category-config.ts` instead, which hardcodes its own A5 constants. Two sources of truth for the same physical paper sizes, and the mm↔pt constants are duplicated between them.

**Solution**: Extract presets and unit constants to `lib/page-sizes.ts` and consume from both editors and `category-config.ts`.

---

### ISSUE 17: Mongoose Connection Has No Pool or Timeout Options
**File**: `apps/backend/src/server.ts`
**Line**: 19

```typescript
await mongoose.connect(config.database_url as string);
```

**Problem**: No `maxPoolSize`, `minPoolSize`, or `serverSelectionTimeoutMS`. Against Atlas, the default 30 s server-selection timeout means a connectivity blip hangs requests for 30 s before failing.

**Solution**: `mongoose.connect(url, { maxPoolSize: 10, minPoolSize: 2, serverSelectionTimeoutMS: 5000 })`.

---

### ISSUE 18: Socket.IO Is a No-Op
**File**: `apps/backend/src/helpers/socketHelper.ts`

**Problem**: The handler registers `connection` and `disconnect` with empty bodies. `server.ts` still constructs an `IOServer`, configures CORS and a 60 s ping timeout, and assigns `global.io`, which nothing reads. Dead weight plus an open WebSocket surface.

**Solution**: Remove Socket.IO (dependency, helper, and the `server.ts` wiring), or implement the real use case — most plausibly admin notifications on new orders from `order.service`.

---

### ISSUE 19: Scratch Scripts and Build Logs Committed
**Files**: `apps/backend/test_stripe.js`, `update_db.js`, `update_booklets_config.js`, `migrate-thumbnails.ts`, `apps/frontend/build_output.txt`, `dev_output.txt`, `lint_errors.txt` (0 bytes)

**Problem**: One-off scripts and captured tool output are tracked in git. `update_db.js` and `update_booklets_config.js` mutate production category data with no guard rails; `test_stripe.js` is a manual probe. Commit `e144437` cleaned up a previous round of this, so it is recurring.

**Solution**: Delete the three `.txt` logs and add `*_output.txt` / `lint_errors.txt` to `.gitignore`. Move the genuinely useful migrations to `apps/backend/scripts/` with a documented purpose; delete the rest.

---

### ISSUE 20: 350 KB JSON Bundled into the Client
**File**: `apps/frontend/src/lib/orders-store.ts`
**Line**: 3

```typescript
import importedProject from "../../public/project/project-1779217209657.json";
```

**Problem**: A 350 KB fixture is statically imported into a client module, so it lands in the JS bundle. The identical file exists twice under `public/project/` (`project.json` and `project-1779217209657.json`, byte-for-byte the same 350,926 bytes). `orders-store.ts` is legacy localStorage mock data that now overlaps `orders-api.ts`, the real backend client.

**Solution**: Confirm whether `orders-store.ts` still has consumers. If not, delete it and both JSON copies. If it does, load the fixture with `fetch('/project/project.json')` instead of importing it, and delete the duplicate.

---

### ISSUE 21: Legacy Client Stores Shadow the API Clients
**Files**: `lib/orders-store.ts` vs `lib/orders-api.ts`, `lib/categoriesData.ts` vs `lib/categories-store.ts`, `lib/category-config.ts` (`CATEGORY_CONFIGS` keyed by `cat-001`…)

**Problem**: Each domain has both a hardcoded/localStorage store and a backend client. `category-config.ts` hardcodes editor configs per category id even though `ICategoryBase.editorConfig` now carries `canvasWidth`, `canvasHeight`, `initialPageCount`, `canAddPages`, `canDeletePages`, and `minPages` from the database. A category created through the admin UI gets DB config, while `cat-001`–`cat-00n` silently hit the hardcoded table.

**Solution**: Make `getCategoryConfigAsync` the single entry point, sourcing from the API with `CATEGORY_CONFIGS` as a fallback only for ids that predate `editorConfig`. Note `pageIncrement` (booklets in multiples of 4) exists only in the hardcoded config — add it to `ICategoryBase.editorConfig` before removing the table.

---

### ISSUE 22: SVG Import Does Not Scale to Fit
**File**: `apps/frontend/src/components/admin-editor/Canvas.tsx`
**Lines**: 1210–1252

**Problem**: Import no longer resizes the page (an improvement), and the group is centred on the existing page dimensions. But `svgWidth` / `svgHeight` are computed (lines 1218–1226) and then never used — the group is placed at page centre at its native scale, so an SVG larger than the page overflows the trim area with no indication.

**Solution**: Scale the group by `Math.min(pageW / svgWidth, pageH / svgHeight, 1)` before adding it, so oversized art fits and smaller art is left alone.

---

### ISSUE 23: Stale Effect Dependency in Editor Entry
**File**: `apps/frontend/src/app/(main)/editor/page.tsx`
**Line**: 94

**Problem**: The template-loading effect reads both `designId` and `userDesignId` (lines 31, 45) but declares `[designId]` as its dependency array. Navigating between two saved designs — where only `userDesignId` changes — does not re-run the load, so the editor keeps showing the previous design.

**Solution**: Add `userDesignId` to the dependency array.

---

### ISSUE 24: Weak Password Validation
**Files**: `apps/backend/src/app/modules/user/user.validation.ts`, `auth/auth.validation.ts`, `apps/frontend/src/components/register-form.tsx`

**Problem**: No complexity requirements are enforced on registration, reset, or change-password paths beyond basic presence/length checks.

**Solution**: Add a shared zod password schema (min length, mixed case, digit, symbol) used by registration, reset, and change-password on the backend, and mirror the rule in the frontend form for immediate feedback.

---

### ISSUE 25: Environment-Specific Hostnames Hardcoded in Source
**Files**: `apps/frontend/src/lib/api-url.ts`, `apps/backend/src/app.ts` (lines 10–21), `apps/backend/src/server.ts` (banner)

**Problem**: `adnan5000.binarybards.online`, `adnan5001.binarybards.online`, `10.10.26.177`, and `.trycloudflare.com` are baked into shipped code. `api-url.ts` derives the API origin by string-replacing `5000` → `5001` in the hostname, which breaks for any domain containing those digits and makes the deployment untestable against a different host.

**Solution**: Drive this from `NEXT_PUBLIC_API_URL` and a backend `CORS_ORIGINS` env var. Keep the localhost convenience branch; remove the tunnel- and IP-specific special cases.

---

## LOW-PRIORITY ISSUES

### ISSUE 26: Template ID Collision Risk
**File**: `apps/frontend/src/lib/template-storage.ts`
**Line**: 173

```typescript
id: params.id || `template-${Date.now()}`,
```

Two templates created in the same millisecond collide. Use `` `template-${Date.now()}-${Math.random().toString(36).slice(2, 11)}` ``. (`media.route.ts:20` already does this correctly for uploads.)

---

### ISSUE 27: Typo in Filename
**File**: `apps/backend/src/types/emailTamplate.ts`

`shared/emailTemplate.ts` was fixed, but the types file it imports from (line 1) still reads `emailTamplate`. Rename to `emailTemplate.ts` and update that single import.

---

### ISSUE 28: Empty Component Directories
**Files**: `apps/frontend/src/components/admin-editor-v2/`, `checkout/`, `home/`

All three contain no files. `admin-editor-v2` misleadingly suggests a parallel component tree, when the v2 page under `app/admin/(admin)/admin-editor-v2/` reuses the v1 `admin-editor` components. Delete them.

---

### ISSUE 29: Stray `console.log` in Shipped Paths
**Files**: `components/user-editor/PageCanvas.tsx` (4), `components/admin-editor/Canvas.tsx` (2), `app/(main)/checkout/page.tsx` (2), `components/admin-editor/ToolPalette.tsx` (1), `app/admin/admin-editor/page.tsx` (1)

Ten calls remain, including two on the checkout path. Remove them or route through a `debug()` helper gated on `NODE_ENV`, as the backend does with `shared/debug.ts`.

---

### ISSUE 30: PDF Export Rasterises the Canvas
**Files**: `components/admin-editor/Canvas.tsx`, `components/user-editor/InvitationEditor.tsx` (jsPDF export paths)

Export goes through `canvas.toDataURL()`, producing a PNG-in-PDF: text is not selectable or searchable, and output is resolution-bound. Acceptable for print production, non-ideal for digital proofs. If proofs matter, emit vectors via `canvas.toSVG()` and rasterise only bitmap layers.

---

## PREVIOUSLY DOCUMENTED, NOW VERIFIED FIXED

Do not re-report these — they were live findings in an earlier revision of this guide and are resolved on `main`:

| Former issue | Status |
|---|---|
| Delete/Backspace toggled visibility instead of deleting | Fixed — `InvitationEditor.tsx:1275-1277` calls `handleDelete()` |
| `object:modified` never saved undo history | Fixed — `InvitationEditor.tsx:783` calls `saveToHistory(updated)` |
| Stale `pages` closure in `updateBleedSystem` | Fixed — `Canvas.tsx:527` uses `pages.find(...)` at call time (but see BUG 5) |
| SVG import overwrote page dimensions | Fixed — page size is preserved (but see ISSUE 22 for the missing scale-to-fit) |
| `charSpacing` passed through unit conversion | Fixed — treated as dimensionless in `TextEditModal.tsx` and the sync path |
| Auth mutation routes missing `validateRequest` | Fixed — every route in `auth.route.ts` has a zod schema |
| `unhandledRejection` handler swallowed the error | Fixed — `server.ts:72-73` logs `reason` before exiting |
| `app.use(cors())` wildcard | Partially fixed — an allowlist now exists but is bypassed; see BUG 3 |

---

## DEVELOPMENT QUICK START

1. **Prerequisites**: Node.js 22+, pnpm 11 (`corepack enable && corepack prepare pnpm@11.16.0 --activate`)

2. **Install**:
   ```bash
   pnpm install
   ```

3. **Configure environment**:
   - Copy `.env.example` → `.env` at the repo root and fill in `DATABASE_URL`, JWT secrets, and Stripe keys. The backend reads `apps/backend/.env`.
   - Create `apps/frontend/.env.local` with `NEXT_PUBLIC_API_URL=http://localhost:5001/api/v1`.
   - Email vars are optional in dev; without them, verification and reset emails fail silently at send time.

4. **Run both apps**:
   ```bash
   pnpm dev
   ```
   Frontend → http://localhost:5000, backend → http://localhost:5001

5. **Build**:
   ```bash
   pnpm build
   ```

6. **API exploration**: import `Sydney_Funeral_Printing_API.postman_collection.json`.

7. **Docker**: `pnpm docker:up` is currently broken — see ISSUE 13.

---

## DESIGN PATTERNS TO FOLLOW

### Unit Conversion
Both editors use the same helper pattern. Apply it only to geometry expressed in the document's coordinate space:
```typescript
const PT_PER_MM = 72 / 25.4;
const toUser = (val: number) => val * toUserFactor;
const fromUser = (val: number) => val * fromUserFactor;
```
**Do not convert** Fabric properties that are unit-agnostic or fixed-unit: `shadow.blur`/`offsetX`/`offsetY` (always px — BUG 4), `charSpacing` (thousandths of em), `strokeWidth` when `strokeUniform` is set, and `opacity`.

### History/Undo
Save after every state mutation, and do it outside the `setPages` updater body:
```typescript
setPages((prev) => {
  const updated = /* ... */;
  setTimeout(() => saveToHistory(updated), 0);
  return updated;
});
```
The `setTimeout` avoids calling a setter during another setter's render phase — this is the established pattern in `InvitationEditor.tsx:783`.

### Canvas State Sync
Always update both the Fabric object and React state. The canvas is ground truth for rendering; React state drives the property panels, history, and persistence. Programmatic changes do not fire `object:modified`, so sync manually (see `InvitationEditor.tsx:2623`).

### Template Data Flow
```
Admin authors template (admin-editor / admin-editor-v2)
  → template-storage.saveTemplate() → IndexedDB "EditorDB" + POST /api/v1/templates
  → user opens /editor?designId=<id>   → loadTemplate()
  or /editor?userDesignId=<id>         → getUserDesign()
  → InvitationEditor hydrates pages, applies category rules
  → save → /api/v1/user-designs → cart → Stripe checkout → /api/v1/orders
```
Call `markExternallyLoaded()` on `EditorContext` **before** setting pages from a template, or async context hydration will overwrite them.

### Category-Driven Editor Rules
Page count, page add/remove permissions, and canvas dimensions come from the category, not the editor. Read them through `getCategoryConfigAsync()` rather than hardcoding, and respect `pageIncrement` (booklets move in multiples of 4).

### Backend Module Layout
Every module follows `*.route.ts` → `*.controller.ts` (wrapped in `catchAsync`) → `*.service.ts` → `*.model.ts`, with `*.interface.ts` for types and `*.validation.ts` for zod schemas. Controllers respond via `sendResponse`; errors throw `ApiError` and land in `globalErrorHandler`.

New routes must declare **both** `auth(...)` and `validateRequest(...)` for every mutation. See BUG 1 for what happens when they don't.

### Shared Types
Import cross-app types from the workspace package — never duplicate them:
```typescript
import { ICategoryBase, ICategoryField, USER_ROLES } from '@sfp/shared-types';
```

### Workspace Dependencies
```bash
pnpm --filter @sfp/backend add @sfp/shared-types@workspace:*
```
