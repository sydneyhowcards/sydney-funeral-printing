# Sydney Funeral Printing V2 — Project Guide & Problem Analysis

> Last reviewed against `main` @ `1bf8355` **plus the uncommitted deployment work** in the
> working tree. Line numbers below were verified at that state. Issue numbers are kept
> stable across revisions of this guide — resolved entries move to the table at the
> bottom rather than being renumbered.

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
- **Deployment**: GitHub Actions → GHCR → Hostinger VPS, Docker Compose behind host Nginx. See [DEPLOYMENT.md](DEPLOYMENT.md).

### Ports

| Service | Dev port | Container port | Notes |
|---|---|---|---|
| Frontend | 5000 | 3000 | `next dev -p 5000`; `PORT=3000` in the container |
| Backend | 5001 | 5001 | `config.port` defaults to `'5001'` |

In production both containers publish to **`127.0.0.1` only** — Nginx is the sole public listener.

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
│   │   │   │   └── modules/             # admin, auth, cart, category, health, media,
│   │   │   │                            # order, resetToken, settings, template,
│   │   │   │                            # user, userDesign
│   │   │   ├── config/index.ts          # env loader — throws on missing required vars
│   │   │   ├── DB/seedAdmin.ts          # seeds SUPER_ADMIN on boot
│   │   │   ├── errors/                  # ApiError, handleZodError, handleValidationError
│   │   │   ├── helpers/                 # emailHelper, jwtHelper, paginationHelper, socketHelper
│   │   │   ├── routes/index.ts          # mounts all modules under /api/v1
│   │   │   ├── shared/                  # catchAsync, sendResponse, debug, emailTemplate,
│   │   │   │                            # getFilePath, pick, unlinkFile, constrant.ts
│   │   │   ├── types/                   # auth, email, emailTamplate(sic), errors, pagination
│   │   │   ├── util/                    # cryptoToken, generateOTP
│   │   │   ├── app.ts                   # express app (trust proxy, real CORS allowlist,
│   │   │   │                            # 50mb json, webhook rawBody)
│   │   │   └── server.ts                # entry: mongoose.connect, seed, listen, Socket.IO
│   │   ├── Dockerfile                   # pnpm-aware 3-stage build, context = repo root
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
│       ├── Dockerfile                   # pnpm-aware build; NEXT_PUBLIC_* are build ARGs
│       ├── public/                      # logo, home imagery, project/*.json (see ISSUE 20)
│       ├── build_output.txt              # committed build log (see ISSUE 19)
│       ├── dev_output.txt                # committed dev log (see ISSUE 19)
│       └── lint_errors.txt               # committed empty log (see ISSUE 19)
│
├── packages/
│   ├── shared-types/src/index.ts        # ICategoryBase, ICategoryField, USER_ROLES
│   └── config/tsconfig.base.json        # shared compiler options
│
├── deploy/
│   ├── nginx/sfp.conf                   # single-server-block site config
│   └── scripts/
│       ├── server-bootstrap.sh          # one-time root VPS setup (idempotent)
│       └── deploy.sh                    # release + health gate + rollback
├── .github/workflows/deploy.yml         # push main → build → GHCR → release
├── DEPLOYMENT.md                        # 8-phase deployment runbook
├── turbo.json                           # pipeline: dev, build, lint, typecheck, start
├── pnpm-workspace.yaml                  # apps/*, packages/* + allowBuilds
├── .npmrc                               # only-built-dependencies allowlist
├── .dockerignore                        # build context is the repo ROOT
├── docker-compose.yml                   # production stack, GHCR images, no build
├── docker-compose.build.yml             # override adding build: blocks
├── .env.example                         # template for root .env (dev)
├── .env.production.example              # template for /srv/sfp/.env
└── Sydney_Funeral_Printing_API.postman_collection.json
```

### Workspace Packages

| Package | Name | Description |
|---------|------|-------------|
| `apps/backend` | `@sfp/backend` | Express API server (port 5001) |
| `apps/frontend` | `@sfp/frontend` | Next.js application (port 5000 dev / 3000 prod) |
| `packages/shared-types` | `@sfp/shared-types` | Shared TypeScript interfaces & enums |
| `packages/config` | `@sfp/config` | Shared tsconfig base configuration |

`@sfp/shared-types` must be **built** before the backend runs: `USER_ROLES` is a TypeScript
`enum`, i.e. a runtime value, and the package declares `"main": "./dist/index.js"`. Without
`pnpm --filter "@sfp/shared-types" build`, `require('@sfp/shared-types')` throws at boot.

---

## API Surface

All routes mount under `/api/v1` (`apps/backend/src/routes/index.ts`).

| Path | Module | Auth guard |
|---|---|---|
| `/health` | liveness + Mongo readiness probe | public by design (leaks nothing) |
| `/auth` | login, refresh, forget/reset/change-password, verify-email, resend-verify-email | public except `change-password` (`ADMIN`, `USER` — see ISSUE 6) |
| `/user` | profile get/update | `SUPER_ADMIN`, `ADMIN`, `USER` |
| `/admins` | admin CRUD | `SUPER_ADMIN`, `ADMIN` |
| `/categories` | category CRUD + pricing | mutations: `SUPER_ADMIN`, `ADMIN`; reads public |
| `/templates` | template CRUD | mutations: `SUPER_ADMIN`, `ADMIN`; both GETs public (storefront) |
| `/settings` | storage-provider config | `SUPER_ADMIN`, `ADMIN` on **both** GET and PATCH; GET is masked |
| `/media` | upload / list / delete | upload + list: `SUPER_ADMIN`, `ADMIN`, `USER`; delete: admin only |
| `/user-designs` | saved user designs | `SUPER_ADMIN`, `ADMIN`, `USER` |
| `/cart` | cart CRUD | `SUPER_ADMIN`, `ADMIN`, `USER` |
| `/orders` | create/list/get + admin status updates | user routes: all three roles; admin routes: `SUPER_ADMIN`, `ADMIN` |
| `/orders/webhook` | Stripe webhook | public by design (signature-verified) |

`app.ts:94-105` captures `req.rawBody` via the `express.json({ verify })` hook for any URL
containing `/webhook`, which is what `order.controller.ts:31` reads for Stripe signature
verification. Nginx needs no special location for it.

**`/media` is deliberately not admin-only.** `components/user-editor/ImageGalleryModal.tsx`
calls `uploadMedia` and `getMedia(designId)` from the customer-facing `/editor`, so
customers upload and list their own photos. `DELETE` stays admin-only because the `Media`
model has no owner field — a `USER`-facing delete would let any signed-in customer remove
another customer's media by id. Fixing that properly means adding ownership to `Media`.

---

## CRITICAL BUGS

### BUG 4: Shadow Units Incorrectly Converted
**File**: `apps/frontend/src/components/admin-editor/PropertiesPanel.tsx`
**Lines**: 1038–1039, 1057–1058 (UI), 318–324 (`updateProperty`)

```typescript
value={parseFloat(toUser(props.shadowBlur).toFixed(1))}
onChange={(e) => updateProperty("shadowBlur", fromUser(parseFloat(e.target.value)))}
```

**Problem**: `shadowBlur`, `shadowOffsetX`, and `shadowOffsetY` are round-tripped through the unit system, but Fabric.js shadow properties are always pixels regardless of the editor's `unit` setting. With `unit = 'mm'` (the default in `EditorContext`), a blur the user sets to `4` is stored as ~11.3 px, and reads back wrong.

**Solution**: Bypass conversion for all three. Bind the inputs directly to `props.shadowBlur` / `shadowOffsetX` / `shadowOffsetY` and label the controls `px` explicitly rather than using the active unit label.

---

### BUG 12: Admin Alignment Collapses Multi-Selections
**File**: `apps/frontend/src/components/admin-editor/PropertiesPanel.tsx`
**Lines**: 344–391

```typescript
activeObjects.forEach((obj) => {
  const bound = obj.getBoundingRect();
  case "left":  obj.set("left", obj.left! - bound.left);
```

**Problem**: Alignment is computed per-object relative to that object's own bounding rect, so "align left" moves every selected object to `left = 0` independently. A multi-selection stacks all objects on top of each other at the canvas edge instead of aligning them as a group.

The `isMulti` branch at lines 348 and 380–382 only *restores* the `ActiveSelection` after the loop — it does not make the alignment maths group-aware. Promoted from ISSUE to BUG because it silently destroys layout on a common gesture.

**Solution**: Branch on selection size before the loop. For a single object keep the current maths; for a multi-selection compute the group's combined bounds once and offset each member by the same group delta.

---

## HIGH-PRIORITY ISSUES

### ISSUE 5: `updateBleedSystem` Is Dead Code
**File**: `apps/frontend/src/components/admin-editor/Canvas.tsx`
**Lines**: 519–547 (dead), 1427–1442 (the guide that actually renders)

**Correction to an earlier revision of this guide, which reported that bleed guides never
render.** They do — as a CSS overlay at `Canvas.tsx:1428`, a dashed red `div` positioned at
`bleed * PT_PER_MM * zoom` with a "Bleed Area / Trim Line" label. The feature works.

What is dead is `updateBleedSystem`. It removes any object whose id starts with `bleed-`
(nothing ever creates one), computes `horizontalBleed` / `verticalBleed` from canvas-vs-page
dimensions, discards both, and then does nothing in either branch except set
`backgroundColor = "#ffffff"` and re-render. The `refreshBleed` hook (lines 212, 556) and the
50 ms `setTimeout` exist only to invoke it.

**Solution**: Delete `updateBleedSystem`, the `refreshBleed` assignment, the `setTimeout`, and
the effect at line 212 that calls it. The CSS overlay is the implementation; two competing
half-implementations of the same feature is the actual problem. Keep the `showBleedGuides`
prop — the overlay reads it.

---

### ISSUE 6: `EDITOR` Role Can Be Created but Is Locked Out Everywhere
**Files**: `apps/backend/src/app/modules/admin/admin.service.ts` (lines 11, 19, 41), all `*.route.ts`

**Problem**: `admin.service.ts` accepts `USER_ROLES.EDITOR` when creating and updating admins, and lists editors in the admin table. But no `auth()` call anywhere passes `USER_ROLES.EDITOR`, so an editor account can authenticate and then receives `403` on every protected route. The role is half-implemented.

Related gap on the same axis: `auth.route.ts:48` guards `change-password` with `auth(USER_ROLES.ADMIN, USER_ROLES.USER)` only, so a `SUPER_ADMIN` cannot change their own password.

**Solution**: Decide whether `EDITOR` is real. If yes, add it to the guards it should reach (templates, media, categories read/write) and document the permission matrix. If no, remove it from `USER_ROLES` and `admin.service.ts`. Either way, add `SUPER_ADMIN` to the `change-password` guard.

---

### ISSUE 7: No Rate Limiting on Auth Routes
**File**: `apps/backend/src/app/modules/auth/auth.route.ts`

**Problem**: `express-rate-limit` is not a dependency and no limiter middleware exists anywhere in the backend. `/login`, `/forget-password`, `/verify-email`, and `/resend-verify-email` accept unlimited attempts, permitting brute force, account enumeration, and email-send abuse through the Nodemailer path.

Now the highest-priority open security item, since the endpoints are about to be public.

**Solution**: Add `express-rate-limit`; apply a strict limiter (e.g. 5 requests / minute / IP) to `/login`, `/forget-password`, and `/resend-verify-email`, and a looser global limiter in `app.ts`. `app.set('trust proxy', 1)` is already in place, so `req.ip` is the real client address rather than Nginx's.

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

**Problem**: Two independent `Page` shapes describe the same data as it flows admin → template → user editor. They can diverge silently, and `EditorContext` sidesteps the problem entirely by typing `pages` as `any[]` (`EditorContext.tsx:11`, `:40`), so nothing type-checks the boundary.

**Solution**: Move a single canonical `Page` (and `PageElement`) into `packages/shared-types`, import it in both editors, and type `EditorContext.pages` as `Page[]`. Also rename the misspelled `typs.ts` → `types.ts` while touching it. Both apps now have a real `typecheck` script, so this change is actually verifiable.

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

### ISSUE 16: Hardcoded Page Sizes Only in Admin Editor
**File**: `apps/frontend/src/components/admin-editor/Canvas.tsx`
**Line**: 1065

**Problem**: The `pageSizes` preset array lives inside the `Canvas` component (consumed at lines 1085, 1141, 1357). The user editor gets its dimensions from `lib/category-config.ts` instead, which hardcodes its own A5 constants. Two sources of truth for the same physical paper sizes, and the mm↔pt constants are duplicated between them.

**Solution**: Extract presets and unit constants to `lib/page-sizes.ts` and consume from both editors and `category-config.ts`.

---

### ISSUE 18: Socket.IO Is a No-Op
**File**: `apps/backend/src/helpers/socketHelper.ts`

**Problem**: The handler registers `connection` and `disconnect` with empty bodies. `server.ts` still constructs an `IOServer`, configures CORS and a 60 s ping timeout, and assigns `global.io`, which nothing reads. No frontend client connects either. Dead weight plus an open WebSocket surface.

`deploy/nginx/sfp.conf` includes a `/socket.io/` location with the correct upgrade headers, so
if this is implemented the proxy side already works.

**Solution**: Remove Socket.IO (dependency, helper, and the `server.ts` wiring), or implement the real use case — most plausibly admin notifications on new orders from `order.service`.

---

### ISSUE 19: Scratch Scripts and Build Logs Committed
**Files**: `apps/backend/test_stripe.js`, `update_db.js`, `update_booklets_config.js`, `migrate-thumbnails.ts`, `apps/frontend/build_output.txt`, `dev_output.txt`, `lint_errors.txt` (0 bytes)

**Problem**: One-off scripts and captured tool output are tracked in git. `update_db.js` and `update_booklets_config.js` mutate production category data with no guard rails; `test_stripe.js` is a manual probe. Commit `e144437` cleaned up a previous round of this, so it is recurring.

All seven files are excluded from Docker builds by the root `.dockerignore`, so they no longer
ship — but they are still in the repository.

**Solution**: Delete the three `.txt` logs and add `*_output.txt` / `lint_errors.txt` to `.gitignore`. Move the genuinely useful migrations to `apps/backend/scripts/` with a documented purpose; delete the rest.

---

### ISSUE 20: 350 KB JSON Bundled into the Client
**File**: `apps/frontend/src/lib/orders-store.ts`
**Line**: 3

```typescript
import importedProject from "../../public/project/project-1779217209657.json";
```

**Problem**: A 350 KB fixture is statically imported into a client module, so it lands in the JS bundle. The identical file exists twice under `public/project/` (`project.json` and `project-1779217209657.json`, byte-for-byte the same 350,926 bytes).

`orders-store.ts` **does still have three consumers**: `app/(main)/checkout/page.tsx:14` and
`components/user-editor/InvitationEditor.tsx:38` both import `addOrder`, and
`app/admin/admin-editor/page.tsx:26` imports `getOrders` / `saveOrders`. So it cannot simply be
deleted — it is localStorage mock data sitting on the live checkout path, overlapping
`orders-api.ts`, the real backend client (see ISSUE 21).

**Solution**: Migrate the three call sites to `orders-api.ts`, then delete `orders-store.ts` and
both JSON copies. If that has to wait, at minimum load the fixture with
`fetch('/project/project.json')` instead of importing it, and delete the duplicate file.

---

### ISSUE 21: Legacy Client Stores Shadow the API Clients
**Files**: `lib/orders-store.ts` vs `lib/orders-api.ts`, `lib/categoriesData.ts` vs `lib/categories-store.ts`, `lib/category-config.ts` (`CATEGORY_CONFIGS` keyed by `cat-001`…)

**Problem**: Each domain has both a hardcoded/localStorage store and a backend client. `category-config.ts` hardcodes editor configs per category id even though `ICategoryBase.editorConfig` now carries `canvasWidth`, `canvasHeight`, `initialPageCount`, `canAddPages`, `canDeletePages`, and `minPages` from the database. A category created through the admin UI gets DB config, while `cat-001`–`cat-00n` silently hit the hardcoded table.

**Solution**: Make `getCategoryConfigAsync` the single entry point, sourcing from the API with `CATEGORY_CONFIGS` as a fallback only for ids that predate `editorConfig`. Note `pageIncrement` (booklets in multiples of 4) exists only in the hardcoded config — add it to `ICategoryBase.editorConfig` before removing the table.

---

### ISSUE 22: SVG Import Does Not Scale to Fit
**File**: `apps/frontend/src/components/admin-editor/Canvas.tsx`
**Lines**: 1210–1252

**Problem**: Import no longer resizes the page (an improvement), and the group is centred on the existing page dimensions. But `svgWidth` / `svgHeight` are computed (lines 1217–1225) and then never used — the group is placed at page centre at its native scale, so an SVG larger than the page overflows the trim area with no indication.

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

## LOW-PRIORITY ISSUES

### ISSUE 26: Template ID Collision Risk
**File**: `apps/frontend/src/lib/template-storage.ts`
**Line**: 188

```typescript
id: params.id || `template-${Date.now()}`,
```

Two templates created in the same millisecond collide. Use `` `template-${Date.now()}-${Math.random().toString(36).slice(2, 11)}` ``. (`media.route.ts` already does this correctly for uploads.)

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

Do not re-report these — they were live findings in an earlier revision of this guide and are resolved in the current tree.

### Resolved by the deployment work

| Former issue | Resolution |
|---|---|
| **BUG 1** — `settings`, `media`, `template` routes had no `auth()`, and `GET /settings` returned `s3Config.secretAccessKey` / `r2Config.secretAccessKey` / `imgbbConfig.apiKey` to anonymous callers | Guards added to all three routers (see the API table). `settings.service.ts` gained `getPublicSettings()`, returning `has*` booleans plus the last 4 characters of the key id; the controller uses it, while `getSettings()` stays raw for the internal callers in `media`, `template` and `userDesign` services that need live credentials. `updateSettings` writes dotted paths and preserves secrets sent blank. **The credentials already in the deployed `settings` document must still be rotated** — they were world-readable. |
| **BUG 2** — a working `sk_test_` Stripe key committed as a fallback, plus `'dev-secret'` / `'dev-refresh-secret'` JWT fallbacks | `config/index.ts` now has a `required()` helper that throws at boot. `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET` always; `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` in production only. No literals remain. **The exposed key is in git history and must be rotated.** |
| **BUG 3** — CORS allowlist was dead code; both branches called `callback(null, true)` | `app.ts:36-91` uses a delegate that receives `req` and actually rejects with a 403 `ApiError`. Origins come from `CORS_ORIGINS`; no-Origin requests (curl, Stripe webhook, health probe) and same-origin requests pass; localhost passes outside production. |
| **ISSUE 13** — Docker build broken for the monorepo (`npm ci` in a pnpm workspace, context excluding `packages/`, `EXPOSE 4000`) | Both Dockerfiles rewritten: `node:22-bookworm-slim`, context = repo root, `pnpm install --frozen-lockfile`, `shared-types` built first, correct ports, `HEALTHCHECK`. `docker-compose.yml` rewritten for GHCR images with a named `sfp_uploads` volume. **The two `docker build` commands have not yet been executed** — see the note in DEPLOYMENT.md Phase 2. |
| **ISSUE 15** — `typecheck` pipeline reported green without checking anything | `"typecheck": "tsc --noEmit"` added to both apps. `pnpm typecheck` passes. |
| **ISSUE 17** — `mongoose.connect()` with no pool or timeout options | `server.ts:23-27` — `maxPoolSize: 10`, `minPoolSize: 2`, `serverSelectionTimeoutMS: 5000`. |
| **ISSUE 25** — `binarybards.online`, `10.10.26.177`, `.trycloudflare.com` hardcoded; API origin derived by string-replacing `5000`→`5001` | `lib/api-url.ts` rewritten to three rules: explicit `NEXT_PUBLIC_API_URL` → localhost dev hop → same-origin `/api/v1`. `next.config.ts` derives `images.remotePatterns` from `NEXT_PUBLIC_SITE_URL`. Backend origins come from `CORS_ORIGINS`. Grep for the old hosts in `apps/frontend/src/` returns nothing. |

Also newly fixed, and not previously tracked as numbered issues:

- **`req.protocol` behind the proxy.** `media.controller.ts` builds
  `` `${req.protocol}://${req.get('host')}` `` and `media.service.ts` **persists that absolute
  URL into MongoDB**. Without `trust proxy` every uploaded image would have been stored
  permanently as `http://…` and blocked as mixed content on the HTTPS page — unfixable
  afterwards without a data migration. `app.ts:21` sets `app.set('trust proxy', 1)`; Nginx
  sends `X-Forwarded-Proto`.
- **`media-client.ts` sent no `Authorization` header.** Every call was a bare `fetch`, so
  adding `auth()` to `/media` alone would have 401'd every request including admins'. It now
  attaches the bearer token from `localStorage`; the upload sets only `Authorization`, because
  adding `Content-Type` would override the multipart boundary and multer would reject the body.
- **`config.port` defaulted to `'1000'`** when `PORT` was unset. Now `'5001'`.
- **No health endpoint existed.** `GET /api/v1/health` returns 503 unless
  `mongoose.connection.readyState === 1`, so a process that is up but cannot reach Atlas
  correctly fails the deploy gate.

### Resolved earlier

| Former issue | Status |
|---|---|
| Delete/Backspace toggled visibility instead of deleting | Fixed — `InvitationEditor.tsx:1275-1277` calls `handleDelete()` |
| `object:modified` never saved undo history | Fixed — `InvitationEditor.tsx:783` calls `saveToHistory(updated)` |
| Stale `pages` closure in `updateBleedSystem` | Fixed — `Canvas.tsx:527` uses `pages.find(...)` at call time (but the function is dead code — see ISSUE 5) |
| "Bleed guides never render" | **Incorrect finding.** They render as a CSS overlay at `Canvas.tsx:1428`. See ISSUE 5. |
| SVG import overwrote page dimensions | Fixed — page size is preserved (but see ISSUE 22 for the missing scale-to-fit) |
| `charSpacing` passed through unit conversion | Fixed — treated as dimensionless in `TextEditModal.tsx` and the sync path |
| Auth mutation routes missing `validateRequest` | Fixed — every route in `auth.route.ts` has a zod schema |
| `unhandledRejection` handler swallowed the error | Fixed — `server.ts` logs `reason` before exiting |

---

## DEVELOPMENT QUICK START

1. **Prerequisites**: Node.js 22+, pnpm 11 (`corepack enable && corepack prepare pnpm@11.16.0 --activate`)

2. **Install**:
   ```bash
   pnpm install
   ```

3. **Configure environment**:
   - Copy `.env.example` → `.env` at the repo root and fill in `DATABASE_URL` and both JWT
     secrets. **The backend now throws at boot if any of those three are missing** — there
     are no fallbacks. Generate secrets with `openssl rand -base64 48`.
   - Stripe keys are optional in development and required in production.
   - Create `apps/frontend/.env.local` with `NEXT_PUBLIC_API_URL=http://localhost:5001/api/v1`.
   - Email vars are optional in dev; without them, verification and reset emails fail silently at send time.

4. **Run both apps**:
   ```bash
   pnpm dev
   ```
   Frontend → http://localhost:5000, backend → http://localhost:5001

5. **Build and check**:
   ```bash
   pnpm build && pnpm typecheck
   ```

6. **API exploration**: import `Sydney_Funeral_Printing_API.postman_collection.json`.
   Note that `settings`, `media` and `template` mutations now require a bearer token.

7. **Docker (local)**:
   ```bash
   pnpm docker:up
   ```
   Builds from source via `docker-compose.build.yml`. Production pulls prebuilt images from
   GHCR instead — see [DEPLOYMENT.md](DEPLOYMENT.md).

---

## DEPLOYMENT

Full runbook in [DEPLOYMENT.md](DEPLOYMENT.md). In brief:

```
git push main → GitHub Actions builds both images → GHCR (sha-<commit> + latest)
              → ssh deploy@vps → /srv/sfp/deploy.sh sha-<commit>
              → docker compose pull && up -d → health gate → rollback on failure
```

Things to know before touching deployment-adjacent code:

- **`NEXT_PUBLIC_*` and `BACKEND_INTERNAL_URL` are build-time, not runtime.** `next build`
  inlines the former into the client bundle, and compiles `rewrites()` into
  `routes-manifest.json`. Changing any of them requires a rebuild, not a restart. They are
  Dockerfile `ARG`s passed from CI.
- **The standalone entrypoint is nested.** Next detects the workspace root from
  `pnpm-lock.yaml`, so the server lands at `.next/standalone/apps/frontend/server.js`.
- **`apps/backend/uploads/` is a named Docker volume.** Never prune with `--volumes` or `-v` —
  that destroys every piece of customer-uploaded media.
- **Nginx `client_max_body_size` must stay ≥ the `express.json({ limit: '50mb' })` in
  `app.ts`.** If you raise one, raise the other, or large canvas payloads 413 at the proxy.
- **Adding a route that needs a different proxy behaviour** (streaming, long timeout,
  WebSocket) means editing `deploy/nginx/sfp.conf` too.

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

New routes must declare **both** `auth(...)` and `validateRequest(...)` for every mutation.

### Guarding a Route Is a Two-Sided Change
Adding `auth()` to a backend route is only half the work — the frontend client must send the
token, or the route 401s for everyone including admins. `media-client.ts` was a bare `fetch`
with no `Authorization` header, so the guard and the header had to land together. When adding
a guard, grep for the client module that calls it and check it attaches
`Bearer ${localStorage.getItem("sfp-access-token")}`.

### Never Return Secrets From a Read Endpoint
`settings.service.ts` is the pattern: `getSettings()` is raw and internal-only (`media`,
`template` and `userDesign` services need live provider credentials); `getPublicSettings()` is
what the HTTP layer returns, with secrets reduced to `has*` booleans and a last-4 hint. The
paired write-side rule is that `updateSettings` must **skip secret fields that arrive blank**,
because the admin page reads settings back and posts the whole object — otherwise the first
unrelated save wipes the stored credentials. Use dotted-path `$set` (`s3Config.bucket`), not a
whole-subdocument `$set`, which would erase siblings.

### Shared Types
Import cross-app types from the workspace package — never duplicate them:
```typescript
import { ICategoryBase, ICategoryField, USER_ROLES } from '@sfp/shared-types';
```
`USER_ROLES` is an `enum`, so it is a runtime import. `packages/shared-types/dist/` must exist.

### Workspace Dependencies
```bash
pnpm --filter @sfp/backend add @sfp/shared-types@workspace:*
```
