import { decrypt } from "@/lib/crypto";

/* ============================================================
 * lib/marketplace-connectors.ts — کانکتورهای مارکت‌پلیس (FEAT-D)
 * ============================================================
 * دیجی‌کالا و باسلام برای هر تنانت (فروشگاه‌ها و مارکت‌پلیس).
 *
 *  • اعتبارنامه: مدل Integration (type: DIGIKALA|BASALAM)، فیلد JSON
 *    «config» — apiKey با AES-256-GCM (lib/crypto) رمز شده؛ هرگز
 *    به‌صورت خام برگردانده نمی‌شود (فقط ماسک ۳ کاراکتر آخر).
 *  • dryRun (پیش‌فرض): هیچ درخواست واقعی — پاسخ شبیه‌سازی‌شده.
 *    کلید واقعی + dryRun=false → حالت متصل.
 *  • واحد پول: همه‌جا ریال؛ باسلام قیمت‌ها را تومان می‌پذیرد →
 *    کانکتور در لایهٔ خودش تبدیل می‌کند (تومان = ریال ÷ ۱۰).
 *  • آدرس پایه از config.baseUrl قابل override است (پیش‌فرض:
 *    آدرس رسمی مستندات عمومی هر مارکت‌پلیس).
 * ============================================================ */

export type MarketplaceId = "digikala" | "basalam";

export const MARKETPLACE_FA: Record<MarketplaceId, string> = {
  digikala: "دیجی‌کالا",
  basalam: "باسلام",
};

/** پیشوند شماره فاکتور یکتا — DK-{externalId} / BS-{externalId} */
export const MARKETPLACE_PREFIX: Record<MarketplaceId, string> = {
  digikala: "DK",
  basalam: "BS",
};

export interface MarketplaceCatalogEntry {
  nameEn: string;
  /** آدرس پایهٔ رسمی (مستندات عمومی توسعه‌دهندگان) */
  defaultBaseUrl: string;
  /** سقف نرخ درخواست (تعداد در دقیقه) — راهنمای UI */
  rateLimitPerMinute: number;
  /** توضیح کوتاه برای نمایش در پنل */
  description: string;
}

export const MARKETPLACE_CATALOG: Record<MarketplaceId, MarketplaceCatalogEntry> = {
  digikala: {
    nameEn: "Digikala",
    defaultBaseUrl: "https://api.digikala.com/v1",
    rateLimitPerMinute: 60,
    description: "ارسال کالا و قیمت به فروشگاه دیجی‌کالا و دریافت سفارش‌ها",
  },
  basalam: {
    nameEn: "Basalam",
    defaultBaseUrl: "https://api.basalam.com",
    rateLimitPerMinute: 120,
    description: "ارسال کالا و قیمت به فروشگاه باسلام و دریافت سفارش‌ها",
  },
};

/* ---------- پیکربندی ذخیره‌شده (فیلد config مدل Integration) ---------- */

export interface StoredConnectorConfig {
  /** کلید API رمزشده (AES-256-GCM) — خام هرگز ذخیره نمی‌شود */
  apiKeyEnc?: string;
  /** آدرس پایهٔ جایگزین (خالی = پیش‌فرض رسمی) */
  baseUrl?: string;
  /** حالت آزمایشی — پیش‌فرض true؛ فقط با false درخواست واقعی می‌رود */
  dryRun?: boolean;
  /** زمان آخرین دریافت سفارش (ISO) — cursor صفحه‌بندی */
  lastOrderCursor?: string;
}

/** پیکربندی حل‌شدهٔ آمادهٔ استفادهٔ کانکتور */
export interface ResolvedConnectorConfig {
  apiKey: string;
  baseUrl: string;
  dryRun: boolean;
}

export type LoadConnectorResult =
  | { ok: true; config: ResolvedConnectorConfig }
  | { ok: false; reason: "not_configured" | "bad_key" };

