#!/usr/bin/env python3
"""Generate 6 modern 2026-trend themes (light + dark) and inject into:
  - app/globals.css       ([data-theme] blocks)
  - lib/theme-registry.ts (THEMES array entries)
Themes: nebula, cyber, sunset, arctic, matcha, obsidian.
"""
import re

CSS = "/home/z/my-project/app/globals.css"
REG = "/home/z/my-project/lib/theme-registry.ts"

# Each theme: (id, nameFa, tagline, psychology, light vars, dark vars)
THEMES = [
    {
        "id": "nebula",
        "nameFa": "سحابی",
        "tagline": "بنفش‌کیهانی با گرادیان نئون — حس استارتاپ‌های فضایی",
        "psychology": "ترکیب ایندیگو کهکشانی و سرخابی نئونی، حس نوآوری و آینده‌نگری می‌دهد؛ انتخاب برندهای فناوری برای نمایش قدرت تکنولوژیک.",
        "light": """[data-theme="nebula"] { /* nebula — سحابی — روشن (v85: بنفش‌کیهانی + سرخابی نئون + یاس) */
  --background: hsl(252 32% 97.5%);
  --foreground: hsl(255 38% 11%);
  --card: hsl(0 0% 100%);
  --card-foreground: hsl(255 38% 11%);
  --popover: hsl(0 0% 100%);
  --popover-foreground: hsl(255 38% 11%);
  --primary: hsl(258 72% 42%);
  --primary-foreground: #FFFFFF;
  --primary-deep: hsl(260 78% 33%);
  --secondary: hsl(250 22% 93.5%);
  --secondary-foreground: hsl(255 30% 21%);
  --muted: hsl(250 18% 95.5%);
  --muted-foreground: hsl(252 14% 40%);
  --accent: hsl(268 46% 94%);
  --accent-foreground: hsl(262 70% 34%);
  --teal: hsl(258 72% 42%);
  --teal-foreground: #FFFFFF;
  --border: hsl(250 18% 89.5%);
  --input: hsl(250 18% 89.5%);
  --ring: hsl(258 72% 42%);
  --chart-1: hsl(258 66% 52%);
  --chart-2: hsl(288 62% 52%);
  --chart-3: hsl(222 70% 58%);
  --chart-4: hsl(322 70% 52%);
  --chart-5: hsl(240 56% 40%);
  --sidebar: hsl(250 28% 96.5%);
  --sidebar-foreground: hsl(255 32% 14%);
  --sidebar-primary: hsl(258 72% 42%);
  --sidebar-primary-foreground: #FFFFFF;
  --sidebar-accent: hsl(266 34% 92.5%);
  --sidebar-accent-foreground: hsl(260 66% 36%);
  --sidebar-border: hsl(250 18% 90%);
  --sidebar-ring: hsl(258 72% 42%);
  --swatch-1: hsl(276 68% 56%);
  --swatch-2: hsl(258 72% 46%);
  --swatch-3: hsl(322 68% 52%);
  --glow: hsl(292 84% 58%);
  --grad-primary: linear-gradient(135deg, hsl(258 74% 46%) 0%, hsl(282 68% 50%) 50%, hsl(318 62% 52%) 100%);
  --grad-sidebar: linear-gradient(180deg, hsl(250 26% 97.5%) 0%, hsl(252 22% 94.5%) 100%);
  --glow-ring: 0 0 0 1px hsla(258, 72%, 42%, 0.16), 0 1px 2px hsla(255, 60%, 30%, 0.06), 0 8px 24px -8px hsla(270, 68%, 44%, 0.30), 0 20px 44px -18px hsla(258, 60%, 34%, 0.18);
  --grad-rgb: 0 0 0;
}""",
        "dark": """.dark[data-theme="nebula"] { /* nebula — شبِ کهکشان (v85: مشکیِ بنفش + سحابیِ نئون) */
  --background: hsl(252 30% 4%);
  --foreground: hsl(255 30% 96%);
  --card: hsl(253 28% 7.5%);
  --card-foreground: hsl(255 30% 96%);
  --popover: hsl(254 28% 9%);
  --popover-foreground: hsl(255 30% 96%);
  --primary: hsl(262 84% 66%);
  --primary-foreground: hsl(252 40% 6%);
  --primary-deep: hsl(266 82% 74%);
  --secondary: hsl(252 22% 13.5%);
  --secondary-foreground: hsl(255 24% 88%);
  --muted: hsl(253 20% 11.5%);
  --muted-foreground: hsl(254 16% 72%);
  --accent: hsl(258 32% 15%);
  --accent-foreground: hsl(262 72% 80%);
  --teal: hsl(262 84% 66%);
  --teal-foreground: hsl(252 40% 6%);
  --border: hsl(252 20% 16%);
  --input: hsl(252 20% 17.5%);
  --ring: hsl(262 84% 66%);
  --chart-1: hsl(262 76% 64%);
  --chart-2: hsl(288 70% 62%);
  --chart-3: hsl(222 76% 66%);
  --chart-4: hsl(322 72% 62%);
  --chart-5: hsl(248 62% 76%);
  --sidebar: hsl(252 28% 5.5%);
  --sidebar-foreground: hsl(255 28% 91%);
  --sidebar-primary: hsl(262 84% 66%);
  --sidebar-primary-foreground: hsl(252 40% 6%);
  --sidebar-accent: hsl(253 24% 13%);
  --sidebar-accent-foreground: hsl(262 66% 80%);
  --sidebar-border: hsl(252 20% 14.5%);
  --sidebar-ring: hsl(262 84% 66%);
  --swatch-1: hsl(280 72% 62%);
  --swatch-2: hsl(262 84% 64%);
  --swatch-3: hsl(322 70% 62%);
  --glow: hsl(292 92% 68%);
  --grad-primary: linear-gradient(135deg, hsl(262 84% 56%) 0%, hsl(286 74% 56%) 50%, hsl(320 66% 58%) 100%);
  --grad-sidebar: linear-gradient(180deg, hsl(252 30% 5.5%) 0%, hsl(252 32% 3.5%) 100%);
  --glow-ring: 0 0 0 1px hsla(262, 84%, 66%, 0.22), 0 0 0 1px hsla(255, 30%, 96%, 0.04), 0 0 28px -6px hsla(268, 84%, 62%, 0.45), 0 12px 32px -12px rgba(0, 0, 0, 0.65);
  --grad-rgb: 255 255 255;
}""",
    },
    {
        "id": "cyber",
        "nameFa": "سایبر",
        "tagline": "لایم الکتریکی روی کربن — حس آزمایشگاه فناوری",
        "psychology": "سبز اسیدی روی زمینهٔ کربنی، انرژی و دقت مهندسی القا می‌کند؛ مخصوص تیم‌های فنی که قدرت ابزار را می‌خواهند حس کنند.",
        "light": """[data-theme="cyber"] { /* cyber — سایبر — روشن (v85: کربن روشن + لایم الکتریکی) */
  --background: hsl(90 18% 97%);
  --foreground: hsl(100 22% 10%);
  --card: hsl(0 0% 100%);
  --card-foreground: hsl(100 22% 10%);
  --popover: hsl(0 0% 100%);
  --popover-foreground: hsl(100 22% 10%);
  --primary: hsl(88 76% 26%);
  --primary-foreground: #FFFFFF;
  --primary-deep: hsl(92 80% 19%);
  --secondary: hsl(90 14% 93%);
  --secondary-foreground: hsl(96 20% 20%);
  --muted: hsl(90 12% 95%);
  --muted-foreground: hsl(96 10% 38%);
  --accent: hsl(92 42% 93%);
  --accent-foreground: hsl(94 66% 22%);
  --teal: hsl(88 76% 26%);
  --teal-foreground: #FFFFFF;
  --border: hsl(90 12% 89%);
  --input: hsl(90 12% 89%);
  --ring: hsl(88 76% 26%);
  --chart-1: hsl(88 68% 34%);
  --chart-2: hsl(104 60% 38%);
  --chart-3: hsl(72 74% 42%);
  --chart-4: hsl(48 90% 46%);
  --chart-5: hsl(120 40% 26%);
  --sidebar: hsl(90 16% 96%);
  --sidebar-foreground: hsl(100 20% 13%);
  --sidebar-primary: hsl(88 76% 26%);
  --sidebar-primary-foreground: #FFFFFF;
  --sidebar-accent: hsl(92 30% 92%);
  --sidebar-accent-foreground: hsl(94 64% 24%);
  --sidebar-border: hsl(90 12% 90%);
  --sidebar-ring: hsl(88 76% 26%);
  --swatch-1: hsl(76 80% 40%);
  --swatch-2: hsl(88 76% 30%);
  --swatch-3: hsl(52 88% 46%);
  --glow: hsl(74 96% 48%);
  --grad-primary: linear-gradient(135deg, hsl(92 78% 24%) 0%, hsl(80 72% 32%) 50%, hsl(66 76% 42%) 100%);
  --grad-sidebar: linear-gradient(180deg, hsl(90 16% 97%) 0%, hsl(90 14% 94%) 100%);
  --glow-ring: 0 0 0 1px hsla(88, 76%, 26%, 0.16), 0 1px 2px hsla(96, 60%, 20%, 0.06), 0 8px 24px -8px hsla(82, 70%, 30%, 0.30), 0 20px 44px -18px hsla(90, 60%, 24%, 0.18);
  --grad-rgb: 0 0 0;
}""",
        "dark": """.dark[data-theme="cyber"] { /* cyber — آزمایشگاه کربن (v85: مشکی فسفری + لایم جرقه‌ای) */
  --background: hsl(96 16% 3.5%);
  --foreground: hsl(84 22% 95%);
  --card: hsl(98 15% 7%);
  --card-foreground: hsl(84 22% 95%);
  --popover: hsl(98 15% 8.5%);
  --popover-foreground: hsl(84 22% 95%);
  --primary: hsl(80 92% 58%);
  --primary-foreground: hsl(96 30% 5%);
  --primary-deep: hsl(76 88% 66%);
  --secondary: hsl(96 12% 13%);
  --secondary-foreground: hsl(86 18% 87%);
  --muted: hsl(97 12% 11%);
  --muted-foreground: hsl(90 12% 70%);
  --accent: hsl(92 22% 14.5%);
  --accent-foreground: hsl(82 76% 74%);
  --teal: hsl(80 92% 58%);
  --teal-foreground: hsl(96 30% 5%);
  --border: hsl(96 12% 15.5%);
  --input: hsl(96 12% 17%);
  --ring: hsl(80 92% 58%);
  --chart-1: hsl(80 84% 56%);
  --chart-2: hsl(96 70% 52%);
  --chart-3: hsl(60 84% 54%);
  --chart-4: hsl(132 56% 54%);
  --chart-5: hsl(72 74% 68%);
  --sidebar: hsl(96 15% 5%);
  --sidebar-foreground: hsl(86 20% 90%);
  --sidebar-primary: hsl(80 92% 58%);
  --sidebar-primary-foreground: hsl(96 30% 5%);
  --sidebar-accent: hsl(96 14% 12.5%);
  --sidebar-accent-foreground: hsl(82 70% 76%);
  --sidebar-border: hsl(96 12% 14%);
  --sidebar-ring: hsl(80 92% 58%);
  --swatch-1: hsl(74 90% 54%);
  --swatch-2: hsl(88 82% 54%);
  --swatch-3: hsl(56 88% 54%);
  --glow: hsl(76 100% 56%);
  --grad-primary: linear-gradient(135deg, hsl(82 90% 44%) 0%, hsl(72 84% 48%) 50%, hsl(94 78% 46%) 100%);
  --grad-sidebar: linear-gradient(180deg, hsl(96 16% 5%) 0%, hsl(96 18% 3%) 100%);
  --glow-ring: 0 0 0 1px hsla(80, 92%, 58%, 0.22), 0 0 0 1px hsla(84, 22%, 95%, 0.04), 0 0 28px -6px hsla(78, 92%, 54%, 0.45), 0 12px 32px -12px rgba(0, 0, 0, 0.65);
  --grad-rgb: 255 255 255;
}""",
    },
    {
        "id": "sunset",
        "nameFa": "غروب شیشه‌ای",
        "tagline": "گرادیان نارنجی-صورتی مدرن؛ گرم و پرانرژی",
        "psychology": "گرمای غروب با گرادیان مرجانی به صورتی، حس صمیمیت و انرژی مثبت می‌سازد؛ مناسب برندهایی که رابطهٔ انسانی را جدی می‌گیرند.",
        "light": """[data-theme="sunset"] { /* sunset — غروب شیشه‌ای — روشن (v85: صدف گرم + مرجانی + صورتی) */
  --background: hsl(28 44% 97.5%);
  --foreground: hsl(12 36% 12%);
  --card: hsl(0 0% 100%);
  --card-foreground: hsl(12 36% 12%);
  --popover: hsl(0 0% 100%);
  --popover-foreground: hsl(12 36% 12%);
  --primary: hsl(14 82% 44%);
  --primary-foreground: #FFFFFF;
  --primary-deep: hsl(10 84% 35%);
  --secondary: hsl(26 34% 93.5%);
  --secondary-foreground: hsl(14 30% 22%);
  --muted: hsl(26 30% 95.5%);
  --muted-foreground: hsl(14 16% 42%);
  --accent: hsl(20 48% 94%);
  --accent-foreground: hsl(12 72% 36%);
  --teal: hsl(14 82% 44%);
  --teal-foreground: #FFFFFF;
  --border: hsl(26 26% 89.5%);
  --input: hsl(26 26% 89.5%);
  --ring: hsl(14 82% 44%);
  --chart-1: hsl(14 76% 52%);
  --chart-2: hsl(340 70% 56%);
  --chart-3: hsl(36 88% 52%);
  --chart-4: hsl(326 62% 48%);
  --chart-5: hsl(8 66% 38%);
  --sidebar: hsl(26 40% 96.5%);
  --sidebar-foreground: hsl(12 32% 15%);
  --sidebar-primary: hsl(14 82% 44%);
  --sidebar-primary-foreground: #FFFFFF;
  --sidebar-accent: hsl(22 40% 92.5%);
  --sidebar-accent-foreground: hsl(12 70% 38%);
  --sidebar-border: hsl(26 26% 90%);
  --sidebar-ring: hsl(14 82% 44%);
  --swatch-1: hsl(340 72% 58%);
  --swatch-2: hsl(14 82% 48%);
  --swatch-3: hsl(36 90% 52%);
  --glow: hsl(340 92% 62%);
  --grad-primary: linear-gradient(135deg, hsl(16 84% 48%) 0%, hsl(334 72% 52%) 50%, hsl(310 58% 56%) 100%);
  --grad-sidebar: linear-gradient(180deg, hsl(28 40% 97.5%) 0%, hsl(28 34% 94.5%) 100%);
  --glow-ring: 0 0 0 1px hsla(14, 82%, 44%, 0.16), 0 1px 2px hsla(12, 70%, 30%, 0.06), 0 8px 24px -8px hsla(20, 78%, 46%, 0.30), 0 20px 44px -18px hsla(14, 70%, 38%, 0.18);
  --grad-rgb: 0 0 0;
}""",
        "dark": """.dark[data-theme="sunset"] { /* sunset — شبِ شفق (v85: مشکی گرم + مرجان تابان) */
  --background: hsl(16 24% 4%);
  --foreground: hsl(24 30% 96%);
  --card: hsl(16 22% 7.5%);
  --card-foreground: hsl(24 30% 96%);
  --popover: hsl(16 22% 9%);
  --popover-foreground: hsl(24 30% 96%);
  --primary: hsl(16 90% 62%);
  --primary-foreground: hsl(14 40% 6%);
  --primary-deep: hsl(22 88% 70%);
  --secondary: hsl(16 18% 13.5%);
  --secondary-foreground: hsl(22 24% 88%);
  --muted: hsl(16 17% 11.5%);
  --muted-foreground: hsl(20 16% 72%);
  --accent: hsl(16 30% 15%);
  --accent-foreground: hsl(18 78% 78%);
  --teal: hsl(16 90% 62%);
  --teal-foreground: hsl(14 40% 6%);
  --border: hsl(16 18% 16%);
  --input: hsl(16 18% 17.5%);
  --ring: hsl(16 90% 62%);
  --chart-1: hsl(16 84% 60%);
  --chart-2: hsl(340 74% 62%);
  --chart-3: hsl(36 90% 58%);
  --chart-4: hsl(326 66% 60%);
  --chart-5: hsl(28 70% 72%);
  --sidebar: hsl(16 22% 5.5%);
  --sidebar-foreground: hsl(22 26% 91%);
  --sidebar-primary: hsl(16 90% 62%);
  --sidebar-primary-foreground: hsl(14 40% 6%);
  --sidebar-accent: hsl(16 20% 13%);
  --sidebar-accent-foreground: hsl(18 72% 78%);
  --sidebar-border: hsl(16 18% 14.5%);
  --sidebar-ring: hsl(16 90% 62%);
  --swatch-1: hsl(340 76% 64%);
  --swatch-2: hsl(16 88% 60%);
  --swatch-3: hsl(38 92% 60%);
  --glow: hsl(340 96% 68%);
  --grad-primary: linear-gradient(135deg, hsl(16 90% 52%) 0%, hsl(336 74% 56%) 50%, hsl(312 60% 58%) 100%);
  --grad-sidebar: linear-gradient(180deg, hsl(16 24% 5.5%) 0%, hsl(16 26% 3.5%) 100%);
  --glow-ring: 0 0 0 1px hsla(16, 90%, 62%, 0.22), 0 0 0 1px hsla(24, 30%, 96%, 0.04), 0 0 28px -6px hsla(16, 90%, 58%, 0.45), 0 12px 32px -12px rgba(0, 0, 0, 0.65);
  --grad-rgb: 255 255 255;
}""",
    },
    {
        "id": "arctic",
        "nameFa": "قطب",
        "tagline": "آبی یخی مینیمال — تمیز مثل SaaSهای جهانی",
        "psychology": "آبی روشن سرد با خنثی‌های یخی، شفافیت و اطمینان می‌دهد؛ انتخاب کلاسیک نرم‌افزارهای سازمانی برای حس اعتبار.",
        "light": """[data-theme="arctic"] { /* arctic — قطب — روشن (v85: یخ صدفی + آبی قطبی + فیروزهٔ روشن) */
  --background: hsl(210 36% 97.5%);
  --foreground: hsl(214 40% 11%);
  --card: hsl(0 0% 100%);
  --card-foreground: hsl(214 40% 11%);
  --popover: hsl(0 0% 100%);
  --popover-foreground: hsl(214 40% 11%);
  --primary: hsl(212 84% 40%);
  --primary-foreground: #FFFFFF;
  --primary-deep: hsl(214 88% 31%);
  --secondary: hsl(210 26% 93.5%);
  --secondary-foreground: hsl(214 32% 21%);
  --muted: hsl(210 22% 95.5%);
  --muted-foreground: hsl(212 14% 40%);
  --accent: hsl(202 48% 94%);
  --accent-foreground: hsl(206 76% 32%);
  --teal: hsl(212 84% 40%);
  --teal-foreground: #FFFFFF;
  --border: hsl(210 22% 89.5%);
  --input: hsl(210 22% 89.5%);
  --ring: hsl(212 84% 40%);
  --chart-1: hsl(212 76% 48%);
  --chart-2: hsl(196 76% 46%);
  --chart-3: hsl(226 68% 56%);
  --chart-4: hsl(186 72% 40%);
  --chart-5: hsl(218 56% 36%);
  --sidebar: hsl(210 32% 96.5%);
  --sidebar-foreground: hsl(214 36% 14%);
  --sidebar-primary: hsl(212 84% 40%);
  --sidebar-primary-foreground: #FFFFFF;
  --sidebar-accent: hsl(206 34% 92.5%);
  --sidebar-accent-foreground: hsl(208 72% 34%);
  --sidebar-border: hsl(210 22% 90%);
  --sidebar-ring: hsl(212 84% 40%);
  --swatch-1: hsl(196 80% 46%);
  --swatch-2: hsl(212 84% 44%);
  --swatch-3: hsl(226 70% 56%);
  --glow: hsl(190 92% 46%);
  --grad-primary: linear-gradient(135deg, hsl(214 86% 42%) 0%, hsl(204 78% 46%) 50%, hsl(192 76% 44%) 100%);
  --grad-sidebar: linear-gradient(180deg, hsl(210 32% 97.5%) 0%, hsl(210 28% 94.5%) 100%);
  --glow-ring: 0 0 0 1px hsla(212, 84%, 40%, 0.16), 0 1px 2px hsla(214, 70%, 30%, 0.06), 0 8px 24px -8px hsla(208, 78%, 44%, 0.30), 0 20px 44px -18px hsla(212, 70%, 36%, 0.18);
  --grad-rgb: 0 0 0;
}""",
        "dark": """.dark[data-theme="arctic"] { /* arctic — شب قطبی (v85: مشکی آبی + یخ تابان) */
  --background: hsl(214 30% 4%);
  --foreground: hsl(210 30% 96%);
  --card: hsl(213 28% 7.5%);
  --card-foreground: hsl(210 30% 96%);
  --popover: hsl(213 28% 9%);
  --popover-foreground: hsl(210 30% 96%);
  --primary: hsl(202 92% 62%);
  --primary-foreground: hsl(214 40% 6%);
  --primary-deep: hsl(196 88% 70%);
  --secondary: hsl(213 24% 13.5%);
  --secondary-foreground: hsl(211 26% 88%);
  --muted: hsl(213 22% 11.5%);
  --muted-foreground: hsl(211 18% 72%);
  --accent: hsl(208 32% 15%);
  --accent-foreground: hsl(200 78% 78%);
  --teal: hsl(202 92% 62%);
  --teal-foreground: hsl(214 40% 6%);
  --border: hsl(213 22% 16%);
  --input: hsl(213 22% 17.5%);
  --ring: hsl(202 92% 62%);
  --chart-1: hsl(202 84% 58%);
  --chart-2: hsl(216 74% 60%);
  --chart-3: hsl(188 78% 54%);
  --chart-4: hsl(226 66% 66%);
  --chart-5: hsl(196 62% 72%);
  --sidebar: hsl(214 28% 5.5%);
  --sidebar-foreground: hsl(210 28% 91%);
  --sidebar-primary: hsl(202 92% 62%);
  --sidebar-primary-foreground: hsl(214 40% 6%);
  --sidebar-accent: hsl(213 24% 13%);
  --sidebar-accent-foreground: hsl(202 72% 78%);
  --sidebar-border: hsl(213 22% 14.5%);
  --sidebar-ring: hsl(202 92% 62%);
  --swatch-1: hsl(192 88% 56%);
  --swatch-2: hsl(208 86% 58%);
  --swatch-3: hsl(224 70% 64%);
  --glow: hsl(190 100% 56%);
  --grad-primary: linear-gradient(135deg, hsl(206 90% 48%) 0%, hsl(198 82% 52%) 50%, hsl(218 76% 56%) 100%);
  --grad-sidebar: linear-gradient(180deg, hsl(214 30% 5.5%) 0%, hsl(214 32% 3.5%) 100%);
  --glow-ring: 0 0 0 1px hsla(202, 92%, 62%, 0.22), 0 0 0 1px hsla(210, 30%, 96%, 0.04), 0 0 28px -6px hsla(202, 92%, 58%, 0.45), 0 12px 32px -12px rgba(0, 0, 0, 0.65);
  --grad-rgb: 255 255 255;
}""",
    },
    {
        "id": "matcha",
        "nameFa": "ماچا",
        "tagline": "سبز ماچا + کرم؛ آرام و ارگانیک",
        "psychology": "سبز ماچای ملایم با زمینهٔ کرم، تعادل و تمرکز می‌آورد؛ برای کاربرانی که ساعت‌ها پشت پنل هستند، چشم‌نواز و کم‌خستگی است.",
        "light": """[data-theme="matcha"] { /* matcha — ماچا — روشن (v85: کرم بامبو + ماچای سبز + خاکی روشن) */
  --background: hsl(70 26% 96.5%);
  --foreground: hsl(110 22% 11%);
  --card: hsl(60 20% 99%);
  --card-foreground: hsl(110 22% 11%);
  --popover: hsl(60 20% 99%);
  --popover-foreground: hsl(110 22% 11%);
  --primary: hsl(110 42% 28%);
  --primary-foreground: #FFFFFF;
  --primary-deep: hsl(112 46% 21%);
  --secondary: hsl(70 18% 92.5%);
  --secondary-foreground: hsl(110 20% 21%);
  --muted: hsl(70 16% 94.5%);
  --muted-foreground: hsl(108 12% 38%);
  --accent: hsl(104 28% 92%);
  --accent-foreground: hsl(110 38% 24%);
  --teal: hsl(110 42% 28%);
  --teal-foreground: #FFFFFF;
  --border: hsl(70 14% 88.5%);
  --input: hsl(70 14% 88.5%);
  --ring: hsl(110 42% 28%);
  --chart-1: hsl(110 36% 36%);
  --chart-2: hsl(88 38% 40%);
  --chart-3: hsl(130 30% 38%);
  --chart-4: hsl(48 70% 46%);
  --chart-5: hsl(100 28% 26%);
  --sidebar: hsl(70 24% 95.5%);
  --sidebar-foreground: hsl(110 20% 14%);
  --sidebar-primary: hsl(110 42% 28%);
  --sidebar-primary-foreground: #FFFFFF;
  --sidebar-accent: hsl(104 24% 91.5%);
  --sidebar-accent-foreground: hsl(110 36% 26%);
  --sidebar-border: hsl(70 14% 89%);
  --sidebar-ring: hsl(110 42% 28%);
  --swatch-1: hsl(92 40% 38%);
  --swatch-2: hsl(110 42% 32%);
  --swatch-3: hsl(132 32% 38%);
  --glow: hsl(60 84% 46%);
  --grad-primary: linear-gradient(135deg, hsl(112 44% 26%) 0%, hsl(98 38% 32%) 50%, hsl(84 40% 38%) 100%);
  --grad-sidebar: linear-gradient(180deg, hsl(70 24% 96.5%) 0%, hsl(70 20% 93.5%) 100%);
  --glow-ring: 0 0 0 1px hsla(110, 42%, 28%, 0.16), 0 1px 2px hsla(110, 40%, 20%, 0.06), 0 8px 24px -8px hsla(100, 40%, 30%, 0.28), 0 20px 44px -18px hsla(110, 34%, 24%, 0.16);
  --grad-rgb: 0 0 0;
}""",
        "dark": """.dark[data-theme="matcha"] { /* matcha — شبِ بامبو (v85: مشکی سبز + ماچای شفق) */
  --background: hsl(110 14% 3.5%);
  --foreground: hsl(90 18% 95%);
  --card: hsl(108 13% 7%);
  --card-foreground: hsl(90 18% 95%);
  --popover: hsl(108 13% 8.5%);
  --popover-foreground: hsl(90 18% 95%);
  --primary: hsl(102 44% 58%);
  --primary-foreground: hsl(110 34% 5%);
  --primary-deep: hsl(96 42% 66%);
  --secondary: hsl(108 11% 13%);
  --secondary-foreground: hsl(95 15% 87%);
  --muted: hsl(108 11% 11%);
  --muted-foreground: hsl(100 11% 70%);
  --accent: hsl(105 16% 14.5%);
  --accent-foreground: hsl(98 40% 74%);
  --teal: hsl(102 44% 58%);
  --teal-foreground: hsl(110 34% 5%);
  --border: hsl(108 11% 15.5%);
  --input: hsl(108 11% 17%);
  --ring: hsl(102 44% 58%);
  --chart-1: hsl(102 40% 54%);
  --chart-2: hsl(84 40% 52%);
  --chart-3: hsl(124 34% 54%);
  --chart-4: hsl(56 76% 56%);
  --chart-5: hsl(94 34% 68%);
  --sidebar: hsl(110 13% 5%);
  --sidebar-foreground: hsl(92 16% 90%);
  --sidebar-primary: hsl(102 44% 58%);
  --sidebar-primary-foreground: hsl(110 34% 5%);
  --sidebar-accent: hsl(108 12% 12.5%);
  --sidebar-accent-foreground: hsl(98 38% 76%);
  --sidebar-border: hsl(108 11% 14%);
  --sidebar-ring: hsl(102 44% 58%);
  --swatch-1: hsl(88 44% 52%);
  --swatch-2: hsl(104 42% 54%);
  --swatch-3: hsl(126 36% 54%);
  --glow: hsl(62 90% 54%);
  --grad-primary: linear-gradient(135deg, hsl(104 44% 44%) 0%, hsl(92 40% 48%) 50%, hsl(76 42% 46%) 100%);
  --grad-sidebar: linear-gradient(180deg, hsl(110 14% 5%) 0%, hsl(110 15% 3%) 100%);
  --glow-ring: 0 0 0 1px hsla(102, 44%, 58%, 0.22), 0 0 0 1px hsla(90, 18%, 95%, 0.04), 0 0 28px -6px hsla(100, 44%, 54%, 0.40), 0 12px 32px -12px rgba(0, 0, 0, 0.65);
  --grad-rgb: 255 255 255;
}""",
    },
    {
        "id": "obsidian",
        "nameFa": "اُبسیدین طلایی",
        "tagline": "مشکی لوکس + طلای براق — لوکس‌ترین دارک تم",
        "psychology": "سنگ آتشفشانی مشکی با رگه‌های طلایی، اقتدار و ارزش ممتاز القا می‌کند؛ حس پنل‌های مدیریتی رده‌بالا.",
        "light": """[data-theme="obsidian"] { /* obsidian — اُبسیدین — روشن (v85: خاکستری صدفی + مشکی نرم + طلای براق) */
  --background: hsl(40 14% 96.5%);
  --foreground: hsl(40 16% 10%);
  --card: hsl(0 0% 100%);
  --card-foreground: hsl(40 16% 10%);
  --popover: hsl(0 0% 100%);
  --popover-foreground: hsl(40 16% 10%);
  --primary: hsl(38 64% 30%);
  --primary-foreground: #FFFFFF;
  --primary-deep: hsl(36 68% 22%);
  --secondary: hsl(40 10% 92.5%);
  --secondary-foreground: hsl(40 14% 20%);
  --muted: hsl(40 8% 94.5%);
  --muted-foreground: hsl(40 8% 38%);
  --accent: hsl(42 34% 92%);
  --accent-foreground: hsl(38 60% 26%);
  --teal: hsl(38 64% 30%);
  --teal-foreground: #FFFFFF;
  --border: hsl(40 8% 88.5%);
  --input: hsl(40 8% 88.5%);
  --ring: hsl(38 64% 30%);
  --chart-1: hsl(38 62% 40%);
  --chart-2: hsl(30 40% 36%);
  --chart-3: hsl(48 66% 46%);
  --chart-4: hsl(40 20% 30%);
  --chart-5: hsl(52 56% 38%);
  --sidebar: hsl(40 12% 95.5%);
  --sidebar-foreground: hsl(40 14% 13%);
  --sidebar-primary: hsl(38 64% 30%);
  --sidebar-primary-foreground: #FFFFFF;
  --sidebar-accent: hsl(42 28% 91.5%);
  --sidebar-accent-foreground: hsl(38 56% 28%);
  --sidebar-border: hsl(40 8% 89%);
  --sidebar-ring: hsl(38 64% 30%);
  --swatch-1: hsl(44 68% 44%);
  --swatch-2: hsl(36 60% 34%);
  --swatch-3: hsl(48 60% 40%);
  --glow: hsl(46 96% 52%);
  --grad-primary: linear-gradient(135deg, hsl(36 66% 26%) 0%, hsl(42 60% 34%) 50%, hsl(48 62% 40%) 100%);
  --grad-sidebar: linear-gradient(180deg, hsl(40 12% 96.5%) 0%, hsl(40 10% 93.5%) 100%);
  --glow-ring: 0 0 0 1px hsla(38, 64%, 30%, 0.16), 0 1px 2px hsla(40, 40%, 20%, 0.06), 0 8px 24px -8px hsla(42, 60%, 34%, 0.28), 0 20px 44px -18px hsla(38, 54%, 28%, 0.16);
  --grad-rgb: 0 0 0;
}""",
        "dark": """.dark[data-theme="obsidian"] { /* obsidian — شبِ طلایی (v85: مشکی آتشفشانی + رگهٔ طلا) */
  --background: hsl(30 10% 3.5%);
  --foreground: hsl(40 20% 95%);
  --card: hsl(32 10% 7%);
  --card-foreground: hsl(40 20% 95%);
  --popover: hsl(32 10% 8.5%);
  --popover-foreground: hsl(40 20% 95%);
  --primary: hsl(44 88% 58%);
  --primary-foreground: hsl(32 30% 6%);
  --primary-deep: hsl(48 86% 66%);
  --secondary: hsl(32 9% 13.5%);
  --secondary-foreground: hsl(38 16% 87%);
  --muted: hsl(32 8% 11%);
  --muted-foreground: hsl(38 12% 70%);
  --accent: hsl(36 16% 15%);
  --accent-foreground: hsl(44 72% 76%);
  --teal: hsl(44 88% 58%);
  --teal-foreground: hsl(32 30% 6%);
  --border: hsl(32 9% 16%);
  --input: hsl(32 9% 17.5%);
  --ring: hsl(44 88% 58%);
  --chart-1: hsl(44 82% 56%);
  --chart-2: hsl(32 40% 52%);
  --chart-3: hsl(52 78% 58%);
  --chart-4: hsl(40 20% 62%);
  --chart-5: hsl(56 70% 66%);
  --sidebar: hsl(30 10% 5%);
  --sidebar-foreground: hsl(40 18% 90%);
  --sidebar-primary: hsl(44 88% 58%);
  --sidebar-primary-foreground: hsl(32 30% 6%);
  --sidebar-accent: hsl(32 10% 13%);
  --sidebar-accent-foreground: hsl(44 66% 76%);
  --sidebar-border: hsl(32 9% 14.5%);
  --sidebar-ring: hsl(44 88% 58%);
  --swatch-1: hsl(46 88% 58%);
  --swatch-2: hsl(36 60% 50%);
  --swatch-3: hsl(52 80% 60%);
  --glow: hsl(48 100% 58%);
  --grad-primary: linear-gradient(135deg, hsl(38 84% 46%) 0%, hsl(46 80% 52%) 50%, hsl(52 76% 54%) 100%);
  --grad-sidebar: linear-gradient(180deg, hsl(30 10% 5%) 0%, hsl(30 11% 3%) 100%);
  --glow-ring: 0 0 0 1px hsla(44, 88%, 58%, 0.24), 0 0 0 1px hsla(40, 20%, 95%, 0.04), 0 0 28px -6px hsla(46, 88%, 54%, 0.45), 0 12px 32px -12px rgba(0, 0, 0, 0.65);
  --grad-rgb: 255 255 255;
}""",
    },
]

