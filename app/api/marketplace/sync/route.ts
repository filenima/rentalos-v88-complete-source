// ============ Marketplace Sync API — FEAT-D (رنتال) ============
// POST /api/marketplace/sync
// body: { marketplace: "digikala"|"basalam", action: "push-products"|"push-prices"|"sync-orders" }
//
//   push-products → ارسال کالاهای تنانت (با جمع موجودی انبارها) به مارکت‌پلیس
//   push-prices   → به‌روزرسانی قیمت و موجودی هر کالا روی مارکت‌پلیس
//   sync-orders   → دریافت سفارش‌های جدید از مارکت‌پلیس و تبدیل به فاکتور:
//                     - Party: تطبیق با موبایل → نام؛ در صورت نبود، ایجاد مشتری
//                     - Invoice + InvoiceItem با نوع SALE
//                     - حذف تکراری: شماره فاکتور یکتا «DK-{externalId}» / «BS-{externalId}»
//                       (قید @@unique([tenantId, number]) مدل Invoice) + مارکر
//                       marketplace-order:{PREFIX}:{externalId} در توضیحات
//
// نگاشت وضعیت سفارش → وضعیت فاکتور:
//   DELIVERED|PAID|SHIPPED|COMPLETED → PAID ، بقیه → PENDING ، CANCEL* → رد (وارد نمی‌شود)
//
// واحد پول: همه‌جا ریال — کانکتور باسلام در لایه خودش تومان↔ریال تبدیل می‌کند.
// مالیات: قیمت‌های مارکت‌پلیس نهایی‌اند (شامل ارزش‌افزوده)؛ بنابراین اقلام
// با taxRate=0 و taxAmount=0 ثبت می‌شوند تا مالیات دوباره محاسبه نشود.
//
// cursor: زمان آخرین دریافت سفارش در Integration.config.lastOrderCursor
// ذخیره می‌شود و فقط در حالت واقعی (غیر آزمایشی) به‌روزرسانی می‌گردد.
//
// auditLog با اکشن MARKETPLACE_SYNC (پسوند _SYNC) و changes.errorsCount —
// دقیقاً همان چیزی که /api/ecommerce/stats برای «همگام‌سازی موفق/خطا» می‌خواند.

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getTenant, auditLog, rateLimit, getClientIp } from "@/lib/auth";
import {
  MARKETPLACE_FA,
  MARKETPLACE_PREFIX,
  createConnector,
  loadConnectorConfig,
  type MarketplaceId,
  type NormalizedOrder,
  type StoredConnectorConfig,
} from "@/lib/marketplace-connectors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ACTIONS = ["push-products", "push-prices", "sync-orders"] as const;
type SyncAction = (typeof ACTIONS)[number];

const MAX_PRODUCTS_PER_RUN = 200;
const MAX_ORDERS_PER_RUN = 100;

function isMarketplace(v: unknown): v is MarketplaceId {
  return v === "digikala" || v === "basalam";
}

function parseStored(integration: { config: string | null }): StoredConnectorConfig {
  try {
    return integration.config ? (JSON.parse(integration.config) as StoredConnectorConfig) : {};
  } catch {
    return {};
  }
}

function isPrismaUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { code?: unknown }).code === "P2002"
  );
}

/** کد امن برای Party از externalId (فقط حروف/رقم؛ حداکثر ۱۲ کاراکتر انتهایی). */
function partyCodeFrom(prefix: string, externalId: string): string {
  const safe = externalId.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(-12);
  return `${prefix}-${safe || Date.now().toString(36).toUpperCase()}`;
}

/** وضعیت سفارش مارکت‌پلیس → وضعیت مجاز فاکتور. */
function invoiceStatusFor(orderStatus: string): "PAID" | "PENDING" | null {
  const s = (orderStatus || "").toUpperCase();
  if (s.startsWith("CANCEL") || s === "REFUNDED" || s === "RETURNED") return null; // رد
  if (["DELIVERED", "PAID", "SHIPPED", "COMPLETED", "SETTLED"].includes(s)) return "PAID";
  return "PENDING";
}

