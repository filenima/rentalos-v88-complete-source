// ============ Marketplace Connectors API — FEAT-D (رنتال) ============
// مدیریت اتصال‌های مارکت‌پلیس (دیجی‌کالا / باسلام) برای هر تنانت.
//
// GET    /api/marketplace/connectors        → فهرست کانکتورهای تنانت (با کلید ماسک‌شده) + کاتالوگ
// POST   /api/marketplace/connectors        → ذخیره/به‌روزرسانی { marketplace, apiKey, baseUrl?, dryRun? }
// DELETE /api/marketplace/connectors?marketplace=digikala|basalam → حذف اتصال
//
// ذخیره‌سازی اعتبارنامه: مدل Integration موجود (type: DIGIKALA|BASALAM) —
// همان مکانیزم بقیه یکپارچگی‌های پلتفرم؛ apiKey با AES-256-GCM
// (lib/crypto) در فیلد JSON «config» ذخیره می‌شود و هرگز به‌صورت خام
// در هیچ پاسخ/لاگی برگردانده نمی‌شود — فقط ماسک (۳ کاراکتر آخر).
//
// نکته: این مسیر با «مارکت‌پلیس داخلی اپ» (app/api/marketplace/apis|apps|submit)
// کاری ندارد — زیرمسیر جدید است و رفتار آن‌ها را تغییر نمی‌دهد.

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getTenant, auditLog, rateLimit, getClientIp } from "@/lib/auth";
import { encrypt, decrypt } from "@/lib/crypto";
import {
  MARKETPLACE_CATALOG,
  MARKETPLACE_FA,
  maskApiKey,
  type MarketplaceId,
  type StoredConnectorConfig,
} from "@/lib/marketplace-connectors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MARKETPLACES: MarketplaceId[] = ["digikala", "basalam"];
const INTEGRATION_TYPE: Record<MarketplaceId, string> = {
  digikala: "DIGIKALA",
  basalam: "BASALAM",
};

function isMarketplace(v: unknown): v is MarketplaceId {
  return v === "digikala" || v === "basalam";
}

/** خواندن امن config ذخیره‌شده (هرگز خطا نمی‌دهد). */
function parseStored(integration: { config: string | null }): StoredConnectorConfig {
  try {
    return integration.config ? (JSON.parse(integration.config) as StoredConnectorConfig) : {};
  } catch {
    return {};
  }
}

/** نمای امن یک کانکتور برای UI — بدون هیچ کلید خام. */
function connectorView(
  marketplace: MarketplaceId,
  integration: { config: string | null; lastSync: Date | null } | null
) {
  const stored = integration ? parseStored(integration) : {};
  const hasApiKey = Boolean(stored.apiKeyEnc);
  const dryRun = stored.dryRun === undefined ? true : Boolean(stored.dryRun);

  let apiKeyMasked = "";
  let keyLength = 0;
  if (hasApiKey) {
    try {
      const key = decrypt(stored.apiKeyEnc as string);
      keyLength = key.length;
      apiKeyMasked = maskApiKey(key);
    } catch {
      // کلید رمزگشایی نمی‌شود — همان وجودش را گزارش می‌دهیم
      apiKeyMasked = "••••••؟";
    }
  }

  const status: "connected" | "dry-run" | "disconnected" = hasApiKey
    ? dryRun ? "dry-run" : "connected"
    : "disconnected";

  return {
    marketplace,
    name: MARKETPLACE_FA[marketplace],
    nameEn: MARKETPLACE_CATALOG[marketplace].nameEn,
    status,
    hasApiKey,
    dryRun,
    apiKeyMasked,
    keyLength,
    baseUrl: stored.baseUrl || MARKETPLACE_CATALOG[marketplace].defaultBaseUrl,
    hasCustomBaseUrl: Boolean(stored.baseUrl),
    lastOrderCursor: stored.lastOrderCursor || null,
    lastSync: integration?.lastSync ? integration.lastSync.toISOString() : null,
  };
}

