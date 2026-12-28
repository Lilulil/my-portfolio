#!/usr/bin/env python3
"""gen_pages.py — prerender halaman /manga/<slug> dan /read/<slug>/<n>.

Masalah yang diperbaiki: semua route dilayani index.html yang sama → canonical
selalu ke "/" dan title sama → Google menganggap semua halaman duplikat home.
Skrip ini menulis HTML statis per halaman dengan title/desc/canonical/JSON-LD
yang benar + konten ringkas (h1, sinopsis, daftar chapter) supaya kebaca tanpa JS.

Jalankan setelah data.js berubah:
  python3 tools/gen_pages.py
"""
import html
import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://komikvault.my.id"
DATA = ROOT / "data.js"
TPL = ROOT / "index.html"
MANIFEST = ROOT / "data" / "chapters"
OUT_MANGA = ROOT / "manga"
OUT_READ = ROOT / "read"


def baca_judul():
    raw = DATA.read_text(encoding="utf-8")
    m = re.search(r"window\.SHINI\s*=\s*(\[.*\])", raw, re.S)
    return json.loads(m.group(1))


def esc(s):
    return html.escape(str(s or ""), quote=True)


def sub(pat, repl, teks):
    baru, n = re.subn(pat, repl, teks, count=1)
    if n == 0:
        raise SystemExit("pola tidak ketemu: " + pat[:60])
    return baru


def buat_head(tpl, title, desc, url, img, jenis, jsonld):
    t = tpl
    t = sub(r"<title>.*?</title>", "<title>" + esc(title) + "</title>", t)
    t = sub(r'<meta name="description" content="[^"]*">',
            '<meta name="description" content="' + esc(desc) + '">', t)
    t = sub(r'<link rel="canonical" id="canon" href="[^"]*">',
            '<link rel="canonical" id="canon" href="' + esc(url) + '">', t)
    t = sub(r'<meta property="og:type" id="ogType" content="[^"]*">',
            '<meta property="og:type" id="ogType" content="' + jenis + '">', t)
    t = sub(r'<meta property="og:title" id="ogTitle" content="[^"]*">',
            '<meta property="og:title" id="ogTitle" content="' + esc(title) + '">', t)
    t = sub(r'<meta property="og:description" id="ogDesc" content="[^"]*">',
            '<meta property="og:description" id="ogDesc" content="' + esc(desc) + '">', t)
    t = sub(r'<meta property="og:image" id="ogImg" content="[^"]*">',
            '<meta property="og:image" id="ogImg" content="' + esc(img) + '">', t)
    t = sub(r'<meta property="og:url" id="ogUrl" content="[^"]*">',
            '<meta property="og:url" id="ogUrl" content="' + esc(url) + '">', t)
    t = sub(r'<meta name="twitter:title" id="twTitle" content="[^"]*">',
            '<meta name="twitter:title" id="twTitle" content="' + esc(title) + '">', t)
    t = sub(r'<meta name="twitter:description" id="twDesc" content="[^"]*">',
            '<meta name="twitter:description" id="twDesc" content="' + esc(desc) + '">', t)
    t = sub(r'<meta name="twitter:image" id="twImg" content="[^"]*">',
            '<meta name="twitter:image" id="twImg" content="' + esc(img) + '">', t)
    ld = json.dumps(jsonld, ensure_ascii=False).replace("</", "<\\/")
    t = sub(r"</head>", '<script type="application/ld+json">' + ld + "</script>\n</head>", t)
    return t


def tulis(jalur: Path, isi: str) -> bool:
    if jalur.exists() and jalur.read_text(encoding="utf-8") == isi:
        return False
    jalur.parent.mkdir(parents=True, exist_ok=True)
    tmp = jalur.with_suffix(jalur.suffix + ".tmp")
    tmp.write_text(isi, encoding="utf-8")
    os.replace(tmp, jalur)
    return True


def halaman_statis(tpl, judul):
    """Halaman /browse + halaman info statis supaya canonical-nya tidak ke home."""
    daftar = "".join(
        f'<li><a href="/manga/{x["slug"]}">{esc(x["t"])}</a></li>' for x in judul[:600]
    )
    pages = {
        "browse": (
            "Browse Komik 21+ — Manhwa, Manga, Manhua Dewasa Bahasa Indonesia | KomikVault 21+",
            f"Jelajahi {len(judul)} judul manhwa, manhua, manga 21+ bahasa Indonesia di KomikVault 21+.",
            f'<h1>Daftar Komik 21+ Dewasa</h1><p>{len(judul)} series manhwa, manhua, manga 21+.</p><ul>{daftar}</ul>',
            "CollectionPage",
        ),
        "premium": (
            "Vault Pass — Fitur Premium | KomikVault 21+",
            "Bebas iklan, auto-scroll reader, badge VIP, dan fitur premium lain di KomikVault 21+.",
            "<h1>Vault Pass</h1><p>Bebas iklan, auto-scroll reader, badge VIP.</p>",
            "WebPage",
        ),
        "tentang": (
            "Tentang — KomikVault 21+",
            "Tentang KomikVault 21+.",
            "<h1>Tentang KomikVault 21+</h1><p>Perpustakaan komik 21+ bahasa Indonesia.</p>",
            "WebPage",
        ),
        "dmca": (
            "DMCA & Hak Cipta — KomikVault 21+",
            "Kebijakan DMCA dan hak cipta KomikVault 21+.",
            "<h1>DMCA &amp; Hak Cipta</h1><p>Kebijakan DMCA dan hak cipta KomikVault 21+.</p>",
            "WebPage",
        ),
    }
    n = 0
    for slug, (title, desc, isi, jenis) in pages.items():
        url = f"{SITE}/{slug}"
        img = f"{SITE}/img/covers/{judul[0]['slug']}.webp" if judul else ""
        img = f"{SITE}/img/covers/agc-{judul[0]['slug']}.webp" if judul else ""
        ld = {"@context": "https://schema.org", "@type": jenis, "name": title, "url": url,
              "inLanguage": "id"}
        page = buat_head(tpl, title, desc, url, img, "website", ld)
        page = page.replace('<main id="app"></main>', f'<main id="app">{isi}</main>')
        if tulis(ROOT / f"{slug}.html", page):
            n += 1
    # /browse/<tipe>
    for tipe, label in (("manhwa", "Manhwa"), ("manhua", "Manhua"), ("manga", "Manga")):
        sub = [x for x in judul if (x.get("ty") or "").lower() == tipe]
        if not sub:
            continue
        daftar_sub = "".join(f'<li><a href="/manga/{x["slug"]}">{esc(x["t"])}</a></li>' for x in sub[:300])
        title = f"Komik {label} 21+ Bahasa Indonesia — Daftar Lengkap | KomikVault 21+"
        desc = f"Daftar {len(sub)} judul {label} 21+ bahasa Indonesia di KomikVault 21+."
        url = f"{SITE}/browse/{tipe}"
        ld = {"@context": "https://schema.org", "@type": "CollectionPage", "name": title, "url": url}
        isi = f'<h1>Komik {label} 21+</h1><p>{len(sub)} judul {label} 21+ bahasa Indonesia.</p><ul>{daftar_sub}</ul>'
        img = f"{SITE}/img/covers/agc-{sub[0]['slug']}.webp"
        page = buat_head(tpl, title, desc, url, img, "website", ld)
        page = page.replace('<main id="app"></main>', f'<main id="app">{isi}</main>')
        if tulis(ROOT / "browse" / f"{tipe}.html", page):
            n += 1
    return n


