#!/usr/bin/env python3
"""Verify the v85 source package contents and bundled DB."""
import sqlite3
import zipfile

z = zipfile.ZipFile("/home/z/my-project/download/rentalos-v85-complete-source.zip")
names = z.namelist()

print("tmp-work excluded:", not any("tmp-work" in n for n in names))
print("db custom:", "rentalos/db/custom.db" in names)
print("geo-extra batches:", sum(1 for n in names if "geo-extra/cities-batch" in n))
for probe in [
    "rentalos/lib/seo/index-health-data.ts",
    "rentalos/deploy/nginx.conf",
    "rentalos/deploy/deploy.sh",
    "rentalos/lib/competitor-registry-shared.ts",
    "rentalos/lib/site-content-shared.ts",
    "rentalos/components/views/superadmin/index-health-tab.tsx",
    "rentalos/components/storefront/templates.tsx",
    "rentalos/lib/theme-registry.ts",
]:
    print(probe.replace("rentalos/", ""), "->", probe in names)

z.extract("rentalos/db/custom.db", "/tmp/v85check")
con = sqlite3.connect("/tmp/v85check/rentalos/db/custom.db")
print("integrity:", con.execute("pragma integrity_check").fetchone()[0])
print("posts:", con.execute("select count(*) from BlogPost").fetchone()[0])
print(
    "refreshed(1405-dey):",
    con.execute(
        "select count(*) from BlogPost where content like '%1405-dey%'"
    ).fetchone()[0],
)
print(
    "hero_media demo:",
    con.execute(
        "select count(*) from SystemSettings where key='hero_media' and value like '%hero-industries%'"
    ).fetchone()[0],
)
con.close()
