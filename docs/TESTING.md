# Test log

What has been checked end-to-end, when, and how. Re-test a feature when its
code has changed since its "Last tested" date.

Test accounts: none. Latest temporary test accounts and home were deleted on
2026-10-11 after the end-to-end run. Create a fresh confirmed account via the
admin API for the next run and delete it afterwards.

Method: headless browser at phone size (390x844) against the preview, plus
database read-back.

| Feature | Last tested (UTC) | Result | Notes |
| --- | --- | --- | --- |
| Password sign-in | 2026-09-29 | Pass | Right password signs in; wrong password shows the friendly "don't match" message |
| Password sign-up | 2026-09-29 | Partial | Form works; a real inbox confirmation link was not tested (test domains can't receive mail) |
| Forgot password / reset page | 2026-09-29 | Partial | Reset page loads and waits for the email link; the emailed link itself was not tested |
| Account approval holding screen | 2026-09-29 | Pass | New account with approval ON sees "Thanks for signing up"; pending row created |
| First entry after approval | 2026-09-29 | Pass | After approval, the user reaches setup; first_entered_at recorded |
| Telegram sign-up alerts (waiting / first time in) | — | Not verified | Triggers ran; delivery to Telegram not observed from the test |
| Create home (setup) | 2026-09-29 | Pass | |
| Welcome tour (5 steps) | 2026-09-29 | Pass | Next x4 then Finish lands on Inventory |
| Expiry date field DD/MM/YYYY | 2026-09-29 | Pass | 31/02/2026 refused with message; typing 15102026 becomes 15/10/2026; saved and shown the same on the item page |
| Running low rule (current < minimum) | 2026-09-29 | Pass | 1 of min 1 = not low (inventory, item page, shopping); 1 of min 3 = LOW and suggested on Shopping |
| Use one + Undo | 2026-09-29 | Pass | Consume then Undo; events logged consume, restock; quantity back to 1 |
| Scanner without camera | 2026-09-29 | Pass | Falls back to type-the-barcode |
| Scanner sideways barcodes | — | Not verified | Needs a real phone camera |
| Admin console + two-factor login | — | Not verified | Needs the operator's authenticator |

## 2026-09-29 — Scanner: native BarcodeDetector (any angle) with ZXing fallback — typecheck only; needs real phone test

## 2026-09-30 — abuse hardening
- Rate limits (join code, promo, recovery code, product lookup), text length limits, admin input checks, tightened access rules — typecheck only; not browser-tested.
- 2026-09-30 E2E (390px, temp account, pre-approved so no alerts): sign-in, create home, add item (name capped at 200, typed date), inventory OK. Limits verified: 11th wrong invite code -> too_many; 6th wrong promo -> "Too many tries" on screen; old direct-join removed (404); direct home insert 403; 100-char home name rejected; moving item to another home 403; 1,500-char notes rejected; javascript: photo link cleared; telegram admin link insert 403. PASS. Not tested: recovery-code limit, product-lookup limit. Test account deleted afterwards.
- 2026-09-30 Password sign-in removed from the sign-in page and the reset-password page deleted; sign-in is email link or Google only.

- 2026-10-04 — Inventory product grouping (collapsed product row, expand breakdown, group − uses soonest expiry, "Add expiry" after +1 with split of new unit) — typecheck only; needs browser test.
- 2026-10-05 — Stock Breakdown Step 2: optional expiry per line in the scanner basket, "Add expiry" after a single scan add and after ticking off a tracked shopping item (new units get their own date) — typecheck only; needs browser test.

- 2026-10-05 — Telegram companion (scripted against the real database, Telegram sends mocked, temp account deleted): unlinked chat, /help, /add (literal text, ×1, attribution, home named, escaping, empty), Undo + double tap, /low (current=min not low, out shown), /shopping (both sections + requester), /expiring order, Got it (idempotent, ✓ shown, kept on qty change, reset on date change, undo), two homes (must choose, no queued add), removed membership refused, group chat refused, free text and /check refused, reminder digest grouped with Got it buttons and not repeated next run, duplicate webhook update ignored, bad secret 401. PASS 27/27. Not tested: real Telegram delivery and buttons on a phone, in-app Got it button in the browser.

- 2026-10-05 — User guide, Telegram section (browser, /about): the COMMANDS table renders all seven rows (/add <item>, /shopping, /low, /expiring, /home, /help, /stop) and the example-chat illustration renders in place of the old More-page screenshot. Desktop 1280px: illustration sits beside the list and stays in view while scrolling, nothing clipped. Phone 390px: table fits, no text hidden under the top bar (bar ends at 126px, first command row starts at 449px). No console errors. Not verified: the bot's live replies on a phone (covered by the scripted 27/27 run on 2026-10-05).

- 2026-10-05 — Telegram hardening (typecheck only, not live-tested): per-chat flood guard 40/min + 300/h for all chats (silent drop), link-code guesses 5/15min per chat, per-account 30/min + 300/h commands, /add 60/day per account and refused when home has 300 pending, 64 KB body cap, bad JSON ignored, bot senders ignored, text clipped to 1000 chars, control/invisible/bidi characters stripped from /add, callback data ≤64 chars and only known kinds logged. Retest on a phone after publish.

- 2026-10-05 — Telegram button grid + welcome message (typecheck only, not live-tested): persistent 6-button keyboard (Shopping, Low stock, Expiring, Add item, Home, Help) sent with the welcome on first connect, on /start when already connected, and with /help; button labels map to commands by exact match only; "Add item" prompts for /add <item>; /stop removes the keyboard. Retest on a phone after publish.

## 2026-10-10 — Telegram conversational Add item + Main Menu buttons
- Add item button waits 10 min for a typed name (no /add needed); ❌ Cancel inline on the prompt, ↩️ Undo inline on the added reply (updated 2026-10-12: the "Add more" inline button was removed — tap the pinned Add item again). Typecheck only; needs real Telegram test after publish.

## 2026-10-11 — Telegram menu cleanup, grouped Running Low, no expiry inheritance
- Typecheck only. Not tested in Telegram or browser yet (app unpublished).

## 2026-10-11 — Pro homes, Household insights, empty stock clears expiry
- E2E (temp password account, 390px, deleted afterwards): home not Pro on free plan; 30-day trial grant made the home Pro (status says "through your plan"); PRO badge + Household insights link on More; Insights page shows used/added totals and staples from real events; consuming dated Yoghurt to 0 cleared its expiry; daily snapshot job skipped the free home and recorded the Pro home; free home cannot read snapshots; a user cannot write their own subscription row (403). PASS.
- Unit tests (bunx vitest run): burn rate, 30-day window, dead stock at 60 days, restock rhythm, weekly flow, spoiled units — 6/6 PASS.
- Not tested: admin console Paid toggle, trial presets and promo templates (need the operator's authenticator).

## 2026-10-11 08:55 UTC — Public Pro preview and user guide
- Browser PASS: `/pro` loads three captured fictional sample screenshots at 1280, 390 and 320px; every image has a positive natural width, no horizontal overflow, unique Pro title present. Dark appearance checked at 320px. No page errors.
- Navigation PASS: Pro → User guide → section 11 → Explore HomeStock Pro → Household insights sends a signed-out visitor to sign-in. Guide Pro section and image render without overflow. No account, home, entitlement or settings were created or changed.
- Existing calculation tests rerun with `bunx vitest run src/lib/insights.test.ts`: 6/6 PASS. These are regression checks, not fresh authenticated entitlement/admin/payment E2E tests.
- Screenshot subjects mirror Insights using explicit fictional data; not captures of a real home's recorded history. Captures stored as CDN assets. Payments remain unconnected; earlier real-Telegram and admin-TOTP checks remain pending.

## 2026-10-11 08:59–09:04 UTC — Fresh password-account E2E
- Hosted email/password setting read: enabled; email auto-confirm remains false. Enable-email-auth reported it was already enabled; no global signup/approval/alert settings were changed and no password UI was added.
- Two isolated accounts created with confirmed email via privileged test access. Approval was simulated through developer database access (not the admin UI); first-entry markers were set to avoid test signup alerts. This does not verify the real confirmation-email or admin-TOTP approval flow.
- Password login in the browser against the hosted auth endpoint: wrong password rejected (400); correct password accepted (200). The resulting session opened the real signed-in app at setup.
- UI + database read-back PASS: create home, add Yoghurt quantity 2/minimum 1 with typed 14/10/2026 expiry; Inventory +1 leaves old dated stock intact and creates an undated unit; grouped consume and immediate Undo restore the total; tracked Shopping tick-off increases undated stock; untick reverses it. Correction dialog accepts and saves zero with expiry cleared. Saves required waiting for completion before changing pages; initial test-run failures were timing/selector errors, not rejected app writes.
- Access PASS: free home sees locked Insights; a paid non-owner does not unlock it; an owner trial unlocks PRO badges and real event-derived Insights for both owner and member. Membership used join-request RPC and owner-authorized approval RPC. Grants were applied through privileged test access, not admin buttons. Removing the owner grant locks member Insights again. Self-written subscription row rejected (403).
- Browser evidence at 1280×1800: owner/member More and Insights, consume/Undo, correction, downgrade screenshots inspected. No runtime page errors. Existing insights maths rerun: 6/6 PASS.
- Known limitation observed: consuming the final dated unit clears its expiry; Undo restores quantity as undated rather than restoring the prior date. Inventory Undo guarantees the total in this test, not the original expiry distribution. No fix attempted in this test-only request.
- Cleanup verified: both temporary auth accounts return 404; test home removed; dependent stock/events/shopping and test grants/approvals/directory/onboarding/join requests/rate-limit rows cleared. Temporary credential/session state file deleted. No snapshot scheduler run was triggered, avoiding writes to unrelated homes.
- Not freshly verified: real email delivery, Google sign-in, scanner camera/rotation, live Telegram delivery/buttons, admin TOTP and grant/promo UI, or daily snapshot scheduler. Payments remain unconnected. App remains unpublished.

## 2026-10-12 — Telegram add reply
- Removed inline "Add more" button; only Undo remains (use pinned Add item). Typecheck only.

## 2026-10-26 — Monthly custom Telegram reminders
- Unit: reminderDueOn (chosen day, 29–31 fall back to month end), ordinal labels — 3/3 PASS.
- Typecheck clean. Not yet tested: live Telegram delivery, the add/remove screen in the browser, 10-limit trigger via UI.

## 2026-10-27 16:56 UTC — Telegram prompt speed regression tests
- Vitest: 20/20 PASS (11 Telegram prompt tests, 3 custom-reminder tests, 6 insights tests). Checks exact private-chat Add recognition, admission before delivery, awaited audit after delivery, chat flood silence, paused/unlinked/throttled/no-home refusal, failed delivery state cleanup, and fail-closed database/audit errors.
- Settings remain fresh on every prompt; no 60-second cache and no background audit writes. Live Telegram latency is not measured by these mocked-send tests.

## 2026-10-27 22:56 UTC — Telegram speed build completion checks
- Standard Vitest run: 23/23 unit tests PASS; 11 account/database integration tests explicitly skipped. Includes direct and legacy inline Add routing through atomic admission, failure-state cleanup errors, delivery-before-awaited-audit ordering, and existing reminders/insights regressions.
- Read-only database inspection confirmed `telegram_prepare_add` and `telegram_take_limits` are installed with execution restricted to service role. No accounts, auth settings or Telegram deliveries were created/changed during this check.
- Finished exact selected-account membership rechecks on the subsequent typed-name path; daily add throttling now uses the atomic quota RPC. Added deterministic link ordering and fixed strict-type errors in the opt-in integration test.
- Actual phone delivery time, account-based prompt → Shopping → Undo, and concurrent database quota tests remain unverified; require a separate confirmed test run. No sub-second delivery guarantee is made. Publishing was not requested.

## 2026-11-22 04:48 UTC — Leave/remove safeguards
- Unit: src/lib/leave-plan.test.ts 5/5 (last member → delete, sole owner → oldest member succeeds, plain member, co-owner, 5s countdown). Full suite 28 pass / 11 opt-in skipped. Typecheck clean.
- Not tested: database succession/auto-delete trigger with real accounts, countdown UI in browser (account E2E awaits confirmation).

## 2026-11-22 05:10 UTC — Leave/remove safeguards, signed-in run
- Browser at 390px, one temporary signed-in owner plus two placeholder housemates (test home set up with developer database access). PASS:
  - Remove housemate: confirmation names the person and home; Remove takes members 3 → 2.
  - Sole owner leaving: warning names "Test Mate" as next oldest; "Yes, leave (5s)" disabled at start, unlocked after ~5s; leaving lands on setup.
  - Last member: step 1 "Yes, continue (5s)" and step 2 "not reversible" "Yes, delete & leave (5s)" both locked 5s; afterwards the home no longer exists.
  - Database: on a fresh 3-member home, removing the sole owner made the oldest member owner and left the newer one as member. No page errors.
- Not tested: two real accounts in separate browsers (the handed-over owner signing in). All test homes, placeholder members and the test account's setup rows removed.

## 2026-12-01 — Editable Shopping and unit price comparisons
- Typecheck clean; full standard Vitest suite 33/33 PASS, 11 opt-in database integration tests skipped. Preview build OK.
- New comparison maths tests 5/5: four-column maximum, multiplier defaults of 1, 200 × 4 × 5 = 4,000 pulls and $10 / 4,000 = $0.0025 per pull, cheapest-first percentage ranking, and rejection of zero/negative multipliers.
- Read-only database inspection confirmed one SELECT/INSERT/UPDATE/DELETE household-member policy per operation on both comparison tables. No test accounts, auth settings or household rows were created or changed.
- Not tested: signed-in browser flows for editing a Shopping entry or creating/saving/ranking comparisons. Account-based end-to-end testing remains a separate confirmed step.

## 2026-12-02 — Comparison navigation and Shopping shortcut
- Standard Vitest suite: 33/33 PASS; 11 opt-in database integration tests skipped. Latest preview build OK.
- Regenerated route tree confirms `/comparisons/$comparisonId` mounts directly beneath the authenticated layout, not the standalone comparisons list. Existing saved URLs are unchanged.
- Multiplier drafts now allow empty input while typing, convert to numbers only on save, and initialize on setup ID/count changes rather than background refetches.
- Shortcut moved from More to Shopping; product documentation and user guide updated. Comparisons remain available to free and Pro homes.
- Signed-in create → add brand → read saved ranking and phone interaction tests are deferred to a separately confirmed account-testing step. No auth settings, accounts or database records were changed.

## 2026-12-16 — Four selected security findings
- Standard Vitest suite: 37/37 PASS; 11 opt-in database/account tests skipped. Four new real-handler regression tests exercise hidden/missing catalogue equivalence, visible manual reporting, denied reads, and failed report saves using mocked clients.
- Preview build OK after application and migration changes. Read-only database inspection confirmed approval is required by membership/ownership helpers and eight restrictive household-data policies, covering inventory, Shopping, home details, membership, activity, snapshots and both comparison tables.
- Account rejection remains governed by the existing account-approval switch. When enabled, unapproved existing sessions cannot use household row permissions. Disabling that switch preserves the existing approval-off behavior. Household memberships and content are not deleted.
- The selected invitation and external barcode findings were classified as false positives: invitations require a second-factor-verified superadmin with existing send limits and audit; barcode lookup intentionally reads public records at a fixed Open Food Facts endpoint before inventory capture.
- No other findings were changed. No authentication settings, temporary accounts, household fixtures, real invitation emails or external catalogue requests were used. Signed-in rejection/approval and live invitation/scanning tests were not run.