# --------------------------------------------------------------------------
# CSS injection — append after the last theme block in globals.css
# --------------------------------------------------------------------------
css = open(CSS, encoding="utf-8").read()
css_add = "\n/* ============================================================\n" \
          " * v85 — شش تم مدرن ۲۰۲۶ (روشن + تاریک برای هرکدام)\n" \
          " * nebula / cyber / sunset / arctic / matcha / obsidian\n" \
          " * ============================================================ */\n\n"
for t in THEMES:
    if f'data-theme="{t["id"]}"' in css:
        print("skip (exists in css):", t["id"])
        continue
    css_add += t["light"] + "\n\n" + t["dark"] + "\n\n"
css = css.rstrip() + "\n" + css_add
open(CSS, "w", encoding="utf-8").write(css)
print("css themes added")

# --------------------------------------------------------------------------
# Registry injection — add entries to THEMES array
# --------------------------------------------------------------------------
reg = open(REG, encoding="utf-8").read()
ICON_SET = """{
      dashboard: "Gauge",
      invoices: "FileSignature",
      "quick-invoice": "FilePlus2",
      inventory: "Boxes",
      wallet: "Banknote",
      crm: "Handshake",
      ai: "Bot",
      pos: "ScanLine",
      "reports-builder": "FileBarChart",
      referral: "Gift",
    }"""

def registry_entry(t):
    return f"""  {{
    id: "{t['id']}",
    nameFa: "{t['nameFa']}",
    tagline: "{t['tagline']}",
    psychology: "{t['psychology']}",
    category: "trending",
    iconSet: {ICON_SET},
  }},"""

entries = ""
for t in THEMES:
    if f'id: "{t["id"]}",' in reg:
        print("skip (exists in registry):", t["id"])
        continue
    entries += registry_entry(t) + "\n"

m = re.search(r"export const THEMES: AppTheme\[\] = \[\n", reg)
if entries and m:
    reg = reg[: m.end()] + entries + reg[m.end() :]
    open(REG, "w", encoding="utf-8").write(reg)
    print("registry entries added:", len(THEMES))
else:
    print("registry anchor missing or nothing to add")
