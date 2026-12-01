import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Rejects oversized or malformed payloads before any admin handler runs. */
function cleanInput<T>(input: T): T {
  const walk = (v: unknown, depth: number): void => {
    if (depth > 4) throw new Error("Invalid input");
    if (typeof v === "string") {
      if (v.length > 2000) throw new Error("Input too long");
    } else if (typeof v === "number") {
      if (!Number.isFinite(v)) throw new Error("Invalid number");
    } else if (Array.isArray(v)) {
      if (v.length > 200) throw new Error("Too many values");
      v.forEach((x) => walk(x, depth + 1));
    } else if (v && typeof v === "object") {
      Object.values(v).forEach((x) => walk(x, depth + 1));
    } else if (v !== null && v !== undefined && typeof v !== "boolean") {
      throw new Error("Invalid input");
    }
  };
  if (!input || typeof input !== "object") throw new Error("Invalid input");
  walk(input, 0);
  const rid = (input as { routeId?: unknown }).routeId;
  if (typeof rid !== "string" || rid.length > 200) throw new Error("Not found");
  return input;
}

export type AdminRole = "SUPER_ADMIN" | "BILLING_ADMIN" | "SUPPORT_ADMIN" | "READ_ONLY_ADMIN";

export type AdminAccount = {
  userId: string;
  emailMasked: string;
  email: string | null;
  displayName: string | null;
  firstSeenAt: string;
  lastSeenAt: string;
  tier: string;
};

export type AdminGrant = {
  id: string;
  tier: string;
  source: string;
  promoCode: string | null;
  startsAt: string;
  endsAt: string | null;
  revokedAt: string | null;
  reason: string | null;
  createdAt: string;
};

export type AdminPromotion = {
  code: string;
  campaignName: string;
  tier: string;
  durationDays: number;
  startsAt: string;
  endsAt: string | null;
  maxRedemptions: number | null;
  perAccountLimit: number;
  status: string;
  redemptions: number;
};

export type AdminAuditEntry = {
  id: string;
  adminUserId: string;
  actionType: string;
  targetType: string | null;
  targetId: string | null;
  reason: string | null;
  createdAt: string;
};

/** Keeps the pseudonymous directory current. Called by the app after sign-in. */
export const syncAccountDirectory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { hashEmail, maskEmail } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: userData } = await supabaseAdmin.auth.admin.getUserById(context.userId);
    const email = userData?.user?.email;
    if (!email) return { ok: false };
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("display_name")
      .eq("id", context.userId)
      .maybeSingle();
    const emailHash = hashEmail(email);
    await supabaseAdmin.from("account_directory").upsert(
      {
        user_id: context.userId,
        email_hash: emailHash,
        email_masked: maskEmail(email),
        display_name: profile?.display_name ?? null,
        last_seen_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    // Closes the loop on an invitation once that person actually signs in.
    await supabaseAdmin
      .from("signup_invites")
      .update({ accepted_at: new Date().toISOString(), user_id: context.userId })
      .eq("email_hash", emailHash)
      .is("accepted_at", null);
    return { ok: true };
  });

/**
 * Validates the hidden path and the caller's admin allow-listing. This is the
 * only console call that works before the one-time code has been entered: it
 * reports whether the operator still needs to set up or pass their second
 * factor. Everything else refuses to answer until the session is verified.
 */
export const adminSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string }) => cleanInput(input))
  .handler(async ({ data, context }) => {
    const { matchesConsoleRoute, requireAdmin } = await import("./admin.server");
    if (!matchesConsoleRoute(data.routeId)) throw new Error("Not found");
    const role = await requireAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: userData } = await supabaseAdmin.auth.admin.getUserById(context.userId);
    const factors = (userData?.user?.factors ?? []) as Array<{
      factor_type?: string;
      status?: string;
    }>;
    const enrolled = factors.some((f) => f.factor_type === "totp" && f.status === "verified");
    const verified = (context.claims as { aal?: string } | undefined)?.aal === "aal2";
    const { count } = await supabaseAdmin
      .from("admin_recovery_codes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", context.userId)
      .is("used_at", null);
    return {
      role: role as AdminRole,
      mfa: { enrolled, verified, recoveryRemaining: count ?? 0 },
    };
  });

type AdminContext = { userId: string; claims?: unknown };

async function guard(routeId: string, context: AdminContext, allowed?: AdminRole[]) {
  const { matchesConsoleRoute, requireAdmin, requireSecondFactor } = await import("./admin.server");
  if (!matchesConsoleRoute(routeId)) throw new Error("Not found");
  const role = await requireAdmin(context.userId, allowed);
  requireSecondFactor(context.claims);
  return role;
}

export const adminOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string }) => cleanInput(input))
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const nowIso = new Date().toISOString();
    const soon = new Date(Date.now() + 7 * 86400000).toISOString();
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
    const [
      accounts,
      households,
      grants,
      expiring,
      promos,
      redemptions,
      items,
      stockChanges,
      corrections,
    ] = await Promise.all([
      supabaseAdmin.from("account_directory").select("user_id", { count: "exact", head: true }),
      supabaseAdmin.from("households").select("id", { count: "exact", head: true }),
      supabaseAdmin
        .from("entitlement_grants")
        .select("id", { count: "exact", head: true })
        .is("revoked_at", null)
        .or(`ends_at.is.null,ends_at.gt.${nowIso}`),
      supabaseAdmin
        .from("entitlement_grants")
        .select("id", { count: "exact", head: true })
        .is("revoked_at", null)
        .gt("ends_at", nowIso)
        .lt("ends_at", soon),
      supabaseAdmin
        .from("promotions")
        .select("code", { count: "exact", head: true })
        .eq("status", "active"),
      supabaseAdmin.from("promo_redemptions").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("items").select("id", { count: "exact", head: true }),
      supabaseAdmin
        .from("inventory_events")
        .select("id", { count: "exact", head: true })
        .gte("created_at", weekAgo),
      supabaseAdmin
        .from("inventory_events")
        .select("id", { count: "exact", head: true })
        .eq("kind", "correction")
        .gte("created_at", weekAgo),
    ]);
    return {
      accounts: accounts.count ?? 0,
      households: households.count ?? 0,
      activeGrants: grants.count ?? 0,
      expiringSoon: expiring.count ?? 0,
      activePromotions: promos.count ?? 0,
      redemptions: redemptions.count ?? 0,
      items: items.count ?? 0,
      stockChanges7d: stockChanges.count ?? 0,
      corrections7d: corrections.count ?? 0,
    };
  });

