#!/usr/bin/env python3
"""Assemble index.html from src/ (shared look + quiz engine from the kids site, plus the family app script)."""
import pathlib, re

root = pathlib.Path(__file__).parent
src = root / "src"
css = (src / "base.css").read_text() + "\n" + (src / "extra.css").read_text()
sprite = (src / "sprite.svg").read_text()
js = (src / "app.js").read_text()

html = f"""<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#2346d8">
<title>منصة المراجعة اليومية</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Baloo+Bhaijaan+2:wght@500;700;800&display=swap">
<style>
{css}
</style>
</head>
<body>
<div id="app"><div class="hint">جاري التحميل…</div></div>
<div class="toast" id="toast" role="status"></div>
{sprite}
<script src="config.js"></script>
<script>
{js}
</script>
</body>
</html>
"""
(root / "index.html").write_text(html)
print("index.html", len(html), "bytes")