/**
 * loadConnectorConfig — رمزگشایی کلید و آماده‌سازی پیکربندی.
 * خطای رمزگشایی → bad_key (کاربر باید کلید را دوباره ذخیره کند)؛
 * کلید نبود → not_configured.
 */
export function loadConnectorConfig(
  marketplace: MarketplaceId,
  stored: StoredConnectorConfig
): LoadConnectorResult {
  if (!stored.apiKeyEnc) return { ok: false, reason: "not_configured" };
  try {
    const apiKey = decrypt(stored.apiKeyEnc);
    if (!apiKey) return { ok: false, reason: "bad_key" };
    return {
      ok: true,
      config: {
        apiKey,
        baseUrl: (stored.baseUrl || MARKETPLACE_CATALOG[marketplace].defaultBaseUrl).replace(/\/+$/, ""),
        dryRun: stored.dryRun === undefined ? true : Boolean(stored.dryRun),
      },
    };
  } catch {
    return { ok: false, reason: "bad_key" };
  }
}

/** ماسک کلید — فقط ۳ کاراکتر آخر دیده می‌شود */
export function maskApiKey(key: string): string {
  if (!key) return "";
  const tail = key.slice(-3);
  return `${"•".repeat(Math.min(12, Math.max(4, key.length - 3)))}${tail}`;
}

/* ---------- سفارش نرمال‌شده ---------- */

export interface NormalizedOrderItem {
  /** SKU کالا در سیستم محلی (اختیاری — تطبیق با Product) */
  sku?: string;
  title?: string;
  qty: number;
  /** قیمت واحد — ریال */
  price: number;
}

export interface NormalizedOrder {
  externalId: string;
  /** وضعیت خام مارکت‌پلیس — نگاشت در route انجام می‌شود */
  status: string;
  /** ISO */
  orderedAt: string;
  customerName?: string;
  customerPhone?: string;
  address?: string;
  items: NormalizedOrderItem[];
}

/* ---------- اینترفیس کانکتور ---------- */

export interface PushProductInput {
  sku: string;
  title: string;
  /** ریال */
  price: number;
  stock: number;
  description?: string;
  imageUrl?: string;
  barcode?: string;
}

export interface PushResult {
  success: boolean;
  /** شناسهٔ محصول روی مارکت‌پلیس (در موفقیت) */
  remoteId?: string;
  error?: string;
  /** شبیه‌سازی بودن پاسخ */
  dryRun?: boolean;
}

export interface PriceStockResult {
  success: boolean;
  error?: string;
  dryRun?: boolean;
}

export interface FetchOrdersResult {
  orders: NormalizedOrder[];
  nextCursor?: string;
  error?: string;
}

export interface MarketplaceConnector {
  readonly marketplace: MarketplaceId;
  pushProduct(input: PushProductInput): Promise<PushResult>;
  updatePriceStock(sku: string, price: number, stock: number): Promise<PriceStockResult>;
  fetchOrders(sinceCursor?: string): Promise<FetchOrdersResult>;
}

/* ---------- HTTP کمکی ---------- */

async function apiCall(
  url: string,
  apiKey: string,
  body: unknown,
  extraHeaders: Record<string, string> = {}
): Promise<{ ok: boolean; status: number; json: Record<string, unknown> | null; error?: string }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...extraHeaders,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);
    let json: Record<string, unknown> | null = null;
    try {
      json = (await res.json()) as Record<string, unknown>;
    } catch {
      json = null;
    }
    return { ok: res.ok, status: res.status, json };
  } catch (e) {
    return {
      ok: false,
      status: 0,
      json: null,
      error: e instanceof Error ? e.message : "خطای شبکه",
    };
  }
}

function errText(r: { status: number; json: Record<string, unknown> | null; error?: string }): string {
  if (r.error) return r.error;
  const data = r.json as { message?: unknown; error?: unknown; details?: unknown } | null;
  const msg = data?.message ?? data?.error ?? data?.details;
  return `HTTP ${r.status}${msg ? ` — ${String(msg).slice(0, 200)}` : ""}`;
}

