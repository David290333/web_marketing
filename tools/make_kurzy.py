#!/usr/bin/env python3
"""Vytvoří kurzy.html z index.html se samostatnými SEO metadaty pro adresu /kurzy.
Spouští se po každé změně index.html:  python3 tools/make_kurzy.py
Na Renderu musí být rewrite pravidlo:  /kurzy  ->  /kurzy.html"""
import re, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
h = (root / "index.html").read_text(encoding="utf8")

TITLE = "Kurz správce sociálních sítí s dotací ÚP | SM Marketing"
DESC = ("Online kurz Správce sociálních sítí (Social Media Manager) – 50 hodin živé výuky, "
        "Meta Ads, Canva, CapCut, ChatGPT a AI v marketingu, příspěvek ÚP 77–100 %")
URL = "https://www.smmarketing.cz/kurzy"

def sub(pattern, repl):
    global h
    h, n = re.subn(pattern, lambda m: repl, h, count=1)
    assert n == 1, pattern

sub(r"<title>.*?</title>", f"<title>{TITLE}</title>")
sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{DESC}">')
sub(r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="{URL}">')
sub(r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{TITLE}">')
sub(r'<meta property="og:description" content="[^"]*">', f'<meta property="og:description" content="{DESC}">')
sub(r'<meta property="og:url" content="[^"]*">', f'<meta property="og:url" content="{URL}">')

course = f"""<script type="application/ld+json">
{{
  "@context": "https://schema.org",
  "@type": "Course",
  "name": "Správce sociálních sítí (Social Media Manager)",
  "description": "{DESC}",
  "inLanguage": "cs",
  "url": "{URL}",
  "provider": {{ "@type": "Organization", "name": "SM Marketing", "url": "https://www.smmarketing.cz/" }},
  "offers": {{ "@type": "Offer", "category": "Paid", "price": "24990", "priceCurrency": "CZK", "url": "{URL}" }},
  "hasCourseInstance": {{ "@type": "CourseInstance", "courseMode": "online", "courseWorkload": "PT50H" }}
}}
</script>

"""
sub(r'<link rel="stylesheet" href="/site\.css', course + '<link rel="stylesheet" href="/site.css')
(root / "kurzy.html").write_text(h, encoding="utf8")
print("kurzy.html vytvořeno")