export const adminListAccounts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string; search?: string }) => cleanInput(input))
  .handler(async ({ data, context }): Promise<AdminAccount[]> => {
    await guard(data.routeId, context);
    const { hashEmail } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Real addresses are read live from sign-in records at view time, never stored.
    const emails = new Map<string, string>();
    for (let page = 1; page <= 20; page++) {
      const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
      const users = list?.users ?? [];
      for (const u of users) if (u.email) emails.set(u.id, u.email);
      if (users.length < 1000) break;
    }

    let query = supabaseAdmin
      .from("account_directory")
      .select("user_id, email_masked, display_name, first_seen_at, last_seen_at")
      .order("last_seen_at", { ascending: false })
      .limit(50);

    const search = data.search?.trim();
    if (search) {
      const needle = search.toLowerCase();
      const ids = [...emails].filter(([, e]) => e.toLowerCase().includes(needle)).map(([id]) => id);
      const safe = search.replace(/[,()%*\\]/g, "");
      const parts = [`display_name.ilike.%${safe}%`, `email_hash.eq.${hashEmail(search)}`];
      if (ids.length) parts.push(`user_id.in.(${ids.slice(0, 200).join(",")})`);
      query = query.or(parts.join(","));
    }

    const { data: rows, error } = await query;
    if (error) throw error;

    const results: AdminAccount[] = [];
    for (const row of rows ?? []) {
      const { data: tier } = await supabaseAdmin.rpc("effective_tier", { _user_id: row.user_id });
      results.push({
        userId: row.user_id,
        emailMasked: row.email_masked,
        email: emails.get(row.user_id) ?? null,
        displayName: row.display_name,
        firstSeenAt: row.first_seen_at,
        lastSeenAt: row.last_seen_at,
        tier: (tier as string | null) ?? "free",
      });
    }
    return results;
  });

export const adminAccountDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string; userId: string }) => cleanInput(input))
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [account, tier, grants, memberships, authUser] = await Promise.all([
      supabaseAdmin
        .from("account_directory")
        .select("user_id, email_masked, display_name, first_seen_at, last_seen_at")
        .eq("user_id", data.userId)
        .maybeSingle(),
      supabaseAdmin
        .rpc("effective_tier", { _user_id: data.userId })
        .then(async (r) => {
          const { data: base } = await supabaseAdmin
            .from("user_plans")
            .select("tier")
            .eq("user_id", data.userId)
            .maybeSingle();
          return { ...r, base: base?.tier ?? "free" };
        }),
      supabaseAdmin
        .from("entitlement_grants")
        .select("*")
        .eq("user_id", data.userId)
        .order("created_at", { ascending: false }),
      supabaseAdmin
        .from("household_members")
        .select("household_id, role, households(name)")
        .eq("user_id", data.userId),
      supabaseAdmin.auth.admin.getUserById(data.userId),
    ]);
    // Which ways this person can sign in — read live, never stored.
    const providers =
      (authUser.data.user?.app_metadata?.["providers"] as string[] | undefined) ?? [];
    const signInMethods = providers.map((p) =>
      p === "email" ? "Email link" : p === "google" ? "Google" : p,
    );

    return {
      account: account.data
        ? {
            userId: account.data.user_id,
            emailMasked: account.data.email_masked,
            email: authUser.data.user?.email ?? null,
            displayName: account.data.display_name,
            firstSeenAt: account.data.first_seen_at,
            lastSeenAt: account.data.last_seen_at,
            tier: (tier.data as string | null) ?? "free",
            basePlan: tier.base,
            signInMethods,
          }
        : null,
      grants: (grants.data ?? []).map((g): AdminGrant => ({
        id: g.id,
        tier: g.tier,
        source: g.source,
        promoCode: g.promo_code,
        startsAt: g.starts_at,
        endsAt: g.ends_at,
        revokedAt: g.revoked_at,
        reason: g.reason,
        createdAt: g.created_at,
      })),
      households: (memberships.data ?? []).map((m) => ({
        id: m.household_id,
        role: m.role,
        name: (m.households as { name: string } | null)?.name ?? "—",
      })),
    };
  });

export const adminGrantAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      routeId: string;
      userId: string;
      tier: string;
      source: "complimentary" | "trial";
      days: number | null;
      reason: string;
    }) => cleanInput(input),
  )
  .handler(async ({ data, context }) => {
    const role = await guard(data.routeId, context, [
      "SUPER_ADMIN",
      "BILLING_ADMIN",
      "SUPPORT_ADMIN",
    ]);
    const targetUserId = String(data.userId ?? "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetUserId)) {
      throw new Error("Invalid account ID");
    }
    if (targetUserId === context.userId) {
      throw new Error("Admins cannot grant access to their own account");
    }
    if (data.tier !== "paid" && data.tier !== "free") {
      throw new Error("Unknown plan");
    }
    if (data.source !== "complimentary" && data.source !== "trial") {
      throw new Error("Invalid grant source");
    }
    if (!data.reason.trim()) throw new Error("A reason is required");
    if (data.days === null && role !== "SUPER_ADMIN") {
      throw new Error("Only a super admin can grant access with no end date");
    }
    if (data.days !== null && (!Number.isInteger(data.days) || data.days < 1 || data.days > 3650)) {
      throw new Error("Length must be a whole number of days between 1 and 3650");
    }
    const { writeAudit } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const endsAt =
      data.days === null ? null : new Date(Date.now() + data.days * 86400000).toISOString();
    const { data: grant, error } = await supabaseAdmin
      .from("entitlement_grants")
      .insert({
        user_id: targetUserId,
        tier: data.tier,
        source: data.source,
        ends_at: endsAt,
        reason: data.reason.trim(),
        created_by: context.userId,
      })
      .select()
      .single();
    if (error) throw error;
    await writeAudit({
      adminUserId: context.userId,
      actionType: "grant.created",
      targetType: "account",
      targetId: targetUserId,
      afterJson: grant,
      reason: data.reason.trim(),
    });
    return { ok: true };
  });

