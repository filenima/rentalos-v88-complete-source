#!/usr/bin/env python3
"""Classify all blog posts: rental-focused vs legacy accounting-software content.

Output: /home/z/my-project/tmp-work/blog-audit.json
"""
import json
import re
import sqlite3
from collections import Counter

DB = "/home/z/my-project/tmp-work/blog-work.db"

# ------------------------------------------------------------------
# سیگنال‌های «اجاره‌محور» (درست) — ابزارمان سیستم اجاره تجهیزات است
# ------------------------------------------------------------------
RENTAL_SIGNALS = [
    "اجاره", "رزرو", "ودیعه", "تجهیزات اجاره", "قرارداد اجاره", "نرخ روزانه",
    "ویترین اجاره", "ناوگان اجاره", "تحویل تجهیز", "رانتال", "rental",
    "چک‌لیست تحویل", "تقویم اجاره", "خسارت تجهیز", "بیمه تجهیز",
]

# ------------------------------------------------------------------
# سیگنال‌های «نرم‌افزار حسابداری عمومی» (غلط — میراث دامنهٔ قبلی)
# فقط وقتی «اجاره» در متن نیست ولی این‌ها فراوان‌اند
# ------------------------------------------------------------------
LEGACY_SIGNALS = [
    "نرم افزار حسابداری", "نرم‌افزار حسابداری", "هلو", "سپیدار", "تدبیر",
    " pix " , "پیک", "حسابداری هلو", "دفتر کل", "سند حسابداری", "ترازنامه",
    "صورت سود و زیان", "چک صیادی", "شارژ حساب", "آپتیم", "خواربار",
    "فروشگاهی حسابداری", "پرداخت حقوق", "لیزینگ خودرویی",
]

LEGACY_STRONG = [
    "هلو", "سپیدار", "تدبیر", "نرم افزار حسابداری", "نرم‌افزار حسابداری",
]


def classify(title: str, content: str, slug: str):
    text = f"{title} {slug}".lower()
    body_sample = content[:6000]
    rental_score = sum(1 for s in RENTAL_SIGNALS if s in title) * 3
    rental_score += sum(1 for s in RENTAL_SIGNALS if s in text) * 2
    rental_score += min(10, sum(1 for s in RENTAL_SIGNALS if s in body_sample))
    legacy_score = sum(1 for s in LEGACY_SIGNALS if s in text) * 2
    legacy_score += min(8, sum(1 for s in LEGACY_SIGNALS if s in body_sample))
    strong = any(s in title or s in slug for s in LEGACY_STRONG)
    return rental_score, legacy_score, strong


con = sqlite3.connect(f"file:/home/z/my-project/tmp-work/blog-work.db?mode=ro", uri=True)
cur = con.cursor()
rows = cur.execute(
    "SELECT id, slug, title, status, length(content), substr(content,1,6000), publishedAt, updatedAt FROM BlogPost"
).fetchall()
print("total posts:", len(rows))

rental, legacy, borderline = [], [], []
for pid, slug, title, status, clen, sample, pub, upd in rows:
    rs, ls, strong = classify(title or "", sample or "", slug or "")
    if strong and rs < 4:
        legacy.append((pid, slug, title, rs, ls))
    elif ls >= 4 and rs < 4:
        borderline.append((pid, slug, title, rs, ls))
    else:
        rental.append((pid, slug, title, rs, ls))

print(f"rental-focused : {len(rental)}")
print(f"legacy strong  : {len(legacy)}")
print(f"borderline     : {len(borderline)}")
print("\n--- sample legacy (30) ---")
for p in legacy[:30]:
    print("  ", p[1], "|", (p[2] or "")[:70])
print("\n--- sample borderline (20) ---")
for p in borderline[:20]:
    print("  ", p[1], "|", (p[2] or "")[:70])

json.dump(
    {
        "total": len(rows),
        "rental": len(rental),
        "legacy": [(p[0], p[1], p[2]) for p in legacy],
        "borderline": [(p[0], p[1], p[2]) for p in borderline],
    },
    open("/home/z/my-project/tmp-work/blog-audit.json", "w", encoding="utf-8"),
    ensure_ascii=False,
    indent=1,
)
con.close()
