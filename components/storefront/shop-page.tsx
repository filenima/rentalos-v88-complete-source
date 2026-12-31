"use client";

// ============ فروشگاه آنلاین (R15-C) — کامپوننت اصلی صفحه عمومی ============
// سبد خرید (باتم‌شیت موبایل / دراور دسکتاپ) + تسویه + پرداخت کارت‌به‌کارت +
// آپلود رسید + حساب مشتری و سفارش‌های من. رندر قالب بر اساس انتخاب مالک.

import * as React from "react";
import {
  ShoppingBag,
  Loader2,
  Trash2,
  Minus,
  Plus,
  Copy,
  Check,
  CreditCard,
  Upload,
  FileImage,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Info,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { toPersianDigits, formatJalaliDayLabel } from "@/lib/persian";
import {
  rialToTomanLabel,
  STOREFRONT_ORDER_STATUS_FA,
  storefrontOrderStatusColor,
  normalizeCardNumber,
  type StorefrontProductDTO,
  type StorefrontShopDTO,
} from "@/lib/storefront";
import { StorefrontTemplateRenderer } from "@/components/storefront/templates";
import {
  CustomerAuthDialog,
  type SfCustomerSession,
} from "@/components/storefront/customer-auth-dialog";
import { OrdersHistoryDialog } from "@/components/storefront/orders-history-dialog";

interface ShopPageProps {
  slug: string;
  initialShop: StorefrontShopDTO;
  initialProducts: StorefrontProductDTO[];
}

interface CartItem {
  productId: string;
  name: string;
  priceRial: string;
  imageUrl: string | null;
  qty: number;
}

type CheckoutStep = "cart" | "form" | "payment" | "done";

interface CreatedOrder {
  id: string;
  totalRial: string;
  status: string;
  payment: {
    cardNumber: string | null;
    cardHolderName: string | null;
    cardImage: string | null;
  };
}

export function ShopPage({ slug, initialShop, initialProducts }: ShopPageProps) {
  const { toast } = useToast();
  const isMobile = useIsMobile();

  const [products] = React.useState<StorefrontProductDTO[]>(initialProducts);
  const [cart, setCart] = React.useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = React.useState(false);
  const [step, setStep] = React.useState<CheckoutStep>("cart");

  // فرم تسویه
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [note, setNote] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  // سفارش ساخته‌شده + رسید
  const [createdOrder, setCreatedOrder] = React.useState<CreatedOrder | null>(null);
  const [receiptFile, setReceiptFile] = React.useState<File | null>(null);
  const [receiptNote, setReceiptNote] = React.useState("");
  const [uploading, setUploading] = React.useState(false);

  // حساب مشتری
  const [authOpen, setAuthOpen] = React.useState(false);
  const [ordersOpen, setOrdersOpen] = React.useState(false);
  const [customer, setCustomer] = React.useState<SfCustomerSession | null>(null);

  const [copied, setCopied] = React.useState(false);

  // بازیابی سبد از localStorage (per-slug) + بررسی نشست مشتری
  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(`sf_cart_${slug}`);
      if (raw) {
        const parsed = JSON.parse(raw) as CartItem[];
        if (Array.isArray(parsed)) setCart(parsed.filter((i) => i && i.productId && i.qty > 0).slice(0, 50));
      }
    } catch {
      /* ignore */
    }
  }, [slug]);

  React.useEffect(() => {
    try {
      window.localStorage.setItem(`sf_cart_${slug}`, JSON.stringify(cart));
    } catch {
      /* ignore */
    }
  }, [cart, slug]);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/storefront/${encodeURIComponent(slug)}/customer/me`, { cache: "no-store" });
        if (res.ok) {
          const json = await res.json().catch(() => null);
          if (!cancelled && json?.success && json.customer) {
            setCustomer(json.customer as SfCustomerSession);
          }
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  // مشتری واردشده → پیش‌پر شدن فرم تسویه
  React.useEffect(() => {
    if (customer) {
      setName((prev) => prev || customer.name);
      setEmail((prev) => prev || customer.email);
    }
  }, [customer]);

  const accentBg = React.useMemo<React.CSSProperties | undefined>(() => {
    return initialShop.accentColor
      ? { backgroundColor: initialShop.accentColor, color: "#ffffff" }
      : undefined;
  }, [initialShop.accentColor]);

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  const cartTotalRial = cart.reduce((s, i) => s + BigInt(i.priceRial) * BigInt(i.qty), 0n);
  const qtyOf = React.useCallback((productId: string) => cart.find((i) => i.productId === productId)?.qty ?? 0, [cart]);

  function addToCart(p: StorefrontProductDTO) {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === p.id);
      if (existing) {
        if (existing.qty >= 99) return prev;
        return prev.map((i) => (i.productId === p.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { productId: p.id, name: p.name, priceRial: p.priceRial, imageUrl: p.imageUrl, qty: 1 }];
    });
    toast({ title: "به سبد اضافه شد", description: p.name, duration: 1500 });
  }

  function changeQty(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((i) => (i.productId === productId ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  }

  function removeItem(productId: string) {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  }

  function openCart() {
    // اگر جریان قبلی تمام شده، از سبد خالی شروع می‌کنیم
    setStep((s) => (s === "done" ? "cart" : s));
    setCartOpen(true);
  }

  function resetCheckout() {
    setStep("cart");
    setCreatedOrder(null);
    setReceiptFile(null);
    setReceiptNote("");
  }

  function closeCart() {
    setCartOpen(false);
    // اگر سفارش تمام شده، در باز شدن بعدی از سبد خالی شروع شود
    setTimeout(() => {
      if (step === "done") resetCheckout();
    }, 300);
  }

  async function submitOrder(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/storefront/${encodeURIComponent(slug)}/order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: name,
          customerPhone: phone || undefined,
          customerEmail: email,
          note: note || undefined,
          items: cart.map((i) => ({ productId: i.productId, qty: i.qty })),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        toast({ title: "ثبت سفارش ناموفق", description: json?.error || "اطلاعات فرم را بررسی کنید", variant: "destructive" });
        return;
      }
      setCreatedOrder({
        id: json.orderId,
        totalRial: json.totalRial,
        status: json.status,
        payment: json.payment ?? { cardNumber: null, cardHolderName: null, cardImage: null },
      });
      setStep("payment");
      toast({ title: "سفارش ثبت شد", description: "اکنون مبلغ را کارت‌به‌کارت واریز و رسید را ارسال کنید" });
    } catch {
      toast({ title: "خطای شبکه", description: "اتصال اینترنت را بررسی کنید", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }

  async function uploadReceipt(e: React.FormEvent) {
    e.preventDefault();
    if (!createdOrder) return;
    if (!receiptFile) {
      toast({ title: "تصویر رسید لازم است", description: "اسکرین‌شات یا عکس رسید واریزی را انتخاب کنید", variant: "destructive" });
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("orderId", createdOrder.id);
      fd.set("receipt", receiptFile);
      if (receiptNote.trim()) fd.set("note", receiptNote.trim());
      const res = await fetch(`/api/storefront/${encodeURIComponent(slug)}/receipt`, {
        method: "POST",
        body: fd,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        toast({ title: "ارسال رسید ناموفق", description: json?.error || "دوباره تلاش کنید", variant: "destructive" });
        return;
      }
      setStep("done");
      setCart([]); // سبد پاک شود — سفارش ثبت نهایی است
      toast({ title: "رسید شما ارسال شد", description: "سفارش در انتظار تأیید مالک فروشگاه است" });
    } catch {
      toast({ title: "خطای شبکه", description: "اتصال اینترنت را بررسی کنید", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  }

  async function copyCardNumber() {
    const digits = normalizeCardNumber(createdOrder?.payment.cardNumber ?? initialShop.cardNumber ?? "");
    if (!digits) return;
    try {
      await navigator.clipboard.writeText(digits);
    } catch {
      // fallback مرورگرهای قدیمی
      try {
        const ta = document.createElement("textarea");
        ta.value = digits;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        toast({ title: "کپی نشد", description: "شماره کارت را دستی یادداشت کنید", variant: "destructive" });
        return;
      }
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: "شماره کارت کپی شد", description: "مبلغ را واریز و رسید را ارسال کنید" });
  }

  const sheetSide: "bottom" | "left" = isMobile ? "bottom" : "left";

  /* ───────── رندر محتوای دراور سبد ───────── */
  function renderCartContent() {
    if (step === "cart") {
      return (
        <div className="flex flex-col gap-3">
          {cart.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">سبد خرید شما خالی است — از کالاها انتخاب کنید.</p>
          ) : (
            <>
              <ul className="space-y-2" role="list">
                {cart.map((item) => (
                  <li key={item.productId} className="flex items-center gap-3 rounded-xl border bg-card p-2.5">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-muted">
                      {item.imageUrl ? (
                        // آپلود کاربر
                        <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" loading="lazy" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <ShoppingBag className="h-5 w-5 text-muted-foreground/60" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{item.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{rialToTomanLabel(item.priceRial)}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => changeQty(item.productId, -1)}
                        aria-label={`کاهش ${item.name}`}
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <span className="w-7 text-center text-sm font-bold tabular-nums">{toPersianDigits(item.qty)}</span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => changeQty(item.productId, 1)}
                        aria-label={`افزایش ${item.name}`}
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-red-500 hover:text-red-600"
                        onClick={() => removeItem(item.productId)}
                        aria-label={`حذف ${item.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
              <Separator />
              <div className="flex items-center justify-between text-sm font-bold">
                <span>جمع کل ({toPersianDigits(cartCount)} قلم)</span>
                <span className="tabular-nums text-primary">{rialToTomanLabel(cartTotalRial.toString())}</span>
              </div>
              <Button
                className="w-full gap-2 rounded-xl"
                size="lg"
                style={accentBg}
                onClick={() => setStep("form")}
              >
                ادامه و ثبت سفارش
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </Button>
            </>
          )}
        </div>
      );
    }

    if (step === "form") {
      return (
        <form onSubmit={submitOrder} className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setStep("cart")} className="gap-1">
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
              بازگشت به سبد
            </Button>
          </div>
          <div className="rounded-xl border bg-muted/50 p-3 text-sm">
            <p className="font-semibold">
              جمع سفارش: <span className="tabular-nums text-primary">{rialToTomanLabel(cartTotalRial.toString())}</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {toPersianDigits(cartCount)} قلم از {toPersianDigits(cart.length)} کالا
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="sf-co-name">نام و نام خانوادگی *</Label>
            <Input id="sf-co-name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} placeholder="مثلاً: مریم احمدی" autoComplete="name" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sf-co-phone">شماره تماس (اختیاری)</Label>
            <Input id="sf-co-phone" type="tel" inputMode="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09123456789" autoComplete="tel" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sf-co-email">ایمیل *</Label>
            <Input id="sf-co-email" type="email" inputMode="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" autoComplete="email" />
            {!customer ? (
              <p className="text-xs leading-5 text-muted-foreground">
                برای پیگیری سفارش‌های بعدی می‌توانید{" "}
                <button type="button" className="font-medium text-primary hover:underline" onClick={() => setAuthOpen(true)}>
                  حساب مشتری بسازید
                </button>
                .
              </p>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="sf-co-note">یادداشت سفارش (اختیاری)</Label>
            <Textarea id="sf-co-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} placeholder="مثلاً: آدرس یا توضیح ارسال" />
          </div>
          <Button type="submit" className="w-full gap-2 rounded-xl" size="lg" style={accentBg} disabled={submitting || cart.length === 0}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <CreditCard className="h-4 w-4" aria-hidden="true" />}
            ثبت سفارش و مشاهده اطلاعات پرداخت
          </Button>
        </form>
      );
    }

    if (step === "payment" && createdOrder) {
      return (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setStep("form")} className="gap-1" disabled={submitting}>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
              بازگشت به فرم
            </Button>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-muted/60 px-3 py-2 text-xs leading-6">
            <Info className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            سفارش شما با کد {toPersianDigits(createdOrder.id.slice(-6).toUpperCase())} ثبت شد — مبلغ را کارت‌به‌کارت واریز کنید:
          </div>

          <div className="rounded-2xl border-2 border-primary/30 bg-primary/5 p-4 text-center">
            <p className="flex items-center justify-center gap-2 text-sm font-semibold text-muted-foreground">
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              مبلغ قابل پرداخت
            </p>
            <p className="mt-2 text-2xl font-black tabular-nums text-primary">
              {rialToTomanLabel(createdOrder.totalRial)}
            </p>
          </div>

          {createdOrder.payment.cardNumber ? (
            <div className="rounded-2xl border p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">شماره کارت فروشگاه</p>
                <Button variant="outline" size="sm" className="gap-1.5 rounded-full" onClick={copyCardNumber}>
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      کپی شد
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      کپی شماره کارت
                    </>
                  )}
                </Button>
              </div>
              <p dir="ltr" className="mt-3 select-all text-center text-xl font-black tracking-[0.12em] tabular-nums sm:text-2xl">
                {createdOrder.payment.cardNumber}
              </p>
              {createdOrder.payment.cardHolderName ? (
                <p className="mt-2 text-center text-sm text-muted-foreground">
                  به نام: {createdOrder.payment.cardHolderName}
                </p>
              ) : null}
              {createdOrder.payment.cardImage ? (
                <div className="mt-4 overflow-hidden rounded-xl border">
                  {/* تصویر کارت آپلودی مالک */}
                  <img
                    src={createdOrder.payment.cardImage}
                    alt="تصویر کارت بانکی فروشگاه"
                    loading="lazy"
                    className="max-h-48 w-full object-contain bg-muted"
                  />
                </div>
              ) : null}
            </div>
          ) : (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm leading-7 text-amber-900 dark:border-amber-500/50 dark:bg-amber-500/10 dark:text-amber-300">
              فروشگاه هنوز اطلاعات کارت بانکی ثبت نکرده است. لطفاً
              {initialShop.phone ? ` با شماره ${toPersianDigits(initialShop.phone)} ` : " با فروشگاه "}
              هماهنگ کنید.
            </div>
          )}

          <Separator />

          <form onSubmit={uploadReceipt} className="flex flex-col gap-3">
            <Label className="flex items-center gap-2 text-sm font-semibold">
              <Upload className="h-4 w-4 text-primary" aria-hidden="true" />
              ارسال رسید پرداخت
            </Label>
            <label
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition-colors hover:border-primary/60 hover:bg-primary/5"
            >
              <FileImage className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
              {receiptFile ? (
                <span className="text-sm font-medium">
                  {receiptFile.name}
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    {toPersianDigits(Math.round(receiptFile.size / 1024))} کیلوبایت — برای تغییر دوباره انتخاب کنید
                  </span>
                </span>
              ) : (
                <span className="text-sm text-muted-foreground">
                  اسکرین‌شات یا عکس رسید واریزی را اینجا بگذارید (PNG، JPG، WebP — حداکثر ۸ مگابایت)
                </span>
              )}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="sr-only"
                onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                aria-label="انتخاب تصویر رسید"
              />
            </label>
            <Textarea
              value={receiptNote}
              onChange={(e) => setReceiptNote(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="یادداشت برای فروشگاه (اختیاری) — مثلاً: ساعت واریز یا شماره پیگیری"
              aria-label="یادداشت رسید"
            />
            <Button type="submit" className="w-full gap-2 rounded-xl" size="lg" style={accentBg} disabled={uploading || !receiptFile}>
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
              ارسال رسید و تکمیل سفارش
            </Button>
          </form>
        </div>
      );
    }

    // step === "done"
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
          <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
        </span>
        <h3 className="text-lg font-bold">سفارش شما ثبت نهایی شد</h3>
        <p className="text-sm leading-7 text-muted-foreground">
          کد سفارش: <span className="font-bold tabular-nums">{toPersianDigits(createdOrder?.id.slice(-6).toUpperCase() ?? "")}</span>
          <br />
          {createdOrder ? formatJalaliDayLabel(new Date().toISOString()) : null}
        </p>
        {createdOrder ? (
          <Badge variant="outline" className={storefrontOrderStatusColor(createdOrder.status)}>
            {STOREFRONT_ORDER_STATUS_FA[createdOrder.status] ?? createdOrder.status}
          </Badge>
        ) : null}
        <p className="text-xs leading-6 text-muted-foreground">
          پس از بررسی رسید توسط مالک فروشگاه، وضعیت سفارش به «تأیید شده» تغییر می‌کند. برای پیگیری، وارد حساب مشتری شوید.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {!customer ? (
            <Button variant="outline" className="gap-2 rounded-full" onClick={() => setAuthOpen(true)}>
              ساخت حساب برای پیگیری
            </Button>
          ) : (
            <Button variant="outline" className="gap-2 rounded-full" onClick={() => setOrdersOpen(true)}>
              مشاهده سفارش‌های من
            </Button>
          )}
          <Button
            className="gap-2 rounded-full"
            style={accentBg}
            onClick={() => {
              resetCheckout();
              setCartOpen(false);
            }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
            بستن
          </Button>
        </div>
      </div>
    );
  }

  const sheetTitle =
    step === "cart"
      ? "سبد خرید"
      : step === "form"
        ? "ثبت سفارش"
        : step === "payment"
          ? "پرداخت کارت‌به‌کارت"
          : "سفارش ثبت شد";

  return (
    <div
      style={initialShop.accentColor ? ({ ["--sf-accent" as string]: initialShop.accentColor } as React.CSSProperties) : undefined}
    >
      <StorefrontTemplateRenderer
        shop={initialShop}
        products={products}
        cartCount={cartCount}
        qtyOf={qtyOf}
        onAddToCart={addToCart}
        onOpenCart={openCart}
        onOpenAuth={() => setAuthOpen(true)}
        customerName={customer?.name ?? null}
        onOpenOrders={() => setOrdersOpen(true)}
        accentBg={accentBg}
      />

      {/* نوار سبد موبایل — باتم‌بار ثابت با رعایت safe-area */}
      {cartCount > 0 && step !== "done" ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
          <Button className="w-full gap-2 rounded-2xl shadow-lg" size="lg" style={accentBg} onClick={() => setCartOpen(true)}>
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            <span>سبد خرید ({toPersianDigits(cartCount)} قلم)</span>
            <span className="mr-auto tabular-nums font-bold">{rialToTomanLabel(cartTotalRial.toString())}</span>
          </Button>
        </div>
      ) : null}

      <Sheet open={cartOpen} onOpenChange={(o) => (o ? setCartOpen(true) : closeCart())}>
        <SheetContent side={sheetSide} className="flex w-full flex-col gap-0 sm:max-w-md" dir="rtl">
          <SheetHeader className="pb-3">
            <SheetTitle className="flex items-center gap-2">
              <ShoppingBag className="h-5 w-5 text-primary" aria-hidden="true" />
              {sheetTitle}
            </SheetTitle>
            <SheetDescription>
              {step === "payment"
                ? "مبلغ را به کارت فروشگاه واریز و تصویر رسید را ارسال کنید"
                : step === "done"
                  ? "وضعیت سفارش را در «سفارش‌های من» پیگیری کنید"
                  : `${toPersianDigits(cartCount)} قلم در سبد — ${toPersianDigits(products.length)} کالا موجود در فروشگاه`}
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-4 pb-6">{renderCartContent()}</div>
        </SheetContent>
      </Sheet>

      <CustomerAuthDialog
        open={authOpen}
        onOpenChange={setAuthOpen}
        slug={slug}
        onLoggedIn={(c) => setCustomer(c)}
        prefill={{ name, email, phone }}
      />
      <OrdersHistoryDialog open={ordersOpen} onOpenChange={setOrdersOpen} slug={slug} />
    </div>
  );
}