/* ============================================================
 * کانکتور دیجی‌کالا — دیجی‌کالا Seller API
 * هدر احراز: Authorization: Bearer {apiKey}
 * ============================================================ */
class DigikalaConnector implements MarketplaceConnector {
  readonly marketplace: MarketplaceId = "digikala";

  constructor(private cfg: ResolvedConnectorConfig) {}

  private headers(): Record<string, string> {
    return { Authorization: `Bearer ${this.cfg.apiKey}` };
  }

  async pushProduct(input: PushProductInput): Promise<PushResult> {
    if (this.cfg.dryRun) {
      return { success: true, remoteId: `dry-${input.sku}`, dryRun: true };
    }
    const r = await apiCall(
      `${this.cfg.baseUrl}/seller/products`,
      this.cfg.apiKey,
      {
        sku: input.sku,
        title_fa: input.title,
        price: input.price, // ریال
        stock: input.stock,
        description_fa: input.description ?? "",
        image_urls: input.imageUrl ? [input.imageUrl] : [],
        barcode: input.barcode ?? undefined,
      },
      this.headers()
    );
    if (!r.ok) return { success: false, error: errText(r) };
    const data = r.json as { data?: { product_id?: unknown } } | null;
    return { success: true, remoteId: String(data?.data?.product_id ?? "") };
  }

  async updatePriceStock(sku: string, price: number, stock: number): Promise<PriceStockResult> {
    if (this.cfg.dryRun) return { success: true, dryRun: true };
    const r = await apiCall(
      `${this.cfg.baseUrl}/seller/products/price-stock`,
      this.cfg.apiKey,
      { items: [{ sku, price, stock }] },
      this.headers()
    );
    return r.ok ? { success: true } : { success: false, error: errText(r) };
  }

  async fetchOrders(sinceCursor?: string): Promise<FetchOrdersResult> {
    if (this.cfg.dryRun) {
      return { orders: [], nextCursor: sinceCursor ?? new Date().toISOString(), error: undefined };
    }
    const qs = sinceCursor ? `?since=${encodeURIComponent(sinceCursor)}` : "";
    try {
      const res = await fetch(`${this.cfg.baseUrl}/seller/orders${qs}`, {
        headers: { ...this.headers(), Accept: "application/json" },
        cache: "no-store",
      });
      if (!res.ok) {
        return { orders: [], error: `HTTP ${res.status} در دریافت سفارش‌های دیجی‌کالا` };
      }
      const payload = (await res.json()) as {
        data?: { orders?: unknown[]; next_cursor?: string };
      };
      const orders = (payload.data?.orders ?? []).map(normalizeUnknownOrder);
      return { orders, nextCursor: payload.data?.next_cursor ?? new Date().toISOString() };
    } catch (e) {
      return { orders: [], error: e instanceof Error ? e.message : "خطای شبکه" };
    }
  }
}

/* ============================================================
 * کانکتور باسلام — Basalam Public API
 * هدر احراز: X-API-KEY — قیمت‌ها تومان (تبدیل در همین لایه)
 * ============================================================ */
class BasalamConnector implements MarketplaceConnector {
  readonly marketplace: MarketplaceId = "basalam";

  constructor(private cfg: ResolvedConnectorConfig) {}

  private headers(): Record<string, string> {
    return { "X-API-KEY": this.cfg.apiKey };
  }

  /** ریال → تومان (باسلام تومان می‌پذیرد) */
  private toToman(rial: number): number {
    return Math.round(rial / 10);
  }

  async pushProduct(input: PushProductInput): Promise<PushResult> {
    if (this.cfg.dryRun) {
      return { success: true, remoteId: `dry-${input.sku}`, dryRun: true };
    }
    const r = await apiCall(
      `${this.cfg.baseUrl}/v2/vendor/products`,
      this.cfg.apiKey,
      {
        sku: input.sku,
        title: input.title,
        price: this.toToman(input.price),
        stock: input.stock,
        description: input.description ?? "",
        images: input.imageUrl ? [input.imageUrl] : [],
      },
      this.headers()
    );
    if (!r.ok) return { success: false, error: errText(r) };
    const data = r.json as { id?: unknown } | null;
    return { success: true, remoteId: String(data?.id ?? "") };
  }

