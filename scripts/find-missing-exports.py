#!/usr/bin/env python3
"""Detect named imports that the target module does not export (TS/TSX)."""
import os
import re

ROOT = "/home/z/my-project"
SKIP = {"node_modules", ".next", ".git", "tool-results", "upload", "download", "tmp-work", "backups", "db", "public", "scripts"}
EXTS = ["", ".ts", ".tsx", ".js", ".jsx", "/index.ts", "/index.tsx", "/index.js", "/index.jsx"]

imp_re = re.compile(r"""import\s+(?:type\s+)?\{([^}]+)\}\s+from\s+["']([^"']+)["']""")
export_re = re.compile(r"""export\s+(?:async\s+)?(?:function|const|let|var|class|interface|type|enum)\s+([A-Za-z0-9_$]+)""")


def resolve(spec, base_dir):
    if spec.startswith("@/"):
        rel = spec[2:]
    elif spec.startswith("."):
        rel = os.path.normpath(os.path.join(base_dir, spec))
    else:
        return None
    for e in EXTS:
        p = os.path.join(ROOT, rel + e)
        if os.path.exists(p):
            return p
    return None


exports_cache = {}


def exports_of(path):
    if path in exports_cache:
        return exports_cache[path]
    try:
        src = open(path, encoding="utf-8", errors="ignore").read()
    except Exception:
        exports_cache[path] = set()
        return set()
    names = set(export_re.findall(src))
    # export { A, B as C } from "..."
    for m in re.finditer(r"export\s*\{([^}]+)\}", src):
        for part in m.group(1).split(","):
            part = part.strip()
            if not part:
                continue
            if " as " in part:
                names.add(part.split(" as ")[-1].strip())
            else:
                names.add(part)
    exports_cache[path] = names
    return names


problems = []
for dp, dn, fns in os.walk(ROOT):
    dn[:] = [d for d in dn if d not in SKIP]
    for fn in fns:
        if not fn.endswith((".ts", ".tsx")):
            continue
        p = os.path.join(dp, fn)
        try:
            src = open(p, encoding="utf-8", errors="ignore").read()
        except Exception:
            continue
        for m in imp_re.finditer(src):
            names = [n.strip() for n in m.group(1).split(",") if n.strip()]
            spec = m.group(2)
            target = resolve(spec, os.path.relpath(dp, ROOT))
            if not target:
                continue
            ex = exports_of(target)
            for n in names:
                base = n.split(" as ")[0].strip()
                if base and base not in ex and not base.startswith("type "):
                    problems.append((os.path.relpath(p, ROOT), spec, base))

print(f"missing named exports: {len(problems)}")
seen = set()
for user, spec, name in problems:
    key = (spec, name)
    if key in seen:
        continue
    seen.add(key)
    print(f"  {spec} :: {name}   <- {user}")
