#!/usr/bin/env python3
"""Analyze Google Search Console Coverage Drilldown export.

Input : /home/z/my-project/upload/https___ren.ofoghplus.ir_-Coverage-Drilldown-2026-12-29.xlsx
Output: /home/z/my-project/download/gsc-coverage-analysis.xlsx  (multi-sheet workbook)
        console summary
"""
import json
import re
from collections import Counter, defaultdict
from urllib.parse import urlparse

import pandas as pd

SRC = "/home/z/my-project/upload/https___ren.ofoghplus.ir_-Coverage-Drilldown-2026-12-29.xlsx"
OUT = "/home/z/my-project/download/gsc-coverage-analysis.xlsx"

xl = pd.ExcelFile(SRC)
print("Sheets:", xl.sheet_names)

# ---- Chart sheet ----
chart = pd.read_excel(SRC, sheet_name="Chart")
print("\n=== Chart sheet ===")
print(chart.to_string(index=False))

# ---- Table sheet ----
df = pd.read_excel(SRC, sheet_name="Table")
print("\n=== Table sheet ===")
print("columns:", list(df.columns))
print("rows:", len(df))
print(df.head(10).to_string(index=False))

urls = df["URL"].astype(str).tolist()
print("\nunique URLs:", len(set(urls)))
dupes = [u for u, c in Counter(urls).items() if c > 1]
print("duplicated URLs:", len(dupes))
for u in dupes[:20]:
    print("  DUP x%d %s" % (Counter(urls)[u], u))

# ---- classify by pattern ----
def classify(u):
    p = urlparse(u).path.strip("/")
    parts = p.split("/") if p else []
    if not parts:
        return "ROOT"
    if parts[0] == "cities":
        if len(parts) == 2:
            return "cities/{city}"
        if len(parts) == 4 and parts[2] == "industries":
            return "cities/{city}/industries/{industry}"
        return "cities/other"
    if parts[0] == "blog":
        return "blog/{slug}"
    if parts[0] == "banks":
        return "banks/{slug}"
    if parts[0] == "calculators":
        return "calculators/{slug}"
    if parts[0] == "case-studies":
        return "case-studies/{slug}"
    if parts[0] == "api-docs":
        return "api-docs"
    return parts[0] + "/..."


pat = Counter(classify(u) for u in urls)
print("\n=== URL pattern distribution ===")
for k, v in pat.most_common():
    print(f"{v:6d}  {k}")

# ---- city / industry matrices ----
city_ind = defaultdict(set)
city_only = set()
industry_all = Counter()
for u in urls:
    p = urlparse(u).path.strip("/").split("/")
    if p and p[0] == "cities":
        if len(p) == 2:
            city_only.add(p[1])
        elif len(p) == 4 and p[2] == "industries":
            city_ind[p[1]].add(p[3])
            industry_all[p[3]] += 1

print("\n=== Cities ===")
print("cities with landing page only:", len(city_only))
print("cities with industry pages:", len(city_ind))
print("total distinct cities:", len(city_only | set(city_ind)))
print("total city/industry pages:", sum(len(v) for v in city_ind.values()))

print("\n=== Industries (count of city pages each) ===")
for k, v in industry_all.most_common():
    print(f"{v:6d}  {k}")

print("\n=== Top 15 cities by number of industry pages ===")
for c, n in sorted(city_ind.items(), key=lambda x: -len(x[1]))[:15]:
    print(f"{len(n):4d}  {c}  -> {sorted(n)}")

# industries per city histogram
hist = Counter(len(v) for v in city_ind.values())
print("\n=== histogram: #industry pages per city ===")
for k in sorted(hist):
    print(f"{k:3d} industry pages : {hist[k]:4d} cities")

# ---- date info ----
print("\n=== last crawled values ===")
print(df["Last crawled"].value_counts(dropna=False).to_string())

# ---- persist detailed workbook ----
rows = []
for u in urls:
    p = urlparse(u).path.strip("/").split("/")
    city = p[1] if len(p) > 1 and p[0] == "cities" else ""
    ind = p[3] if len(p) > 3 and p[0] == "cities" and p[2] == "industries" else ""
    rows.append({"url": u, "pattern": classify(u), "city": city, "industry": ind})
detail = pd.DataFrame(rows)
detail["dupe_count"] = detail.groupby("url")["url"].transform("count")

pattern_df = pd.DataFrame(
    [{"pattern": k, "count": v, "share_pct": round(v * 100.0 / len(urls), 2)} for k, v in pat.most_common()]
)
city_df = pd.DataFrame(
    [{"city": c, "industry_pages": len(s), "industries": ", ".join(sorted(s))} for c, s in
     sorted(city_ind.items(), key=lambda x: -len(x[1]))]
)
ind_df = pd.DataFrame([{"industry": k, "city_pages": v} for k, v in industry_all.most_common()])
dup_df = pd.DataFrame({"url": dupes, "occurrences": [Counter(urls)[u] for u in dupes]})

with pd.ExcelWriter(OUT, engine="openpyxl") as w:
    pattern_df.to_excel(w, sheet_name="patterns", index=False)
    city_df.to_excel(w, sheet_name="cities", index=False)
    ind_df.to_excel(w, sheet_name="industries", index=False)
    dup_df.to_excel(w, sheet_name="duplicates", index=False)
    detail.to_excel(w, sheet_name="all-urls", index=False)
    chart.to_excel(w, sheet_name="gsc-chart", index=False)

summary = {
    "total_rows": len(df),
    "unique_urls": len(set(urls)),
    "duplicates": len(dupes),
    "patterns": dict(pat),
    "cities_total": len(city_only | set(city_ind)),
    "cities_with_industry_pages": len(city_ind),
    "city_industry_pages": sum(len(v) for v in city_ind.values()),
    "industries": dict(industry_all),
}
with open("/home/z/my-project/download/gsc-coverage-summary.json", "w", encoding="utf-8") as f:
    json.dump(summary, f, ensure_ascii=False, indent=2)

print("\nWrote", OUT)
print(json.dumps(summary, ensure_ascii=False, indent=2))
