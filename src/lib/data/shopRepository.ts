import { supabase } from "@/integrations/supabase/client";

export type CreditPack = {
  id: string;
  slug: string;
  name: string;
  base_credits: number;
  bonus_credits: number;
  inr_price: number;
  usd_cents: number;
  badge: string | null;
  sort_order: number;
};

export type GiftItem = {
  id: string;
  slug: string;
  name: string;
  emoji: string;
  cost_credits: number;
  sort_order: number;
};

export type WalletSummary = {
  balance_credits: number;
  total_earned_credits: number;
};

export type LedgerTx = {
  id: string;
  direction: "debit" | "credit";
  amount: number;
  balance_after: number;
  reason: string;
  ref_type: string | null;
  idempotency_key: string;
  created_at: string;
};

export type EconomySettings = {
  buy_cut_pct: number;
  redeem_cut_pct: number;
  inr_per_usd: number;
  sandbox_mode: boolean;
};

export type GiftTierRule = {
  id: string;
  min_credits: number;
  max_credits: number | null;
  platform_cut_pct: number;
  label: string;
  sort_order: number;
};

export function makeIdempotencyKey(prefix: string): string {
  const rand =
    typeof globalThis !== "undefined" &&
    globalThis.crypto &&
    typeof globalThis.crypto.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}:${rand}`;
}

export async function fetchShopCatalog(): Promise<{
  packs: CreditPack[];
  gifts: GiftItem[];
  settings: EconomySettings;
}> {
  if (!supabase) {
    return {
      packs: [],
      gifts: [],
      settings: { buy_cut_pct: 0, redeem_cut_pct: 5, inr_per_usd: 83, sandbox_mode: true },
    };
  }
  const [packsRes, giftsRes, settingsRes] = await Promise.all([
    (supabase as any)
      .from("credit_pack_definitions")
      .select("id, slug, name, base_credits, bonus_credits, inr_price, usd_cents, badge, sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    (supabase as any)
      .from("gift_catalog")
      .select("id, slug, name, emoji, cost_credits, sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    (supabase as any)
      .from("economy_settings")
      .select("buy_cut_pct, redeem_cut_pct, inr_per_usd, sandbox_mode")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  return {
    packs: (packsRes.data ?? []) as CreditPack[],
    gifts: (giftsRes.data ?? []) as GiftItem[],
    settings: (settingsRes.data as EconomySettings | null) ?? {
      buy_cut_pct: 0,
      redeem_cut_pct: 5,
      inr_per_usd: 83,
      sandbox_mode: true,
    },
  };
}

export async function fetchMyWallet(userId: string | null): Promise<WalletSummary> {
  if (!supabase || !userId) return { balance_credits: 0, total_earned_credits: 0 };
  const { data } = await (supabase as any)
    .from("user_wallets")
    .select("balance_credits, total_earned_credits")
    .eq("user_id", userId)
    .maybeSingle();
  return {
    balance_credits: Number(data?.balance_credits ?? 0),
    total_earned_credits: Number(data?.total_earned_credits ?? 0),
  };
}

export async function fetchMyTransactions(userId: string | null): Promise<LedgerTx[]> {
  if (!supabase || !userId) return [];
  const { data } = await (supabase as any)
    .from("wallet_transactions")
    .select("id, direction, amount, balance_after, reason, ref_type, idempotency_key, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(40);
  return (data ?? []) as LedgerTx[];
}

export async function sandboxTopupCredits(packSlug: string): Promise<{
  ok: boolean;
  balance_credits: number;
  amount: number;
}> {
  if (!supabase) throw new Error("SUPABASE_NOT_CONFIGURED");
  const key = makeIdempotencyKey(`sandbox:${packSlug}`);
  const { data, error } = await (supabase as any).rpc("sandbox_topup_credits", {
    p_pack_slug: packSlug,
    p_idempotency_key: key,
  });
  if (error) throw error;
  return data as { ok: boolean; balance_credits: number; amount: number };
}

export async function sendSupportGift(params: {
  recipientId: string;
  giftSlug: string;
  source: "post" | "video" | "reel" | "blog" | "live" | "chat" | "profile";
  refId?: string | null;
}): Promise<{
  ok: boolean;
  balance_credits: number;
  net_credited: number;
  platform_fee: number;
}> {
  if (!supabase) throw new Error("SUPABASE_NOT_CONFIGURED");
  const key = makeIdempotencyKey(`gift:${params.source}:${params.giftSlug}`);
  const { data, error } = await (supabase as any).rpc("process_support_transfer", {
    p_recipient_id: params.recipientId,
    p_gift_slug: params.giftSlug,
    p_source: params.source,
    p_ref_id: params.refId ?? null,
    p_idempotency_key: key,
  });
  if (error) throw error;
  return data as {
    ok: boolean;
    balance_credits: number;
    net_credited: number;
    platform_fee: number;
  };
}

export async function fetchAdminEconomy(): Promise<{
  settings: EconomySettings;
  tiers: GiftTierRule[];
}> {
  if (!supabase) throw new Error("SUPABASE_NOT_CONFIGURED");
  const [settingsRes, tiersRes] = await Promise.all([
    (supabase as any)
      .from("economy_settings")
      .select("buy_cut_pct, redeem_cut_pct, inr_per_usd, sandbox_mode")
      .eq("id", 1)
      .maybeSingle(),
    (supabase as any)
      .from("gift_tier_rules")
      .select("id, min_credits, max_credits, platform_cut_pct, label, sort_order")
      .order("sort_order", { ascending: true }),
  ]);
  return {
    settings: (settingsRes.data as EconomySettings | null) ?? {
      buy_cut_pct: 0,
      redeem_cut_pct: 5,
      inr_per_usd: 83,
      sandbox_mode: true,
    },
    tiers: (tiersRes.data ?? []) as GiftTierRule[],
  };
}

export async function saveAdminEconomy(params: {
  buy_cut_pct: number;
  redeem_cut_pct: number;
  sandbox_mode: boolean;
}): Promise<void> {
  if (!supabase) throw new Error("SUPABASE_NOT_CONFIGURED");
  const { error } = await (supabase as any).rpc("admin_update_economy", {
    p_buy_cut_pct: params.buy_cut_pct,
    p_redeem_cut_pct: params.redeem_cut_pct,
    p_sandbox_mode: params.sandbox_mode,
  });
  if (error) throw error;
}

export async function saveAdminGiftTier(params: {
  id: string;
  platform_cut_pct: number;
  label: string;
}): Promise<void> {
  if (!supabase) throw new Error("SUPABASE_NOT_CONFIGURED");
  const { error } = await (supabase as any).rpc("admin_update_gift_tier", {
    p_id: params.id,
    p_platform_cut_pct: params.platform_cut_pct,
    p_label: params.label,
  });
  if (error) throw error;
}
