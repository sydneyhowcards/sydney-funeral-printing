# Website fixing plan

Status: implemented locally; validation and remaining activation requirements are recorded in WEBSITE_FIX_STATUS.md. Direct social-account imports were selected by the user. Meta configuration and live provider acceptance testing remain required before those imports can be released as working production features.

Source: SFP Website.pdf, supplied by the client, reviewed through text extraction and a full-page rendering. The PDF contains one large page with Website, Admin and General sections, followed by the proposed AI/artwork guidance page.

## Scope

Implement the eight numbered Website requirements. Also include the cross-site replacement of ?Need help with what to say? with ?Using AI & Artwork Specifications? and the supplied replacement-page design.

The PDF's example AI prompts are page content to publish, not instructions to generate artwork during this task. The client reference images are examples for that page.

The other Admin and General requirements will have separate plans. Product-specific template directories, ?Save as new template?, customer PDF artwork uploads with a $30 fee, font selection and the full website handover are outside this Website phase. The small Admin content editor needed to maintain the replacement page is an explicit dependency of that page, rather than a reason to start all Admin work now.

## Website requirements and acceptance criteria

### W1 ? Restore photo-source choices

Client request: Add Photo should offer recognisable options for the device/hard drive, Instagram and Facebook.

Current findings:
- Add Photo opens the existing image gallery/upload flow.
- The gallery supports local file uploads.
- No working Facebook or Instagram import integration was found in the frontend search.

Plan:
- Provide a clear source chooser and a device-upload option with an icon.
- Retain access to the customer's existing gallery.
- Audit any existing backend/provider integration before promising social-account imports.
- Determine whether the client expects actual account-photo browsing or only the previously shown buttons. If actual imports are required, verify the supported provider flow and account/app configuration before implementing working buttons.

Acceptance: device selection and gallery access work; every displayed social option performs its advertised action. Going live alone does not implement missing integration code.

Main files: components/user-editor/InvitationEditor.tsx, ImageGalleryModal.tsx and lib/media-client.ts. Social imports may require a separate backend integration.

### W2 ? Rename Start Formatting to Personalise

Client request: change every customer-facing ?Start Formatting? button to ?Personalise?.

Plan:
- Replace labels throughout the storefront, including pricing and any duplicate entry points.
- Check accessibility labels and related button text.
- Preserve the existing product, quantity and quote handoff to template selection.

Acceptance: no customer-visible ?Start Formatting? labels remain and the Personalise buttons open the same correct product flow.

Confirmed location: app/(main)/pricing/page.tsx.

### W3 ? Remember editing-window positions and improve dragging

Client request: moved text/photo editing windows should stay where the customer places them and move smoothly.

Current findings:
- TextEditModal and ImageEditModal initialize their draggable position from a centred position.
- use-draggable updates React state on every mouse-move event.
- The text editor window uses transition-all, which should be checked for animated position updates during dragging.

Plan:
- Store the last text-window and photo-window positions independently at a level that survives closing/reopening the windows.
- Initially remember positions for the active editing session; persistence across browser restarts is an optional extension.
- Use pointer events, pointer capture and animation-frame updates for dragging; avoid position transitions during the drag.
- Keep the drag handle separate from form controls and clamp positions after viewport changes so windows remain accessible.
- Preserve usable mobile positioning.

Acceptance: move a window, save/close it, reopen it and see the same position; drag without delayed catch-up; resizing cannot strand controls off-screen.

Main files: hooks/use-draggable.ts, components/user-editor/TextEditModal.tsx, ImageEditModal.tsx and their parent editor.

### W4 ? Show complete template previews in the correct shape

Client request: template selection must show the whole design, including tall bookmark designs.

Current findings:
- Template cards force a landscape preview container and use object-cover.
- The individual template preview also uses object-cover.

Plan:
- Derive the displayed ratio from the template/canvas dimensions, with the selected product configuration as a fallback.
- Use contain-style previews and a neutral background instead of cropping or zooming artwork.
- Check both the template grid and the individual-template preview.
- Inspect existing thumbnail generation: CSS cannot recover content already cropped out of a stored thumbnail. Regenerate affected thumbnails from full canvas data where necessary.

Acceptance: all four artwork edges are visible; A5 and bookmark previews retain their actual proportions on desktop and mobile.

Main files: app/(main)/select-design/page.tsx, select-design/[id]/page.tsx and lib/template-storage.ts. The lightweight template API may need to expose canvas dimensions.

### W5 ? Arrow keys move selected artwork by 0.5 mm

Client request: each arrow-key action moves the selected object half a millimetre in that direction.

Plan:
- Convert 0.5 mm to the editor's document coordinate system. The current category configuration uses points, where this is approximately 1.4173 document units.
- Apply movement in document coordinates so zoom does not change the physical distance.
- Support the active selection, including multiple objects after W6.
- Respect locked objects and existing movement restrictions.
- Skip shortcuts while typing in inputs, textareas, editable text or editing-window controls.
- Record movement in history and synchronize it to saved page data.

Acceptance: repeated key presses produce the expected physical displacement at different zoom levels; typing and cursor movement still work normally; undo/redo and save/reload preserve the correct result.

Main files: components/user-editor/InvitationEditor.tsx and PageCanvas.tsx.

### W6 ? Shift-click selects multiple objects safely

Client request: hold Shift to select more than one item, without breaking front/back layer commands.

Current findings:
- PageCanvas initializes with selection disabled.
- InvitationEditor explicitly clears selections containing multiple objects.