  async updatePriceStock(sku: string, price: number, stock: number): Promise<PriceStockResult> {
    if (this.cfg.dryRun) return { success: true, dryRun: true };
    const r = await apiCall(
      `${this.cfg.baseUrl}/v2/vendor/products/${encodeURIComponent(sku)}/price-stock`,
      this.cfg.apiKey,
      { price: this.toToman(price), stock },
      this.headers()
    );
    return r.ok ? { success: true } : { success: false, error: errText(r) };
  }

  async fetchOrders(sinceCursor?: string): Promise<FetchOrdersResult> {
    if (this.cfg.dryRun) {
      return { orders: [], nextCursor: sinceCursor ?? new Date().toISOString(), error: undefined };
    }
    const qs = sinceCursor ? `?since=${encodeURIComponent(sinceCursor)}` : "";
    try {
      const res = await fetch(`${this.cfg.baseUrl}/v2/vendor/orders${qs}`, {
        headers: { ...this.headers(), Accept: "application/json" },
        cache: "no-store",
      });
      if (!res.ok) {
        return { orders: [], error: `HTTP ${res.status} در دریافت سفارش‌های باسلام` };
      }
      const payload = (await res.json()) as {
        data?: { orders?: unknown[]; next_cursor?: string };
      };
      const orders = (payload.data?.orders ?? []).map((o) =>
        // قیمت باسلام تومان است → ×۱۰ به ریال
        normalizeUnknownOrder(o, { tomanToRial: true })
      );
      return { orders, nextCursor: payload.data?.next_cursor ?? new Date().toISOString() };
    } catch (e) {
      return { orders: [], error: e instanceof Error ? e.message : "خطای شبکه" };
    }
  }
}

/* ---------- نرمال‌سازی دفاعی سفارش خام ---------- */

function num(v: unknown, def = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}

function str(v: unknown): string | undefined {
  const s = typeof v === "string" ? v.trim() : "";
  return s || undefined;
}

function normalizeUnknownOrder(
  raw: unknown,
  opts: { tomanToRial?: boolean } = {}
): NormalizedOrder {
  const o = (raw ?? {}) as Record<string, unknown>;
  const itemsRaw = Array.isArray(o.items) ? o.items : [];
  const factor = opts.tomanToRial ? 10 : 1;
  return {
    externalId: String(o.externalId ?? o.id ?? o.order_id ?? "").slice(0, 64),
    status: String(o.status ?? "").slice(0, 32),
    orderedAt: str(o.orderedAt ?? o.created_at ?? o.createdAt) ?? new Date().toISOString(),
    customerName: str(o.customerName ?? o.customer_name ?? o.buyer),
    customerPhone: str(o.customerPhone ?? o.customer_phone ?? o.phone ?? o.mobile),
    address: str(o.address ?? o.shipping_address),
    items: itemsRaw.slice(0, 100).map((it) => {
      const i = (it ?? {}) as Record<string, unknown>;
      return {
        sku: str(i.sku),
        title: str(i.title ?? i.title_fa ?? i.name),
        qty: Math.max(1, Math.round(num(i.qty ?? i.quantity, 1))),
        price: Math.max(0, Math.round(num(i.price ?? i.unit_price, 0) * factor)),
      };
    }),
  };
}

/** کارخانهٔ کانکتور — بر اساس مارکت‌پلیس */
export function createConnector(
  marketplace: MarketplaceId,
  config: ResolvedConnectorConfig
): MarketplaceConnector {
  return marketplace === "digikala"
    ? new DigikalaConnector(config)
    : new BasalamConnector(config);
}
