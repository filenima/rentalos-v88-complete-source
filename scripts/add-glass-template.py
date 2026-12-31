#!/usr/bin/env python3
"""Add a 6th flagship storefront template: «glass» (شیشه‌ای مدرن ۲۰۲۶).
- New component GlassShowcaseTemplate in components/storefront/templates.tsx
- Registered in lib/storefront.ts STOREFRONT_TEMPLATES
- Wired in StorefrontTemplateRenderer
"""
REG = "/home/z/my-project/lib/storefront.ts"
TPL = "/home/z/my-project/components/storefront/templates.tsx"

# ---- 1) register in lib/storefront.ts ----
s = open(REG, encoding="utf-8").read()
if 'id: "glass"' not in s:
    anchor = '''  {
    id: "retail",
    label: "خرده‌فروشی شاد",
    description: "پرنور و پرانرژی با نوار پیشنهاد ویژه — مناسب پوشاک و اسباب‌بازی",
  },
];'''
    new = '''  {
    id: "retail",
    label: "خرده‌فروشی شاد",
    description: "پرنور و پرانرژی با نوار پیشنهاد ویژه — مناسب پوشاک و اسباب‌بازی",
  },
  {
    id: "glass",
    label: "شیشه‌ای مدرن (ویترین اجاره)",
    description: "گلس‌مورفیسم ۲۰۲۶ با هیرو گرادیانی، چیپ دسته‌بندی و کارت‌های شیشه‌ای — پیشنهاد ما برای ویترین اجاره تجهیزات",
  },
];'''
    assert anchor in s
    s = s.replace(anchor, new, 1)
    open(REG, "w", encoding="utf-8").write(s)
    print("storefront.ts registered")