export async function POST(req: NextRequest) {
  try {
    const tenant = await getTenant(req);
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "احراز هویت الزامی است" },
        { status: 401 }
      );
    }

    // همگام‌سازی سنگین است — سقف ۸ درخواست در دقیقه از هر IP
    const ip = getClientIp(req);
    if (!rateLimit(`mkt-sync:${ip}`, 8, 60_000)) {
      return NextResponse.json(
        { success: false, error: "درخواست بیش از حد؛ لطفاً کمی بعد تلاش کنید" },
        { status: 429 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      marketplace?: unknown;
      action?: unknown;
    };
    if (!isMarketplace(body.marketplace)) {
      return NextResponse.json(
        { success: false, error: "مارکت‌پلیس باید digikala یا basalam باشد" },
        { status: 400 }
      );
    }
    const marketplace = body.marketplace;
    const action = String(body.action ?? "") as SyncAction;
    if (!ACTIONS.includes(action)) {
      return NextResponse.json(
        { success: false, error: "عملیات باید push-products، push-prices یا sync-orders باشد" },
        { status: 400 }
      );
    }

    // ============ بارگذاری اعتبارنامه از Integration ============
    const type = marketplace === "digikala" ? "DIGIKALA" : "BASALAM";
    const integration = await db.integration.findFirst({
      where: { tenantId: tenant.id, type },
    });
    const stored = integration ? parseStored(integration) : {};

    const loaded = loadConnectorConfig(marketplace, stored);
    if (!loaded.ok) {
      const msg =
        loaded.reason === "bad_key"
          ? `کلید API ${MARKETPLACE_FA[marketplace]} قابل بازیابی نیست؛ کلید را دوباره ذخیره کنید`
          : `اتصال ${MARKETPLACE_FA[marketplace]} پیکربندی نشده است؛ ابتدا کلید API را در تب «فروشگاه‌ها و مارکت‌پلیس» ذخیره کنید`;
      return NextResponse.json(
        { success: false, error: msg, errorCode: "CONNECTOR_NOT_CONFIGURED" },
        { status: 400 }
      );
    }

    const connector = createConnector(marketplace, loaded.config);
    const dryRun = loaded.config.dryRun;
    const prefix = MARKETPLACE_PREFIX[marketplace];

    const summary = {
      message: "",
      pushed: 0,
      failed: 0,
      ordersImported: 0,
      ordersSkipped: 0,
      errorsCount: 0,
    };
    const errors: string[] = [];
    let results: Array<Record<string, unknown>> = [];
    // cursor پیشنهادی مارکت‌پلیس پس از sync-orders (فقط در حالت واقعی ذخیره می‌شود)
    let advancedCursor: string | undefined;

    // ============ push-products / push-prices ============
    if (action === "push-products" || action === "push-prices") {
      // کالاهای تنانت + جمع موجودی همه انبارها
      const [products, stockItems] = await Promise.all([
        db.product.findMany({
          where: { tenantId: tenant.id, deletedAt: null },
          orderBy: { createdAt: "asc" },
          take: MAX_PRODUCTS_PER_RUN,
        }),
        db.stockItem.findMany({ where: { tenantId: tenant.id } }),
      ]);

      const stockByProduct = new Map<string, number>();
      for (const si of stockItems) {
        stockByProduct.set(
          si.productId,
          (stockByProduct.get(si.productId) ?? 0) + (si.quantity ?? 0)
        );
      }

      const overflowNote =
        products.length >= MAX_PRODUCTS_PER_RUN
          ? ` (حداکثر ${MAX_PRODUCTS_PER_RUN} کالا در هر اجرا)`
          : "";

      for (const p of products) {
        const stock = Math.max(0, Math.floor(stockByProduct.get(p.id) ?? 0));
        const price = Number(p.salePrice ?? 0); // ریال
        try {
          if (action === "push-products") {
            const r = await connector.pushProduct({
              sku: p.sku,
              title: p.name,
              price,
              stock,
              description: p.description ?? undefined,
              imageUrl: p.imageUrl ?? undefined,
              barcode: p.barcode ?? undefined,
            });
            results.push({ ...r }); // شیء ناشناس → سازگار با Record<string, unknown>
            if (r.success) summary.pushed++;
            else {
              summary.failed++;
              errors.push(`${p.sku}: ${r.error ?? "خطای نامشخص"}`);
            }
          } else {
            const r = await connector.updatePriceStock(p.sku, price, stock);
            results.push({ sku: p.sku, ...r });
            if (r.success) summary.pushed++;
            else {
              summary.failed++;
              errors.push(`${p.sku}: ${r.error ?? "خطای نامشخص"}`);
            }
          }
        } catch (err) {
          summary.failed++;
          const msg = err instanceof Error ? err.message : "خطای نامشخص";
          errors.push(`${p.sku}: ${msg}`);
          results.push({ sku: p.sku, success: false, error: msg });
        }
      }

      summary.errorsCount = errors.length;
      const actionFa =
        action === "push-products" ? "ارسال محصولات" : "همگام‌سازی قیمت و موجودی";
      summary.message =
        dryRun
          ? `${actionFa} ${MARKETPLACE_FA[marketplace]} در حالت آزمایشی انجام شد — ${summary.pushed} کالا شبیه‌سازی شد و هیچ درخواست واقعی ارسال نشد${overflowNote}`
          : `${actionFa} ${MARKETPLACE_FA[marketplace]} کامل شد — ${summary.pushed} موفق، ${summary.failed} ناموفق${overflowNote}`;
    }

    // ============ sync-orders ============
    if (action === "sync-orders") {
      const since = stored.lastOrderCursor || undefined;
      const fetchRes = await connector.fetchOrders(since);
      const fetchError = (fetchRes as { error?: string }).error;
      if (fetchError) {
        return NextResponse.json(
          { success: false, error: fetchError, errorCode: "MARKETPLACE_FETCH_FAILED" },
          { status: 502 }
        );
      }
      // cursor پیشنهادی مارکت‌پلیس
      advancedCursor = fetchRes.nextCursor;

      // شناسه SKU → Product (برای اتصال اقلام به کالا)
      const skuProducts = await db.product.findMany({
        where: { tenantId: tenant.id, deletedAt: null },
        select: { id: true, sku: true },
      });
      const productBySku = new Map(skuProducts.map((p) => [p.sku, p.id]));

      const orders: NormalizedOrder[] = fetchRes.orders.slice(0, MAX_ORDERS_PER_RUN);

      for (const order of orders) {
        try {
          // ۱) سفارش لغو‌شده — وارد نمی‌شود
          const invStatus = invoiceStatusFor(order.status);
          if (!invStatus) {
            summary.ordersSkipped++;
            results.push({
              externalId: order.externalId,
              imported: false,
              skipped: "سفارش لغو/مرجوع شده",
            });
            continue;
          }

          // ۲) حذف تکراری — شماره فاکتور یکتا از externalId
          const invoiceNumber = `${prefix}-${order.externalId}`;
          const duplicate = await db.invoice.findFirst({
            where: { tenantId: tenant.id, number: invoiceNumber },
            select: { id: true },
          });
          if (duplicate) {
            summary.ordersSkipped++;
            results.push({
              externalId: order.externalId,
              imported: false,
              skipped: "قبلاً وارد شده (تکراری)",
            });
            continue;
          }

          // ۳) طرف‌حساب: تطبیق با موبایل → نام؛ در صورت نبود، ایجاد
          let party = null as { id: string } | null;
          if (order.customerPhone) {
            party = await db.party.findFirst({
              where: {
                tenantId: tenant.id,
                OR: [{ mobile: order.customerPhone }, { phone: order.customerPhone }],
              },
              select: { id: true },
            });
          }
          if (!party && order.customerName) {
            party = await db.party.findFirst({
              where: {
                tenantId: tenant.id,
                name: order.customerName,
                type: { in: ["CUSTOMER", "BOTH"] },
              },
              select: { id: true },
            });
          }
          if (!party) {
            let code = partyCodeFrom(prefix, order.externalId);
            try {
              party = await db.party.create({
                data: {
                  tenantId: tenant.id,
                  code,
                  name: order.customerName || `مشتری ${MARKETPLACE_FA[marketplace]}`,
                  type: "CUSTOMER",
                  mobile: order.customerPhone || null,
                  address: order.address || null,
                },
                select: { id: true },
              });
            } catch (err) {
              if (isPrismaUniqueViolation(err)) {
                // برخورد کد طرف‌حساب — پسوند یکتا و تلاش مجدد
                code = `${code}-${Date.now().toString(36).toUpperCase()}`;
                party = await db.party.create({
                  data: {
                    tenantId: tenant.id,
                    code,
                    name: order.customerName || `مشتری ${MARKETPLACE_FA[marketplace]}`,
                    type: "CUSTOMER",
                    mobile: order.customerPhone || null,
                    address: order.address || null,
                  },
                  select: { id: true },
                });
              } else {
                throw err;
              }
            }
          }

          // ۴) اقلام فاکتور — اتصال به Product با SKU (در صورت وجود)
          const itemsData = order.items.map((it) => {
            const productId = it.sku ? productBySku.get(it.sku) ?? null : null;
            const unitPrice = BigInt(Math.max(0, Math.round(it.price))); // ریال
            const total = unitPrice * BigInt(Math.max(1, Math.round(it.qty)));
            return {
              productId,
              description: it.title || it.sku || "قلم سفارش مارکت‌پلیس",
              quantity: Math.max(1, Math.round(it.qty)),
              unitPrice,
              discount: 0,
              taxRate: 0, // قیمت مارکت‌پلیس نهایی است — ارزش‌افزوده دوباره محاسبه نمی‌شود
              taxAmount: BigInt(0),
              total,
            };
          });
          const subtotal = itemsData.reduce((acc, it) => acc + it.total, BigInt(0));

          const orderedAt = new Date(order.orderedAt);
          const invoiceDate = Number.isNaN(orderedAt.getTime()) ? new Date() : orderedAt;

          const invoice = await db.invoice.create({
            data: {
              tenantId: tenant.id,
              number: invoiceNumber,
              type: "SALE",
              partyId: party.id,
              date: invoiceDate,
              dueDate: invoiceDate,
              status: invStatus,
              currency: "IRR",
              exchangeRate: 1,
              paymentType: "CASH", // مارکت‌پلیس تسویه می‌کند — نقدی از نگاه داخلی
              subtotal,
              tax: BigInt(0),
              discount: BigInt(0),
              total: subtotal,
              paidAmount: BigInt(0),
              description: `سفارش ${MARKETPLACE_FA[marketplace]} #${order.externalId} (marketplace-order:${prefix}:${order.externalId})`,
              items: {
                create: itemsData,
              },
            },
            select: { id: true, number: true },
          });

          summary.ordersImported++;
          results.push({
            externalId: order.externalId,
            imported: true,
            invoiceId: invoice.id,
            invoiceNumber: invoice.number,
            partyId: party.id,
            itemCount: itemsData.length,
          });
        } catch (err) {
          if (isPrismaUniqueViolation(err)) {
            // رقابت همزمان روی شماره فاکتور — به‌عنوان تکراری ثبت می‌شود
            summary.ordersSkipped++;
            results.push({
              externalId: order.externalId,
              imported: false,
              skipped: "قبلاً وارد شده (تکراری)",
            });
            continue;
          }
          summary.failed++;
          const msg = err instanceof Error ? err.message : "خطای نامشخص";
          errors.push(`سفارش ${order.externalId}: ${msg}`);
          results.push({ externalId: order.externalId, imported: false, error: msg });
        }
      }

      summary.errorsCount = errors.length;
      summary.message = dryRun
        ? `دریافت سفارش‌های ${MARKETPLACE_FA[marketplace]} در حالت آزمایشی انجام شد — هیچ درخواست واقعی ارسال نشد و چیزی وارد نشد`
        : `دریافت سفارش‌های ${MARKETPLACE_FA[marketplace]} کامل شد — ${summary.ordersImported} فاکتور جدید، ${summary.ordersSkipped} تکراری/رد‌شده، ${summary.failed} خطا`;
    }

    // ============ به‌روزرسانی Integration ============
    if (integration) {
      const nextStored: StoredConnectorConfig = { ...stored };
      if (action === "sync-orders" && !dryRun) {
        // cursor فقط در حالت واقعی جلو می‌رود — در آزمایشی همان می‌ماند
        nextStored.lastOrderCursor = advancedCursor ?? new Date().toISOString();
      }
      await db.integration.update({
        where: { id: integration.id },
        data: {
          config: JSON.stringify(nextStored),
          lastSync: new Date(),
          status: "CONNECTED",
        },
      });
    }

    // لاگ ممیزی — پسوند _SYNC برای آمار فروشگاه (/api/ecommerce/stats)
    await auditLog({
      tenantId: tenant.id,
      action: "MARKETPLACE_SYNC",
      entity: "Integration",
      entityId: integration?.id,
      changes: {
        marketplace,
        action,
        dryRun,
        pushed: summary.pushed,
        failed: summary.failed,
        ordersImported: summary.ordersImported,
        ordersSkipped: summary.ordersSkipped,
        errorsCount: summary.errorsCount,
      },
      req,
    });

    return NextResponse.json({
      success: true,
      marketplace,
      action,
      dryRun,
      summary,
      results,
      errors,
    });
  } catch (error) {
    console.error("Marketplace sync error:", error);
    return NextResponse.json(
      { success: false, error: "خطا در همگام‌سازی مارکت‌پلیس" },
      { status: 500 }
    );
  }
}
