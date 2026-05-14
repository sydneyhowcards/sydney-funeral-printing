# Sydney Funeral Printing V2 - Project Guide & Problem Analysis

## Project Overview
A funeral invitation/template design application with two editing modes:
- **Admin Editor**: Advanced canvas editor for creating reusable templates
- **User Editor**: Simplified editor for personalizing pre-made templates

### Tech Stack
- **Frontend**: Next.js 13+, React, TypeScript, Fabric.js (v7+), Tailwind CSS, jsPDF
- **Backend**: Node.js, Express, TypeScript, Mongoose, JWT, Bcrypt, Nodemailer
- **Database**: MongoDB (Atlas)
- **Client Storage**: IndexedDB (primary) + localStorage (fallback)

### Directory Structure
```
/
├── frontend/
│   └── src/
│       ├── components/
│       │   ├── admin-editor/     # Canvas.tsx, PropertiesPanel.tsx, ToolPalette.tsx, etc.
│       │   ├── user-editor/      # InvitationEditor.tsx, PageCanvas.tsx, modals
│       │   ├── ui/               # shadcn UI components
│       │   └── admin-sidebar/    # Admin dashboard sidebar
│       ├── context/              # EditorContext.tsx
│       ├── hooks/                # use-draggable.ts, use-mobile.ts
│       └── lib/                  # storage.ts, template-storage.ts, colors.ts
└── backend/
    └── src/
        ├── app/
        │   ├── modules/          # auth, user (controllers, services, models, routes)
        │   └── middlewares/      # auth.ts, fileUploadHandler.ts, etc.
        ├── config/               # env config loader
        ├── helpers/              # emailHelper.ts, jwtHelper.ts, socketHelper.ts
        ├── errors/               # ApiError.ts, handleZodError.ts, handleValidationError.ts
        └── shared/               # catchAsync.ts, sendResponse.ts, debug.ts
```

---

## CRITICAL BUGS

### BUG 1: Delete Key Triggers Toggle Visibility Instead of Delete (InvitationEditor)
**File**: `frontend/src/components/user-editor/InvitationEditor.tsx`
**Line**: 859-861

```typescript
if (e.key === "Delete" || e.key === "Backspace") {
  handleToggleVisibility(); // ← BUG: should be handleDelete()
}
```

**Problem**: Pressing Delete/Backspace toggles element visibility instead of deleting the element. The user expects Delete to remove selected objects.

**Solution**: Replace `handleToggleVisibility()` with `handleDelete()` on this key handler. The toggle-visibility behavior should remain available through a dedicated button.

---

### BUG 2: No Undo History Checkpoints for Canvas Modifications (InvitationEditor)
**File**: `frontend/src/components/user-editor/InvitationEditor.tsx`
**Lines**: 322-398 (inside `handleCanvasReady`)

**Problem**: The `object:modified` canvas event handler updates `pages` state but never calls `saveToHistory()`. The code itself acknowledges this with a comment: "Note: we'll call saveToHistory in an effect or another pattern if needed". This means user drag/move/resize operations on the canvas are NOT undoable.

**Solution**: Call `saveToHistory(updated)` inside the `object:modified` handler, after the `setPages` updater function, similar to how other handlers do it.

---

### BUG 3: Shadow Units Incorrectly Converted (PropertiesPanel)
**File**: `frontend/src/components/admin-editor/PropertiesPanel.tsx`
**Lines**: 958-997

**Problem**: Shadow `blur`, `offsetX`, and `offsetY` values are converted using the unit system (`toUser`/`fromUser`), but Fabric.js shadow properties are always in pixels (px) regardless of the application's `unit` setting. Converting them to mm produces completely wrong shadow values.

**Solution**: Bypass unit conversion for shadow properties. Set and read shadow values directly without `toUser`/`fromUser` conversion, always treating them as pixel values.

---

### BUG 4: Stale Closure in Bleed System Update (Canvas)
**File**: `frontend/src/components/admin-editor/Canvas.tsx`
**Lines**: 346-416

