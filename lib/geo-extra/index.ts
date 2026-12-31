// ============ geo-extra — ۲۰ شهر جدید Rental OS v2 (GEO expansion) ============
// همهٔ ۳۱ استان ایران پوشش داده شد: ۲۰ شهر پایه + ۲۰ شهر جدید این ماژول.
// ساختار داده‌ها مو‌به‌مو با CityData در lib/city-industry-data.ts است
// (اعتبارسنجی ساختاری در محل merge انجام می‌شود — tsc خطا می‌دهد اگر ناهم‌خوان باشد).
// ----------------------------------------------------------------------------

import { CITIES_BATCH_1 } from "./cities-batch-1";
import { CITIES_BATCH_2 } from "./cities-batch-2";
import { CITIES_BATCH_3 } from "./cities-batch-3";
import { CITIES_BATCH_4 } from "./cities-batch-4";

export const EXTRA_CITIES = [
  ...CITIES_BATCH_1,
  ...CITIES_BATCH_2,
  ...CITIES_BATCH_3,
  ...CITIES_BATCH_4,
];