/** Mark an account as paid (or back to free) with no end date — its base plan. */
export const adminSetBasePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { routeId: string; userId: string; tier: "paid" | "free"; reason: string }) =>
      cleanInput(input),
  )
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context, ["SUPER_ADMIN", "BILLING_ADMIN"]);
    if (data.tier !== "paid" && data.tier !== "free") throw new Error("Unknown plan");
    if (!data.reason.trim()) throw new Error("A reason is required");
    const { writeAudit } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: before } = await supabaseAdmin
      .from("user_plans")
      .select("*")
      .eq("user_id", data.userId)
      .maybeSingle();
    const { error } = await supabaseAdmin
      .from("user_plans")
      .upsert({ user_id: data.userId, tier: data.tier }, { onConflict: "user_id" });
    if (error) throw error;
    await writeAudit({
      adminUserId: context.userId,
      actionType: "plan.base_set",
      targetType: "account",
      targetId: data.userId,
      beforeJson: before,
      afterJson: { tier: data.tier },
      reason: data.reason.trim(),
    });
    return { ok: true };
  });

export const adminRevokeGrant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string; grantId: string; reason: string }) =>
    cleanInput(input),
  )
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context, ["SUPER_ADMIN", "BILLING_ADMIN"]);
    if (!data.reason.trim()) throw new Error("A reason is required");
    const { writeAudit } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: before } = await supabaseAdmin
      .from("entitlement_grants")
      .select("*")
      .eq("id", data.grantId)
      .maybeSingle();
    const { error } = await supabaseAdmin
      .from("entitlement_grants")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", data.grantId);
    if (error) throw error;
    await writeAudit({
      adminUserId: context.userId,
      actionType: "grant.revoked",
      targetType: "grant",
      targetId: data.grantId,
      beforeJson: before,
      reason: data.reason.trim(),
    });
    return { ok: true };
  });

export const adminListPromotions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string }) => cleanInput(input))
  .handler(async ({ data, context }): Promise<AdminPromotion[]> => {
    await guard(data.routeId, context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("promotions")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    const out: AdminPromotion[] = [];
    for (const p of rows ?? []) {
      const { count } = await supabaseAdmin
        .from("promo_redemptions")
        .select("id", { count: "exact", head: true })
        .eq("code", p.code);
      out.push({
        code: p.code,
        campaignName: p.campaign_name,
        tier: p.tier,
        durationDays: p.duration_days,
        startsAt: p.starts_at,
        endsAt: p.ends_at,
        maxRedemptions: p.max_redemptions,
        perAccountLimit: p.per_account_limit,
        status: p.status,
        redemptions: count ?? 0,
      });
    }
    return out;
  });

export const adminCreatePromotion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      routeId: string;
      code: string;
      campaignName: string;
      tier: string;
      durationDays: number;
      endsAt: string | null;
      maxRedemptions: number | null;
    }) => cleanInput(input),
  )
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context, ["SUPER_ADMIN", "BILLING_ADMIN"]);
    const code = data.code.trim().toUpperCase();
    if (code.length < 3) throw new Error("Code must be at least 3 characters");
    if (!data.campaignName.trim()) throw new Error("A campaign name is required");
    if (!Number.isInteger(data.durationDays) || data.durationDays < 1 || data.durationDays > 3650) {
      throw new Error("Length must be a whole number of days between 1 and 3650");
    }
    if (
      data.maxRedemptions !== null &&
      (!Number.isInteger(data.maxRedemptions) || data.maxRedemptions < 1)
    ) {
      throw new Error("Maximum redemptions must be a whole number of 1 or more");
    }
    const { writeAudit } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("promotions").insert({
      code,
      campaign_name: data.campaignName.trim(),
      tier: data.tier,
      duration_days: data.durationDays,
      ends_at: data.endsAt,
      max_redemptions: data.maxRedemptions,
      created_by: context.userId,
    });
    if (error) throw error;
    await writeAudit({
      adminUserId: context.userId,
      actionType: "promotion.created",
      targetType: "promotion",
      targetId: code,
      afterJson: { ...data, routeId: undefined },
    });
    return { ok: true };
  });

export const adminSetPromotionStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { routeId: string; code: string; status: "active" | "paused" | "expired" }) =>
      cleanInput(input),
  )
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context, ["SUPER_ADMIN", "BILLING_ADMIN"]);
    const { writeAudit } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("promotions")
      .update({ status: data.status })
      .eq("code", data.code);
    if (error) throw error;
    await writeAudit({
      adminUserId: context.userId,
      actionType: "promotion.status",
      targetType: "promotion",
      targetId: data.code,
      afterJson: { status: data.status },
    });
    return { ok: true };
  });

export const adminAuditLog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string }) => cleanInput(input))
  .handler(async ({ data, context }): Promise<AdminAuditEntry[]> => {
    await guard(data.routeId, context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("admin_audit_log")
      .select("id, admin_user_id, action_type, target_type, target_id, reason, created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return (rows ?? []).map((r) => ({
      id: r.id,
      adminUserId: r.admin_user_id,
      actionType: r.action_type,
      targetType: r.target_type,
      targetId: r.target_id,
      reason: r.reason,
      createdAt: r.created_at,
    }));
  });

export const adminPlans = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string }) => cleanInput(input))
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin.from("app_plans").select("*").order("tier");
    return rows ?? [];
  });

export const adminSetPlanEnforcement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string; tier: string; enforced: boolean }) =>
    cleanInput(input),
  )
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context, ["SUPER_ADMIN"]);
    const { writeAudit } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("app_plans")
      .update({ enforced: data.enforced })
      .eq("tier", data.tier);
    if (error) throw error;
    await writeAudit({
      adminUserId: context.userId,
      actionType: "plan.enforcement",
      targetType: "plan",
      targetId: data.tier,
      afterJson: { enforced: data.enforced },
    });
    return { ok: true };
  });

/** Change what a plan allows: homes owned, people per home, and line items. */
export const adminSetPlanLimits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      routeId: string;
      tier: string;
      maxOwnedHouseholds: number;
      maxMembers: number;
      maxItems: number;
    }) => cleanInput(input),
  )
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context, ["SUPER_ADMIN"]);
    const whole = (n: number, label: string) => {
      if (!Number.isInteger(n) || n < 1 || n > 1_000_000)
        throw new Error(`${label} must be a whole number between 1 and 1,000,000.`);
      return n;
    };
    const after = {
      max_owned_households: whole(data.maxOwnedHouseholds, "Homes owned"),
      max_members: whole(data.maxMembers, "People per home"),
      max_items: whole(data.maxItems, "Line items"),
      updated_at: new Date().toISOString(),
    };
    const { writeAudit } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("app_plans").update(after).eq("tier", data.tier);
    if (error) throw error;
    await writeAudit({
      adminUserId: context.userId,
      actionType: "plan.limits",
      targetType: "plan",
      targetId: data.tier,
      afterJson: after,
    });
    return { ok: true };
  });

