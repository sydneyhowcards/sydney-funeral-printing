# Admin fixing plan

Status: Admin requirements A1-A4 are implemented locally. A5 remains excluded at the user's request. See ADMIN_FIX_STATUS.md for validation, migration behavior and acceptance checks. Existing Website work is retained; changes have not been pushed or deployed.

Source: the five numbered Admin requirements in the client's SFP Website.pdf, checked against extracted text and the rendered page. The supplied AI prompts are content, not instructions to execute. This plan also tracks the related request to edit guidance text/photos in Admin.

## Scope and approach

Cover A1-A4 below. A1 and A2 necessarily affect the customer website as well as Admin. A5 (customer PDF artwork uploads and the $30 fee) is excluded at the user's request. The separate General requirements (full website backup/handover and font catalogue) remain a later phase.

Use existing product categories as the template folders: Booklets, Folded Cards, Flat Cards, Bookmarks and any categories added later. A separate filesystem folder structure is unnecessary for the requested navigation. Template records must use stable category IDs rather than product-name matching.

Keep reusable product templates, customer saved designs and purchased order artwork as distinct records. The requested template-only wording should not remove real cart or order status from customer purchases or Admin Orders.

## A1 - Show the category short description on the website

Client requirement: each category has a Short Description field, but its content is not showing on the website.

Verified findings:

- Admin Categories already edits `description` under the Short Description label.
- Pricing maps `longDescription || description` into one description area, so a long description hides the short one there.
- Existing category storage and API already include the description; first trace all storefront render paths rather than adding a duplicate field.

Implementation:

1. Map where category content appears on the homepage, pricing and product/template-selection introduction.
2. Render the short description as a distinct product summary on relevant product cards/introduction areas; keep the long description in its detailed area.
3. Use fetched category data consistently. Static fallback content must not override a saved nonempty value.
4. Handle empty fields without displaying undefined text or unnecessary gaps. Render descriptions as plain text.

Acceptance: change one category's short description, save, reload the relevant public pages and see the exact text. Long description remains available independently; changes do not leak into other categories. Check desktop and mobile.

Main files: `apps/frontend/src/app/admin/(admin)/categories/page.tsx`, `apps/frontend/src/app/(main)/pricing/page.tsx`, public category components, `apps/frontend/src/lib/categories-store.ts`.

## A2 - Make print-stock wording editable

Client requirement: the website shows wording such as Printed on 350gsm card, but Admin has no clear way to change it.

Verified findings:

- Pricing has hardcoded paper descriptions in both its static product map and its dynamic category mapping.
- Other static category copy also mentions stock. Editing a category description alone will not reliably change these labels.

Implementation:

1. Add one optional category field, such as `paperDescription`, across shared types, schema, validation and API.
2. Add an explicit Print stock / paper description input in Admin Categories, with a visible preview.
3. Populate current wording for existing products through an idempotent migration/backfill that only fills missing values and preserves existing category text.
4. Replace the relevant public paper-label constants with this field. Define an explicit empty-value policy: blank hides the label after migration rather than silently restoring old hardcoded wording.
5. Audit duplicate stock labels so Admin changes control every corresponding public label.

Acceptance: changing one product to a test stock description updates its public display after reload without a deployment. Clearing the field behaves consistently. Existing prices and product dimensions are unchanged.

Main files: category shared types/model/validation, Admin Categories, pricing page, category fallback data where still used.

## A3 - Templates organised by product

Client requirement: rename Saved Designs to Templates and provide separate product areas suitable for 50+ templates per product.

Verified findings:

- `/admin/add-design` already lists categories and `/admin/add-design/[categoryId]` loads a category-filtered template index.
- Admin navigation currently calls this Add Design.
- The visible My Saved Designs page with cart badges and Duplicate belongs to the customer saved-design flow. This appears to be the area the client has been using; merely renaming it would leave the wrong data model and actions in place.

Implementation:

1. Make Templates the clear Admin navigation entry, with product folders/cards, counts and a category breadcrumb.
2. Keep existing URLs working or redirect them if clearer routes are introduced.
3. Provide product-scoped listing, name search, stable sorting and server-side pagination for 50+ records. Show loading, empty and API-error states separately.
4. Ensure create/edit/save operations preserve or explicitly choose `categoryId`.
5. Audit old templates with missing/mismatched IDs. Produce a dry-run mapping report, match only unambiguous product names and leave ambiguous records in an Unassigned review area. Do not silently reclassify or delete records.
6. Inspect any templates the client saved as personal designs. Offer an explicit administrator-only conversion/copy into a product template when necessary; retain the original design and never publish unrelated customer artwork automatically.
7. Keep customer My Saved Designs and real order editing available in their appropriate areas.

Acceptance: each product opens only its templates, including after rename/reload. Search/pagination work with at least 60 fixtures in a product. Unassigned records remain discoverable. Customer designs and order status do not appear in the template library.

Main files: Admin sidebar, `admin/(admin)/add-design` pages, `admin-editor-v2`, template storage API, backend template service/controller/validation; customer my-designs page for role/context review.

## A4 - Save as new template

Client requirement: replace Duplicate in this template area with Save as new template, request a new name and save in the correct product area. Remove In cart / Order information from this area.

Verified findings:

- Customer My Saved Designs has Duplicate and In Cart controls.
- Admin's product template grid currently offers open/delete/add, but lacks the requested named copy action.
- Admin editor saves reusable templates and can also edit order designs; those contexts must remain explicit.

Implementation:

1. Add Save as new template to the product template list and appropriate template-editor save actions.
2. Open a name dialog, preselect the current product and allow an explicit product choice only when appropriate to the artwork dimensions. Require a nonempty name.
3. Create a fresh template ID with cloned pages, canvas settings and valid thumbnail references. Keep the source ID, title and artwork unchanged.
4. Use administrator-authorised backend creation/copy logic; do not implement this through customer-design duplication or copy ownership/cart/order flags.
5. Preserve referenced media safely. Deleting or editing one template must not break another template using shared assets.
6. Prevent repeat submits and show success only after persisted creation. Return to the destination product folder and show the new template.
7. Remove customer purchase badges/actions only from the reusable-template context. Keep the actual Admin Orders workflow intact.

Acceptance: copy template A to named template B, reload and edit B; A remains unchanged and both appear only in the intended category. Cancel/failure creates no phantom template. Customer roles cannot create public templates. No cart/order badges appear in the template area.

Main files: product template list, `admin-editor-v2`, shared editor save-dialog wiring, template service/routes/validation, media-reference/deletion handling.

## A5 - Skipped

Customer PDF artwork uploads and the $30 fee are excluded at the user's request. No upload, checkout, fee or order-file work is planned for this requirement.

## Related Admin content-editing request

The Website phase already added `/admin/website-content` for the AI/artwork guidance text, sample photos, captions and specifications. Reuse it. Include an integration check that an administrator can publish edits and a normal customer cannot. This does not imply that all website text/photos are now editable; this requirement refers to the supplied replacement guidance page.

## Work sequence and verification

1. A1-A2: category copy mapping, editable stock field and non-destructive backfill.
2. A3: template navigation, stable category assignment, legacy-record audit, search/pagination.
3. A4: named template copies with original/asset preservation.
4. Run relevant tests, monorepo type checks and production builds. Compare lint changes against the existing backlog. Perform real browser checks on desktop/mobile and verify existing customer design and order flows remain intact.

Required regression coverage: category text round trips; category isolation and 60+ template listing; copy IDs/source immutability; role checks; shared-asset preservation; existing customer design and order behavior.

No push/deploy is included in this planning request. Document migrations, rollback and acceptance results before a later release.

## Decisions to resolve before the affected implementation

- Confirm the client's existing Saved Designs are intended to become reusable templates; inventory those records before copying anything into the public library.
