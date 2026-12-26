## Edition management
- Keep edition content in Cloud event_editions and read it at runtime on the client and in edge functions; static content is only the initial fallback so Cloudflare does not need rebuilding for each flyer.
- Publishing editions must be atomic and admin-authorized, and historical purchases must retain their original edition and event details.
- Mount edition management on a dedicated admin-authorized staff route, independent of ticket-record loading and controls, to keep staff workflows separate.
- Gallery imports stage photos in Cloud storage in resumable, admin-triggered batches; publish atomically only after every source is verified complete, retaining published albums as the archive. Provider access restrictions must fail visibly without changing the public gallery.
- Last Edition shows every published album whose edition number matches the latest published album, so extra photographers for the same edition add to it rather than replace it.
- Pixieset galleries are read through their public crawler page and photo-list feed, since the normal page is behind a browser check.
- Return expected photographer-access failures as terminal failed-job results, not HTTP errors; the staff importer must stop polling and retain its page so blocked sources never masquerade as application crashes.
- Scope vendor records, summaries, exports, clearing and availability to their stored edition; expose public availability only as current-edition aggregate counts to avoid leaking vendor contacts.- RaveMeet applicants go live via a derived 2-minute auto_approve_at window (RLS + swipe query), persisted to approved by apply_partner_auto_approvals on applicant/staff visits; staff review is tracked separately in reviewed_at, so approval never waits for a person or a cron job.

- RaveMeet outreach (buyer invites + new-raver alerts) runs in one idempotent, batched function triggered by Partner/staff page visits, with signed opt-out links, so no cron is needed.
- Ticket email delivery is tracked on payment_intents (claimed only after the provider accepts); retry-ticket-emails retries undelivered orders on page visits with a lease and limit pause, and marketing outreach yields to it so tickets are never starved.
- Read intro configuration from public.site_intro at runtime, falling back to the bundled Lovable Assets pointer; preserve the full frame, end videos on ended, and time pictures after load.
- Intro uploads use intro-media with admin-only inserts and publish_site_intro validating stored MIME type before atomic replacement; mount management at /staff/intro independently of ticket records.
- Freeze the resolved intro media per splash mount so background refreshes cannot interrupt playback; fetch the latest published choice for subsequent visits.

- Store vendor settings on event_editions; read public settings and aggregate counts via get_vendor_settings, save atomically through admin-only save_vendor_settings, and validate new payment amounts/availability on insert so client edits cannot bypass current settings.

- Give new vendor categories stable generated keys; allow admin renaming and removal from active-edition options without updating or deleting historical vendor applications, so original registration details remain valid.

- RaveMeet (formerly Find A Raver) follows Instagram's real layout and visual language (black UI, system font, floating pill bottom nav on mobile, sidebar on desktop, blue Add buttons, 3-column 2px grids). No gradients, glows or emoji-heavy copy.
- Never ship placeholder or stock people: the stories row, suggestions, explore grid and inbox suggestions come only from approved partner_profiles with photos (useRavers). Empty avatars are a plain grey circle (RaverAvatar), never a stock photo.
- There is no Swipe tab. Tapping any raver opens their profile; "Add" inserts a right swipe, so the existing match trigger still creates the chat when both people have added each other.
- RaveMeet requests provider-generated OTPs through send-partner-otp, delivered directly by the existing raw Resend credentials with the ticket sender mailbox and Otown Party display name; never fall back to default auth email or expose generated tokens to the caller. Verify with Auth verifyOtp on the current page so external hosting needs no email redirect.