/**
 * Break-glass bootstrap: the very first operator claims the console by signing
 * in, visiting the secret address, and entering the one-time bootstrap code
 * (ADMIN_BOOTSTRAP_CODE secret) while no operators exist yet.
 */
export const adminClaimConsole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string; code: string }) => cleanInput(input))
  .handler(async ({ data, context }) => {
    const { matchesConsoleRoute, writeAudit } = await import("./admin.server");
    if (!matchesConsoleRoute(data.routeId)) throw new Error("Not found");
    const expected = process.env["ADMIN_BOOTSTRAP_CODE"];
    if (!expected || typeof data.code !== "string" || data.code.trim() !== expected) {
      throw new Error("Wrong bootstrap code.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin
      .from("admin_users")
      .select("user_id", { count: "exact", head: true });
    if ((count ?? 0) > 0) throw new Error("This console already has an operator.");
    // bootstrap=true is guarded by a unique index, so only one claim can ever win,
    // even if two people hit this at the same moment.
    const { error } = await supabaseAdmin.from("admin_users").insert({
      user_id: context.userId,
      role: "SUPER_ADMIN",
      note: "First operator",
      bootstrap: true,
    });
    if (error) throw new Error("This console already has an operator.");
    await writeAudit({
      adminUserId: context.userId,
      actionType: "admin.claimed",
      targetType: "admin",
      targetId: context.userId,
      reason: "First operator claimed the console",
    });
    return { ok: true };
  });

/** True when no operator exists yet, so the claim button can be offered. */
export const adminConsoleUnclaimed = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string }) => cleanInput(input))
  .handler(async ({ data }) => {
    const { matchesConsoleRoute } = await import("./admin.server");
    if (!matchesConsoleRoute(data.routeId)) return { unclaimed: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin
      .from("admin_users")
      .select("user_id", { count: "exact", head: true });
    return { unclaimed: (count ?? 0) === 0 };
  });

export type AdminInvite = {
  id: string;
  emailMasked: string;
  createdAt: string;
  lastSentAt: string;
  acceptedAt: string | null;
};

/** Current state of the "anyone can sign up" switch, for the console. */
export const adminSignupSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string }) => cleanInput(input))
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("app_settings")
      .select("value")
      .eq("key", "signups_enabled")
      .maybeSingle();
    return { signupsEnabled: row?.value === false ? false : true };
  });

export const adminSetSignupsEnabled = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string; enabled: boolean }) => cleanInput(input))
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context, ["SUPER_ADMIN"]);
    const { writeAudit } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("app_settings").upsert(
      {
        key: "signups_enabled",
        value: data.enabled as never,
        updated_at: new Date().toISOString(),
        updated_by: context.userId,
      },
      { onConflict: "key" },
    );
    if (error) throw error;
    await writeAudit({
      adminUserId: context.userId,
      actionType: "signups.toggled",
      targetType: "setting",
      targetId: "signups_enabled",
      afterJson: { enabled: data.enabled },
    });
    return { ok: true };
  });

export const adminListInvites = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string }) => cleanInput(input))
  .handler(async ({ data, context }): Promise<AdminInvite[]> => {
    await guard(data.routeId, context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("signup_invites")
      .select("id, email_masked, created_at, last_sent_at, accepted_at")
      .order("last_sent_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return (rows ?? []).map((r) => ({
      id: r.id,
      emailMasked: r.email_masked,
      createdAt: r.created_at,
      lastSentAt: r.last_sent_at,
      acceptedAt: r.accepted_at,
    }));
  });

/**
 * Emails a one-time sign-up link. The address itself is never stored in the
 * app's tables — only a salted fingerprint and a masked form for display.
 * Restricted to SUPER_ADMIN with an hourly send cap, a 24-hour per-recipient
 * cooldown, and a fixed server-side redirect URL.
 */
