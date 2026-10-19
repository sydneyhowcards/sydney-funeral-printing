# Project review — 19 October 2026

Static review of the current working tree: backend modules and middleware, frontend authentication, editor and commerce flows, shared packages, Docker, Nginx and release workflow. Existing edits in config/index.ts and turbo.json were preserved. No application code was changed.

This is not runtime certification. `pnpm typecheck` could not start because pnpm is unavailable; Node is also absent from this shell's PATH and common installation locations. Builds, lint, browser flows, MongoDB integration, Stripe integration and Docker execution remain unverified. Findings below follow the actual source paths; no live customer data or external systems were accessed.

## Critical

### 1. Empty passwords bypass login

`apps/backend/src/app/modules/auth/auth.validation.ts:15` accepts an empty string as a password. `auth.service.ts:51` only compares hashes when `password` is truthy. A login request with a known verified, non-deleted user's email and `password: ""` therefore receives access and refresh tokens without knowing the password. This also affects administrators. Always compare the supplied password, and reject empty strings in validation. The change-password path repeats the conditional comparison for `currentPassword`, allowing an authenticated caller to change a password without the current password.

### 2. Customers can promote themselves through profile updates

`apps/backend/src/app/modules/user/user.route.ts:17` parses the allowlist only when `req.body.data` exists. A normal JSON PATCH bypasses that branch. `user.service.ts:76` passes the body directly into `User.findOneAndUpdate`, so a customer can set `role: "SUPER_ADMIN"`, then obtain an elevated token on login. Password, verification and authentication fields are also writable. Always parse every input format and explicitly construct the editable field set in the service; reject MongoDB update operators.

## High

### 3. Customers control the amount charged

`apps/backend/src/app/modules/cart/cart.service.ts:7` creates cart records from client input, and line 32 accepts replacement prices. `order/order.service.ts:69` uses those prices as Stripe unit amounts. Customers can buy a normally expensive quantity for an arbitrarily low total. Derive prices on the server from the category pricing table, page count and permitted quantity at checkout. Validate quantity as a positive supported integer and keep currency calculations in cents.

### 4. Registration can bypass email verification

`apps/backend/src/app/middlewares/validateRequest.ts:9` validates but discards Zod's parsed output. Unknown fields consequently survive in `req.body`. Registration forwards that body to `User.create`; `user.service.ts:15` overrides role but does not override `verified` or authentication fields. Sending `verified: true` creates an immediately usable account without mailbox verification. Assign parsed values back to the request and explicitly set server-owned registration fields.

### 5. User-controlled design storage locations allow unsafe file and network access

`apps/backend/src/app/modules/userDesign/userDesign.controller.ts:44` forwards unrestricted updates. `userDesign.service.ts:180` persists fields including `cloudJsonUrl`. Reads at lines 127–136 either concatenate a supplied `/uploads/` path with the working directory or fetch a supplied HTTP URL. Deletes at lines 218–222 use the same unconfined path. An authenticated customer can supply traversal paths to read JSON outside uploads or delete process-writable files, or make the server fetch internal endpoints. Keep storage keys server-owned, resolve and enforce containment under the uploads root, and restrict remote reads to configured storage locations.

### 6. Private media is listed across customers

`apps/backend/src/app/modules/media/media.route.ts:85` allows any authenticated user to list media. `media.service.ts:96` uses only an optional client-provided templateId; omitting it returns the entire gallery. Media has no owner field, so authentication does not isolate personal photographs. Add owner and visibility fields, separate shared library media from customer uploads, and scope every customer query. Existing uploads require an ownership migration.

### 7. Cart references bypass design ownership

`apps/backend/src/app/modules/cart/cart.service.ts:7` accepts any designId without checking its owner. Line 12 populates that design into the customer's cart response. A customer who obtains another design's ID can access its record and storage URL and order it through their own cart. Require an existing design owned by the caller on insertion and checkout; enforce the same restriction when populating older cart records.

### 8. Deleted administrators retain access through existing tokens

`apps/backend/src/app/middlewares/auth.ts:25` trusts JWT claims without checking current account state. `auth/auth.service.ts:320` refreshes access tokens from the old token's role without loading the user. Soft-deleting an administrator or reducing a role therefore leaves existing access working and allows continued refresh. The deployment config sets refresh expiry to 365 days. Check account status and current permissions and revoke sessions on deletion, role change and password reset.

### 9. Password-reset codes have no attempt limit

`apps/backend/src/util/generateOTP.ts:2` generates one of only 9,000 codes. Public auth routes have no rate limiter, attempt counter or lockout. A correct code for a verified account yields a password-reset token. Add per-account and per-source limits, invalidate codes after a small number of failures, generate codes cryptographically, and rate-limit email sends as well.

## Medium

### 10. Development without Stripe credentials fails at import