**Problem**: The `updateBleedSystem` function is defined inside `handleCanvasReady` and references the `pages` variable from the closure. When called via `setTimeout` (line 411) or as a saved callback `refreshBleed`, the `pages` reference may be stale, causing the bleed guides to use wrong page dimensions.

**Solution**: Use `pages.find(p => p.id === targetPageId)` inside the function body to get fresh page data at call time, OR use a ref to track the latest pages state.

---

## HIGH-PRIORITY ISSUES

### ISSUE 5: Duplicated Pattern Transform Logic (4 Files)
**Files**: 
- `frontend/src/components/admin-editor/Canvas.tsx` (lines 495-529)
- `frontend/src/components/admin-editor/PropertiesPanel.tsx` (lines 169-205)
- `frontend/src/components/user-editor/PageCanvas.tsx` (lines 664-698)
- `frontend/src/components/user-editor/InvitationEditor.tsx` (not directly, but via PageCanvas)

**Problem**: The exact same pattern transform calculation logic (computing `coverScale`, `patternTransform`, `psx`, `psy`, `tx`, `ty`) is duplicated across multiple files. Any fix or enhancement needs to be replicated everywhere.

**Solution**: Extract to a shared utility function, e.g. `frontend/src/lib/patternUtils.ts`:
```typescript
export function computePatternTransform(
  obj: { width?: number; height?: number; scaleX?: number; scaleY?: number },
  imgSource: HTMLImageElement,
  patternZoom = 1,
  patternOffsetX = 0,
  patternOffsetY = 0
): { scaleX: number; scaleY: number; translateX: number; translateY: number }
```

---

### ISSUE 6: Inconsistent Page Type Definitions
**Files**: 
- `frontend/src/components/admin-editor/Canvas.tsx` (lines 46-53, local interface)
- `frontend/src/components/user-editor/typs.ts` (Page interface)

**Problem**: The admin editor defines its own `Page` interface locally, while the user editor uses a separate `Page` type from `typs.ts`. These types define different properties and can diverge, causing type mismatches when data flows between systems (e.g., template export).

**Solution**: Consolidate into a single shared type definition, ideally in a `types` directory at `frontend/src/types/`. Ensure both editors use the same type.

---

### ISSUE 7: SVG Import Overwrites Page Dimensions (Canvas)
**File**: `frontend/src/components/admin-editor/Canvas.tsx`
**Lines**: 1012-1034

**Problem**: When importing an SVG file, the page width/height is set to match the SVG dimensions. If a small SVG is imported, the entire page shrinks to SVG size. This also bypasses the bleed system.

**Solution**: Group the SVG objects and scale them proportionally to fit within the existing page dimensions, rather than resizing the page to match the SVG.

---

### ISSUE 8: Admin Alignment Functions May Stack Objects at Zero (PropertiesPanel)
**File**: `frontend/src/components/admin-editor/PropertiesPanel.tsx`
**Lines**: 322-368

**Problem**: The alignment functions set `left: obj.left! - bound.left` for left/top alignment. If `bound.left` equals `obj.left`, this sets the position to 0. For multi-selections, this causes all objects to collapse to the same coordinate.

**Solution**: For multi-selection alignment, calculate the minimum bound across all objects and offset from there instead of per-object relative positioning.

---

### ISSUE 9: No Backend Input Validation on Sensitive Routes
**File**: `backend/src/app/modules/auth/auth.controller.ts`

**Problem**: While Zod validation schemas exist (`auth.validation.ts`), the middleware `validateRequest` is not visible in some route registrations. Operations like `changePassword`, `resetPassword`, and `forgetPassword` should be verified to have proper validation middleware attached.

**Solution**: Verify `auth.route.ts` has `validateRequest` middleware applied to ALL mutation routes, not just login/register.

---

### ISSUE 10: Socket.IO Implementation is a No-Op
**File**: `backend/src/helpers/socketHelper.ts`

**Problem**: The Socket.IO implementation only handles connect/disconnect events with no actual functionality. The server attaches `io` to the global scope (`global.io`), but nothing utilizes it. This is dead code with potential memory implications.