def main():
    tpl = TPL.read_text(encoding="utf-8")
    tpl = tpl.replace("</title>", "</title>", 1)
    judul = baca_judul()
    n_manga = n_ch = 0
    for x in judul:
        slug = x["slug"]
        t = x["t"]
        ty = x.get("ty") or "Manhwa"
        desc = (x.get("desc_id") or x.get("desc") or
                f"Baca {t} ({ty}) 21+ bahasa Indonesia lengkap di KomikVault 21+.").strip()
        desc = re.sub(r"\s+", " ", desc)[:160]
        url = f"{SITE}/manga/{slug}"
        img = x.get("img") or ""
        img = img if img.startswith("http") else f"{SITE}/{img.lstrip('/')}"
        title = f"{t} — Baca {ty} 21+ Bahasa Indonesia | KomikVault 21+"
        ld = {
            "@context": "https://schema.org", "@type": "Book",
            "name": t, "description": desc, "image": img,
            "author": {"@type": "Person", "name": x.get("author") or ""} if x.get("author") else None,
            "inLanguage": "id", "url": url,
            "bookFormat": "https://schema.org/EBook",
        }
        ld = {k: v for k, v in ld.items() if v}

        man = {}
        mf = MANIFEST / f"{slug}.json"
        if mf.exists():
            try:
                man = json.loads(mf.read_text(encoding="utf-8"))
            except Exception:
                man = {}
        nomor = sorted(man, key=lambda s: int(s)) if man else [str(x.get("ch") or 1)]
        links = "".join(
            f'<li><a href="/read/{slug}/{n}">Chapter {n}</a></li>' for n in nomor[:400]
        )
        isi = f'''<article class="prerender">
  <h1>{esc(t)}</h1>
  <p>{esc(desc)}</p>
  <p>Type: {esc(ty)} · Status: {esc((x.get("status") or "").title())} · {len(nomor)} chapter</p>
  <ul>{links}</ul>
</article>'''
        page = buat_head(tpl, title, desc, url, img, "book", ld)
        page = page.replace('<main id="app"></main>', f'<main id="app">{isi}</main>')
        if tulis(OUT_MANGA / f"{slug}.html", page):
            n_manga += 1

        for n in nomor:
            curl = f"{SITE}/read/{slug}/{n}"
            ctitle = f"{t} Chapter {n} — Baca {ty} 21+ Bahasa Indonesia | KomikVault 21+"
            cdesc = f"Baca {t} chapter {n} {ty} 21+ bahasa Indonesia gratis di KomikVault 21+."
            cld = {
                "@context": "https://schema.org", "@type": "Chapter",
                "name": f"{t} Chapter {n}",
                "isPartOf": {"@type": "Book", "name": t},
                "url": curl, "inLanguage": "id",
            }
            i = nomor.index(n)
            nav = []
            if i > 0:
                nav.append(f'<a href="/read/{slug}/{nomor[i-1]}" rel="prev">← Chapter {nomor[i-1]}</a>')
            nav.append(f'<a href="/manga/{slug}">Semua chapter {esc(t)}</a>')
            if i + 1 < len(nomor):
                nav.append(f'<a href="/read/{slug}/{nomor[i+1]}" rel="next">Chapter {nomor[i+1]} →</a>')
            cisi = f'''<article class="prerender">
  <h1>{esc(t)} Chapter {n}</h1>
  <p>{esc(cdesc)}</p>
  <p>{" · ".join(nav)}</p>
</article>'''
            cpage = buat_head(tpl, ctitle, cdesc, curl, img, "article", cld)
            cpage = cpage.replace('<main id="app"></main>', f'<main id="app">{cisi}</main>')
            if tulis(OUT_READ / slug / f"{n}.html", cpage):
                n_ch += 1
    n_stat = halaman_statis(tpl, judul)
    print(f"prerender: {n_manga} halaman manga, {n_ch} halaman chapter, {n_stat} halaman statis ditulis")


if __name__ == "__main__":
    main()
