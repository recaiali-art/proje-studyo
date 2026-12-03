#!/usr/bin/env python3
"""Belge deposu için bağımlılıksız temel kontroller.

1. Markdown dosyalarındaki göreli bağlantıların hedefi var mı?
2. Depodaki JSON dosyaları geçerli mi?
3. Kabul matrisi CSV'si okunabilir ve sütun sayısı tutarlı mı?
4. İzlenen dosyalarda bariz sır veya kişisel yol kalıbı var mı?

Hata bulunursa çıkış kodu 1 olur. Ek paket gerektirmez.
"""
import csv
import json
import re
import subprocess
import sys
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
hatalar: list[str] = []


def izlenen_dosyalar() -> list[Path]:
    cikti = subprocess.run(
        ["git", "ls-files", "-z"], cwd=KOK, capture_output=True, check=True
    ).stdout.decode("utf-8")
    return [KOK / p for p in cikti.split("\0") if p]


DOSYALAR = izlenen_dosyalar()

# 1. Göreli Markdown bağlantıları
BAGLANTI = re.compile(r"\]\(([^)\s]+)\)")
for dosya in (d for d in DOSYALAR if d.suffix == ".md"):
    metin = dosya.read_text(encoding="utf-8")
    for eslesme in BAGLANTI.finditer(metin):
        hedef = eslesme.group(1).split("#", 1)[0]
        if not hedef or re.match(r"^[a-z]+:", hedef):
            continue
        if not (dosya.parent / hedef).resolve().exists():
            hatalar.append(f"Kırık bağlantı: {dosya.relative_to(KOK)} -> {hedef}")

# 2. JSON geçerliliği
for dosya in (d for d in DOSYALAR if d.suffix == ".json"):
    try:
        json.loads(dosya.read_text(encoding="utf-8"))
    except (ValueError, UnicodeDecodeError) as hata:
        hatalar.append(f"Geçersiz JSON: {dosya.relative_to(KOK)}: {hata}")

# 3. CSV tutarlılığı
for dosya in (d for d in DOSYALAR if d.suffix == ".csv"):
    with dosya.open(encoding="utf-8-sig", newline="") as f:
        satirlar = list(csv.reader(f))
    if not satirlar:
        hatalar.append(f"Boş CSV: {dosya.relative_to(KOK)}")
        continue
    genislik = len(satirlar[0])
    for no, satir in enumerate(satirlar[1:], start=2):
        if len(satir) != genislik:
            hatalar.append(
                f"CSV sütun sayısı farklı: {dosya.relative_to(KOK)} satır {no}"
            )

# 4. Bariz sır ve kişisel yol kalıpları
KALIPLAR = {
    "GitHub token": re.compile(r"\b(ghp|gho|ghu|ghs|ghr|github_pat)_[A-Za-z0-9_]{20,}"),
    "AWS anahtarı": re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    "OpenAI/Anthropic anahtarı": re.compile(r"\bsk-(ant-)?[A-Za-z0-9_-]{20,}"),
    "Özel anahtar": re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    "Windows kullanıcı yolu": re.compile(r"[A-Za-z]:\\+Users\\+[^\\\s]+", re.I),
    "macOS/Linux kullanıcı yolu": re.compile(r"/(Users|home)/[a-z0-9._-]+/", re.I),
}
for dosya in DOSYALAR:
    if dosya.resolve() == Path(__file__).resolve():
        continue
    try:
        metin = dosya.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        continue
    for ad, kalip in KALIPLAR.items():
        if kalip.search(metin):
            hatalar.append(f"Olası {ad}: {dosya.relative_to(KOK)}")

if hatalar:
    print("Belge kontrolü BAŞARISIZ:")
    for h in hatalar:
        print(f"  - {h}")
    sys.exit(1)

print(f"Belge kontrolü başarılı: {len(DOSYALAR)} izlenen dosya incelendi.")