**Solution**: Either remove Socket.IO entirely, or implement actual real-time functionality (e.g., admin notifications of new user activity, template change broadcasts).

---

## MEDIUM-PRIORITY ISSUES

### ISSUE 11: Character Spacing Unit Inconsistency
**File**: `frontend/src/components/user-editor/PageCanvas.tsx` (via InvitationEditor property propagation)

**Problem**: Fabric.js `charSpacing` is measured in tenths of em (or points depending on version), not in user-selected units (mm/px/pt). Applying unit conversion here will produce incorrect spacing values.

**Solution**: Remove unit conversion for `charSpacing` and treat it as a dimensionless value. Label the UI control appropriately (e.g., "Tracking" instead of mm label).

---

### ISSUE 12: Global Object Caching Disabled
**File**: `frontend/src/components/admin-editor/FabricCanvas.tsx`
**Line**: 37

```typescript
fabric.Object.prototype.objectCaching = false;
```

**Problem**: Object caching is globally disabled for "maximum quality during zoom". This causes significant performance degradation as the number of objects increases, since every object is re-rendered from scratch on every frame.

**Solution**: Remove the global prototype override. Instead, selectively disable caching only on objects that need it (e.g., scaled text), or implement smarter cache-busting only when zoom changes.

---

### ISSUE 13: Hardcoded Page Sizes Only in Admin Editor
**File**: `frontend/src/components/admin-editor/Canvas.tsx`
**Lines**: 864-874

**Problem**: The `pageSizes` array is hardcoded inside the Canvas component. The user editor (InvitationEditor) doesn't have access to these presets and uses fixed A4 defaults.

**Solution**: Extract page sizes to a shared configuration file that both editors can import.

---

### ISSUE 14: No Loading Indicator for Font Loading (PropertiesPanel)
**File**: `frontend/src/components/admin-editor/PropertiesPanel.tsx`
**Lines**: 417-439

**Problem**: The font loading function `loadGoogleFont` waits for `document.fonts.load()` which can take a long time. The UI shows "Preparing..." text, but the canvas doesn't reflect changes until the font is fully loaded.

**Solution**: Add immediate preview with fallback font, then update when font loads. Consider caching loaded fonts in a session-level registry.

---

### ISSUE 15: Template ID Collision Risk
**File**: `frontend/src/lib/template-storage.ts`
**Line**: 178

```typescript
id: id || `template-${Date.now()}`
```

**Problem**: Template IDs use `Date.now()` which can collide if multiple templates are created in the same millisecond. For greater uniqueness, add a random suffix.

**Solution**: Use `${Date.now()}-${Math.random().toString(36).substr(2, 9)}` for ID generation.

---

### ISSUE 16: MongoDB Connection String in .env Has Embedded Credentials
**File**: `.env`
**Line**: 4

```
DATABASE_URL=mongodb+srv://sydney-funeral-printing:sydney-funeral-printing@sydney-funeral-printing.p1iossz.mongodb.net/
```

**Problem**: The database URL contains a username and password embedded directly in the connection string. While .env is gitignored, this pattern makes it harder to rotate credentials and exposes them in environment variable dumps. The database name is also missing from the URL.

**Solution**: Append the database name to the connection string. Consider using individual `DB_USER`, `DB_PASS`, `DB_HOST`, and `DB_NAME` environment variables that are assembled at runtime.

---

### ISSUE 17: No Rate Limiting on Auth Routes
**File**: `backend/src/app/modules/auth/auth.route.ts` (implied)

**Problem**: Login, forgot-password, and verify-email endpoints have no rate limiting. This makes them vulnerable to brute force attacks and account enumeration.

**Solution**: Implement `express-rate-limit` middleware on auth routes with appropriate limits (e.g., 5 login attempts per minute per IP).

---

### ISSUE 18: Unhandled Promise Rejection Handler Doesn't Log Error
**File**: `backend/src/server.ts`
**Line**: 46-52

```typescript
process.on('unhandledRejection', () => {
  // doesn't log the error!
  if (server) { server.close(() => process.exit(1)); }
  else { process.exit(1); }
});
```

