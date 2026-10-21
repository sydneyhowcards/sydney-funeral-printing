# Direct Facebook and Instagram photo imports

The application code supports authenticated customers connecting an account, browsing accessible photos and importing selected images into their own media gallery. Provider tokens remain encrypted on the backend. Connections expire after 30 minutes; imported images remain in the gallery. Customers can disconnect early.

This feature requires actual Meta application configuration and live verification. Blank configuration disables each provider with an explicit message; adding the buttons alone does not activate account access.

## Backend configuration

Set these values on the backend, using the example environment files as a template:

| Variable | Value |
| --- | --- |
| SOCIAL_FRONTEND_ORIGIN | Exact frontend origin, e.g. https://www.example.com, without a trailing slash or path. |
| SOCIAL_CALLBACK_BASE_URL | Public backend API base, e.g. https://api.example.com/api/v1. |
| META_GRAPH_API_VERSION | Supported Graph API version selected and tested for the Meta applications, in vN.N format. No version is guessed by default. |
| FACEBOOK_APP_ID / FACEBOOK_APP_SECRET | Facebook application credentials. |
| INSTAGRAM_APP_ID / INSTAGRAM_APP_SECRET | Instagram API with Instagram Login application credentials. |
| SOCIAL_TOKEN_ENCRYPTION_KEY | Base64-encoded random 32-byte key, stored as a server secret. |

Generate the encryption key with Node: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. Keep the result private. Rotating it invalidates existing short-lived social connections.

For GitHub deployment, set repository variables META_GRAPH_API_VERSION, FACEBOOK_APP_ID and INSTAGRAM_APP_ID; set secrets FACEBOOK_APP_SECRET, INSTAGRAM_APP_SECRET and SOCIAL_TOKEN_ENCRYPTION_KEY. The workflow derives the origins from the existing NEXT_PUBLIC_SITE_URL and NEXT_PUBLIC_API_URL repository variables. Never expose secrets through NEXT_PUBLIC variables.

## Meta applications

Register the exact redirect URLs:

- `<SOCIAL_CALLBACK_BASE_URL>/social/facebook/callback`
- `<SOCIAL_CALLBACK_BASE_URL>/social/instagram/callback`

Configure Facebook Login with `user_photos` access. Configure Instagram API with Instagram Login using `instagram_business_basic`. Instagram customers need Business or Creator accounts; personal accounts are not supported by this API. Complete the applicable Meta review, access-level and live-mode requirements for customers beyond app testers. Supply the business's real privacy policy and data-deletion information in the provider dashboard where required.

Provider references: [Facebook user_photos](https://developers.facebook.com/docs/permissions/reference/user_photos/) and [Instagram API with Instagram Login](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/).

## Live acceptance checklist

1. Sign in as a test customer, open Add Photo, connect each provider and approve photo access. Test both success and refusal.
2. Verify only that connected customer's photos appear, pagination works, and Instagram image/carousel photos import. Videos are excluded.
3. Import a photo and verify it appears in that customer's gallery and on the canvas, then save/reopen the design.
4. Disconnect and verify reconnect is required to browse again. Confirm an unrelated customer cannot use the connection ID.
5. Check expired connections, popup blocking and accounts without the required permissions. Confirm the device/gallery choices remain usable.
6. Repeat with an approved non-tester account in live mode before advertising production availability.

Automated tests cover security and local editor behavior, but do not substitute for these provider-dependent checks.
