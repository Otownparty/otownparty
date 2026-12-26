- [x] Ticket Settings locks + banner
- [x] Confirmed runtime countdown/ticket-record edition wiring; vendor lists, summaries, clearing and public availability now edition-specific — authenticated current/history readback and 8 tests passed
- [x] ~~AI applicant summary~~ (cancelled by user)
- [x] Resend QR tab in staff dashboard
- [x] Separate Gallery update dashboard page with photographer link slots
- [x] Handle blocked photographer imports without runtime errors or a blank staff page — authenticated mobile check passed with a real blocked link; 10 gallery tests passed
- [x] Staged batched photo import, atomic publishing and archive preservation with unit tests
- [x] Last Edition first/default and runtime gallery refresh
- [ ] Complete real photographer import and published-gallery readback — supplied Pixsilos/Pixieset pages block automated access or do not expose complete manifests; needs accessible photo collection links
- [x] Admin flyer upload, extraction and confirmed edition publishing
- [x] Live edition details across pages, payments, records, scanner and emails
- [x] Verified authenticated upload, publishing, public readback, mobile layout, admin permissions and Cloudflare-origin requests
- [ ] Verify the updated live Cloudflare site — waits on the owner's deployment; static link-preview metadata requires a hosting-side solution

- [x] Staff intro uploads, preview and runtime publishing
- [x] Verify intro permissions and image/video playback; real admin video publication, image preview, controlled image timing and anonymous write rejection passed

- [x] Staff vendor settings, runtime prices and slot validation; drafts stay tied to their original edition
- [x] Verify admin editing, validation, unlimited/discard, signed-out redirect and real public registration readback; save interaction tested with simulated write to preserve live settings

- [x] Add new categories in both vendor sections and verify validation and registration visibility
- [x] Unlock existing vendor category names and deletion, preserving registration history; authenticated browser checks in both sections and 15 tests passed, save tested with simulated writes to avoid changing live settings

- [x] Fix RaveMeet chat callback/profile/report mismatches and duplicate active-chat subscriptions; desktop/mobile preview controls passed with a simulated conversation, and two regression tests passed

- [x] Restore RaveMeet OTP emails through the existing Resend sender; six regression tests passed, real signup email accepted by Resend and Cloudflare-origin CORS checks passed
- [ ] Verify RaveMeet sign-in on the updated Cloudflare deployment — waits on owner redeployment and entering the emailed code; direct public-page check returned 403
