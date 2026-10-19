# Review fixes ? 20 October 2026

All 19 findings in PROJECT_REVIEW.md have code changes in this working tree. This document records the behavior changes and deployment requirements; the original review is retained as historical evidence.

| Finding | Resolution |
| --- | --- |
| 1. Empty-password authentication | Nonempty login validation, unconditional service-side password verification, mandatory current-password verification for changes. |
| 2. Profile privilege escalation | Both JSON and multipart requests are parsed, and the service independently allows only profile fields. MongoDB update operators and protected fields cannot reach the update. |
| 3. Client-controlled prices | Cart insertion, quantity updates and checkout use current database category pricing, actual persisted page counts and supported quantities. Stripe charges exact print-run totals in cents. Changed prices require refreshing the cart. |
| 4. Registration verification bypass | Parsed Zod output replaces raw input. The service explicitly creates an unverified USER and rejects protected registration fields. |
| 5. Unsafe design locations | User-editable design fields exclude storage URLs, owner and page-count metadata. Local filenames are constrained to the owner's directory, with real-path containment. Cloud JSON is read using the SDK from configured buckets and constrained keys, without arbitrary fetches. |
| 6. Cross-customer media listing | Uploads receive an owner and visibility. Customers and editors can list their own uploads plus shared library media. Ownerless legacy uploads remain admin-only. |
| 7. Foreign designs in carts | Owner checks run before cart creation and checkout; cart population also scopes designs to the caller. |
| 8. Revoked accounts retaining sessions | Access and refresh paths load current account state, verification, role and session version. Password changes/resets and administrator changes invalidate sessions. |
| 9. Unlimited OTP guesses | Database-backed limits apply per source and per account. OTP attempts are atomically capped at five, successful codes are consumed atomically, and codes use crypto.randomInt. Reset tokens are consumed once. |
| 10. Stripe required at import | Stripe initializes only when a payment operation is called. Missing credentials yield an explicit 503 for that operation. |
| 11. Cancelled checkout locks designs | Only paid orders lock originals. Checkout creates independent hidden print copies so edits to an unpaid original cannot alter the purchased artwork. Cancellation and expired-session webhooks close unpaid attempts. |
| 12. Duplicate file deletion | Duplicates receive their own JSON object. Legacy shared local blobs are reference-checked before deletion. |
| 13. False checkout success | The frontend requires a caller-owned session whose order is Paid. Missing session IDs and unpaid sessions show pending confirmation. |
| 14. Refunds unavailable initially | New orders start Pending. Refund requests reserve that state, use Stripe idempotency, and mark the order refunded only after confirmation. |
| 15. R2 API URLs used publicly | Storage settings support an explicit public HTTPS delivery URL. Uploads validate it before writing. Legacy R2 JSON URLs can be read through authenticated SDK access. |
| 16. Incomplete roles | A shared permission policy gives editors template/gallery access while keeping orders, pricing and account administration restricted. SUPER_ADMIN and EDITOR can change their own passwords. |
| 17. Unbounded profile uploads | Profile requests accept one image of at most 5 MB, constrain filenames, clean failed uploads and remove replaced images. Media uploads are limited to 10 MB each with a 100 MB ownership quota. |
| 18. Unauthenticated silent backups | The daily job authenticates inside MongoDB, restores the dump into an isolated disposable container, archives local uploads, publishes only verified backups and logs failures. |
| 19. Deployment bypassing rollback | Compose startup failures and public health failures enter the rollback path. Restored services and public endpoints are checked. Public verification errors fail CI. |

## Validation

- Both application TypeScript checks and shared-package compilation pass.
- Both production builds pass. The final Windows Turborepo run emitted a cache/archive warning about a long standalone symlink path after the successful build; a Linux Docker image build was not run here.
- 34 backend security and HTTP regression tests pass. They use actual request middleware, validation, hashing and file operations with mocked MongoDB, SMTP and Stripe services; they never load .env or contact a customer database.
- Three release-script tests pass: successful release, partial startup failure with rollback, and public endpoint failure with rollback.
- Three backup-script tests pass: success, failed authenticated dump, and failed restore verification. Docker is mocked in these script tests.
- Bash syntax checks pass for release and backup scripts.
- Full lint remains blocked by the project's pre-existing lint backlog. Comparing changed files against HEAD showed fewer lint errors and no added error counts by rule. No lint rule was disabled to obtain this result.
- CI now runs tests, typechecks and script regression tests before building release images.

A live MongoDB/Stripe purchase, cloud-storage access and an actual container backup/restore have not been run from this workspace. The scripts and unit tests are reviewable; production deployment and historical-data migration were not executed.

## Deployment requirements

1. Existing access and refresh tokens without a session version are intentionally rejected. Users must sign in again after deployment. Existing OTPs should be resent.
2. If R2 is selected, set its **Public delivery URL** in the administrator storage screen (for example, a configured custom media domain). No domain or cloud credential has been guessed or changed in .env. An absent delivery URL now produces an explicit configuration error.
3. Existing media without ownership stays hidden from customer/editor listings. After building the backend, run `node dist/scripts/migrateMediaOwnership.js` from apps/backend to inspect counts. Run the same command with `--apply` to apply deterministic mappings from saved user designs or public template IDs. Unresolved uploads remain admin-only; they must be classified from reliable ownership records or re-uploaded to the shared library. Do not bulk-publish unknown legacy media.
4. Existing historical orders already marked Processing are not automatically moved backwards. Administrators must decide which historical orders have actually entered printing before changing their status. New orders follow the corrected Pending flow.
5. The release command now requires `PUBLIC_SITE_URL=https://your-site.example ./deploy.sh <tag>`. CI supplies the existing repository variable. CI installs the new backup script and removes the previous unauthenticated cron job.
6. Keep Stripe webhook delivery enabled for checkout.session.completed, checkout.session.expired, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed and charge.refunded. Payment verification can also reconcile a paid returning session. Add any event subscriptions missing from the account configuration.
7. Backups cover the self-hosted MongoDB database and local uploads. For S3/R2/ImgBB media, configure provider-side retention/versioning or a separate export policy; a local-upload archive cannot back up external buckets. Local database and file backups are adjacent in time rather than one transactional filesystem/database snapshot. Copy verified backup pairs off the VPS according to the deployment's retention policy.

## Commands

With Node and the pinned pnpm on PATH:

```text
pnpm test
pnpm typecheck
pnpm build
bash deploy/tests/release.test.sh
bash deploy/tests/backup.test.sh
```

The downloaded validation tools live only under ignored .tools/. No global runtime or dependency version was changed. Existing .env values and the user's prior configuration edits were preserved.
