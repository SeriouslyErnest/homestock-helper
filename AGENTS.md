<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- Every scheduled job writes one row per run to public.scheduler_runs (queries_run, messages_sent, errors) — the admin dashboard's scheduler-load panel and cost warnings read only from it.
- Telegram: dedicated bot, direct Bot API from server only (no relay); token/webhook secret in protected secrets; cron caller token in locked public.cron_tokens read by pg_cron.
- Telegram links: one chat may serve many accounts (telegram_links keyed by user_id, no chat_id uniqueness); admin alert destinations live in telegram_admin_links — separate and authoritative, never touched by user-side disconnects or /stop.
- Admin console requires a second factor: every admin server fn demands aal2 (TOTP-verified session); one-time recovery codes in public.admin_recovery_codes are salted hashes and only let an operator re-enroll, never bypass the gate.
- Telegram companion: the webhook only orchestrates; stock/low/expiry rules live in src/lib/stock-rules.ts shared with the app, Telegram can never change stock, and every command re-checks membership via the chat's active telegram_links — why: Telegram and the app must never disagree or bypass home access.
- Telegram Add prompts use server-only telegram_prepare_add for fresh settings, atomic chat/account quotas, actual selected-user membership and awaiting state; other Telegram quota checks use telegram_take_limits, and audit writes are awaited after delivery — why: fewer round-trips without stale permissions, quota races or background logging.
- Expiry acknowledgements are keyed by (user, item row, expires_on) in expiry_acks and reminder stages in expiry_reminders — why: date changes reset naturally and split stock starts fresh.
- Test log: docs/TESTING.md records what was tested and when; update it after every test run.

- Abuse limits: per-user throttles use public.rate_limit_hits (join-code misses 10/h, promo misses 5/15min in SQL; recovery-code misses 5/15min and Open Food Facts lookups 30/min via admin.server underLimit). Text lengths and https-only image URLs are enforced by BEFORE triggers on items/shopping_items/households/profiles/household_members/limit_requests — why: every writer (browser or server) hits the same rule.
- Homes are created only via create_household (no direct INSERT policy); item/shopping updates carry WITH CHECK membership; telegram_admin_links is written only by the bot webhook — why: stops plan-limit bypass, moving rows into others' homes, and redirecting admin alerts.
- Pro is per home, derived: household_is_pro() = any owner whose effective_tier() is 'paid'; effective_tier also reads live billing_subscriptions, which only a verified payment webhook (service role) may write — why: one source of truth for trials, promos, admin plans and future payments.
- Pro-only extra data lives in public.stock_snapshots, written by the daily pg_cron job record_pro_snapshots() for Pro homes only; insights maths is pure in src/lib/insights.ts with vitest tests — why: free homes never accumulate extra data and the numbers stay deterministic.
- adjust_item_quantity/set_item_quantity clear expires_on when a row reaches 0 — why: empty stock must never show as expiring.
- Public Pro previews use isolated, fictional read-only screenshot subjects and CDN asset pointers; never fetch or seed household data for marketing — why: sample screenshots must not disclose real homes or trigger telemetry/billing writes.
- Homes: removing a member needs confirmation; leaving as sole owner passes ownership to the oldest member (DB trigger after_member_removed); a home with no members is deleted. Leave confirmations use 5s countdowns. — why: no orphaned, ownerless homes.
- Comparison detail lives in the un-nested comparisons_/$comparisonId route, preserving /comparisons/$comparisonId without mounting inside the standalone list page — why: the list has no Outlet.
- Keep comparison multiplier inputs as string drafts and initialize only on setup ID or multiplier-count changes — why: clearing a number or refreshing queries must not overwrite an unfinished brand entry.
- Product reports must resolve products through the caller's visible catalogue before privileged writes — why: hidden barcodes must not be enumerable through reports.
- Household membership and ownership authorization must require account approval when approval is enabled; household data has an additional restrictive approval policy — why: rejection must revoke access even for existing sessions and alternate policies.
