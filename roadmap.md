# HomeStock roadmap

## Done
- Backend: households, members, profiles, products cache, items, shopping_items (RLS + invite-code join)
- Auth: email link + Google sign-in (no passwords)
- Landing page, app shell with bottom nav (Inventory / Shopping / Scan / More)
- Inventory: search, category chips, low-stock summary, list/card toggle (remembered), quick +/-
- Item detail: big +/- counter, consume with 4s Undo, edit details, add to shopping, delete
- Add item: name-only minimum, pre-filled from barcode scan (Open Food Facts, cached)
- Scan page: camera barcode scan + manual entry fallback
- Shopping list: quick add, tick off (auto-restocks tracked items), running-low suggestions
- Stock-status rule fixed: running low = current strictly below "keep at least"
  (current = minimum is "in stock"); out of stock stays a separate state;
  applies to inventory, filters, attention counter, item detail and shopping
- More: rename household, invite code, members, join by code, sign out
- Verified on a phone-sized screen: sign-up → add item → consume → shopping list
- Auth switched to email link + Google (no passwords)
- UX review fixes: untick now reverses stock, dates shown in local time (stored UTC),
  avatar shows your own initials, undo on inventory quick -1, 44px tap targets,
  balanced nav with a new "Use up" page, clear-bought, save confirmation,
  leave household / owner removes member, view toggle read after mount
- Barcode add flow uses a quick minus / editable quantity / plus stepper; inventory rows and navigation stay aligned on narrow phones
- Product pictures open full-screen from item previews; long shopping/inventory names wrap, and the scanner adapts to short screens
- Activity events (consume / restock / correction) recorded for every stock change
- Correct the count: tap the quantity in inventory or the item page, enter the real number, optional note, Undo
- Scan to check: scanning something already at home answers "do we have this?" with totals per place, need, and next actions
- "Use up" ranks by how often and how recently the household uses each item (in-stock only)
- Shared product catalogue: a manually identified unknown barcode is remembered for everyone (first save wins, never overwritten)
- Shared catalogue safeguards: word filter on save + one-tap report (hides name, admin keep/remove/ban)
- Account approval switch in admin console (default off); newcomers wait on a pending screen
- Restock several: scan basket with non-blocking "needs a name" placeholders
- Shared vs personal labels on settings; Quick stock check; per-household expiry/location switches
- Password sign-in tried for testing (27 Sep 2026), then removed — link + Google only
- Admin dashboard: items tracked, stock changes and count fixes (7 days); sign-in methods per account
- User guide on About page with real screenshots of the 9 key flows (26 Sep 2026); responsive check 320–1280px, shopping add row wraps on very small phones

## Open
- [x] Selected security findings: hidden catalogue reporting and rejected-account household access fixed; protected invitations and public barcode lookup classified as false positives. 37 unit tests pass; account testing separate.
- [x] Fix comparison detail navigation and editable multiplier drafts; move the shortcut from More to Shopping and update guides (33 unit tests pass; account testing separate)
- [x] Editable shopping list: edit name, quantity, notes and hints in place without recreating the entry
- [x] Unit price comparisons under Shopping: category-first setup, 1–4 custom multiplier labels, saved brand rows and best-value ranking
- [x] Signed-in household safeguard test (all pass, no fixes needed); product notes, user guide and test log updated
- [x] Speed up Telegram Add item with atomic admission, fresh membership checks, awaited logging, and regression tests (23 unit tests pass; account/live delivery testing separate)
- Consider recording who last edited an item's details (name, place, expiry), not just stock changes

## Later (beyond MVP)
- Activity history screen (events already recorded)
- Admin account deletion
- Read-only offline snapshot
- Scan-to-consume (scan currently routes to restock/add; "Use up" page covers search/recent)

## Welcome flow & scan-to-add (2026-09-26)
- [x] 5-step welcome at /welcome, once per account (server-side), skip/finish, resume step; existing accounts marked completed
- [x] Restart welcome flow under More (also resets first-use tips)
- [x] First-use tips on Inventory, Scan, Shopping, Use up; empty-state copy per PRD
- [x] Scan a product already at home → "Add N to stock" with Undo

## Invite codes & Telegram (2026-09-26/27)
- [x] Owner can close join requests and regenerate the invite code
- [x] Telegram expiry reminders (daily digest, admin kill switch, scheduler load panel)
- [x] Docs + user guide updated; end-to-end test done; password sign-in reverted, test account removed
- [x] Telegram companion: /add /shopping /low /expiring /home /help, Got it acknowledgements, 2-stage reminders
- [x] Telegram admin alerts ("🔐 ADMIN") — waiting/first-entry toggles, dedicated admin destinations, multi-account chats
- [x] Admin console two-factor (TOTP, mandatory) with one-time recovery codes

- [x] Password sign-in re-enabled (with reset), DD/MM/YYYY date field, rotated-barcode scanning
- [x] Abuse hardening (rate limits, length caps, access rules)
- [x] Disable password login (UI), clean up test data, docs + user guide updated

- [x] Grouped inventory by product with expandable breakdown + optional expiry after +1 (Step 1)
- [x] Step 2: optional expiry in scanner basket and shopping check-off
- [x] User guide: Telegram section now has a command table (7 commands) and an example-chat illustration instead of an unrelated screenshot
- [x] Telegram: pinned button pad, Switch home, conversational Add item, /menu fallback, Main Menu inline buttons removed (2026-10-11)
- [x] Telegram Shopping: Running Low grouped per product as separate lines (2026-10-11)
- [x] New stock never inherits existing expiry (2026-10-11)

## Pro & Insights (2026-10-11)
- [x] Fresh password-account E2E: inventory, Shopping, consume/Undo, owner/member Pro access and downgrade; isolated test data removed and dated results/limitations logged
- [x] Public /pro teaser with sample-only screenshots, updated user guide and technical documentation, browser verification (1280/390/320px, dark, guide navigation, image delivery; six maths tests passed)
- [x] Pro homes (owner on paid tier unlocks for members), PRO badge on More
- [x] Household Insights page (audit, forecasting, dashboard); Pro-only daily snapshots
- [x] Admin: set account paid/free, 30/90-day trial presets, promo templates
- [x] Payments prep (subscription table + effective tier), not connected
- [x] Stock reaching zero clears its expiry date
- [x] End-to-end test