**Problem**: The `unhandledRejection` handler calls `process.exit()` without logging the error, making debugging impossible for unhandled promise rejections.

**Solution**: Add error parameter and logging: `process.on('unhandledRejection', (reason) => { console.error('Unhandled Rejection:', reason); ... })`.

---

### ISSUE 19: Password Validation May Be Weak
**File**: `frontend/src/components/register-form.tsx` (not fully reviewed)

**Problem**: The backend .env shows `SUPER_ADMIN_PASSWORD=Admin123!` which follows a predictable pattern. No visible password strength validation middleware exists.

**Solution**: Implement password strength validation (minimum length, complexity requirements) in both frontend and backend validation schemas.

---

### ISSUE 20: CORS Set to Wildcard
**File**: `backend/src/app.ts`
**Line**: 10

```typescript
app.use(cors());
```

**Problem**: CORS is configured with defaults (all origins allowed). For production, this should be restricted to the specific frontend domain(s).

**Solution**: Configure CORS with explicit origin allowlist: `app.use(cors({ origin: ['https://yourdomain.com', 'http://localhost:3000'] }))`.

---

## LOW-PRIORITY ISSUES / SUGGESTIONS

### ISSUE 21: Typo in Filename
**File**: `backend/src/types/emailTamplate.ts`

**Problem**: The filename has a typo ("Tamplate" instead of "Template"). While this doesn't affect functionality, it makes the codebase look unprofessional.

**Solution**: Rename to `emailTemplate.ts` and update all imports.

---

### ISSUE 22: Console.log Left in Production Code
**File**: Various locations (Canvas.tsx line 973, PropertiesPanel.tsx line 430, InvitationEditor.tsx line 408)

**Problem**: Multiple `console.log` statements remain in the code, which can leak information in production and add noise.

**Solution**: Remove production console.log statements or replace with a proper logging mechanism.

---

### ISSUE 23: Import Establishes Connection Without Pool Options
**File**: `backend/src/server.ts`
**Line**: 17

```typescript
mongoose.connect(config.database_url as string);
```

**Problem**: Mongoose is connected without any connection pool options. Default pool size of 100 may not be appropriate for this application.

**Solution**: Add explicit connection options: `mongoose.connect(url, { maxPoolSize: 10, minPoolSize: 2, serverSelectionTimeoutMS: 5000 })`.

---

### ISSUE 24: PDF Export Relies on toDataURL for Canvas
**Files**: 
- `frontend/src/components/admin-editor/Canvas.tsx` (line 812)
- `frontend/src/components/user-editor/InvitationEditor.tsx` (line 1422)

**Problem**: PDF generation uses `canvas.toDataURL()` which creates a PNG rasterization of the canvas. This means text and vectors are no longer selectable/searchable in the PDF. For a print shop, this may be fine, but for digital distribution, it's non-ideal.

**Solution**: For higher quality, consider using `canvas.toSVG()` for vector elements and embedding them directly into the PDF, falling back to raster for images.

---

## DEVELOPMENT QUICK START

1. **Install dependencies**:
   ```
   npm run install:all
   ```

2. **Configure environment**:
   - Copy `.env.example` to `.env` (root directory)
   - Set MongoDB connection string
   - Configure email credentials (optional for dev)

3. **Start development servers**:
   ```
   npm run dev
   ```
   - Frontend: http://localhost:3000
   - Backend: http://localhost:5001

---

## DESIGN PATTERNS TO FOLLOW

### Unit Conversion
Always use the helper pattern established in both editors:
```typescript
const PT_PER_MM = 72 / 25.4;
const toUser = (val: number) => val * toUserFactor;
const fromUser = (val: number) => val * fromUserFactor;
```

### History/Undo Pattern
Always save history after state mutations:
```typescript
saveToHistory(updated); // call this after setPages(updated)
```

### Canvas State Sync
Always sync both the Fabric canvas object AND the React state when modifying objects. The canvas is the "ground truth" for visual representation, while state drives the property panels and history.

### Template Data Flow
Admin creates template -> stored in IndexedDB -> user loads via designId -> editor initializes from template data.