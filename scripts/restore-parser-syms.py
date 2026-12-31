#!/usr/bin/env python3
"""Restore server-side parser symbols into lib/import-parser.ts from the v83 zip."""
import re
import zipfile

with zipfile.ZipFile('/home/z/my-project/upload/rentalos-v83-complete-source.zip') as z:
    v83 = z.read('lib/import-parser.ts').decode('utf-8')

LOCAL = '/home/z/my-project/lib/import-parser.ts'
local = open(LOCAL, encoding='utf-8').read()
add = []

m = re.search(r'export function fixPersianMojibake[^\n]*\n(?:.*?\n)*?^\}\n', v83, re.M | re.S)
if m and 'fixPersianMojibake' not in local:
    add.append(m.group(0))
    print('extracted fixPersianMojibake')

m = re.search(r'export function fixMatrixMojibake[^\n]*\n(?:.*?\n)*?^\}\n', v83, re.M | re.S)
if m and 'fixMatrixMojibake' not in local:
    add.append(m.group(0))
    print('extracted fixMatrixMojibake')

i = v83.find('پوشش «همهٔ انواع اکسل»')
if i > 0 and 'EXCEL_BINARY_EXTS' not in local:
    start = v83.rfind('/**', 0, i)
    j = v83.find('export const FLAT_TEXT_EXTS')
    if j > 0:
        k = v83.find('];', j) + 3
        block = v83[start:k]
        add.append(block)
        print('extracted EXT constants', len(block))

if add:
    header = (
        '\n\n/* ============================================================\n'
        ' * FIX-BUILD(v84): توابع/ثابت‌های پارس سمت سرور — بازگردانی از v83\n'
        ' * (مسیر /api/import/preview به این‌ها وابسته است)\n'
        ' * ============================================================ */\n\n'
    )
    local = local.rstrip() + header + '\n'.join(add) + '\n'
    open(LOCAL, 'w', encoding='utf-8').write(local)
    print('appended', len(add), 'blocks')
else:
    print('nothing to add')
