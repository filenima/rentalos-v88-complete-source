#!/usr/bin/env python3
"""Scan the project for unresolved @/ imports (missing modules)."""
import os
import re
import sys

ROOT = "/home/z/my-project"
SKIP = {"node_modules", ".next", ".git", "tool-results", "upload", "download", "tmp-work", "backups", "db", "public"}
EXTS = ["", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", "/index.ts", "/index.tsx", "/index.js", "/index.jsx"]

imp_re = re.compile(r"""(?:from\s+|import\s*\(\s*|require\(\s*)["']([^"']+)["']""")
missing = {}
scanned = 0

for dirpath, dirnames, filenames in os.walk(ROOT):
    dirnames[:] = [d for d in dirnames if d not in SKIP]
    for fn in filenames:
        if not fn.endswith((".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs")):
            continue
        p = os.path.join(dirpath, fn)
        try:
            src = open(p, encoding="utf-8", errors="ignore").read()
        except Exception:
            continue
        scanned += 1
        for m in imp_re.finditer(src):
            spec = m.group(1)
            if not spec.startswith("@/"):
                continue
            rel = spec[2:]
            target = os.path.join(ROOT, rel)
            if not any(os.path.exists(target + e) for e in EXTS):
                missing.setdefault(spec, []).append(os.path.relpath(p, ROOT))

print(f"scanned files: {scanned}")
print(f"missing modules: {len(missing)}\n")
for spec, users in sorted(missing.items(), key=lambda x: -len(x[1])):
    print(f"[{len(users):3d}] {spec}")
    for u in users[:6]:
        print(f"       <- {u}")
    if len(users) > 6:
        print(f"       ... +{len(users)-6} more")
