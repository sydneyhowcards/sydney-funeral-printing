# Admin requirements 1-4: implementation status

Implemented locally. Requirement 5 (customer PDF uploads and the $30 fee) is excluded. The separate General requests remain outside this phase.

| Requirement | Result |
| --- | --- |
| A1 Short descriptions | Product summaries now appear independently of long descriptions on Pricing, on homepage category cards, and in product template-selection introductions. |
| A2 Paper/stock wording | Admin Categories has Print stock / paper description, persisted through the category API and displayed on Pricing. Clearing the value hides the label. Unused hardcoded Pricing product copy was removed. |
| A3 Product template areas | Admin navigation and the staff floating shortcut say Templates. Product folders show counts. Product lists use backend pagination (24 per page), literal name search and stable newest/name sorting. Existing URLs remain valid. |
| A4 Save as new template | Named copies are available from the library and template editor. Copies get fresh IDs and independent page JSON. The library stays free of cart/order badges. The actual customer saved-design and Admin Orders flows remain available. |

## Additional correctness fixes

- The Admin template editor's top Save action now opens its template save form rather than creating a customer saved design.
- New/updated template category assignments resolve to an existing product ID and canonical name.
- Templates without a valid category appear under Unassigned. The read-only category audit proposes exact, unique name matches; an author explicitly confirms assignment. No automatic reclassification runs.
- Administrators can review their own personal saved designs and explicitly copy one into a private product template. Order snapshots and other customers' designs are excluded. The original remains unchanged. Review the copy in the template editor and enable Public before publishing it.
- Private templates are omitted from public listing/detail reads; authenticated design-authoring roles retain access.
- Template copies preserve source images. Media deletion refuses images referenced by saved templates, including their stored page JSON. If a template's JSON cannot be read, deletion fails rather than assuming the image is unused.
- Known cross-product copies are rejected to avoid silently using the wrong print dimensions. Product assignment and copies never resize artwork.

## Data and release behavior

At backend startup, an idempotent backfill supplies the former stock-label wording for existing standard category IDs and the known legacy IDs. It only writes fields that do not exist; edited or intentionally blank labels are preserved. Custom products receive no guessed wording and can be edited in Admin Categories.

No live category/template inventory or database migration was executed during implementation. The Unassigned audit and personal-design review tools are available for the client to inspect actual records after running the updated backend. Existing assets and original designs are not removed by those tools.

Repository pushes use the existing deployment workflow; verify its result and browser acceptance checks before client sign-off. Existing local environment secrets were not changed. No customer PDF upload flow, fee, tax or checkout pricing change was introduced.

## Verification

- Full suite after the guidance-content follow-up: 69 passing tests (59 backend, 10 frontend), including 12 Admin regressions and publishing/photo-protection checks.
- Tests cover independent category copy, missing-field-only stock backfill, non-writing category audit, 65-record pagination, literal search, copy identity/page-file isolation, source deletion preserving a copy, private personal conversion, cross-account and role denial, shared-image deletion protection, and private template visibility.
- Monorepo type checks and production builds passed. Direct backend/frontend compiler checks with incremental caching disabled also passed. Windows now uses the normal Next.js build output to avoid standalone pnpm symlink-length errors; Linux/Docker retains standalone output for the existing deployment workflow.
- New Admin modules passed targeted lint. Edited files introduced no new lint errors compared with HEAD; the repository's existing lint backlog remains.
- Desktop/mobile visual checks and real UI interactions remain pending: the computer-use runtime failed to initialise in this session. Automated tests use isolated fixtures and local temporary storage, not the production database.

## Browser acceptance checks

1. In Admin Categories, save different short/long descriptions and stock wording for one product. Verify the public homepage, Pricing and template selection; clear the stock label and confirm it stays hidden after a backend restart.
2. Open Templates, select a product, search and move between pages. Verify counts and empty/error states. Check bookmark previews retain their full aspect ratio.
3. Copy a template under a new name from the grid, edit the copy and confirm the original stays unchanged. Repeat from the template editor. Verify the top Save action stays in the template workflow.
4. Inspect Unassigned and confirm only intended product assignments. Review dimensions before assigning legacy records.
5. Review the administrator's personal designs, explicitly copy a known template, confirm it is private, then review/publish through the template editor. Confirm customer users cannot perform these actions.
6. Verify customer My Saved Designs/cart and Admin Orders still work in their own contexts. Confirm a shared image cannot be deleted while a saved template uses it.
