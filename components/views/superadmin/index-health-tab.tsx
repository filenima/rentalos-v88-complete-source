"use client";

/* ============================================================
 * components/views/superadmin/index-health-tab.tsx (v85)
 * تب «سلامت ایندکس» — تحلیل زندهٔ وضعیت Discovered-not-indexed
 * گوگل سرچ کنسول (دادهٔ اکسل مالک) + چک‌لیست رفع ریشه‌ای.
 * ============================================================ */

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Globe2,
  ShieldCheck,
  Timer,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { INDEX_HEALTH } from "@/lib/seo/index-health-data";

function fa(n: number): string {
  return n.toLocaleString("fa-IR");
}

export function IndexHealthTab() {
  const d = INDEX_HEALTH;
  const fixed = d.rootCauses.filter((r) => r.fixedInV85).length;

  return (
    <div className="space-y-5 p-1" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold">
            <Globe2 className="h-5 w-5 text-primary" />
            سلامت ایندکس گوگل
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            تحلیل خروجی Search Console ({d.exportedAt}) — وضعیت «کشف‌شده ولی ایندکس‌نشده»
          </p>
        </div>
        <Badge variant="destructive" className="gap-1">
          <AlertTriangle className="h-3.5 w-3.5" />
          {fa(d.affectedPages)} صفحه در انتظار ایندکس
        </Badge>
      </div>

      {/* کارت‌های آماری */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "صفحات مؤثر (GSC)", value: fa(d.affectedPages), hint: `اولین ثبت: ${d.firstSeen}` },
          { label: "کل URLهای سایتemap", value: fa(d.sitemapUrls), hint: `شامل ${fa(d.distinctCities + d.cityIndustryPages)} URL شهری و ترکیبی` },
          { label: "شهرهای متمایز", value: fa(d.distinctCities), hint: `${fa(d.cityIndustryPages)} صفحهٔ شهر×صنعت` },
          { label: "ریشه‌های رفع‌شده", value: `${fa(fixed)} از ${fa(d.rootCauses.length)}`, hint: "اصلاحات v84–v85" },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="pt-5">
              <p className="text-2xl font-black tabular-nums">{s.value}</p>
              <p className="mt-1 text-xs font-bold text-muted-foreground">{s.label}</p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">{s.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* الگوهای URL */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-bold">توزیع الگوهای URL (۱۰۰۰ نمونهٔ خروجی GSC)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {d.patterns.map((p) => (
            <div key={p.pattern}>
              <div className="mb-1 flex items-center justify-between text-xs">
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]" dir="ltr">
                  /{p.pattern}
                </code>
                <span className="tabular-nums font-bold">
                  {fa(p.count)} <span className="text-muted-foreground">({fa(p.sharePct)}٪)</span>
                </span>
              </div>
              <Progress value={p.sharePct} className="h-1.5" />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* صنایع */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-bold">صفحات شهر×صنعت به تفکیک صنعت</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {d.industries.map((i) => (
              <span
                key={i.industry}
                className="rounded-full border border-border bg-card px-3 py-1 text-xs font-bold"
              >
                {i.industry} <span className="text-muted-foreground tabular-nums">{fa(i.cityPages)}</span>
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* ریشه‌ها و وضعیت رفع */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-bold">ریشه‌های ایندکس‌نشدن و وضعیت رفع</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {d.rootCauses.map((r) => (
            <div
              key={r.title}
              className="flex items-start gap-3 rounded-xl border p-3"
            >
              {r.fixedInV85 ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <CircleDashed className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold">{r.title}</p>
                <p className="mt-1 text-xs leading-6 text-muted-foreground">{r.detail}</p>
                <Badge
                  variant="outline"
                  className={`mt-2 ${
                    r.fixedInV85
                      ? "border-emerald-300 text-emerald-700 dark:border-emerald-800 dark:text-emerald-300"
                      : "border-amber-300 text-amber-700 dark:border-amber-800 dark:text-amber-300"
                  }`}
                >
                  {r.fixedInV85 ? "رفع شد (v84–v85)" : "نیازمند استقرار production روی VPS"}
                </Badge>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* اقدام بعدی */}
      <div className="rounded-2xl border border-primary/25 bg-primary/5 p-4">
        <p className="flex items-center gap-2 text-sm font-extrabold">
          <Timer className="h-4 w-4 text-primary" />
          اقدام بعدی (بعد از استقرار production)
        </p>
        <ol className="mt-2 list-inside list-decimal space-y-1 text-xs leading-6 text-muted-foreground">
          <li>در GSC → Sitemaps هر ۴ زیرسایتمپ را Submit کنید (sitemap.xml ایندکس است).</li>
          <li>روی وضعیت «Discovered – currently not indexed» دکمهٔ VALIDATE FIX را بزنید.</li>
          <li>برای ۱۰ URL مهم (تهران/مشهد/اصفهان × صنایع پرحجم) URL Inspection → Request Indexing.</li>
          <li>پس از ۲–۳ هفته، همین تب را با خروجی جدید GSC به‌روزرسانی کنید.</li>
        </ol>
        <p className="mt-3 flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5" />
          انتظار واقع‌بینانه: با ثبات سرور، ایندکس تدریجی در ۲ تا ۸ هفته انجام می‌شود؛ {fa(d.affectedPages)} صفحه یک‌شبته ایندکس نمی‌شوند.
        </p>
      </div>
    </div>
  );
}