// ============ GET — فهرست کانکتورها + کاتالوگ ============
export async function GET(req: NextRequest) {
  try {
    const tenant = await getTenant(req);
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "احراز هویت الزامی است" },
        { status: 401 }
      );
    }

    const ip = getClientIp(req);
    if (!rateLimit(`mkt-connectors-get:${ip}`, 30, 60_000)) {
      return NextResponse.json(
        { success: false, error: "درخواست بیش از حد؛ لطفاً کمی بعد تلاش کنید" },
        { status: 429 }
      );
    }

    const integrations = await db.integration.findMany({
      where: { tenantId: tenant.id, type: { in: ["DIGIKALA", "BASALAM"] } },
    });
    const byMarketplace = new Map<MarketplaceId, (typeof integrations)[number]>();
    for (const it of integrations) {
      if (it.type === "DIGIKALA") byMarketplace.set("digikala", it);
      if (it.type === "BASALAM") byMarketplace.set("basalam", it);
    }

    const connectors = MARKETPLACES.map((mp) =>
      connectorView(mp, byMarketplace.get(mp) ?? null)
    );

    return NextResponse.json({
      success: true,
      connectors,
      catalog: MARKETPLACE_CATALOG,
    });
  } catch (error) {
    console.error("Marketplace connectors GET error:", error);
    return NextResponse.json(
      { success: false, error: "خطا در دریافت اتصال‌های مارکت‌پلیس" },
      { status: 500 }
    );
  }
}

// ============ POST — ذخیره/به‌روزرسانی ============
export async function POST(req: NextRequest) {
  try {
    const tenant = await getTenant(req);
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "احراز هویت الزامی است" },
        { status: 401 }
      );
    }

    const ip = getClientIp(req);
    if (!rateLimit(`mkt-connectors-post:${ip}`, 20, 60_000)) {
      return NextResponse.json(
        { success: false, error: "درخواست بیش از حد؛ لطفاً کمی بعد تلاش کنید" },
        { status: 429 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      marketplace?: unknown;
      apiKey?: unknown;
      baseUrl?: unknown;
      dryRun?: unknown;
    };

    if (!isMarketplace(body.marketplace)) {
      return NextResponse.json(
        { success: false, error: "مارکت‌پلیس باید digikala یا basalam باشد" },
        { status: 400 }
      );
    }
    const marketplace = body.marketplace;
    const type = INTEGRATION_TYPE[marketplace];

    const apiKey = String(body.apiKey ?? "").trim();

    // رکورد موجود — قبل از اعتبارسنجی لازم است (حالت «حفظ کلید قبلی»)
    const existing = await db.integration.findFirst({
      where: { tenantId: tenant.id, type },
    });
    const prevStored = existing ? parseStored(existing) : {};

    // apiKey خالی + کلید ذخیره‌شده قبلی = حفظ همان کلید (به‌روزرسانی dryRun/baseUrl)
    // apiKey خالی بدون کلید قبلی = خطا. apiKey جدید = حداقل ۸ کاراکتر.
    let apiKeyEnc: string | undefined;
    if (apiKey) {
      if (apiKey.length < 8) {
        return NextResponse.json(
          { success: false, error: "کلید API نامعتبر است (حداقل ۸ کاراکتر)" },
          { status: 400 }
        );
      }
      apiKeyEnc = encrypt(apiKey);
    } else {
      apiKeyEnc = prevStored.apiKeyEnc;
      if (!apiKeyEnc) {
        return NextResponse.json(
          { success: false, error: "کلید API الزامی است (حداقل ۸ کاراکتر)" },
          { status: 400 }
        );
      }
    }

    // baseUrl: ارسال‌نشده = حفظ مقدار قبلی؛ رشته خالی = بازگشت به پیش‌فرض رسمی؛
    // مقدار معتبر = تنظیم جدید (باید http/https باشد)
    let baseUrl: string | undefined;
    const rawBaseUrl = body.baseUrl;
    if (rawBaseUrl === undefined || rawBaseUrl === null) {
      baseUrl = prevStored.baseUrl;
    } else {
      const trimmed = String(rawBaseUrl).trim();
      if (trimmed) {
        try {
          const parsed = new URL(trimmed);
          if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
            throw new Error();
          }
          baseUrl = parsed.origin + parsed.pathname.replace(/\/+$/, "");
        } catch {
          return NextResponse.json(
            { success: false, error: "آدرس پایه API نامعتبر است (باید با http یا https شروع شود)" },
            { status: 400 }
          );
        }
      } else {
        baseUrl = undefined; // خالی = پیش‌فرض رسمی مارکت‌پلیس
      }
    }

    const dryRun = body.dryRun === undefined ? true : Boolean(body.dryRun);

    // ادغام با فیلدهای قبلی — lastOrderCursor/storeUrl حفظ می‌شود
    const merged: StoredConnectorConfig = {
      ...prevStored,
      apiKeyEnc,
      baseUrl,
      dryRun,
    };

    let integrationId: string;
    if (existing) {
      await db.integration.update({
        where: { id: existing.id },
        data: {
          config: JSON.stringify(merged),
          name: MARKETPLACE_FA[marketplace],
          status: "CONNECTED",
        },
      });
      integrationId = existing.id;
    } else {
      const created = await db.integration.create({
        data: {
          tenantId: tenant.id,
          type,
          name: MARKETPLACE_FA[marketplace],
          status: "CONNECTED",
          config: JSON.stringify(merged),
        },
      });
      integrationId = created.id;
    }

    // لاگ ممیزی — فقط طول کلید؛ هرگز خود کلید
    await auditLog({
      tenantId: tenant.id,
      action: "MARKETPLACE_CONNECTOR_SAVE",
      entity: "Integration",
      entityId: integrationId,
      changes: {
        marketplace,
        dryRun,
        hasCustomBaseUrl: Boolean(baseUrl),
        apiKeyProvided: Boolean(apiKey), // فقط بولین — خود کلید هرگز لاگ نمی‌شود
        apiKeyLength: apiKey.length,
      },
      req,
    });

    const fresh = await db.integration.findUnique({ where: { id: integrationId } });
    return NextResponse.json({
      success: true,
      message: `اتصال ${MARKETPLACE_FA[marketplace]} ذخیره شد`,
      connector: connectorView(marketplace, fresh),
    });
  } catch (error) {
    console.error("Marketplace connectors POST error:", error);
    return NextResponse.json(
      { success: false, error: "خطا در ذخیره اتصال مارکت‌پلیس" },
      { status: 500 }
    );
  }
}