Plan:
- Replace the single-selection enforcement with deliberate Shift-click multi-selection.
- Keep ordinary clicking predictable and exclude locked/background objects.
- Use a temporary active selection; do not permanently group the artwork.
- Make movement and front/back commands work on the selected set while preserving the selected objects' relative layer order.
- Synchronize all selected objects back to page data and preserve history/save/load behavior.
- Keep object-specific editing controls clear when several objects are selected.

Acceptance: Shift-click adds/removes objects; selected objects can move together; front/back ordering is stable; undo, save/reload and export do not shift or regroup objects unexpectedly.

Main files: components/user-editor/PageCanvas.tsx and InvitationEditor.tsx.

### W7 ? Label booklet front and back covers

Client request: show ?Page 1 (Front Cover)? and label the last page ?(Back Cover)?.

Plan:
- Derive labels from the current page order, not the page ID.
- Apply labels consistently in the booklet page strip and review UI.
- Recalculate after adding, removing or reordering pages.
- Preserve the booklet minimum and multiple-of-four page rules.
- Keep these as interface labels rather than adding text to the printed artwork.

Acceptance: a four-page booklet shows Page 1 (Front Cover) and Page 4 (Back Cover); an eight-page booklet ends with Page 8 (Back Cover), including after page changes.

Main file: components/user-editor/InvitationEditor.tsx.

### W8 ? Keep white text readable in the editing box

Client request: white artwork text should appear grey only inside the text-editing box.

Current finding: the textarea uses the selected artwork colour directly against a white background.

Plan:
- Derive a separate textarea preview colour for white text.
- Keep the selected colour, colour swatch and saved artwork value white.
- Ensure the preview substitution never enters canvas data or exported files.

Acceptance: white text is readable while typing and remains white on the canvas, after save/reload and in the exported PDF.

Main file: components/user-editor/TextEditModal.tsx.

## Shared Website change ? Using AI & Artwork Specifications

### W9 ? Replace the old help page and all links

Confirmed references: the homepage CTA, pricing-page CTA and the existing /help-with-text page. The existing help page contains placeholder copy and unrelated text sections.

Plan:
- Use the requested label ?Using AI & Artwork Specifications? consistently.
- Introduce a clear canonical URL, proposed as /using-ai-artwork-specifications, and redirect the old /help-with-text URL so existing links still work.
- Replace placeholder content with the client-supplied introduction, memorial-card instructions, bookmark instructions and artwork-upload specifications.
- Follow the PDF reference: pale-blue page, centred logo/title and introduction, two instruction columns with sample images, and a contrasting blue artwork-specifications panel.
- Preserve the distinction between normal instructions and red example details that customers replace.
- Stack the columns on small screens and provide legible image sizing and alternative text.
- Use the supplied example artwork where a usable original can be obtained; prefer original image files over enlarging a low-resolution screenshot of the PDF.
- Treat the ChatGPT wording as client-supplied copy, not as an independently verified product recommendation.

Acceptance: all old visible help wording is removed, both CTAs point to the new content, the old URL redirects, the page follows the supplied visual structure and no placeholder text remains.

### W10 ? Make the replacement page maintainable from Admin

Client requirement: the supplied text and photos must be changeable from Admin.

Plan:
- Define structured content for the page: introduction, section headings, instruction paragraphs, example details, two example images/alt text and the specifications panel.
- Store it as website content, separate from storage-provider credentials/settings.
- Provide a public read endpoint and an administrator-protected update endpoint, using existing media uploads for images.
- Add a focused Admin content form for this page, seeded with the agreed client copy, so future changes do not require editing source code.
- Support a repeatable save-and-preview workflow and safe text rendering.

Acceptance: an administrator changes a paragraph and an example image; the public page displays both updates without a source-code change or rebuild. Customers cannot change the content or read internal settings.

Planning assumption: this editability requirement refers at minimum to the supplied AI/artwork page. Making every text/photo block on the entire storefront editable would be a larger CMS scope to confirm separately.

## Proposed implementation order

1. W2, W4, W7 and W8: copy, preview and readability fixes.
2. W3: editing-window position and drag behavior.
3. W6 followed by W5: multi-selection and layer/history behavior first, then keyboard movement built on that selection model.
4. W9 and W10: replacement guidance page and its focused Admin content editor.
5. W1: implement the device/gallery source chooser; deliver real social imports only after the provider flow and required account configuration have been verified. This integration decision does not block the other fixes.
6. Regression check the complete pricing ? Personalise ? template selection ? editing ? save ? cart ? checkout path, plus desktop/mobile layouts and artwork export. Run existing automated checks and add focused coverage for selection, coordinate conversion, persisted window positions, preview colour and protected content updates.

## Details to confirm before changing artwork specifications

- Bookmark dimensions: the PDF specifies each panel as 65 ? 220 mm, combined as 130 ? 220 mm. The current fallback bookmark editor configuration is 50 ? 210 mm. Confirm whether the PDF describes a new final product size or only an upload/preparation format. Do not silently resize existing templates.
- Memorial-card spread: the PDF says two 148 mm A5 panels side by side but gives a 297 mm overall width. Two 148 mm panels total 296 mm. Confirm the intended spread/trim/bleed specification before turning this into validated upload dimensions.
- Social photos: confirm whether actual Instagram/Facebook account imports are required, rather than only the source choices/icons previously demonstrated.

These are targeted decisions for the affected work, not reasons to delay the other Website fixes.
