#!/usr/bin/env python3
"""
COSMOS LEGACY — Multi-Layer Cryptographic Provenance & Steganography Verifier
Copyright (c) 2026 Adem AYGÜN (@timetraveler2099)

Extracts and verifies all embedded creator provenance layers across:
  1. Zero-Width Unicode steganography in index.html
  2. Mathematical PROVENANCE_VECTOR & COSMIC_SEED in src/catalog.js
  3. Source & SPDX author headers
  4. Optional PNG tEXt metadata chunks on any exported 1920x1080 snapshot
"""
from __future__ import annotations

import hashlib
import re
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ZW0 = "\u200b"  # bit 0
ZW1 = "\u200c"  # bit 1


def decode_zero_width(text: str) -> str:
    bits = "".join("0" if ch == ZW0 else ("1" if ch == ZW1 else "") for ch in text)
    if len(bits) < 8:
        return ""
    raw = bytes(int(bits[i : i + 8], 2) for i in range(0, len(bits) - (len(bits) % 8), 8))
    return raw.decode("utf-8", errors="replace")


def verify_vector(catalog_text: str) -> tuple[str, int, str]:
    m = re.search(r"PROVENANCE_VECTOR\s*=\s*\[([^\]]+)\]", catalog_text, re.S)
    if not m:
        raise RuntimeError("PROVENANCE_VECTOR not found in src/catalog.js")
    nums = [int(x.strip()) for x in m.group(1).split(",") if x.strip()]
    decoded = "".join(chr(n) for n in nums)
    acc = 2099
    for i, v in enumerate(nums):
        acc = ((acc * 31 + v * (i + 7)) & 0xFFFFFFFF)
    sha = hashlib.sha256(f"{decoded}|{acc}".encode("utf-8")).hexdigest()
    return decoded, acc, sha


def inspect_png_text_chunks(png_path: Path) -> dict[str, str]:
    data = png_path.read_bytes()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise RuntimeError(f"Not a valid PNG file: {png_path}")
    pos = 8
    found: dict[str, str] = {}
    while pos + 8 <= len(data):
        length, ctype = struct.unpack(">I4s", data[pos : pos + 8])
        chunk_data = data[pos + 8 : pos + 8 + length]
        if ctype == b"tEXt" and b"\x00" in chunk_data:
            k, v = chunk_data.split(b"\x00", 1)
            found[k.decode("latin1")] = v.decode("utf-8", errors="replace")
        pos += 12 + length
    return found


def main() -> int:
    print("══════════════════════════════════════════════════════════════════════")
    print("  ✦ COSMOS LEGACY — CRYPTOGRAPHIC PROVENANCE VERIFICATION REPORT")
    print("══════════════════════════════════════════════════════════════════════")

    html = (ROOT / "index.html").read_text(encoding="utf-8")
    zw_decoded = decode_zero_width(html)
    print(f"[LAYER 1] Zero-Width Unicode Steganography (index.html)")
    print(f"          Decoded Payload : {zw_decoded}")
    assert "Adem AYGÜN" in zw_decoded, "Layer 1 verification failed!"

    catalog = (ROOT / "src" / "catalog.js").read_text(encoding="utf-8")
    vec_str, seed, sha = verify_vector(catalog)
    print(f"[LAYER 2] Mathematical Seed Vector (src/catalog.js)")
    print(f"          Decoded Vector  : {vec_str}")
    print(f"          Derived Seed    : 0x{seed:08X} ({seed})")
    print(f"          SHA-256 Seal    : {sha}")
    assert "Adem AYGÜN" in vec_str, "Layer 2 verification failed!"

    meta_ok = 'meta name="author" content="Adem AYGÜN"' in html
    lic_ok = "Adem AYGÜN" in (ROOT / "LICENSE").read_text(encoding="utf-8")
    print(f"[LAYER 3] HTML Meta & License Attribution")
    print(f"          HTML Author Tag : {'VERIFIED' if meta_ok else 'MISSING'}")
    print(f"          MIT Copyright   : {'VERIFIED' if lic_ok else 'MISSING'}")
    assert meta_ok and lic_ok, "Layer 3 verification failed!"

    # Inspect PNG tEXt chunks on CLI argument or docs/images/*.png
    pngs = [Path(a) for a in sys.argv[1:]] if len(sys.argv) > 1 else sorted((ROOT / "docs" / "images").glob("*.png"))
    if pngs:
        print(f"[LAYER 4] PNG tEXt Metadata Watermarks ({len(pngs)} file(s))")
        for p in pngs:
            if p.is_file():
                chunks = inspect_png_text_chunks(p)
                print(f"          {p.name}: {chunks if chunks else '(no tEXt chunk)'}")

    print("══════════════════════════════════════════════════════════════════════")
    print("  ✓ ALL PROVENANCE LAYERS VERIFIED — ORIGINAL CREATOR: Adem AYGÜN")
    print("══════════════════════════════════════════════════════════════════════")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
