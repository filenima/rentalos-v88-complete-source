#!/usr/bin/env python3
"""اسکن کل پروژه برای یافتن تمام importهای حل‌نشده (ماژول‌های گمشده)."""
import os, re, sys, json

ROOT = "/home/z/my-project"
SCAN_DIRS = ["app", "components", "lib", "hooks", "scripts"]
EXTS = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".css"]

BUILTINS = set("""fs path crypto dns stream net zlib os util url http https querystring events buffer child_process assert stringlib readline worker_threads async_hooks v8 module timers tty constants process perf_hooks fs/promises stream/promises dns/promises""".split())

import_re = re.compile(
    r'(?:from\s+|import\s*\(\s*|import\s+|require\s*\(\s*)["\']([^"\']+)["\']'
)

def resolve(spec: str, from_dir: str):
    """returns True if resolvable."""
    if spec.startswith("@/"):
        base = os.path.join(ROOT, spec[2:])
        candidates = [base] + [base + e for e in EXTS] + [os.path.join(base, "index" + e) for e in EXTS]
        return any(os.path.isfile(c) for c in candidates)
    if spec.startswith("./") or spec.startswith("../"):
        base = os.path.normpath(os.path.join(from_dir, spec))
        candidates = [base] + [base + e for e in EXTS] + [os.path.join(base, "index" + e) for e in EXTS]
        return any(os.path.isfile(c) for c in candidates)
    # bare package → node_modules or node builtin
    pkg = spec.split("/")[0]
    if pkg in BUILTINS:
        return True
    if pkg.startswith("."):
        return True
    nm = os.path.join(ROOT, "node_modules", pkg)
    return os.path.isdir(nm) or os.path.isfile(nm) or os.path.isfile(nm + ".js")

missing = {}
total_files = 0
for sd in SCAN_DIRS:
    for dirpath, dirnames, filenames in os.walk(os.path.join(ROOT, sd)):
        dirnames[:] = [d for d in dirnames if d not in (".next", "node_modules", ".turbo")]
        for fn in filenames:
            if not any(fn.endswith(e) for e in (".ts", ".tsx", ".js", ".jsx", ".mjs")):
                continue
            total_files += 1
            fp = os.path.join(dirpath, fn)
            try:
                with open(fp, encoding="utf-8", errors="replace") as f:
                    text = f.read()
            except OSError:
                continue
            for m in import_re.finditer(text):
                spec = m.group(1)
                if not resolve(spec, os.path.dirname(fp)):
                    rel = os.path.relpath(fp, ROOT)
                    missing.setdefault(rel, []).append(spec)

print(f"files scanned: {total_files}")
print(f"files with missing imports: {len(missing)}")
for f, specs in sorted(missing.items()):
    for s in sorted(set(specs)):
        print(f"MISSING  {f}  ->  {s}")