// ============ DELETE — حذف اتصال ============
export async function DELETE(req: NextRequest) {
  try {
    const tenant = await getTenant(req);
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "احراز هویت الزامی است" },
        { status: 401 }
      );
    }

    const ip = getClientIp(req);
    if (!rateLimit(`mkt-connectors-del:${ip}`, 20, 60_000)) {
      return NextResponse.json(
        { success: false, error: "درخواست بیش از حد؛ لطفاً کمی بعد تلاش کنید" },
        { status: 429 }
      );
    }

    // پارامتر query؛ اگر نبود، بدنه JSON را هم می‌پذیریم
    const url = new URL(req.url);
    let marketplaceParam = url.searchParams.get("marketplace");
    if (!marketplaceParam) {
      const body = (await req.json().catch(() => ({}))) as { marketplace?: unknown };
      marketplaceParam = String(body.marketplace ?? "");
    }
    if (!isMarketplace(marketplaceParam)) {
      return NextResponse.json(
        { success: false, error: "مارکت‌پلیس باید digikala یا basalam باشد" },
        { status: 400 }
      );
    }
    const marketplace = marketplaceParam;
    const type = INTEGRATION_TYPE[marketplace];

    const existing = await db.integration.findFirst({
      where: { tenantId: tenant.id, type },
    });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: `اتصال ${MARKETPLACE_FA[marketplace]} یافت نشد` },
        { status: 404 }
      );
    }

    await db.integration.delete({ where: { id: existing.id } });

    await auditLog({
      tenantId: tenant.id,
      action: "MARKETPLACE_CONNECTOR_DELETE",
      entity: "Integration",
      entityId: existing.id,
      changes: { marketplace },
      req,
    });

    return NextResponse.json({
      success: true,
      message: `اتصال ${MARKETPLACE_FA[marketplace]} حذف شد`,
    });
  } catch (error) {
    console.error("Marketplace connectors DELETE error:", error);
    return NextResponse.json(
      { success: false, error: "خطا در حذف اتصال مارکت‌پلیس" },
      { status: 500 }
    );
  }
}
