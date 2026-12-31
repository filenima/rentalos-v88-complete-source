#!/usr/bin/env python3
"""Restore missing @/ modules from the newest source zip that contains them."""
import os
import re
import subprocess
import sys
import zipfile

ROOT = "/home/z/my-project"
ZIPS = [
    "upload/rentalos-v83-complete-source.zip",
    "upload/rentalos-v82-complete-source.zip",
    "upload/rentalos-v81-complete-source.zip",
    "upload/rentalos-v80-complete-source.zip",
    "upload/rentalos-v79-complete-source.zip",
]
SKIP = {"node_modules", ".next", ".git", "tool-results", "upload", "download", "tmp-work", "backups", "db", "public"}
EXTS = ["", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", "/index.ts", "/index.tsx", "/index.js", "/index.jsx"]
imp_re = re.compile(r"""(?:from\s+|import\s*\(\s*|require\(\s*)["']([^"']+)["']""")


def missing_specs():
    missing = set()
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
            for m in imp_re.finditer(src):
                spec = m.group(1)
                if not spec.startswith("@/"):
                    continue
                rel = spec[2:]
                if not any(os.path.exists(os.path.join(ROOT, rel + e)) for e in EXTS):
                    missing.add(rel)
    return sorted(missing)


def zip_entries(zf):
    return set(n for n in zf.namelist() if not n.endswith("/"))


def restore():
    specs = missing_specs()
    print(f"missing before: {len(specs)}")
    restored, failed = [], []
    for rel in specs:
        done = False
        for zp in ZIPS:
            path = os.path.join(ROOT, zp)
            if not os.path.exists(path):
                continue
            try:
                with zipfile.ZipFile(path) as zf:
                    names = zip_entries(zf)
                    for cand in [rel + e for e in EXTS]:
                        base = cand[1:] if cand.startswith("/") else cand
                        if base in names:
                            out = os.path.join(ROOT, base)
                            os.makedirs(os.path.dirname(out), exist_ok=True)
                            with zf.open(base) as src, open(out, "wb") as dst:
                                dst.write(src.read())
                            restored.append((base, os.path.basename(zp)))
                            done = True
                            break
            except Exception as e:
                print("zip error", zp, e)
            if done:
                break
        if not done:
            failed.append(rel)
    print(f"restored: {len(restored)}")
    for r in restored:
        print("  +", r[0], "<-", r[1])
    print(f"failed: {len(failed)}")
    for f in failed:
        print("  !", f)
    return failed


if __name__ == "__main__":
    restore()
