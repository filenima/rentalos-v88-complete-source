"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/* ============================================================
 * components/landing-v8/mobile-snap-grid.tsx (v78 / m-carousel)
 * ============================================================
 * گرید دو-حالته:
 *  • دسکتاپ (sm به بالا): همان grid عادی با gridClassName —
 *    بدون هیچ تغییر ظاهری نسبت به گرید استاندارد.
 *  • موبایل: کاروسل اسکرول افقی با snap — هر کارت دقیقاً
 *    cardMinWidth عرض دارد، مرورگر روی کارت می‌ایستد (scroll-snap)
 *    و ارتفاع صفحهٔ موبایل بسیار کوتاه‌تر می‌ماند (به‌جای
 *    ستون‌بندی طولانیِ غیرقابل‌اسکن).
 *  • label → عنوان بخش برای screen reader + aria-label ناحیه.
 *  • showHint → راهنمای «اسکرول افقی» فقط در موبایل.
 *  • دکمه‌های پیکان (فقط موبایل): اسکرول نرم به کارت قبل/بعد.
 * ============================================================ */

interface MobileSnapGridProps {
  /** کلاس grid دسکتاپ — در sm به بالا عیناً اعمال می‌شود */
  gridClassName?: string;
  /** عنوان بخش — برای aria و برچسب کاروسل */
  label?: string;
  /** عرض هر کارت در موبایل (مثلاً "84vw") */
  cardMinWidth?: string;
  /** کلاس ظرف بیرونی */
  className?: string;
  /** فاصلهٔ کارت‌ها در حالت موبایل (مثلاً "gap-3.5") */
  gap?: string;
  /** نمایش راهنمای اسکرول افقی موبایل (پیش‌فرض: بله) */
  showHint?: boolean;
  children: React.ReactNode;
}

export function MobileSnapGrid({
  gridClassName = "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3",
  label,
  cardMinWidth = "84vw",
  className = "",
  gap = "gap-4",
  showHint = true,
  children,
}: MobileSnapGridProps) {
  const scrollerRef = React.useRef<HTMLDivElement | null>(null);
  const [canPrev, setCanPrev] = React.useState(false);
  const [canNext, setCanNext] = React.useState(false);

  const updateArrows = React.useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft < -8);
    setCanNext(Math.abs(el.scrollLeft) + el.clientWidth < el.scrollWidth - 8);
  }, []);

  React.useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    updateArrows();
    el.addEventListener("scroll", updateArrows, { passive: true });
    window.addEventListener("resize", updateArrows);
    return () => {
      el.removeEventListener("scroll", updateArrows);
      window.removeEventListener("resize", updateArrows);
    };
  }, [updateArrows]);

  const scrollByCards = (dir: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const cardW = el.firstElementChild instanceof HTMLElement ? el.firstElementChild.offsetWidth : el.clientWidth * 0.8;
    // RTL: کارت‌های بعدی سمت چپ‌اند → scrollLeft منفی می‌شود
    el.scrollBy({ left: dir * -cardW - dir * 12, behavior: "smooth" });
  };

  return (
    <div className={className}>
      {/* سربرگ موبایل: عنوان + پیکان‌ها */}
      {label && (
        <div className="mb-3 flex items-center justify-between sm:hidden">
          <span className="text-[13px] font-extrabold text-foreground/80">{label}</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollByCards(-1)}
              disabled={!canPrev}
              aria-label="اسکرول به قبلی"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-foreground/70 transition-all disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCards(1)}
              disabled={!canNext}
              aria-label="اسکرول به بعدی"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-foreground/70 transition-all disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* موبایل: کاروسل اسنپ افقی */}
      <div
        ref={scrollerRef}
        role={label ? "group" : undefined}
        aria-label={label}
        dir="rtl"
        className={`-mx-4 flex overflow-x-auto px-4 pb-2 sm:hidden ${gap} [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
        style={{ scrollSnapType: "x mandatory" }}
      >
        {React.Children.map(children, (child) =>
          React.isValidElement(child) ? (
            <div
              style={{ minWidth: cardMinWidth, scrollSnapAlign: "start" }}
              className="shrink-0"
            >
              {child}
            </div>
          ) : (
            child
          )
        )}
      </div>

      {/* دسکتاپ: گرید عادی */}
      <div className={`hidden sm:grid ${gridClassName}`}>{children}</div>

      {showHint && (
        <p className="mt-2 flex items-center gap-1 text-[10.5px] font-semibold text-muted-foreground/70 sm:hidden">
          <ChevronLeft className="h-3 w-3 animate-pulse" />
          برای دیدن همه، به چپ اسکرول کنید
        </p>
      )}
    </div>
  );
}
