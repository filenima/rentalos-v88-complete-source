"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  CalendarCheck2,
  Boxes,
  Menu,
  X,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
// PERF(speed): prefetch چانک ماژول در لمس اول — قبل از تکمیل کلیک دانلود شروع می‌شود
import { prewarmModule } from "@/lib/module-prewarm";
// حالت کارایی: دستگاه ضعیف/کاهش حرکت → میکرو-انیمیشن‌های لمس/هاور تعطیل
import { usePerfMode } from "@/lib/perf-mode";

export interface MobileMenuItem {
  id: string;
  label: string;
  icon: LucideIcon;
  group: string;
  badge?: string;
}

interface MobileBottomNavProps {
  activeModule: string;
  onNavigate: (id: string) => void;
  onOpenAssistant: () => void;
  /** آیتم‌های کامل منو (برای شیت «منو») — از سایدبار اصلی */
  menuItems?: MobileMenuItem[];
}

/**
 * MobileBottomNav — ناوبری پایین موبایل «اجاره-محور» (Rental OS v6)
 *
 * ساختار تمیز و متعادل: ۴ اسلات + دکمهٔ مرکزی AI
 *   داشبورد | رزروها | (AI) | تجهیزات | منو
 *
 * - دکمهٔ AI بزرگ‌تر و بالاتر (translate-y-[-8px]) با گرادیانت primary
 * - «منو» شیت تمام‌صفحهٔ پایین را با همهٔ ماژول‌ها (گروه‌بندی‌شده) باز می‌کند
 * - پس‌زمینهٔ glassmorphism + safe-area padding برای iOS
 * - آیتم فعال: رنگ primary + نوار زیرین (scaleX — کامپوزیت GPU)
 * - ترتیب آیتم‌ها RTL (راست به چپ)
 */
