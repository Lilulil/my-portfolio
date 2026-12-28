#!/usr/bin/env python3
"""Generator sitemap KomikVault.

Baca data.js (katalog judul) lalu tulis:
  sitemap.xml           -> sitemap index (daftar sitemap anak)
  sitemap-pages.xml     -> halaman statis (home, browse, premium, tentang, dmca, privacy, terms)
  sitemap-manga-N.xml   -> judul komik, dipecah per CHUNK URL, + <image:image> cover

Jalankan ulang setiap kali data.js berubah:
  python3 tools/gen_sitemap.py
"""
import json
import os
import re
import time
import unicodedata
import xml.sax.saxutils as sx
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://komikvault.my.id"
CHUNK = 5000          # batas aman per file (Google: 50.000 URL / 50 MB)
DATA = ROOT / "data.js"


def slug(t: str) -> str:
    t = unicodedata.normalize("NFD", t)
    t = "".join(c for c in t if unicodedata.category(c) != "Mn").lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def tulis_atomik(path: Path, teks: str) -> None:
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(teks, encoding="utf-8")
    os.replace(tmp, path)


def esc(s: str) -> str:
    return sx.escape(str(s), {'"': "&quot;", "'": "&apos;"})


def lastmod_date() -> str:
    """Tanggal data terakhir diperbarui (mtime data.js), format YYYY-MM-DD."""
    return time.strftime("%Y-%m-%d", time.gmtime(DATA.stat().st_mtime))


def baca_data():
    raw = DATA.read_text(encoding="utf-8")
    m = re.search(r"window\.SHINI\s*=\s*(\[.*\])", raw, re.S)
    if not m:
        raise SystemExit("data.js: window.SHINI tidak ketemu")
    judul = json.loads(m.group(1))
    for x in judul:
        x["slug"] = x.get("slug") or slug(x["t"])
    return judul


URL_DEKAT = "http://www.google.com/schemas/sitemap-image/1.1"


def tulis_pages(lm: str) -> str:
    halaman = [
        ("", "daily", "1.0"),
        ("browse", "daily", "0.9"),
        ("browse/manhwa", "", "0.8"),
        ("browse/manhua", "", "0.8"),
        ("browse/manga", "", "0.8"),
        ("premium", "", "0.7"),
        ("tentang", "", "0.5"),
        ("dmca", "", "0.4"),
        ("privacy", "", "0.4"),
        ("terms", "", "0.4"),
    ]
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u, cf, pr in halaman:
        extra = (f"<changefreq>{cf}</changefreq>" if cf else "")
        out.append(f"  <url><loc>{SITE}/{u}</loc><lastmod>{lm}</lastmod>{extra}<priority>{pr}</priority></url>")
    out.append("</urlset>")
    return "\n".join(out) + "\n"


def tulis_manga(judul, lm: str, ke: int):
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="%s">' % URL_DEKAT]
    for x in judul:
        loc = f"{SITE}/manga/{x['slug']}"
        img = x.get("img") or ""
        img_url = img if img.startswith("http") else f"{SITE}/{img.lstrip('/')}"
        img_tag = ""
        if img_url and img_url.startswith("https://"):
            img_tag = f"<image:image><image:loc>{esc(img_url)}</image:loc><image:title>{esc(x['t'])}</image:title></image:image>"
        lmx = x.get("updated") or lm
        out.append(f"  <url><loc>{esc(loc)}</loc><lastmod>{lmx}</lastmod>{img_tag}</url>")
    out.append("</urlset>")
    nama = f"sitemap-manga-{ke}.xml"
    tulis_atomik(ROOT / nama, "\n".join(out) + "\n")
    return nama


def tulis_chapter(judul, lm: str):
    """Sitemap halaman chapter (/read/<slug>/<n>) dari manifest data/chapters/*.json."""
    berkas = []
    for x in judul:
        mf = ROOT / "data" / "chapters" / f"{x['slug']}.json"
        if not mf.exists():
            continue
        try:
            man = json.loads(mf.read_text(encoding="utf-8"))
        except Exception:
            continue
        for n in sorted(man, key=lambda s: (len(s), s)):
            berkas.append((f"{SITE}/read/{x['slug']}/{n}", f"{x['t']} Chapter {n}"))
    anak = []
    for i in range(0, len(berkas), CHUNK):
        potong = berkas[i:i + CHUNK]
        out = ['<?xml version="1.0" encoding="UTF-8"?>',
               '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
        for loc, _t in potong:
            out.append(f"  <url><loc>{esc(loc)}</loc><lastmod>{lm}</lastmod></url>")
        out.append("</urlset>")
        nama = f"sitemap-chapter-{i // CHUNK + 1}.xml"
        tulis_atomik(ROOT / nama, "\n".join(out) + "\n")
        anak.append(nama)
    return anak, len(berkas)


def main():
    judul = baca_data()
    lm = lastmod_date()
    anak = ["sitemap-pages.xml"]
    tulis_atomik(ROOT / "sitemap-pages.xml", tulis_pages(lm))
    for i in range(0, len(judul), CHUNK):
        anak.append(tulis_manga(judul[i:i + CHUNK], lm, i // CHUNK + 1))
    anak_ch, n_ch = tulis_chapter(judul, lm)
    anak += anak_ch
    idx = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for a in anak:
        idx.append(f"  <sitemap><loc>{SITE}/{a}</loc><lastmod>{lm}</lastmod></sitemap>")
    idx.append("</sitemapindex>")
    tulis_atomik(ROOT / "sitemap.xml", "\n".join(idx) + "\n")
    # baru hapus chunk lama setelah yang baru tertulis (biar tidak ada jendela 404)
    for f in list(ROOT.glob("sitemap-manga-*.xml")) + list(ROOT.glob("sitemap-chapter-*.xml")):
        if f.name not in anak:
            f.unlink()
    print(f"sitemap: {len(judul)} judul, {n_ch} chapter, {len(anak)} file anak, lastmod {lm}")


if __name__ == "__main__":
    main()