export const adminInviteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string; email: string }) => cleanInput(input))
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context, ["SUPER_ADMIN"]);
    const email = data.email.trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Enter a valid email address");
    }

    const { hashEmail, maskEmail, underLimit, writeAudit } = await import("./admin.server");
    const { APP_URL } = await import("./telegram.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const hash = hashEmail(email);
    const { data: existing } = await supabaseAdmin
      .from("signup_invites")
      .select("last_sent_at, accepted_at")
      .eq("email_hash", hash)
      .maybeSingle();
    if (existing?.accepted_at) {
      throw new Error("That address already accepted an invitation.");
    }
    if (existing?.last_sent_at && Date.now() - Date.parse(existing.last_sent_at) < 24 * 3600 * 1000) {
      throw new Error("An invitation was already sent to that address in the last 24 hours.");
    }

    if (!(await underLimit(context.userId, "admin_invite_hour", 10, 3600))) {
      throw new Error("Invite limit reached (10 per hour). Try again later.");
    }

    const { error } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${APP_URL}/inventory`,
    });
    if (error) {
      throw new Error(
        error.message.toLowerCase().includes("already")
          ? "That address already has an account."
          : error.message,
      );
    }

    const nowIso = new Date().toISOString();
    await supabaseAdmin.from("signup_invites").upsert(
      {
        email_hash: hash,
        email_masked: maskEmail(email),
        invited_by: context.userId,
        last_sent_at: nowIso,
      },
      { onConflict: "email_hash" },
    );
    await writeAudit({
      adminUserId: context.userId,
      actionType: "invite.sent",
      targetType: "invite",
      targetId: hash.slice(0, 12),
    });
    return { ok: true, emailMasked: maskEmail(email) };
  });

export type AdminCategory = { id: string; emoji: string };

/** The saved place list, or null when the app is still using its built-in one. */
export const adminGetCategories = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string }) => cleanInput(input))
  .handler(async ({ data, context }): Promise<{ categories: AdminCategory[] | null }> => {
    await guard(data.routeId, context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("app_settings")
      .select("value")
      .eq("key", "categories")
      .maybeSingle();
    const list = row?.value as AdminCategory[] | undefined;
    return { categories: Array.isArray(list) && list.length > 0 ? list : null };
  });

/**
 * Save the place list. Renames move existing items onto the new label; a
 * removed place leaves its items on the old label (they still show under
 * "All items" in the app).
 */
export const adminSetCategories = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      routeId: string;
      categories: AdminCategory[];
      renames: { from: string; to: string }[];
    }) => cleanInput(input),
  )
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context, ["SUPER_ADMIN"]);
    const { writeAudit } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    if (data.categories.length < 1 || data.categories.length > 16)
      throw new Error("Keep between 1 and 16 places.");
    const seen = new Set<string>();
    const clean = data.categories.map((c) => {
      const id = c.id.trim();
      const emoji = c.emoji.trim();
      if (id.length < 1 || id.length > 20) throw new Error("Place names must be 1–20 characters.");
      if (emoji.length < 1 || emoji.length > 8) throw new Error("Pick an emoji for every place.");
      const key = id.toLowerCase();
      if (seen.has(key)) throw new Error(`"${id}" appears twice.`);
      seen.add(key);
      return { id, emoji };
    });

    // A rename must move items from a place that actually existed before.
    const { data: row } = await supabaseAdmin
      .from("app_settings")
      .select("value")
      .eq("key", "categories")
      .maybeSingle();
    const before = (row?.value as AdminCategory[] | undefined) ?? [];
    const beforeIds = new Set(before.map((c) => c.id));
    const afterIds = new Set(clean.map((c) => c.id));
    const renames = data.renames.filter(
      (r) => beforeIds.has(r.from) && afterIds.has(r.to) && r.from !== r.to,
    );

    for (const r of renames) {
      const { error } = await supabaseAdmin
        .from("items")
        .update({ category: r.to })
        .eq("category", r.from);
      if (error) throw error;
    }

    const { error } = await supabaseAdmin.from("app_settings").upsert(
      {
        key: "categories",
        value: clean as never,
        updated_at: new Date().toISOString(),
        updated_by: context.userId,
      },
      { onConflict: "key" },
    );
    if (error) throw error;

    await writeAudit({
      adminUserId: context.userId,
      actionType: "categories.updated",
      targetType: "setting",
      targetId: "categories",
      afterJson: { categories: clean, renamed: renames },
    });
    return { ok: true };
  });

export type AdminLimitRequest = {
  id: string;
  userId: string;
  kind: string;
  email: string | null;
  displayName: string | null;
  createdAt: string;
};

/**
 * People asking for a higher limit. Kept out of the app's own tables in plain
 * form: the contact address is read from the auth system at view time, so
 * nothing readable is ever stored alongside the request.
 */
export const adminLimitRequests = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string }) => cleanInput(input))
  .handler(async ({ data, context }): Promise<AdminLimitRequest[]> => {
    await guard(data.routeId, context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin
      .from("limit_requests")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(200);
    const list = rows ?? [];
    return Promise.all(
      list.map(async (r) => {
        const { data: u } = await supabaseAdmin.auth.admin.getUserById(r.user_id);
        const { data: p } = await supabaseAdmin
          .from("profiles")
          .select("display_name")
          .eq("id", r.user_id)
          .maybeSingle();
        return {
          id: r.id,
          userId: r.user_id,
          kind: r.kind,
          email: u?.user?.email ?? null,
          displayName: p?.display_name ?? null,
          createdAt: r.created_at,
        };
      }),
    );
  });

/** Clears a handled request so the inbox stays empty when there's nothing to do. */
export const adminDismissLimitRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string; id: string }) => cleanInput(input))
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context, ["SUPER_ADMIN", "BILLING_ADMIN", "SUPPORT_ADMIN"]);
    const { writeAudit } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("limit_requests").delete().eq("id", data.id);
    if (error) throw error;
    await writeAudit({
      adminUserId: context.userId,
      actionType: "limit_request.dismissed",
      targetType: "limit_request",
      targetId: data.id,
    });
    return { ok: true };
  });

// ---------------------------------------------------------------------------
// Shared catalogue reports
// ---------------------------------------------------------------------------

export type AdminProductReport = {
  barcode: string;
  name: string | null;
  reports: number;
  contributorId: string | null;
  contributorEmail: string | null;
  firstReportedAt: string;
};

export const adminProductReports = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string }) => cleanInput(input))
  .handler(async ({ data, context }): Promise<AdminProductReport[]> => {
    await guard(data.routeId, context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin
      .from("product_reports")
      .select("barcode, created_at")
      .order("created_at", { ascending: true })
      .limit(500);
    const grouped = new Map<string, { count: number; first: string }>();
    for (const r of rows ?? []) {
      const g = grouped.get(r.barcode);
      if (g) g.count += 1;
      else grouped.set(r.barcode, { count: 1, first: r.created_at });
    }
    return Promise.all(
      [...grouped.entries()].map(async ([barcode, g]) => {
        const { data: p } = await supabaseAdmin
          .from("products")
          .select("name, created_by")
          .eq("barcode", barcode)
          .maybeSingle();
        let email: string | null = null;
        if (p?.created_by) {
          const { data: u } = await supabaseAdmin.auth.admin.getUserById(p.created_by);
          email = u?.user?.email ?? null;
        }
        return {
          barcode,
          name: p?.name ?? null,
          reports: g.count,
          contributorId: p?.created_by ?? null,
          contributorEmail: email,
          firstReportedAt: g.first,
        };
      }),
    );
  });

/** keep = name was fine, show it again; remove = forget it; ban = remove and ban whoever typed it. */
export const adminResolveProductReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { routeId: string; barcode: string; action: "keep" | "remove" | "ban" }) =>
      cleanInput(input),
  )
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context, ["SUPER_ADMIN", "SUPPORT_ADMIN"]);
    const { writeAudit } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: p } = await supabaseAdmin
      .from("products")
      .select("name, created_by")
      .eq("barcode", data.barcode)
      .maybeSingle();
    if (data.action === "keep") {
      await supabaseAdmin.from("products").update({ hidden_at: null }).eq("barcode", data.barcode);
      await supabaseAdmin.from("product_reports").delete().eq("barcode", data.barcode);
    } else {
      // Deleting the product also clears its reports; the barcode can be named afresh.
      await supabaseAdmin.from("products").delete().eq("barcode", data.barcode);
      if (data.action === "ban" && p?.created_by) {
        const { error } = await supabaseAdmin.auth.admin.updateUserById(p.created_by, {
          ban_duration: "876000h",
        });
        if (error) throw error;
      }
    }
    await writeAudit({
      adminUserId: context.userId,
      actionType: `product_report.${data.action}`,
      targetType: "product",
      targetId: data.barcode,
      beforeJson: { name: p?.name ?? null, contributor: p?.created_by ?? null },
    });
    return { ok: true };
  });

// ---------------------------------------------------------------------------
// Account approval
// ---------------------------------------------------------------------------

async function approvalEnabled(): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("app_settings")
    .select("value")
    .eq("key", "account_approval")
    .maybeSingle();
  const v = data?.value as { enabled?: boolean } | null;
  return v?.enabled === true;
}

type SignupAlerts = { waiting: boolean; entered: boolean };

async function signupAlerts(): Promise<SignupAlerts> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("app_settings")
    .select("value")
    .eq("key", "signup_alerts")
    .maybeSingle();
  const v = data?.value as Partial<SignupAlerts> | null;
  return { waiting: v?.waiting === true, entered: v?.entered === true };
}

/** Best-effort Telegram note to every operator with an admin alert destination. Never throws. */
async function alertAdmins(kind: "waiting" | "entered", email: string | undefined) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sendTelegramMessage, escapeHtml } = await import("./telegram.server");
    const { maskEmail } = await import("./admin.server");
    // Admin alert destinations are authoritative and separate from user reminder
    // links: disconnecting a user mapping never removes an admin mapping.
    const { data: links } = await supabaseAdmin.from("telegram_admin_links").select("chat_id");
    if (!links?.length) return;
    const masked = escapeHtml(email ? maskEmail(email) : "hidden");
    const when = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";
    const text =
      kind === "waiting"
        ? `🔐 <b>ADMIN — HomeStock</b>\n🟡 New account waiting for approval\n\nEmail: ${masked}\nSigned up: ${when}`
        : `🔐 <b>ADMIN — HomeStock</b>\n🟢 ${masked} has signed up\n\nEntered: ${when}\nStatus: Approved &amp; active`;
    await Promise.all(links.map((l) => sendTelegramMessage(Number(l.chat_id), text)));
  } catch {
    // Alerts must never affect the person signing in.
  }
}

/** Called by the app after sign-in. Registers a pending application when needed. */
export const myApprovalStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ status: "approved" | "pending" | "rejected" }> => {
    if (!(await approvalEnabled())) return { status: "approved" };
    const email = (context.claims as { email?: string } | undefined)?.email;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("account_approvals")
      .select("status, first_entered_at")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!row) {
      const { data: inserted } = await supabaseAdmin
        .from("account_approvals")
        .upsert(
          { user_id: context.userId, status: "pending" },
          { onConflict: "user_id", ignoreDuplicates: true },
        )
        .select("user_id");
      if (inserted?.length && (await signupAlerts()).waiting) await alertAdmins("waiting", email);
      return { status: "pending" };
    }
    if (row.status === "approved" && !row.first_entered_at) {
      // Claim the first entry atomically so the alert goes out once.
      const { data: claimed } = await supabaseAdmin
        .from("account_approvals")
        .update({ first_entered_at: new Date().toISOString() })
        .eq("user_id", context.userId)
        .is("first_entered_at", null)
        .select("user_id");
      if (claimed?.length && (await signupAlerts()).entered) await alertAdmins("entered", email);
    }
    return { status: row.status as "approved" | "pending" | "rejected" };
  });

export const adminApprovalSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string }) => cleanInput(input))
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context);
    return { enabled: await approvalEnabled(), alerts: await signupAlerts() };
  });

export const adminSetSignupAlerts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string; waiting: boolean; entered: boolean }) =>
    cleanInput(input),
  )
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context, ["SUPER_ADMIN"]);
    const { writeAudit } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const value = { waiting: data.waiting, entered: data.entered };
    const { error } = await supabaseAdmin.from("app_settings").upsert(
      {
        key: "signup_alerts",
        value: value as never,
        updated_at: new Date().toISOString(),
        updated_by: context.userId,
      },
      { onConflict: "key" },
    );
    if (error) throw error;
    await writeAudit({
      adminUserId: context.userId,
      actionType: "signup_alerts.changed",
      targetType: "setting",
      targetId: "signup_alerts",
      afterJson: value,
    });
    return { ok: true };
  });

export const adminSetApprovalEnabled = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string; enabled: boolean }) => cleanInput(input))
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context, ["SUPER_ADMIN"]);
    const { writeAudit } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Everyone already signed up stays in — approval only applies to newcomers.
    if (data.enabled) {
      const { error } = await supabaseAdmin.rpc("approve_existing_accounts" as never);
      if (error) throw error;
    }
    const { error } = await supabaseAdmin.from("app_settings").upsert(
      {
        key: "account_approval",
        value: { enabled: data.enabled } as never,
        updated_at: new Date().toISOString(),
        updated_by: context.userId,
      },
      { onConflict: "key" },
    );
    if (error) throw error;
    await writeAudit({
      adminUserId: context.userId,
      actionType: "account_approval.toggled",
      targetType: "setting",
      targetId: "account_approval",
      afterJson: { enabled: data.enabled },
    });
    return { ok: true };
  });

export type AdminApplication = {
  userId: string;
  email: string | null;
  displayName: string | null;
  status: string;
  createdAt: string;
};

export const adminListApplications = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string }) => cleanInput(input))
  .handler(async ({ data, context }): Promise<AdminApplication[]> => {
    await guard(data.routeId, context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin
      .from("account_approvals")
      .select("*")
      .in("status", ["pending", "rejected"])
      .order("created_at", { ascending: true })
      .limit(200);
    return Promise.all(
      (rows ?? []).map(async (r) => {
        const { data: u } = await supabaseAdmin.auth.admin.getUserById(r.user_id);
        const meta = u?.user?.user_metadata as { display_name?: string } | undefined;
        return {
          userId: r.user_id,
          email: u?.user?.email ?? null,
          displayName: meta?.display_name ?? null,
          status: r.status,
          createdAt: r.created_at,
        };
      }),
    );
  });

export const adminDecideApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string; userId: string; decision: "approved" | "rejected" }) =>
    cleanInput(input),
  )
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context, ["SUPER_ADMIN", "SUPPORT_ADMIN"]);
    const { writeAudit } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("account_approvals")
      .update({
        status: data.decision,
        decided_by: context.userId,
        decided_at: new Date().toISOString(),
      })
      .eq("user_id", data.userId);
    if (error) throw error;
    await writeAudit({
      adminUserId: context.userId,
      actionType: `account.${data.decision}`,
      targetType: "user",
      targetId: data.userId,
    });
    return { ok: true };
  });

// ---------- Scheduler load ----------

export type SchedulerBudget = { dailyQueries: number; warnPct: number };
const DEFAULT_BUDGET: SchedulerBudget = { dailyQueries: 1000, warnPct: 20 };

export const adminSchedulerLoad = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string }) => cleanInput(input))
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - 30 * 86400000).toISOString();
    const [setting, runs, members] = await Promise.all([
      supabaseAdmin
        .from("app_settings")
        .select("value")
        .eq("key", "scheduler_budget")
        .maybeSingle(),
      supabaseAdmin
        .from("scheduler_runs")
        .select(
          "job_name, started_at, finished_at, status, pairs_processed, queries_run, messages_sent, errors",
        )
        .gte("started_at", since)
        .order("started_at", { ascending: false })
        .limit(500),
      supabaseAdmin.from("household_members").select("user_id", { count: "exact", head: true }),
    ]);
    const raw = (setting.data?.value ?? {}) as Partial<SchedulerBudget>;
    const budget: SchedulerBudget = {
      dailyQueries:
        Number(raw.dailyQueries) > 0 ? Number(raw.dailyQueries) : DEFAULT_BUDGET.dailyQueries,
      warnPct: Number(raw.warnPct) > 0 ? Number(raw.warnPct) : DEFAULT_BUDGET.warnPct,
    };
    const list = runs.data ?? [];
    const byDay = new Map<
      string,
      { queries: number; messages: number; runs: number; errors: number }
    >();
    for (const r of list) {
      const day = r.started_at.slice(0, 10);
      const d = byDay.get(day) ?? { queries: 0, messages: 0, runs: 0, errors: 0 };
      d.queries += r.queries_run;
      d.messages += r.messages_sent;
      d.runs += 1;
      d.errors += r.errors;
      byDay.set(day, d);
    }
    const days = [...byDay.entries()]
      .map(([day, v]) => ({ day, ...v }))
      .sort((a, b) => b.day.localeCompare(a.day));
    const today = new Date().toISOString().slice(0, 10);
    const todayQueries = byDay.get(today)?.queries ?? 0;
    const peakQueries = days.reduce((m, d) => Math.max(m, d.queries), 0);
    const avgQueries = days.length
      ? Math.round(days.reduce((s, d) => s + d.queries, 0) / days.length)
      : 0;
    // Worst case if every membership opted in: one query per user-household pair per day.
    const projectedQueries = members.count ?? 0;
    return {
      budget,
      warnAt: Math.round((budget.dailyQueries * budget.warnPct) / 100),
      todayQueries,
      peakQueries,
      avgQueries,
      projectedQueries,
      days: days.slice(0, 14),
      recentRuns: list.slice(0, 10).map((r) => ({
        jobName: r.job_name,
        startedAt: r.started_at,
        finishedAt: r.finished_at,
        status: r.status,
        queries: r.queries_run,
        messages: r.messages_sent,
        errors: r.errors,
      })),
    };
  });

export const adminSetSchedulerBudget = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string; dailyQueries: number; warnPct: number }) => {
    const dq = Math.floor(Number(input.dailyQueries));
    const wp = Math.floor(Number(input.warnPct));
    if (!(dq >= 1 && dq <= 10_000_000)) throw new Error("Daily budget must be a positive number");
    if (!(wp >= 1 && wp <= 100)) throw new Error("Warning level must be 1–100%");
    return { routeId: input.routeId, dailyQueries: dq, warnPct: wp };
  })
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context, ["SUPER_ADMIN"]);
    const { writeAudit } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const value = { dailyQueries: data.dailyQueries, warnPct: data.warnPct };
    const { error } = await supabaseAdmin.from("app_settings").upsert(
      {
        key: "scheduler_budget",
        value: value as never,
        updated_at: new Date().toISOString(),
        updated_by: context.userId,
      },
      { onConflict: "key" },
    );
    if (error) throw error;
    await writeAudit({
      adminUserId: context.userId,
      actionType: "scheduler_budget.updated",
      targetType: "setting",
      targetId: "scheduler_budget",
      afterJson: value,
    });
    return { ok: true };
  });

// ---------- Telegram reminders ----------

export const adminTelegramSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string }) => cleanInput(input))
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context);
    const { readSetting, expiryNotificationsEnabled, telegramCall } =
      await import("./telegram.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
    const [enabled, bot, info, links, prefs, myAlert, commands, cmdLog, sent7, inactive] = await Promise.all([
      expiryNotificationsEnabled(),
      readSetting<{ username?: string }>("telegram_bot"),
      telegramCall("getWebhookInfo", {}),
      supabaseAdmin.from("telegram_links").select("user_id", { count: "exact", head: true }),
      supabaseAdmin
        .from("expiry_notification_prefs")
        .select("user_id", { count: "exact", head: true })
        .eq("enabled", true),
      supabaseAdmin
        .from("telegram_admin_links")
        .select("user_id")
        .eq("user_id", context.userId)
        .maybeSingle(),
      readSetting<{ enabled?: boolean }>("telegram_commands_enabled"),
      supabaseAdmin
        .from("telegram_command_log")
        .select("command, status")
        .gte("created_at", weekAgo)
        .limit(5000),
      supabaseAdmin
        .from("expiry_reminders")
        .select("user_id", { count: "exact", head: true })
        .gte("sent_at", weekAgo)
        .eq("status", "sent"),
      supabaseAdmin
        .from("telegram_links")
        .select("user_id", { count: "exact", head: true })
        .eq("active", false),
    ]);
    const hookInfo = info.result as { url?: string; allowed_updates?: string[] } | undefined;
    const url = hookInfo?.url ?? "";
    const usage: Record<string, number> = {};
    let failed = 0;
    for (const r of cmdLog.data ?? []) {
      usage[r.command] = (usage[r.command] ?? 0) + 1;
      if (r.status !== "ok") failed++;
    }
    return {
      enabled,
      botUsername: bot?.username ?? null,
      tokenConfigured: !!process.env["TELEGRAM_BOT_TOKEN"],
      webhookRegistered: url.endsWith("/api/public/telegram/webhook"),
      buttonsEnabled:
        !hookInfo?.allowed_updates || hookInfo.allowed_updates.includes("callback_query"),
      commandsEnabled: commands?.enabled !== false,
      usage7d: usage,
      notDone7d: failed,
      remindersSent7d: sent7.count ?? 0,
      blockedChats: inactive.count ?? 0,
      linkedAccounts: links.count ?? 0,
      enabledPairs: prefs.count ?? 0,
      myAlerts: !!myAlert.data,
    };
  });

/** Stop sign-up alert messages for the calling operator only. User reminders are untouched. */
export const adminUnlinkTelegramAlerts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string }) => cleanInput(input))
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("telegram_admin_links").delete().eq("user_id", context.userId);
    const { writeAudit } = await import("./admin.server");
    await writeAudit({
      adminUserId: context.userId,
      actionType: "telegram_alerts.unlinked",
      targetType: "admin",
      targetId: context.userId,
    });
    return { ok: true };
  });

export const adminSetTelegramEnabled = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string; enabled: boolean }) => cleanInput(input))
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context, ["SUPER_ADMIN"]);
    const { writeAudit } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("app_settings").upsert(
      {
        key: "expiry_daily_notifications_enabled",
        value: { enabled: !!data.enabled } as never,
        updated_at: new Date().toISOString(),
        updated_by: context.userId,
      },
      { onConflict: "key" },
    );
    if (error) throw error;
    await writeAudit({
      adminUserId: context.userId,
      actionType: "telegram_reminders.toggled",
      targetType: "setting",
      targetId: "expiry_daily_notifications_enabled",
      afterJson: { enabled: !!data.enabled },
    });
    return { ok: true };
  });

export const adminSetTelegramCommands = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string; enabled: boolean }) => cleanInput(input))
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context, ["SUPER_ADMIN"]);
    const { writeAudit } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("app_settings").upsert(
      {
        key: "telegram_commands_enabled",
        value: { enabled: !!data.enabled } as never,
        updated_at: new Date().toISOString(),
        updated_by: context.userId,
      },
      { onConflict: "key" },
    );
    if (error) throw error;
    await writeAudit({
      adminUserId: context.userId,
      actionType: "telegram_commands.toggled",
      targetType: "setting",
      targetId: "telegram_commands_enabled",
      afterJson: { enabled: !!data.enabled },
    });
    return { ok: true };
  });

/** Points the bot at the published app. Secret is sent to Telegram server-to-server only. */
export const adminRegisterTelegramWebhook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string }) => cleanInput(input))
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context, ["SUPER_ADMIN"]);
    const { telegramCall, APP_URL } = await import("./telegram.server");
    const secret = process.env["TELEGRAM_WEBHOOK_SECRET"];
    if (!secret) throw new Error("Webhook secret missing");
    const res = await telegramCall("setWebhook", {
      url: `${APP_URL}/api/public/telegram/webhook`,
      secret_token: secret,
      allowed_updates: ["message", "callback_query"],
      drop_pending_updates: true,
    });
    if (!res.ok)
      throw new Error("Telegram didn't accept the address. Publish the app first, then retry.");
    const { writeAudit } = await import("./admin.server");
    await writeAudit({
      adminUserId: context.userId,
      actionType: "telegram_webhook.registered",
      targetType: "setting",
      targetId: "telegram_bot",
    });
    return { ok: true };
  });

/* ------------------------------------------------------------------ */
/* Second factor: recovery codes                                       */
/* ------------------------------------------------------------------ */

function newRecoveryCode(): string {
  // Ambiguous characters left out so a handwritten copy still works.
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  const raw = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `${raw.slice(0, 5)}-${raw.slice(5)}`;
}

/**
 * Issues a fresh set of one-time recovery codes and forgets any earlier set.
 * The plain codes are returned exactly once; only salted fingerprints are kept.
 */
export const adminIssueRecoveryCodes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string }) => cleanInput(input))
  .handler(async ({ data, context }) => {
    await guard(data.routeId, context);
    const { hashRecoveryCode, writeAudit } = await import("./admin.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const codes = Array.from({ length: 10 }, () => newRecoveryCode());
    await supabaseAdmin.from("admin_recovery_codes").delete().eq("user_id", context.userId);
    const { error } = await supabaseAdmin
      .from("admin_recovery_codes")
      .insert(codes.map((c) => ({ user_id: context.userId, code_hash: hashRecoveryCode(c) })));
    if (error) throw error;
    await writeAudit({
      adminUserId: context.userId,
      actionType: "admin_mfa.recovery_codes_issued",
      targetType: "admin",
      targetId: context.userId,
    });
    return { codes };
  });

/**
 * Lost-device escape hatch. A valid unused recovery code removes the existing
 * authenticator so the operator can set up a new one; it never grants console
 * access on its own.
 */
export const adminUseRecoveryCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { routeId: string; code: string }) => cleanInput(input))
  .handler(async ({ data, context }) => {
    const {
      matchesConsoleRoute,
      requireAdmin,
      hashRecoveryCode,
      writeAudit,
      underLimit,
      recordHit,
    } = await import("./admin.server");
    if (!matchesConsoleRoute(data.routeId)) throw new Error("Not found");
    await requireAdmin(context.userId);
    if (!(await underLimit(context.userId, "recovery_miss", 5, 15 * 60, false))) {
      throw new Error("Too many wrong codes. Wait 15 minutes and try again.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const hash = hashRecoveryCode(data.code ?? "");
    const { data: row } = await supabaseAdmin
      .from("admin_recovery_codes")
      .select("id")
      .eq("user_id", context.userId)
      .eq("code_hash", hash)
      .is("used_at", null)
      .maybeSingle();
    if (!row) {
      await recordHit(context.userId, "recovery_miss");
      await writeAudit({
        adminUserId: context.userId,
        actionType: "admin_mfa.recovery_code_failed",
        targetType: "admin",
        targetId: context.userId,
      });
      throw new Error("That recovery code is not valid.");
    }
    const { data: claimed } = await supabaseAdmin
      .from("admin_recovery_codes")
      .update({ used_at: new Date().toISOString() })
      .eq("id", row.id)
      .is("used_at", null)
      .select("id");
    if (!claimed?.length) throw new Error("That recovery code is not valid.");
    const { data: userData } = await supabaseAdmin.auth.admin.getUserById(context.userId);
    const factors = (userData?.user?.factors ?? []) as Array<{ id: string; factor_type?: string }>;
    for (const f of factors) {
      if (f.factor_type === "totp") {
        await supabaseAdmin.auth.admin.mfa.deleteFactor({ id: f.id, userId: context.userId });
      }
    }
    await writeAudit({
      adminUserId: context.userId,
      actionType: "admin_mfa.recovery_code_used",
      targetType: "admin",
      targetId: context.userId,
    });
    return { ok: true };
  });
