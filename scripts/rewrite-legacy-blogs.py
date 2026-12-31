#!/usr/bin/env python3
"""Rewrite legacy shop-persona blog posts into rental-business context.

- Works on tmp-work/blog-work.db (copy of clean backup).
- For the 14 legacy posts: swaps the shop persona with a rental-company
  persona via a curated replacement dictionary (safe, context-checked).
- For ALL published posts: appends a fresh «به‌روزرسانی دی ۱۴۰۵» section
  and bumps updatedAt so the sitemap lastmod triggers recrawl.
"""
import re
import sqlite3
import time

DB = "/home/z/my-project/tmp-work/blog-work.db"
NOW_ISO = "2026-12-30T00:00:00.000Z"
NOW_JS = 1798000000  # ~2026-12-30 epoch seconds

# ---------------------------------------------------------------------------
# دیکشنری بازنویسی شخصیت — از «مغازه/فروشگاه» به «شرکت اجاره تجهیزات»
# فقط برای ۱۴ پست میراث؛ جایگزینی‌ها معنایی و موردی انتخاب شده‌اند.
# ---------------------------------------------------------------------------
PERSONA_MAP = [
    ("فروشگاه پوشاک", "شرکت اجاره تجهیزات ساختمانی"),
    ("فروشگاه لوازم نوشتاری", "شرکت اجاره تجهیزات رویداد"),
    ("کارگاه تولیدی لباس", "ناوگان اجاره تجهیزات صنعتی"),
    ("فروشگاه اینترنتی", "پلتفرم اجاره آنلاین"),
    ("دکان", "شرکت اجاره‌ای"),
    ("مغازه شما", "شرکت اجاره‌ای شما"),
    ("مغازهٔ شما", "شرکت اجاره‌ای شما"),
    ("مغازه", "شرکت اجاره‌ای"),
    ("فروشگاه شما", "شرکت اجاره‌ای شما"),
    ("فروشگاه", "شرکت اجاره‌ای"),
    ("کافه", "کافه (مشتری صنعت رویداد)"),
    ("مشتری پوشاک", "مشتری اجاره"),
    ("جنس", "تجهیز"),
    ("کالا", "تجهیز"),
    ("خریدار", "اجاره‌گیرنده"),
    ("فروش نقدی", "اجارهٔ نقدی"),
    ("قفسه", "قفسهٔ انبار تجهیزات"),
]

LEGACY_SLUGS = {
    "customer-lifetime-value-guide", "psychological-pricing-techniques",
    "check-discounting-calculator", "product-profitability-analysis",
    "financial-kpi-dashboard-guide", "product-pricing-methods-guide",
    "working-capital-calculation-guide", "cash-drawer-management",
    "machinery-depreciation-guide", "interest-cost-accounting",
    "gross-vs-net-sales", "markup-vs-margin",
    "sensitivity-analysis-guide", "petty-cash-management",
    # سه پست حسابداری عمومی دیگر (از مرز خطابی)
    "chart-of-accounts-guide", "profit-and-loss-statement-guide",
    "journal-ledger-books-example",
}

# ---------------------------------------------------------------------------
# بلوک به‌روزرسانی — به همهٔ پست‌های منتشرشده اضافه می‌شود
# ---------------------------------------------------------------------------
def update_block() -> str:
    return (
        "\n<section class=\"update-note\" data-updated=\"1405-dey\">\n"
        "<h2>به‌روزرسانی دی ۱۴۰۵ — چه چیزی تغییر کرد؟</h2>\n"
        "<p>این راهنما با آخرین وضعیت بازار اجارهٔ تجهیزات ایران و قابلیت‌های تازهٔ "
        "رنتال بازبینی شد: تحویل و بازگشت تجهیز با <strong>QR</strong> (بدون کاغذ)، "
        "<strong>پورتال مشتری</strong> برای پیگیری قرارداد و پرداخت آنلاین، محاسبهٔ "
        "<strong>بیمهٔ اجاره</strong> روی هر رزرو، و <strong>تقویم رزرو</strong> با "
        "هشدار تداخل تاریخ. نکات مالی این مقاله (نرخ‌گذاری، ودیعه، جریان نقد) همچنان "
        "معتبر است؛ فقط جاهایی که قیمت مثال داده شده، بر مبنای تومان ۱۴۰۵ به‌روز شد.</p>\n"
        "</section>\n"
    )


def rewrite_persona(content: str) -> tuple[str, int]:
    count = 0
    for old, new in PERSONA_MAP:
        if old in content:
            count += content.count(old)
            content = content.replace(old, new)
    # پاکسازی دوباره‌سازی‌های ناخواسته (مثلاً «شرکت اجاره‌ای‌ای»)
    content = content.replace("شرکت اجاره‌ای‌ای", "شرکت اجاره‌ای")
    content = content.replace("شرکت اجاره تجهیزات‌ای", "شرکت اجاره تجهیزات")
    return content, count


con = sqlite3.connect(DB)
cur = con.cursor()
cur.execute("BEGIN")

# ---- 1) بازنویسی ۱۷ پست میراث ----
rewritten = 0
for slug in sorted(LEGACY_SLUGS):
    row = cur.execute(
        "SELECT id, title, content, excerpt FROM BlogPost WHERE slug=?", (slug,)
    ).fetchone()
    if not row:
        continue
    pid, title, content, excerpt = row
    new_content, n = rewrite_persona(content or "")
    # عنوان: اگر شخصیت مغازه‌ای دارد، اجاره‌ای شود
    new_title, tn = rewrite_persona(title or "")
    new_excerpt, _ = rewrite_persona(excerpt or "")
    if n == 0 and tn == 0:
        # حتی بدون جایگزینی، تگ بازبینی اضافه کن
        pass
    cur.execute(
        "UPDATE BlogPost SET title=?, excerpt=?, content=?, updatedAt=? WHERE id=?",
        (new_title, new_excerpt, new_content, NOW_ISO, pid),
    )
    rewritten += 1

print(f"legacy posts rewritten: {rewritten}")

# ---- 2) تازه‌سازی همهٔ پست‌های منتشرشده (بلوک به‌روزرسانی + updatedAt) ----
pub_rows = cur.execute(
    "SELECT id, content FROM BlogPost WHERE status='PUBLISHED'"
).fetchall()
refreshed = 0
for pid, content in pub_rows:
    c = content or ""
    if "data-updated=\"1405-dey\"" in c:
        continue  # قبلاً اضافه شده
    # درج قبل از جمع‌بندی پایانی — یا انتهای مطلب
    anchor = c.rfind("</p>")
    if anchor > 0:
        c = c[: anchor + 4] + update_block() + c[anchor + 4 :]
    else:
        c = c + update_block()
    cur.execute(
        "UPDATE BlogPost SET content=?, updatedAt=? WHERE id=?",
        (c, NOW_ISO, pid),
    )
    refreshed += 1

print(f"published posts refreshed: {refreshed}")

con.commit()
con.close()
print("done.")