export function MobileBottomNav({
  activeModule,
  onNavigate,
  onOpenAssistant,
  menuItems = [],
}: MobileBottomNavProps) {
  const { reducedMotion } = usePerfMode();
  const [menuOpen, setMenuOpen] = React.useState(false);

  // ۳ آیتم اصلی کناری + دکمهٔ «منو» — پرکاربردترین‌های کسب‌وکار اجاره در موبایل
  const SIDE_ITEMS: { id: string; label: string; icon: LucideIcon }[] = [
    { id: "dashboard", label: "داشبورد", icon: LayoutDashboard },
    { id: "rental-reservations", label: "رزروها", icon: CalendarCheck2 },
    // دکمه AI در وسط
    { id: "rental-equipment", label: "تجهیزات", icon: Boxes },
  ];

  const handleNav = (id: string) => {
    setMenuOpen(false);
    onNavigate(id);
  };

  return (
    <>
      <nav
        aria-label="ناوبری پایین"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-background/85 backdrop-blur-xl"
        style={{
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
        }}
      >
        <ul className="grid grid-cols-5 h-16">
          {SIDE_ITEMS.map((item, idx) => (
            <React.Fragment key={item.id}>
              {idx === 2 && (
                /* دکمهٔ مرکزی AI */
                <li className="relative flex items-center justify-center">
                  <motion.button
                    type="button"
                    onClick={onOpenAssistant}
                    animate={{ y: -8 }}
                    whileTap={reducedMotion ? undefined : { scale: 0.9, y: -8 }}
                    whileHover={reducedMotion ? undefined : { scale: 1.05, y: -8 }}
                    transition={reducedMotion ? { duration: 0 } : undefined}
                    aria-label="دستیار هوشمند اجاره"
                    className="absolute -top-2 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary/60 text-primary-foreground shadow-lg shadow-primary/30 ring-4 ring-background"
                  >
                    <span
                      className="absolute inset-0 rounded-full bg-primary/40 animate-ping-finite"
                      aria-hidden="true"
                    />
                    <Sparkles className="relative h-6 w-6" />
                  </motion.button>
                  <span className="absolute bottom-1.5 text-[9px] text-muted-foreground">
                    دستیار
                  </span>
                </li>
              )}
              <SideItem
                item={item}
                active={activeModule === item.id}
                onClick={() => onNavigate(item.id)}
                reducedMotion={reducedMotion}
              />
            </React.Fragment>
          ))}
          {/* اسلات چهارم: «منو» — باز کردن شیت همهٔ ماژول‌ها */}
          <SideItem
            item={{ id: "__menu__", label: "منو", icon: activeModule === "__menu__" ? X : Menu }}
            active={menuOpen}
            onClick={() => setMenuOpen(true)}
            reducedMotion={reducedMotion}
          />
        </ul>
      </nav>

      {/* شیت «منو» — همهٔ ماژول‌ها به‌صورت گروه‌بندی‌شده */}
      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.div
              key="menu-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.18 }}
              onClick={() => setMenuOpen(false)}
              className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
              aria-hidden="true"
            />
            <motion.div
              key="menu-sheet"
              role="dialog"
              aria-modal="true"
              aria-label="فهرست همهٔ بخش‌ها"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 380, damping: 38 }
              }
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.6 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 110 || info.velocity.y > 550) setMenuOpen(false);
              }}
              className="lg:hidden fixed bottom-0 inset-x-0 z-50 max-h-[78vh] rounded-t-3xl border-t border-border bg-background shadow-2xl flex flex-col"
              style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 0.75rem)" }}
            >
              {/* دستگیرهٔ درگ + هدر */}
              <div className="pt-2.5 pb-1 px-4 shrink-0">
                <div className="mx-auto h-1.5 w-12 rounded-full bg-muted-foreground/25" />
                <div className="mt-3 flex items-center justify-between">
                  <h2 className="text-base font-bold">همهٔ بخش‌ها</h2>
                  <button
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    aria-label="بستن"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-muted-foreground transition-transform active:scale-90"
                  >
                    <X className="h-4.5 w-4.5" />
                  </button>
                </div>
              </div>

              {/* محتوای اسکرول‌شونده */}
              <div className="overflow-y-auto overscroll-contain px-4 pt-2 flex-1">
                {groupMenuItems(menuItems).map(([group, items]) => (
                  <div key={group} className="mb-4">
                    <p className="mb-2 text-[11px] font-semibold text-muted-foreground">
                      {group}
                    </p>
                    <div className="grid grid-cols-4 gap-2">
                      {items.map((item) => {
                        const Icon = item.icon;
                        const active = activeModule === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleNav(item.id)}
                            onPointerDown={() => prewarmModule(item.id)}
                            aria-current={active ? "page" : undefined}
                            className={`relative flex flex-col items-center gap-1.5 rounded-2xl border px-1 py-3 transition-colors active:scale-95 ${
                              active
                                ? "border-primary/40 bg-primary/10 text-primary"
                                : "border-transparent bg-muted/50 text-foreground/80"
                            }`}
                          >
                            <Icon className="h-5.5 w-5.5" />
                            <span className="line-clamp-2 text-center text-[10px] leading-tight">
                              {item.label}
                            </span>
                            {item.badge ? (
                              <span className="absolute -top-1.5 start-1.5 rounded-full bg-primary px-1.5 py-px text-[8px] font-bold text-primary-foreground">
                                {item.badge}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

/** گروه‌بندی آیتم‌ها با حفظ ترتیب اولین ظهور گروه */
function groupMenuItems(items: MobileMenuItem[]): [string, MobileMenuItem[]][] {
  const groups = new Map<string, MobileMenuItem[]>();
  for (const item of items) {
    const list = groups.get(item.group) ?? [];
    list.push(item);
    groups.set(item.group, list);
  }
  return [...groups.entries()];
}

// ============ Side item (داخلی) ============
function SideItem({
  item,
  active,
  onClick,
  reducedMotion,
}: {
  item: { id: string; label: string; icon: LucideIcon };
  active: boolean;
  onClick: () => void;
  reducedMotion: boolean;
}) {
  const Icon = item.icon;
  return (
    <li className="flex relative">
      <button
        type="button"
        onClick={onClick}
        onPointerDown={() => {
          if (item.id !== "__menu__") prewarmModule(item.id);
        }}
        aria-current={active ? "page" : undefined}
        aria-label={item.label}
        className="relative flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 transition-colors"
      >
        <motion.div
          animate={{
            scale: active ? 1.1 : 1,
            y: active ? -1 : 0,
          }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { type: "spring", stiffness: 320, damping: 18 }
          }
        >
          <Icon
            className={`h-5 w-5 transition-colors ${
              active ? "text-primary" : "text-muted-foreground"
            }`}
          />
        </motion.div>
        <span
          className={`text-[10px] leading-none transition-colors ${
            active ? "text-primary font-medium" : "text-muted-foreground"
          }`}
        >
          {item.label}
        </span>
        {/* نوار فعال در پایین — scaleX (کامپوزیت GPU) */}
        <motion.span
          className="absolute bottom-0 h-0.5 w-7 rounded-full bg-primary"
          style={{ transformOrigin: "right center" }}
          initial={false}
          animate={{
            opacity: active ? 1 : 0,
            scaleX: active ? 1 : 0,
          }}
          transition={{ duration: reducedMotion ? 0 : 0.2 }}
        />
      </button>
    </li>
  );
}
