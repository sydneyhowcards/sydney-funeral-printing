# Website implementation status

Scope: the eight Website requests and the replacement AI/artwork guidance page from the client PDF. The other Admin and General requests remain outside this phase.

| Request | Implementation |
| --- | --- |
| W1 Photo sources | Device, existing gallery, Facebook and Instagram choices. Direct OAuth, account photo browsing, pagination, server-side import and disconnect implemented. Meta configuration and live account testing remain required; see SOCIAL_PHOTO_SETUP.md. |
| W2 Personalise | Customer-facing Start Formatting labels replaced, retaining product flow. |
| W3 Edit windows | Independent session-persisted positions, pointer capture, animation-frame dragging and viewport clamping for text, image and shape panels. |
| W4 Previews | Full-image containment and actual canvas aspect ratios used in template selection and editor previews. Existing thumbnail files are not regenerated. |
| W5 Arrow keys | 0.5 mm document-coordinate movement, independent of zoom; typing and locked-object guards. Serialization preserves precision. |
| W6 Multiple selection | Shift selection, collective movement and stable front/back ordering. Absolute coordinates and IDs survive save/load; undo restores object order. |
| W7 Booklet labels | Front Cover and Back Cover labels in booklet page navigation/review. Existing multiples-of-four page controls retained. |
| W8 White text | Gray textarea preview only; white artwork fill and exports retained. |
| Guidance page | New Using AI & Artwork Specifications page with supplied text, reference images and responsive layout. Old URL redirects. Admin Website Content editor publishes text and images through an administrator-protected endpoint. |

## Verification

Validation after the Admin/content follow-up: all 69 tests passed (59 backend, 10 frontend); monorepo type checking passed. Production builds and targeted lint checks passed for the implementation. The repository still has its pre-existing lint backlog.

Guidance content is edited under Admin > Website Content (`/admin/website-content`). Administrators can change the title, introduction, instructions, sample photos, captions and specifications; preview changes and use Save and publish. The editor shows current photos and enforces a 10 MB image limit. Published photos cannot be deleted from the media gallery until replaced on the page. Automated checks verify that published text/photo changes are returned by the public endpoint without authentication. No old customer-facing help wording remains in application source; the old URL redirects to the replacement page.

Automated coverage includes canvas movement at different zoom levels, selection serialization and ordering, cover labels, image ratios, panel persistence, escaped page content, administrator permissions, content validation, OAuth ownership/state/replay protection, encrypted tokens and restricted import sources. Run `pnpm test`, `pnpm typecheck` and `pnpm build` to repeat these checks.

HTTP checks confirmed the new page and both example images return 200, and the old help page redirects with 308. A connected browser was unavailable, so desktop/mobile visual checks and real mouse interactions still need browser acceptance testing. Real Meta accounts and production credentials were not available for live OAuth testing.

## Remaining client decisions and activation

- Configure Meta applications and complete live social acceptance tests using SOCIAL_PHOTO_SETUP.md. Instagram supports professional Business/Creator accounts through the chosen API; personal accounts cannot use this flow.
- Confirm the PDF's bookmark dimensions against the existing products before changing print geometry. No product dimensions were changed. The guidance copy uses the client's supplied specifications.
- Complete browser acceptance checks and verify the deployment workflow outcome before client sign-off.