# ---- 2) component ----
t = open(TPL, encoding="utf-8").read()
if "GlassShowcaseTemplate" not in t:
    component = '''
/* ═══════════════ ۶) قالب شیشه‌ای مدرن (glass) — ویترین اجاره ۲۰۲۶ ═══════════════ */
export function GlassShowcaseTemplate(props: TemplateProps) {
  const { shop, products, accentBg } = props;
  const { reducedMotion } = usePerfMode();
  const categories = React.useMemo(() => {
    const set = new Map<string, number>();
    for (const p of products) {
      const cat = (p as unknown as { category?: string }).category?.trim();
      if (cat) set.set(cat, (set.get(cat) ?? 0) + 1);
    }
    return [...set.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [products]);

  return (
    <div className="flex min-h-screen flex-col bg-[#f4f7f6] text-slate-900 dark:bg-[#0a0f0e] dark:text-slate-100" dir="rtl">
      {/* هدر شیشه‌ای */}
      <header className="sticky top-0 z-30 border-b border-white/40 bg-white/60 backdrop-blur-xl dark:border-white/10 dark:bg-white/5">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-lg"
              style={accentBg}
            >
              <StoreIcon className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-base font-extrabold sm:text-lg">{shop.title}</span>
          </div>
          <div className="flex items-center gap-2">
            <HeaderAccountButton
              customerName={props.customerName}
              onOpenAuth={props.onOpenAuth}
              onOpenOrders={props.onOpenOrders}
            />
            <HeaderCartButton count={props.cartCount} onOpen={props.onOpenCart} accentBg={accentBg} />
          </div>
        </div>
      </header>

      {/* هیرو گرادیانی + کارت شیشه‌ای مشخصات */}
      <section className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 15% 20%, rgba(16,185,129,0.28), transparent 42%), radial-gradient(circle at 85% 10%, rgba(14,165,233,0.22), transparent 40%), radial-gradient(circle at 60% 90%, rgba(245,158,11,0.16), transparent 45%)",
          }}
          aria-hidden="true"
        />
        <div className="relative mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-20">
          <Badge variant="outline" className="mb-4 border-slate-900/15 bg-white/50 text-slate-700 backdrop-blur dark:border-white/15 dark:bg-white/10 dark:text-slate-200">
            ویترین رسمی اجاره • {shop.tenantName}
          </Badge>
          <h1 className="max-w-3xl text-2xl font-black leading-relaxed sm:text-4xl sm:leading-[1.35]">
            {shop.title}
          </h1>
          {shop.description ? (
            <p className="mt-4 max-w-2xl text-sm leading-8 text-slate-600 dark:text-slate-300 sm:text-base sm:leading-9">
              {shop.description}
            </p>
          ) : null}
          <div className="mt-7 grid gap-3 sm:grid-cols-3">
            {[
              { icon: ShieldCheck, title: "ودیعه و قرارداد شفاف", desc: "شرایط اجاره از پیش مشخص" },
              { icon: Truck, title: "تحویل و نصب سریع", desc: "هماهنگی زمان تحویل آنلاین" },
              { icon: Phone, title: "پشتیبانی مستقیم", desc: shop.phone ? toPersianDigits(shop.phone) : "۷ روز هفته" },
            ].map((f) => (
              <div
                key={f.title}
                className="rounded-2xl border border-white/50 bg-white/55 p-4 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-white/[0.07]"
              >
                <f.icon className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <p className="mt-2 text-sm font-extrabold">{f.title}</p>
                <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* چیپ دسته‌بندی‌ها (اگر محصول دسته داشته باشد) */}
      {categories.length > 0 ? (
        <div className="sticky top-[57px] z-20 border-b border-slate-900/5 bg-[#f4f7f6]/85 py-2.5 backdrop-blur-lg dark:border-white/5 dark:bg-[#0a0f0e]/85">
          <div className="mx-auto flex w-full max-w-6xl gap-2 overflow-x-auto px-4 sm:px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {categories.map(([cat, n]) => (
              <span
                key={cat}
                className="shrink-0 rounded-full border border-slate-900/10 bg-white/70 px-3.5 py-1.5 text-xs font-bold text-slate-700 dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
              >
                {cat} <span className="text-slate-400">({toPersianDigits(n)})</span>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {/* شبکهٔ کالاها — کارت‌های شیشه‌ای */}
      <section className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-5 flex items-end justify-between">
          <h2 className="text-xl font-black sm:text-2xl">تجهیزات قابل اجاره</h2>
          <span className="text-sm text-slate-500 dark:text-slate-400">{toPersianDigits(products.length)} قلم</span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {products.map((p) => (
            <article
              key={p.id}
              className={`group flex flex-col overflow-hidden rounded-2xl border border-white/60 bg-white/65 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-white/[0.06] ${
                reducedMotion ? "" : "transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
              }`}
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-slate-100 dark:bg-slate-800">
                <ProductImageFrame
                  src={p.imageUrl}
                  alt={p.name}
                  className={reducedMotion ? "" : "transition-transform duration-500 group-hover:scale-105"}
                />
              </div>
              <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
                <h3 className="line-clamp-2 text-sm font-bold leading-6 sm:text-[15px]">{p.name}</h3>
                {p.description ? (
                  <p className="line-clamp-2 hidden text-xs leading-5 text-slate-500 dark:text-slate-400 sm:block">
                    {p.description}
                  </p>
                ) : null}
                <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                  <span className="text-sm font-black text-emerald-700 dark:text-emerald-300">
                    {rialToTomanLabel(p.priceRial)}
                  </span>
                  <StockBadge p={p} />
                </div>
                <Button
                  size="sm"
                  className="w-full rounded-xl"
                  disabled={!p.inStock}
                  onClick={() => props.onAddToCart(p)}
                  style={accentBg}
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  {props.qtyOf(p.id) > 0 ? `در سبد (${toPersianDigits(props.qtyOf(p.id))})` : "افزودن به سبد"}
                </Button>
              </div>
            </article>
          ))}
        </div>
        {products.length === 0 ? (
          <p className="py-16 text-center text-slate-500 dark:text-slate-400">
            فعلاً تجهیزی برای نمایش ثبت نشده است.
          </p>
        ) : null}
      </section>

      <ShopFooter shop={shop} accentBg={accentBg} />
    </div>
  );
}

'''
    anchor = "export function StorefrontTemplateRenderer(props: TemplateProps) {"
    assert anchor in t
    t = t.replace(anchor, component + anchor, 1)
    # renderer case
    t = t.replace(
        '    case "retail":\n      return <RetailBrightTemplate {...props} />;',
        '    case "retail":\n      return <RetailBrightTemplate {...props} />;\n    case "glass":\n      return <GlassShowcaseTemplate {...props} />;',
        1,
    )
    open(TPL, "w", encoding="utf-8").write(t)
    print("templates.tsx updated")
else:
    print("already present")