`apps/backend/src/config/index.ts:88` permits an empty Stripe key in development, but `order/order.service.ts:10` constructs Stripe at module scope. The installed Stripe constructor throws when neither key nor authenticator is provided. Because app startup imports order routes, the editor and admin API cannot boot without Stripe credentials despite the config comment. Initialize the client lazily for payment operations or explicitly require the key at startup.

### 11. Cancelling checkout permanently locks a design

`apps/backend/src/app/modules/order/order.service.ts:95` writes a pending-payment order before payment. `userDesign/userDesign.service.ts:163` treats any order reference as an immutable ordered design; deletion and listing do the same. Stripe cancellation and expiration do not release these references. Starting checkout and cancelling therefore prevents normal editing/deletion indefinitely, while the pending order is hidden from order lists. Base locking on paid/fulfillable orders, or implement explicit expiring reservations and cancellation handling.

### 12. Duplicated designs share a deletable JSON file

`apps/backend/src/app/modules/userDesign/userDesign.service.ts:236` copies the full document including cloudJsonUrl. Deleting either local-storage design unlinks that shared file at line 222, leaving the other design without page data. Give duplicates their own storage object, or use immutable shared blobs with reference-aware cleanup. Test duplicate → delete original → reopen copy and the reverse sequence.

### 13. Checkout can display success without confirmed payment

`apps/frontend/src/app/(main)/checkout/page.tsx:172` ignores the verification response's paymentStatus and immediately shows success. Line 181 also accepts `?success=true` without a session ID. Meanwhile the backend verifier returns a successful API response for unpaid sessions. Render success only after a caller-owned order is confirmed Paid; show pending otherwise. The verification endpoint should receive the caller's user ID and verify order ownership.

### 14. New orders skip the refundable state

`apps/backend/src/app/modules/order/order.service.ts:105` creates every order with status Processing. `refundOrder` at line 238 accepts only Pending orders, and the admin UI only offers refunds for Pending orders. A newly paid order cannot be refunded through the normal flow unless an administrator first moves it backwards manually. Start paid orders in Pending and move to Processing explicitly when fulfilment begins, or revise the refund policy and UI consistently.

### 15. R2 URLs point to the authenticated API endpoint

`apps/backend/src/app/modules/media/media.service.ts:76`, `template/template.service.ts:65`, and `userDesign/userDesign.service.ts:60` construct object URLs using the R2 S3 API hostname. These are not configured public delivery URLs or signed requests. Uploaded images and design JSON will not be accessible through the emitted URLs. Add a configured public delivery domain or serve signed/authenticated object reads.

### 16. Editor accounts cannot use the application; super admins cannot change passwords

`apps/backend/src/app/modules/admin/admin.service.ts:19` permits creating EDITOR accounts, but protected route guards and the frontend AuthContext exclude that role. Such accounts can log in and then cannot use their intended tools. Separately, `auth/auth.route.ts:48` omits SUPER_ADMIN from change-password. Define a shared permission matrix and apply it consistently across API and UI.

### 17. Profile uploads lack file-size limits

`apps/backend/src/app/middlewares/fileUploadHandler.ts:100` configures Multer without limits. The profile endpoint exposes this handler to customers, including media/doc fields, bypassing the separate media route's 10 MB restriction. Nginx's request limit mitigates individual production requests but not repeated disk consumption or direct development access. Restrict this endpoint to the profile image field, add byte/count limits and quotas, and remove files on failed updates.

### 18. Production database backups omit authentication and suppress failures

`.github/workflows/deploy.yml:185` runs mongodump without credentials against a MongoDB container configured with root authentication. The dump, copy and cleanup failures are all ignored, so the cron job can silently provide no usable backup. Authenticate using protected runtime credentials, only publish a backup after a successful dump, alert on failure and verify a restore. Uploaded design/media files also need a coordinated backup policy.

### 19. Deployment failures can bypass rollback or be reported as success

`deploy/scripts/deploy.sh:85` invokes start_stack before the health-failure rollback block under `set -e`. A compose up failure after partially replacing services exits without attempting rollback. `.github/workflows/deploy.yml:252` and line 255 ignore failed public health requests, so broken proxy/TLS/public routing can still yield a green release. Handle startup and health failures within one rollback path, verify the restored release, and make public checks fail the job.

## Validation and follow-up

No automated behavioral suite is configured: the backend test script intentionally exits with an error, the frontend has no test script, and test_stripe.js is a scratch integration script. Compilation alone would not catch these authorization and state-transition problems.

Prioritize fixes in this order: login and profile privilege escalation; authoritative pricing and design/media isolation; unsafe storage locations; token revocation and reset-code throttling; checkout state and duplicate-file handling; deployment and backup verification.

After fixes, add focused regression tests for empty-password login, protected profile fields, registration verification, cross-user design/media requests, tampered pricing, traversal/remote URL rejection, deleted-account refresh, cancelled checkout editing, duplicate deletion and verified payment rendering. Run package typechecks, lint and production builds, then exercise a complete test-mode purchase and refund with local MongoDB and Stripe webhook delivery.
